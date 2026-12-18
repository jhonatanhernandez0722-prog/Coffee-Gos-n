from datetime import date, datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, Field


class MethodFlow(BaseModel):
    opening: Decimal
    sales: Decimal
    credit_payments: Decimal
    other_income: Decimal
    expenses: Decimal
    transfers_in: Decimal = Decimal("0")
    transfers_out: Decimal = Decimal("0")
    closing: Decimal


class DayMovement(BaseModel):
    id: int
    kind: str
    payment_method: str
    amount: Decimal
    concept: str
    person_name: str | None


class CashReconciliation(BaseModel):
    date: date
    cash: Decimal
    bank: Decimal
    receivables: Decimal
    total: Decimal
    cash_flow: MethodFlow
    bank_flow: MethodFlow
    receivables_opening: Decimal
    credits_granted: Decimal
    credits_collected: Decimal
    movements: list[DayMovement] = []


class OpeningBalanceResponse(BaseModel):
    cash: Decimal
    nequi: Decimal


class OpeningBalanceCorrectionCreate(BaseModel):
    cash: Decimal = Field(ge=0, decimal_places=2)
    nequi: Decimal = Field(ge=0, decimal_places=2)
    reason: str = Field(min_length=5, max_length=500)


class OpeningBalanceCorrectionResponse(OpeningBalanceResponse):
    reason: str
    corrected_at: datetime


class LiabilityCreate(BaseModel):
    kind: str = Field(pattern="^(SUPPLIER|SERVICE|CHURCH_CONTRIBUTION)$")
    description: str = Field(min_length=2, max_length=240)
    amount: Decimal = Field(gt=0, decimal_places=2)
    due_date: date | None = None


class LiabilityPaymentCreate(BaseModel):
    amount: Decimal = Field(gt=0, decimal_places=2)
    # CASH o NEQUI registran un egreso y descuentan del saldo; None solo anota el abono
    # (para pagos que ya se registraron en Egresos).
    payment_method: Literal["CASH", "NEQUI"] | None = None


class LiabilityPaymentResponse(BaseModel):
    id: int
    amount: Decimal
    payment_method: str | None
    created_at: datetime


class LiabilityResponse(BaseModel):
    id: int
    kind: str
    description: str
    amount: Decimal
    paid_amount: Decimal = Decimal("0")
    pending_amount: Decimal = Decimal("0")
    due_date: date | None
    status: str
    created_at: datetime
    paid_at: datetime | None
    payments: list[LiabilityPaymentResponse] = []


class BalanceReport(BaseModel):
    month: str | None = None
    cash: Decimal
    bank: Decimal
    receivables: Decimal
    inventory: Decimal
    total_assets: Decimal
    liabilities: list[LiabilityResponse]
    total_liabilities: Decimal
    equity: Decimal
    income: Decimal
    costs: Decimal
    damage_costs: Decimal = Decimal("0")
    expenses: Decimal
    profit: Decimal