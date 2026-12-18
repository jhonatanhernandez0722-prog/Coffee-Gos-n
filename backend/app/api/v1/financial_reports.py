from datetime import date, datetime, timedelta, timezone
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import case, func, select
from sqlalchemy.orm import Session, selectinload

from app.api.v1.dependencies import require_admin
from app.core.business_time import BUSINESS_TZ, business_day_bounds, business_today
from app.core.permissions import require_section
from app.core.transfers import TRANSFER, not_transfer
from app.db.session import get_db
from app.models import Credit, Customer, ExpenseCategory, FinancialMovement, InventoryMovement, Liability, LiabilityPayment, OpeningBalanceCorrection, Product, Sale, SaleItem, User
from app.schemas.financial_reports import BalanceReport, CashReconciliation, DayMovement, MethodFlow, LiabilityCreate, LiabilityPaymentCreate, LiabilityPaymentResponse, LiabilityResponse, OpeningBalanceCorrectionCreate, OpeningBalanceCorrectionResponse, OpeningBalanceResponse

router = APIRouter(prefix="/financial-reports", tags=["financial-reports"])


MONEY_DATE = func.coalesce(FinancialMovement.settled_at, FinancialMovement.occurred_at, FinancialMovement.created_at)


def available_financial_filters():
    # Las ventas a crédito no generan ingreso al venderse; cada abono es un ingreso real
    # (aunque el crédito siga pendiente), así que no se excluye por estado del crédito.
    return [FinancialMovement.movement_type.in_(("INCOME", "EXPENSE")), (FinancialMovement.movement_type == "INCOME") | FinancialMovement.settled_at.is_not(None)]


def signed_amount():
    return case((FinancialMovement.movement_type == "INCOME", FinancialMovement.amount), else_=-FinancialMovement.amount)


def cash_balance(database: Session, method: str | None = None, as_of: datetime | None = None) -> Decimal:
    filters = available_financial_filters()
    if method:
        filters.append(FinancialMovement.payment_method == method)
    if as_of:
        filters.append(MONEY_DATE < as_of)
    return database.scalar(select(func.coalesce(func.sum(signed_amount()), 0)).where(*filters)) or Decimal("0")


def pending_receivables(database: Session, as_of: datetime | None = None) -> Decimal:
    if as_of is None:
        return database.scalar(select(func.coalesce(func.sum(Credit.pending_amount), 0)).where(Credit.status == "PENDING")) or Decimal("0")
    # Saldo de cada crédito tal como estaba en esa fecha: lo fiado menos los abonos hechos antes del corte.
    paid_before = (
        select(func.coalesce(func.sum(FinancialMovement.amount), 0))
        .where(FinancialMovement.sale_id == Credit.sale_id, FinancialMovement.movement_type == "INCOME", FinancialMovement.created_at < as_of)
        .scalar_subquery()
    )
    return database.scalar(
        select(func.coalesce(func.sum(func.greatest(Credit.original_amount - paid_before, 0)), 0)).where(Credit.created_at < as_of)
    ) or Decimal("0")


def day_flows(database: Session, start: datetime, end: datetime) -> dict[tuple[str, str], Decimal]:
    is_credit_sale = select(Credit.id).where(Credit.sale_id == FinancialMovement.sale_id).exists()
    is_transfer = FinancialMovement.income_type == TRANSFER
    category = case(
        (is_transfer & (FinancialMovement.movement_type == "INCOME"), "transfers_in"),
        (is_transfer, "transfers_out"),
        (FinancialMovement.movement_type == "EXPENSE", "expenses"),
        (FinancialMovement.sale_id.is_(None), "other_income"),
        (is_credit_sale, "credit_payments"),
        else_="sales",
    )
    rows = database.execute(
        select(FinancialMovement.payment_method, category, func.sum(FinancialMovement.amount))
        .where(*available_financial_filters(), MONEY_DATE >= start, MONEY_DATE < end)
        .group_by(FinancialMovement.payment_method, category)
    ).all()
    return {(method or "", kind): total or Decimal("0") for method, kind, total in rows}


