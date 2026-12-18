"use client";

import { FormEvent, useEffect, useState } from "react";
import { Banknote, Check, HandCoins, NotebookPen, Smartphone, Undo2, X } from "lucide-react";
import { apiUrl, userFacingError } from "@/lib/api";

export type LiabilityPayment = { id: number; amount: number; payment_method: "CASH" | "NEQUI" | null; created_at: string };
export type Liability = {
  id: number;
  kind: "SUPPLIER" | "SERVICE" | "CHURCH_CONTRIBUTION";
  description: string;
  amount: number;
  paid_amount: number;
  pending_amount: number;
  due_date: string | null;
  status: "PENDING" | "PAID";
  created_at: string;
  paid_at: string | null;
  payments: LiabilityPayment[];
};
type Method = "CASH" | "NEQUI" | "NONE";

export const liabilityLabels = { SUPPLIER: "Proveedor", SERVICE: "Servicio", CHURCH_CONTRIBUTION: "Donativo / Aporte Iglesia" };
export const money = (value: number) => new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(value);
export const dateTime = (value: string) => new Date(value).toLocaleString("es-CO", { dateStyle: "medium", timeStyle: "short" });
export const dueDate = (value: string) => new Date(`${value}T12:00:00`).toLocaleDateString("es-CO", { dateStyle: "medium" });
export function paymentMethodLabel(method: LiabilityPayment["payment_method"]) {
  if (method === "CASH") return "en efectivo";
  if (method === "NEQUI") return "por Nequi";
  return "sin mover dinero";
}

function authHeaders(): Record<string, string> {
  const token = sessionStorage.getItem("coffee_gosen_access_token");
  return token ? { Authorization: `Bearer ${token}` } : {};
}

const methodHelp: Record<Method, string> = {
  CASH: "Se registra como egreso en efectivo y se descuenta de la caja.",
  NEQUI: "Se registra como egreso por Nequi y se descuenta de ese saldo.",
  NONE: "Solo anota el pago. Úsalo si ya registraste ese dinero en Egresos.",
};

