"""Record full payments and partial payments (abonos) of liabilities."""

from alembic import op
import sqlalchemy as sa


revision = "0023_liability_payments"
down_revision = "0022_viewer_role_disappearances"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "liability_payments",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("liability_id", sa.Integer(), sa.ForeignKey("liabilities.id", ondelete="CASCADE"), nullable=False, index=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=True),
        sa.Column("amount", sa.Numeric(12, 2), nullable=False),
        sa.Column("payment_method", sa.String(20), nullable=True),
        sa.Column("financial_movement_id", sa.Integer(), sa.ForeignKey("financial_movements.id", ondelete="SET NULL"), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False, index=True),
        sa.CheckConstraint("amount > 0", name="liability_payments_amount_check"),
        sa.CheckConstraint("payment_method IS NULL OR payment_method IN ('CASH', 'NEQUI')", name="liability_payments_method_check"),
    )
    # Los pasivos marcados como pagados antes de existir los abonos quedan con un único pago por el total,
    # sin método: ese dinero no se descontó del saldo en su momento.
    op.execute(
        """
        INSERT INTO liability_payments (liability_id, amount, payment_method, created_at)
        SELECT id, amount, NULL, COALESCE(paid_at, created_at)
        FROM liabilities
        WHERE status = 'PAID'
        """
    )


def downgrade() -> None:
    op.drop_table("liability_payments")