def day_movements(database: Session, start: datetime, end: datetime) -> list[DayMovement]:
    """Detalle de los pagos de créditos, otros ingresos, egresos y traslados del día, para saber de dónde sale cada valor del arqueo."""
    rows = database.execute(
        select(FinancialMovement, Credit.id, Customer.name)
        .outerjoin(Credit, Credit.sale_id == FinancialMovement.sale_id)
        .outerjoin(Customer, Customer.id == Credit.customer_id)
        .where(*available_financial_filters(), FinancialMovement.sale_id.is_(None) | Credit.id.is_not(None), MONEY_DATE >= start, MONEY_DATE < end)
        .order_by(MONEY_DATE, FinancialMovement.id)
    ).all()

    def kind(movement: FinancialMovement, credit_id: int | None) -> str:
        if credit_id is not None:
            return "credit_payment"
        if movement.income_type == TRANSFER:
            return "transfer_in" if movement.movement_type == "INCOME" else "transfer_out"
        return "expenses" if movement.movement_type == "EXPENSE" else "other_income"

    return [
        DayMovement(
            id=movement.id,
            kind=kind(movement, credit_id),
            payment_method=movement.payment_method or "",
            amount=movement.amount,
            concept=movement.observation or movement.concept,
            person_name=customer_name or movement.person_name,
        )
        for movement, credit_id, customer_name in rows
    ]


def method_flow(database: Session, method: str, start: datetime, end: datetime, flows: dict[tuple[str, str], Decimal]) -> MethodFlow:
    return MethodFlow(
        opening=cash_balance(database, method, start),
        sales=flows.get((method, "sales"), Decimal("0")),
        credit_payments=flows.get((method, "credit_payments"), Decimal("0")),
        other_income=flows.get((method, "other_income"), Decimal("0")),
        expenses=flows.get((method, "expenses"), Decimal("0")),
        transfers_in=flows.get((method, "transfers_in"), Decimal("0")),
        transfers_out=flows.get((method, "transfers_out"), Decimal("0")),
        closing=cash_balance(database, method, end),
    )


LIABILITY_LABELS = {"SUPPLIER": "Proveedor", "SERVICE": "Servicio", "CHURCH_CONTRIBUTION": "Donativo / Aporte Iglesia"}
LIABILITY_EXPENSE_CATEGORY = "Pago de pasivos"


def liability_paid(liability: Liability, as_of: datetime | None = None) -> Decimal:
    return sum((payment.amount for payment in liability.payments if as_of is None or payment.created_at < as_of), Decimal("0"))


def liability_response(liability: Liability) -> LiabilityResponse:
    paid = liability_paid(liability)
    return LiabilityResponse(
        id=liability.id,
        kind=liability.kind,
        description=liability.description,
        amount=liability.amount,
        paid_amount=paid,
        pending_amount=max(liability.amount - paid, Decimal("0")),
        due_date=liability.due_date,
        status=liability.status,
        created_at=liability.created_at,
        paid_at=liability.paid_at,
        payments=[LiabilityPaymentResponse(id=payment.id, amount=payment.amount, payment_method=payment.payment_method, created_at=payment.created_at) for payment in liability.payments],
    )


def sync_liability_status(liability: Liability) -> None:
    """Un pasivo queda pagado cuando lo abonado cubre el valor; si vuelve a quedar saldo, se reabre."""
    paid = liability_paid(liability)
    if paid >= liability.amount:
        if liability.status != "PAID":
            liability.status = "PAID"
            liability.paid_at = datetime.now(timezone.utc)
    else:
        liability.status = "PENDING"
        liability.paid_at = None


def liabilities_with_payments():
    # Pendientes primero: "PAID" quedaría antes que "PENDING" si se ordenara alfabéticamente.
    return (
        select(Liability)
        .options(selectinload(Liability.payments))
        .order_by(case((Liability.status == "PENDING", 0), else_=1), Liability.due_date.asc().nulls_last(), Liability.created_at.desc())
    )


def get_liability(database: Session, liability_id: int, lock: bool = False) -> Liability:
    query = select(Liability).options(selectinload(Liability.payments)).where(Liability.id == liability_id)
    if lock:
        query = query.with_for_update()
    liability = database.scalar(query)
    if liability is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Obligación no encontrada")
    return liability