/** Pago total o abono de un pasivo, con el historial de pagos y la opción de deshacer uno registrado por error. */
export function LiabilityPaymentDialog({ liability, isAdmin, onClose, onChanged }: { liability: Liability; isAdmin: boolean; onClose: () => void; onChanged: () => Promise<void> }) {
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<Method>("CASH");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const pending = Number(liability.pending_amount);
  const isPending = liability.status === "PENDING" && pending > 0;

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [onClose]);

  async function pay(value: number) {
    setError(""); setNotice("");
    if (!(value > 0)) return setError("Escribe un valor mayor que cero.");
    if (value > pending) return setError(`El valor supera el saldo pendiente (${money(pending)}).`);
    const what = value === pending ? `pagar el saldo completo de "${liability.description}" (${money(value)})` : `abonar ${money(value)} a "${liability.description}"`;
    const how = method === "NONE" ? "sin descontar dinero de la caja" : `en ${method === "CASH" ? "efectivo" : "Nequi"}`;
    if (!window.confirm(`¿Confirmas ${what} ${how}?`)) return;
    setSaving(true);
    try {
      const response = await fetch(`${apiUrl}/financial-reports/liabilities/${liability.id}/payments`, { method: "POST", headers: { "Content-Type": "application/json", ...authHeaders() }, body: JSON.stringify({ amount: value, payment_method: method === "NONE" ? null : method }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.detail ?? "No fue posible registrar el pago.");
      setAmount("");
      setNotice(result.status === "PAID" ? "Obligación pagada por completo." : `Abono registrado. Queda un saldo de ${money(Number(result.pending_amount))}.`);
      await onChanged();
    } catch (requestError) { setError(userFacingError(requestError, "No fue posible registrar el pago.")); } finally { setSaving(false); }
  }

  async function undo(payment: LiabilityPayment) {
    const effect = payment.payment_method ? ` También se elimina su egreso de ${money(Number(payment.amount))} ${paymentMethodLabel(payment.payment_method)}.` : "";
    if (!window.confirm(`¿Deshacer este pago de ${money(Number(payment.amount))}? La obligación vuelve a quedar con saldo pendiente.${effect}`)) return;
    setError(""); setNotice(""); setSaving(true);
    try {
      const response = await fetch(`${apiUrl}/financial-reports/liabilities/${liability.id}/payments/${payment.id}`, { method: "DELETE", headers: authHeaders() });
      const result = await response.json();
      if (!response.ok) throw new Error(result.detail ?? "No fue posible deshacer el pago.");
      setNotice("Pago deshecho. La obligación volvió a pendientes.");
      await onChanged();
    } catch (requestError) { setError(userFacingError(requestError, "No fue posible deshacer el pago.")); } finally { setSaving(false); }
  }

  function submitAbono(event: FormEvent) { event.preventDefault(); void pay(Number(amount)); }

  return <div className="fixed inset-0 z-40 grid place-items-center bg-[var(--ink)]/50 p-4">
    <section role="dialog" aria-modal="true" aria-labelledby="liability-payment-title" className="flex max-h-[92vh] w-full max-w-xl flex-col border border-[var(--line)] bg-white shadow-2xl">
      <div className="flex items-start justify-between gap-4 border-b border-[var(--line)] p-5 sm:p-6">
        <div><p className="text-sm text-[var(--muted)]">{liabilityLabels[liability.kind]}{liability.due_date ? `, vence el ${dueDate(liability.due_date)}` : ""}</p><h2 id="liability-payment-title" className="mt-1 text-lg font-bold">{liability.description}</h2></div>
        <button type="button" onClick={onClose} aria-label="Cerrar" className="grid size-10 place-items-center"><X size={19} /></button>
      </div>

      <div className="overflow-y-auto p-5 sm:p-6">
        {error && <p role="alert" className="mb-4 border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {notice && <p role="status" className="mb-4 flex items-center gap-2 border border-emerald-200 bg-emerald-50 p-3 text-sm font-semibold text-emerald-800"><Check size={16} />{notice}</p>}

        <div className="screen p-5">
          <p className="screen-label text-sm">{isPending ? "Saldo pendiente" : "Pagada"}</p>
          <strong className="screen-amount mt-2 block text-4xl">{money(isPending ? pending : Number(liability.amount))}</strong>
          <p className="screen-label mt-2 text-xs">{isPending ? `Valor ${money(Number(liability.amount))}${Number(liability.paid_amount) > 0 ? `, abonado ${money(Number(liability.paid_amount))}` : ""}` : liability.paid_at ? `Pagada el ${dateTime(liability.paid_at)}` : "Sin saldo pendiente"}</p>
        </div>

        {isPending && <>
          <fieldset className="mt-5"><legend className="text-sm font-semibold">¿Cómo se paga?</legend><div className="mt-2 grid gap-2 sm:grid-cols-3">
            <button type="button" aria-pressed={method === "CASH"} onClick={() => setMethod("CASH")} className="choice"><Banknote size={16} />Efectivo</button>
            <button type="button" aria-pressed={method === "NEQUI"} onClick={() => setMethod("NEQUI")} className="choice"><Smartphone size={16} />Nequi</button>
            <button type="button" aria-pressed={method === "NONE"} onClick={() => setMethod("NONE")} className="choice"><NotebookPen size={16} />Ya en Egresos</button>
          </div><p className="mt-2 text-xs text-[var(--muted)]">{methodHelp[method]}</p></fieldset>

          <button type="button" disabled={saving} onClick={() => void pay(pending)} className="mt-4 flex min-h-14 w-full items-center justify-center gap-2 bg-[var(--blue-main)] px-5 text-base font-bold text-white transition hover:bg-[var(--blue-secondary)] disabled:opacity-60"><Check size={19} />{saving ? "Guardando..." : `Pagar todo (${money(pending)})`}</button>

          <form onSubmit={submitAbono} className="mt-4 border-t border-[var(--line)] pt-4">
            <label className="block text-sm font-semibold">Abonar una parte
              <div className="mt-2 flex gap-2"><input inputMode="numeric" type="number" min="1" max={pending} step="any" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="Valor del abono" className="min-h-12 w-full border border-[var(--line)] px-3 font-normal" /><button type="submit" disabled={saving || !amount} className="inline-flex min-h-12 shrink-0 items-center gap-2 border border-[var(--blue-main)] bg-white px-4 text-sm font-semibold text-[var(--blue-main)] disabled:opacity-50"><HandCoins size={16} />Abonar</button></div>
            </label>
          </form>
        </>}

        <h3 className="mt-6 text-sm font-semibold">Pagos registrados</h3>
        {liability.payments.length === 0 ? <p className="mt-2 text-sm text-[var(--muted)]">Todavía no hay pagos ni abonos.</p> : <ul className="mt-2 divide-y divide-[var(--line)] border border-[var(--line)]">
          {liability.payments.map((payment) => <li key={payment.id} className="flex items-center justify-between gap-3 p-3 text-sm">
            <div className="min-w-0"><strong className="tabular-nums">{money(Number(payment.amount))}</strong><p className="text-xs text-[var(--muted)]">{dateTime(payment.created_at)}, {paymentMethodLabel(payment.payment_method)}</p></div>
            {isAdmin && <button type="button" disabled={saving} onClick={() => void undo(payment)} className="inline-flex min-h-10 shrink-0 items-center gap-1.5 border border-[var(--line)] px-3 text-xs font-semibold text-[var(--muted)] hover:border-red-300 hover:text-red-700 disabled:opacity-50"><Undo2 size={14} />Deshacer</button>}
          </li>)}
        </ul>}
        {liability.payments.some((payment) => payment.payment_method === null) && <p className="mt-2 text-xs text-[var(--muted)]">Los pagos sin mover dinero se marcaron como pagados sin descontar de la caja: con el botón anterior de &quot;Marcar pagada&quot; o con la opción &quot;Ya en Egresos&quot;.</p>}
      </div>
    </section>
  </div>;
}
