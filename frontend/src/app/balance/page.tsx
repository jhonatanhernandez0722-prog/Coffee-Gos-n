"use client";

import { FormEvent, useEffect, useState } from "react";
import { CalendarDays, Download, HandCoins, Landmark, Pencil, ReceiptText, Trash2, Wallet, X } from "lucide-react";
import { AdminPage } from "@/components/admin-page";
import { Liability, LiabilityPaymentDialog, dateTime, dueDate as formatDueDate, liabilityLabels as labels, money, paymentMethodLabel } from "@/components/liability-payment";
import { apiUrl, userFacingError } from "@/lib/api";
import { downloadExcel } from "@/lib/excel";

function storedRole() { try { return (JSON.parse(sessionStorage.getItem("coffee_gosen_user") ?? "{}") as { role?: string }).role; } catch { return undefined; } }
type Balance = { month: string | null; damage_costs: number; cash: number; bank: number; receivables: number; inventory: number; total_assets: number; liabilities: Liability[]; total_liabilities: number; equity: number; income: number; costs: number; expenses: number; profit: number };

export default function BalancePage() {
  const [data, setData] = useState<Balance | null>(null);
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [kind, setKind] = useState<Liability["kind"]>("SUPPLIER");
  const [dueDate, setDueDate] = useState("");
  const [editing, setEditing] = useState<Liability | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [month, setMonth] = useState("");
  const [payingId, setPayingId] = useState<number | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  async function load() { const token = sessionStorage.getItem("coffee_gosen_access_token"); const headers = token ? { Authorization: `Bearer ${token}` } : undefined; const [balanceResponse, liabilitiesResponse] = await Promise.all([fetch(`${apiUrl}/financial-reports/balance${month ? `?month=${month}` : ""}`, { headers }), fetch(`${apiUrl}/financial-reports/liabilities`, { headers })]); const balance = await balanceResponse.json(); const liabilities = await liabilitiesResponse.json(); if (!balanceResponse.ok) throw new Error(balance.detail ?? "No fue posible cargar el balance."); if (!liabilitiesResponse.ok) throw new Error(liabilities.detail ?? "No fue posible cargar las obligaciones."); setData({ ...balance, liabilities }); setIsAdmin(storedRole() === "ADMIN"); }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { Promise.resolve().then(load).catch((requestError: Error) => setError(userFacingError(requestError, "No fue posible cargar el balance."))); }, [month]);
  const periodLabel = month ? new Date(`${month}-01T12:00:00`).toLocaleDateString("es-CO", { month: "long", year: "numeric" }) : "Todo el historial";
  function exportBalance() {
    if (!data) return;
    const rows = [
      { Sección: "Periodo", Concepto: periodLabel, Valor: "" },
      { Sección: "Activos", Concepto: "Efectivo en Caja", Valor: Number(data.cash) },
      { Sección: "Activos", Concepto: "Bancos / Nequi", Valor: Number(data.bank) },
      { Sección: "Activos", Concepto: "Cuentas por Cobrar", Valor: Number(data.receivables) },
      { Sección: "Activos", Concepto: "Inventarios valorizados", Valor: Number(data.inventory) },
      { Sección: "Activos", Concepto: "Total Activos", Valor: Number(data.total_assets) },
      { Sección: "Pasivos", Concepto: "Total Pasivos", Valor: Number(data.total_liabilities) },
      { Sección: "Patrimonio", Concepto: "Patrimonio (Activos - Pasivos)", Valor: Number(data.equity) },
      { Sección: "Resultado", Concepto: "Ingresos", Valor: Number(data.income) },
      { Sección: "Resultado", Concepto: "Costos", Valor: Number(data.costs) },
      { Sección: "Resultado", Concepto: "Pérdidas por daño (incluidas en costos)", Valor: Number(data.damage_costs) },
      { Sección: "Resultado", Concepto: "Gastos", Valor: Number(data.expenses) },
      { Sección: "Resultado", Concepto: "Utilidad", Valor: Number(data.profit) },
      ...data.liabilities.map((item) => ({ Sección: `Obligación (${item.status === "PENDING" ? "Pendiente" : "Pagada"})`, Concepto: `${labels[item.kind]}: ${item.description}${item.due_date ? `, vence ${item.due_date}` : ""}${Number(item.paid_amount) > 0 ? `, abonado ${money(Number(item.paid_amount))} de ${money(Number(item.amount))}` : ""}`, Valor: Number(item.status === "PENDING" ? item.pending_amount : item.amount) })),
    ];
    downloadExcel(rows, `balance-${month || "historico"}.xlsx`, "Balance");
  }
  function reset() { setEditing(null); setDescription(""); setAmount(""); setKind("SUPPLIER"); setDueDate(""); }
  function edit(item: Liability) { setEditing(item); setDescription(item.description); setAmount(String(item.amount)); setKind(item.kind); setDueDate(item.due_date ?? ""); }
  async function save(event: FormEvent) { event.preventDefault(); setError(""); setSaving(true); try { const token = sessionStorage.getItem("coffee_gosen_access_token"); const response = await fetch(editing ? `${apiUrl}/financial-reports/liabilities/${editing.id}` : `${apiUrl}/financial-reports/liabilities`, { method: editing ? "PATCH" : "POST", headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify({ kind, description: description.trim(), amount: Number(amount), due_date: dueDate || null }) }); const result = await response.json(); if (!response.ok) throw new Error(result.detail ?? "No fue posible guardar la obligación."); reset(); await load(); } catch (requestError) { setError(userFacingError(requestError, "No fue posible guardar la obligación.")); } finally { setSaving(false); } }
  async function remove(item: Liability) { if (!window.confirm(`¿Eliminar la obligación "${item.description}"?${item.payments.some((payment) => payment.payment_method) ? " Los pagos que ya salieron de la caja se conservan en Egresos." : ""}`)) return; const token = sessionStorage.getItem("coffee_gosen_access_token"); const response = await fetch(`${apiUrl}/financial-reports/liabilities/${item.id}`, { method: "DELETE", headers: token ? { Authorization: `Bearer ${token}` } : undefined }); if (!response.ok) { const result = await response.json(); setError(result.detail ?? "No fue posible eliminar la obligación."); return; } await load(); }
  const pendingLiabilities = data?.liabilities.filter((item) => item.status === "PENDING") ?? [];
  const paidLiabilities = data?.liabilities.filter((item) => item.status === "PAID") ?? [];
  const pendingTotal = pendingLiabilities.reduce((sum, item) => sum + Number(item.pending_amount), 0);
  const paying = data?.liabilities.find((item) => item.id === payingId) ?? null;
  return <AdminPage title="Balance General" description="Consulta activos, pasivos, patrimonio y utilidad con la información financiera existente.">
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border border-[var(--line)] bg-white p-5">
      <div className="flex flex-wrap items-end gap-3">
        <label className="text-sm font-semibold">Mes<input type="month" value={month} onChange={(event) => { setError(""); setMonth(event.target.value); }} className="mt-2 block min-h-11 border border-[var(--line)] px-3 font-normal" /></label>
        {month && <button type="button" onClick={() => { setError(""); setMonth(""); }} className="choice">Ver todo el historial</button>}
        <p className="flex min-h-11 items-center gap-2 text-sm text-[var(--muted)]"><CalendarDays size={16} className="text-[var(--blue-main)]" /><span className="inline-block first-letter:uppercase">{periodLabel}</span></p>
      </div>
      <button type="button" onClick={exportBalance} disabled={!data} className="inline-flex min-h-11 items-center gap-2 bg-[var(--blue-main)] px-4 text-sm font-semibold text-white disabled:opacity-50"><Download size={16} /> Descargar Excel</button>
    </div>
    {month && <p className="mb-6 text-xs text-[var(--muted)]">Activos, pasivos y patrimonio se calculan al cierre del mes; ingresos, costos, gastos y utilidad corresponden solo a ese mes.</p>}
    {error && <p role="alert" className="mb-5 border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</p>}
    {data && <><section className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <article className="screen p-6"><p className="screen-label text-sm">Patrimonio</p><strong className="screen-amount mt-4 block text-3xl">{money(Number(data.equity))}</strong><p className="screen-label mt-2 text-xs">Activos − Pasivos</p></article>
      <article className="border border-[var(--line)] bg-white p-6"><p className="text-sm text-[var(--muted)]">Utilidad</p><strong className={`screen-amount mt-4 block text-3xl ${Number(data.profit) < 0 ? "text-red-700" : "text-emerald-700"}`}>{money(Number(data.profit))}</strong><p className="mt-2 text-xs text-[var(--muted)]">Ingresos − Costos − Gastos</p></article>
      <article className="border border-[var(--line)] bg-white p-6"><p className="text-sm text-[var(--muted)]">Total activos</p><strong className="screen-amount mt-4 block text-3xl">{money(Number(data.total_assets))}</strong><p className="mt-2 text-xs text-[var(--muted)]">Caja, bancos, cartera e inventario</p></article>
      <article className="border border-[var(--line)] bg-white p-6"><p className="text-sm text-[var(--muted)]">Total pasivos</p><strong className="screen-amount mt-4 block text-3xl text-amber-700">{money(Number(data.total_liabilities))}</strong><p className="mt-2 text-xs text-[var(--muted)]">Obligaciones pendientes</p></article>
    </section><section className="grid gap-6 lg:grid-cols-2"><div className="border border-[var(--line)] bg-white p-6"><div className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-xl bg-[var(--blue-light)] text-[var(--blue-main)]"><Wallet size={19} /></span><h2 className="text-lg font-bold">Activos</h2></div><dl className="mt-5 space-y-3 text-sm"><div className="flex justify-between"><dt>Efectivo en Caja</dt><dd>{money(Number(data.cash))}</dd></div><div className="flex justify-between"><dt>Bancos / Nequi</dt><dd>{money(Number(data.bank))}</dd></div><div className="flex justify-between"><dt>Cuentas por Cobrar</dt><dd>{money(Number(data.receivables))}</dd></div><div className="flex justify-between"><dt>Inventarios valorizados</dt><dd>{money(Number(data.inventory))}</dd></div><div className="flex justify-between border-t border-[var(--line)] pt-3 text-base font-bold"><dt>Total Activos</dt><dd>{money(Number(data.total_assets))}</dd></div></dl></div><div className="border border-[var(--line)] bg-white p-6"><div className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-xl bg-[var(--blue-light)] text-[var(--blue-main)]"><Landmark size={19} /></span><h2 className="text-lg font-bold">Patrimonio y utilidad</h2></div><dl className="mt-5 space-y-3 text-sm"><div className="flex justify-between"><dt>Total Pasivos</dt><dd>{money(Number(data.total_liabilities))}</dd></div><div className="flex justify-between border-t border-[var(--line)] pt-3 font-semibold"><dt>Patrimonio (Activos - Pasivos)</dt><dd>{money(Number(data.equity))}</dd></div><div className="mt-5 flex justify-between border-t border-[var(--line)] pt-3"><dt>Ingresos</dt><dd>{money(Number(data.income))}</dd></div><div className="flex justify-between"><dt>Costos</dt><dd>{money(Number(data.costs))}</dd></div>{Number(data.damage_costs) > 0 && <div className="-mt-2 flex justify-between pl-3 text-xs text-[var(--muted)]"><dt>Incluye pérdidas por daño</dt><dd>{money(Number(data.damage_costs))}</dd></div>}<div className="flex justify-between"><dt>Gastos</dt><dd>{money(Number(data.expenses))}</dd></div><div className="flex justify-between border-t border-[var(--line)] pt-3 text-base font-bold"><dt>Utilidad</dt><dd className={Number(data.profit) < 0 ? "text-red-700" : "text-emerald-700"}>{money(Number(data.profit))}</dd></div></dl></div></section><section className="mt-6 border border-[var(--line)] bg-white p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div><h2 className="font-semibold">Pasivos pendientes</h2><p className="mt-1 text-sm text-[var(--muted)]">Lo que se debe a proveedores, servicios y aportes. Usa &quot;Pagar o abonar&quot; para registrar el pago completo o una parte.</p></div>
        {pendingLiabilities.length > 0 && <p className="text-right text-sm text-[var(--muted)]">Saldo por pagar<strong className="block text-xl text-amber-700">{money(pendingTotal)}</strong></p>}
      </div>
      <div className="mt-5 grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="min-w-0">
          {pendingLiabilities.length === 0 ? <p className="border border-dashed border-[var(--line)] p-6 text-center text-sm text-[var(--muted)]">No hay obligaciones pendientes. Agrega una con el formulario.</p> : <ul className="divide-y divide-[var(--line)] border border-[var(--line)]">
            {pendingLiabilities.map((item) => <li key={item.id} className="grid gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-center sm:gap-4">
              <div className="min-w-0">
                <p className="text-xs text-[var(--muted)]">{labels[item.kind]}{item.due_date ? `, vence el ${formatDueDate(item.due_date)}` : ""}</p>
                <strong className="block break-words">{item.description}</strong>
              </div>
              <div className="sm:text-right">
                <strong className="block tabular-nums text-amber-700">{money(Number(item.pending_amount))}</strong>
                <p className="text-xs text-[var(--muted)]">{Number(item.paid_amount) > 0 ? `abonado ${money(Number(item.paid_amount))}` : "sin abonos"}</p>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => setPayingId(item.id)} className="inline-flex min-h-10 items-center gap-2 bg-[var(--blue-main)] px-4 text-sm font-semibold text-white"><HandCoins size={16} />Pagar o abonar</button>
                <button title="Editar" aria-label={`Editar ${item.description}`} type="button" onClick={() => edit(item)} className="grid size-10 place-items-center border border-[var(--line)] text-[var(--blue-main)]"><Pencil size={15} /></button>
                <button title="Eliminar" aria-label={`Eliminar ${item.description}`} type="button" onClick={() => void remove(item)} className="grid size-10 place-items-center border border-red-200 text-red-700"><Trash2 size={15} /></button>
              </div>
            </li>)}
          </ul>}

          {paidLiabilities.length > 0 && <details className="mt-5 border border-[var(--line)]">
            <summary className="flex min-h-12 cursor-pointer items-center gap-2 px-4 text-sm font-semibold"><ReceiptText size={16} className="text-emerald-700" />Pagadas ({paidLiabilities.length})<span className="font-normal text-[var(--muted)]">no suman en el total de pasivos</span></summary>
            <ul className="divide-y divide-[var(--line)] border-t border-[var(--line)]">
              {paidLiabilities.map((item) => {
                const methods = Array.from(new Set(item.payments.map((payment) => paymentMethodLabel(payment.payment_method))));
                return <li key={item.id} className="grid gap-2 p-4 text-sm sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-center sm:gap-4">
                  <div className="min-w-0"><strong className="block truncate">{item.description}</strong><p className="text-xs text-[var(--muted)]">{labels[item.kind]}{item.paid_at ? `, pagada el ${dateTime(item.paid_at)}` : ""}{methods.length > 0 ? `, ${methods.join(" y ")}` : ""}</p></div>
                  <strong className="tabular-nums">{money(Number(item.amount))}</strong>
                  <button type="button" onClick={() => setPayingId(item.id)} className="inline-flex min-h-10 items-center justify-center gap-2 border border-[var(--line)] px-3 text-xs font-semibold text-[var(--blue-main)]">Ver pagos</button>
                </li>;
              })}
            </ul>
          </details>}
        </div>
        <form onSubmit={save} className="border border-[var(--line)] bg-[var(--canvas)] p-4"><div className="flex items-center justify-between"><h3 className="font-semibold">{editing ? "Editar obligación" : "Nueva obligación"}</h3>{editing && <button type="button" onClick={reset} aria-label="Cancelar edición"><X size={17} /></button>}</div><label className="mt-4 block text-sm font-semibold">Tipo<select value={kind} onChange={(event) => setKind(event.target.value as Liability["kind"])} className="mt-2 min-h-11 w-full border border-[var(--line)] bg-white px-3 font-normal"><option value="SUPPLIER">Proveedor</option><option value="SERVICE">Servicio</option><option value="CHURCH_CONTRIBUTION">Donativo / Aporte Iglesia</option></select></label><label className="mt-4 block text-sm font-semibold">Descripción<input required minLength={2} value={description} onChange={(event) => setDescription(event.target.value)} className="mt-2 min-h-11 w-full border border-[var(--line)] px-3 font-normal" /></label><label className="mt-4 block text-sm font-semibold">Valor<input required min="0.01" step="0.01" type="number" value={amount} onChange={(event) => setAmount(event.target.value)} className="mt-2 min-h-11 w-full border border-[var(--line)] px-3 font-normal" /></label><label className="mt-4 block text-sm font-semibold">Vencimiento<input type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} className="mt-2 min-h-11 w-full border border-[var(--line)] px-3 font-normal" /></label><button disabled={saving} className="mt-5 min-h-11 w-full bg-[var(--blue-main)] text-sm font-semibold text-white disabled:opacity-60">{saving ? "Guardando..." : editing ? "Guardar cambios" : "Agregar obligación"}</button></form>
      </div>
    </section></>}
    {paying && <LiabilityPaymentDialog liability={paying} isAdmin={isAdmin} onClose={() => setPayingId(null)} onChanged={load} />}
  </AdminPage>;
}