def liability_expense_category(database: Session) -> ExpenseCategory:
    category = database.scalar(select(ExpenseCategory).where(ExpenseCategory.name == LIABILITY_EXPENSE_CATEGORY))
    if category is None:
        category = ExpenseCategory(name=LIABILITY_EXPENSE_CATEGORY)
        database.add(category)
        database.flush()
    return category


def add_liability_payment(database: Session, liability: Liability, amount: Decimal, payment_method: str | None, user: User) -> None:
    pending = liability.amount - liability_paid(liability)
    if liability.status != "PENDING" or pending <= 0:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Esta obligación ya está pagada")
    if amount > pending:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"El pago supera el saldo pendiente de ${pending:,.0f}".replace(",", "."))
    now = datetime.now(timezone.utc)
    movement = None
    if payment_method:
        kind = "Pago" if amount == pending else "Abono"
        detail = f"{kind} a {LIABILITY_LABELS.get(liability.kind, 'obligación').lower()}: {liability.description}"
        movement = FinancialMovement(
            user_id=user.id,
            movement_type="EXPENSE",
            amount=amount,
            concept=detail[:180],
            payment_method=payment_method,
            expense_category_id=liability_expense_category(database).id,
            observation=detail,
            settled_at=now,
        )
        database.add(movement)
        database.flush()
    liability.payments.append(LiabilityPayment(user_id=user.id, amount=amount, payment_method=payment_method, financial_movement_id=movement.id if movement else None, created_at=now))
    sync_liability_status(liability)


@router.get("/cash-reconciliation", response_model=CashReconciliation)
def cash_reconciliation(report_date: date | None = None, database: Session = Depends(get_db), _: User = Depends(require_section("arqueo"))) -> CashReconciliation:
    selected_date = report_date or business_today()
    start, end = business_day_bounds(selected_date)
    flows = day_flows(database, start, end)
    cash_flow = method_flow(database, "CASH", start, end, flows)
    bank_flow = method_flow(database, "NEQUI", start, end, flows)
    receivables = pending_receivables(database, end)
    credits_granted = database.scalar(select(func.coalesce(func.sum(Credit.original_amount), 0)).where(Credit.created_at >= start, Credit.created_at < end)) or Decimal("0")
    return CashReconciliation(
        date=selected_date,
        cash=cash_flow.closing,
        bank=bank_flow.closing,
        receivables=receivables,
        total=cash_flow.closing + bank_flow.closing + receivables,
        cash_flow=cash_flow,
        bank_flow=bank_flow,
        receivables_opening=pending_receivables(database, start),
        credits_granted=credits_granted,
        credits_collected=cash_flow.credit_payments + bank_flow.credit_payments,
        movements=day_movements(database, start, end),
    )


@router.get("/opening-balance", response_model=OpeningBalanceResponse)
def opening_balance(database: Session = Depends(get_db), _: User = Depends(require_admin)) -> OpeningBalanceResponse:
    values = database.execute(
        select(FinancialMovement.payment_method, FinancialMovement.amount)
        .where(FinancialMovement.movement_type == "INCOME", FinancialMovement.income_type == "OPENING_BALANCE")
    ).all()
    balances = {method: amount for method, amount in values}
    return OpeningBalanceResponse(cash=balances.get("CASH", Decimal("0")), nequi=balances.get("NEQUI", Decimal("0")))


@router.post("/opening-balance/correction", response_model=OpeningBalanceCorrectionResponse)
def correct_opening_balance(
    payload: OpeningBalanceCorrectionCreate,
    database: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
) -> OpeningBalanceCorrectionResponse:
    movements = database.scalars(
        select(FinancialMovement)
        .where(FinancialMovement.movement_type == "INCOME", FinancialMovement.income_type == "OPENING_BALANCE")
        .with_for_update()
    ).all()
    by_method = {movement.payment_method: movement for movement in movements}
    missing_methods = {"CASH", "NEQUI"} - set(by_method)
    if missing_methods:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="No se encontraron los saldos iniciales de efectivo y Nequi")

    cash_before = by_method["CASH"].amount
    nequi_before = by_method["NEQUI"].amount
    by_method["CASH"].amount = payload.cash
    by_method["NEQUI"].amount = payload.nequi
    correction = OpeningBalanceCorrection(
        user_id=current_user.id,
        cash_before=cash_before,
        cash_after=payload.cash,
        nequi_before=nequi_before,
        nequi_after=payload.nequi,
        reason=payload.reason.strip(),
    )
    database.add(correction)
    database.commit()
    database.refresh(correction)
    return OpeningBalanceCorrectionResponse(cash=correction.cash_after, nequi=correction.nequi_after, reason=correction.reason, corrected_at=correction.created_at)


def month_bounds(month: str) -> tuple[datetime, datetime]:
    try:
        start = datetime.strptime(month, "%Y-%m").replace(tzinfo=BUSINESS_TZ)
    except ValueError:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="El mes debe tener el formato AAAA-MM") from None
    next_month = (start.replace(day=28) + timedelta(days=4)).replace(day=1)
    return start, next_month


def inventory_value(database: Session, as_of: datetime | None = None) -> Decimal:
    products = database.execute(select(Product.id, Product.stock, Product.acquisition_cost).where(Product.is_active.is_(True))).all()
    later_changes: dict[int, Decimal] = {}
    if as_of:
        # Reconstruye el stock al cierre del periodo deshaciendo los movimientos posteriores.
        signed_quantity = case((InventoryMovement.movement_type.in_(("PURCHASE", "ADJUSTMENT")), InventoryMovement.quantity), else_=-InventoryMovement.quantity)
        later_changes = dict(database.execute(
            select(InventoryMovement.product_id, func.sum(signed_quantity))
            .where(InventoryMovement.created_at >= as_of)
            .group_by(InventoryMovement.product_id)
        ).all())
    return sum(((stock - later_changes.get(product_id, Decimal("0"))) * cost for product_id, stock, cost in products), Decimal("0"))


@router.get("/balance", response_model=BalanceReport)
def balance_report(month: str | None = None, database: Session = Depends(get_db), _: User = Depends(require_section("balance"))) -> BalanceReport:
    period_start, period_end = month_bounds(month) if month else (None, None)
    cash = cash_balance(database, "CASH", period_end)
    bank = cash_balance(database, "NEQUI", period_end)
    receivables = pending_receivables(database, period_end)
    inventory = inventory_value(database, period_end)
    liabilities = database.scalars(liabilities_with_payments()).all()
    # Lo que se debía al cierre del periodo: el valor menos lo abonado antes de esa fecha.
    owed = {item.id: max(item.amount - liability_paid(item, period_end), Decimal("0")) for item in liabilities if period_end is None or item.created_at < period_end}
    open_liabilities = [item for item in liabilities if owed.get(item.id, Decimal("0")) > 0]
    total_liabilities = sum(owed.values(), Decimal("0"))

    income_date = func.coalesce(FinancialMovement.occurred_at, FinancialMovement.created_at)
    income_filters = [FinancialMovement.movement_type == "INCOME", FinancialMovement.income_type.is_distinct_from("OPENING_BALANCE"), not_transfer()]
    sale_cost_filters = [~select(Credit.id).where(Credit.sale_id == Sale.id, Credit.status == "PENDING").exists()]
    damage_filters = [FinancialMovement.movement_type == "COST"]
    expense_filters = [FinancialMovement.movement_type == "EXPENSE", FinancialMovement.settled_at.is_not(None), not_transfer()]
    if period_start and period_end:
        income_filters += [income_date >= period_start, income_date < period_end]
        sale_cost_filters += [Sale.created_at >= period_start, Sale.created_at < period_end]
        damage_filters += [FinancialMovement.created_at >= period_start, FinancialMovement.created_at < period_end]
        expense_filters += [FinancialMovement.settled_at >= period_start, FinancialMovement.settled_at < period_end]

    income = database.scalar(select(func.coalesce(func.sum(FinancialMovement.amount), 0)).where(*income_filters)) or Decimal("0")
    sale_costs = database.scalar(select(func.coalesce(func.sum(SaleItem.quantity * SaleItem.unit_cost_snapshot), 0)).join(Sale, Sale.id == SaleItem.sale_id).where(*sale_cost_filters)) or Decimal("0")
    damage_costs = database.scalar(select(func.coalesce(func.sum(FinancialMovement.amount), 0)).where(*damage_filters)) or Decimal("0")
    costs = sale_costs + damage_costs
    expenses = database.scalar(select(func.coalesce(func.sum(FinancialMovement.amount), 0)).where(*expense_filters)) or Decimal("0")
    total_assets = cash + bank + receivables + inventory
    return BalanceReport(month=month, cash=cash, bank=bank, receivables=receivables, inventory=inventory, total_assets=total_assets, liabilities=[liability_response(item) for item in open_liabilities], total_liabilities=total_liabilities, equity=total_assets - total_liabilities, income=income, costs=costs, damage_costs=damage_costs, expenses=expenses, profit=income - costs - expenses)


@router.get("/liabilities", response_model=list[LiabilityResponse])
def list_liabilities(database: Session = Depends(get_db), _: User = Depends(require_section("balance"))) -> list[LiabilityResponse]:
    return [liability_response(item) for item in database.scalars(liabilities_with_payments()).all()]


@router.post("/liabilities", response_model=LiabilityResponse, status_code=status.HTTP_201_CREATED)
def create_liability(payload: LiabilityCreate, database: Session = Depends(get_db), _: User = Depends(require_section("balance"))) -> LiabilityResponse:
    liability = Liability(kind=payload.kind, description=payload.description.strip(), amount=payload.amount, due_date=payload.due_date)
    database.add(liability)
    database.commit()
    database.refresh(liability)
    return liability_response(liability)


@router.patch("/liabilities/{liability_id}", response_model=LiabilityResponse)
def update_liability(liability_id: int, payload: LiabilityCreate, database: Session = Depends(get_db), _: User = Depends(require_admin)) -> LiabilityResponse:
    liability = get_liability(database, liability_id, lock=True)
    paid = liability_paid(liability)
    if payload.amount < paid:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"El valor no puede ser menor a lo ya abonado (${paid:,.0f})".replace(",", "."))
    liability.kind = payload.kind
    liability.description = payload.description.strip()
    liability.amount = payload.amount
    liability.due_date = payload.due_date
    sync_liability_status(liability)
    database.commit()
    return liability_response(get_liability(database, liability_id))


@router.post("/liabilities/{liability_id}/payments", response_model=LiabilityResponse, status_code=status.HTTP_201_CREATED)
def create_liability_payment(
    liability_id: int,
    payload: LiabilityPaymentCreate,
    database: Session = Depends(get_db),
    current_user: User = Depends(require_section("balance")),
) -> LiabilityResponse:
    liability = get_liability(database, liability_id, lock=True)
    add_liability_payment(database, liability, payload.amount, payload.payment_method, current_user)
    database.commit()
    return liability_response(get_liability(database, liability_id))


@router.delete("/liabilities/{liability_id}/payments/{payment_id}", response_model=LiabilityResponse)
def delete_liability_payment(liability_id: int, payment_id: int, database: Session = Depends(get_db), _: User = Depends(require_admin)) -> LiabilityResponse:
    """Deshace un pago o abono registrado por error: borra su egreso y el pasivo vuelve a quedar con saldo."""
    liability = get_liability(database, liability_id, lock=True)
    payment = next((item for item in liability.payments if item.id == payment_id), None)
    if payment is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Pago no encontrado")
    movement = database.get(FinancialMovement, payment.financial_movement_id) if payment.financial_movement_id else None
    liability.payments.remove(payment)
    if movement is not None:
        database.delete(movement)
    sync_liability_status(liability)
    database.commit()
    return liability_response(get_liability(database, liability_id))


@router.post("/liabilities/{liability_id}/pay", response_model=LiabilityResponse)
def pay_liability(liability_id: int, database: Session = Depends(get_db), current_user: User = Depends(require_section("balance"))) -> LiabilityResponse:
    """Compatibilidad con versiones anteriores de la pantalla: salda el total sin mover dinero."""
    liability = get_liability(database, liability_id, lock=True)
    add_liability_payment(database, liability, liability.amount - liability_paid(liability), None, current_user)
    database.commit()
    return liability_response(get_liability(database, liability_id))


@router.delete("/liabilities/{liability_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_liability(liability_id: int, database: Session = Depends(get_db), _: User = Depends(require_admin)) -> None:
    liability = database.get(Liability, liability_id)
    if liability is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Obligación no encontrada")
    database.delete(liability)
    database.commit()
