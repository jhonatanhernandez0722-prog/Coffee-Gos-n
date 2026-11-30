"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight, Download, Package, Search, SearchX } from "lucide-react";
import { AdminPage } from "@/components/admin-page";
import { apiUrl, userFacingError } from "@/lib/api";
import { downloadExcel } from "@/lib/excel";

type Unit = "KG" | "ML" | "UNIT" | "PAQUETE";
type ExitType = "INTERNAL_USE" | "DAMAGE" | "MISSING";
type StockExit = { movement_type: ExitType; quantity: string; observation: string | null; user_name: string | null; created_at: string };
type ReportProduct = {
  product_id: number;
  name: string;
  image_url: string | null;
  unit: Unit;
  category_name: string;
  is_active: boolean;
  is_combo: boolean;
  initial_stock: string;
  purchased: string;
  adjusted: string;
  sold: string;
  sold_in_combos: string;
  internal_use: string;
  damaged: string;
  missing: string;
  final_stock: string;
  unrecorded_exits: string;
  is_estimated: boolean;
  other_exits: StockExit[];
};
type ReportGroup = { name: string; products: ReportProduct[] };
type StockReport = { start_date: string; end_date: string; groups: ReportGroup[] };
const unitLabels: Record<Unit, string> = { KG: "kg", ML: "ml", UNIT: "und", PAQUETE: "paq" };
const exitLabels: Record<ExitType, string> = { INTERNAL_USE: "Uso interno", DAMAGE: "Daño o pérdida", MISSING: "Desaparecido" };
const exitStyles: Record<ExitType, string> = {
  INTERNAL_USE: "border-sky-200 bg-sky-50 text-sky-800",
  DAMAGE: "border-red-200 bg-red-50 text-red-700",
  MISSING: "border-amber-200 bg-amber-50 text-amber-800",
};

const bogotaDate = (date: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" }).format(date);
const shiftDays = (isoDate: string, days: number) => {
  const date = new Date(`${isoDate}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};
const quantity = (value: string | number, unit: Unit) => {
  const parsed = Number(value);
  const whole = unit === "UNIT" || unit === "PAQUETE";
  return new Intl.NumberFormat("es-CO", { maximumFractionDigits: whole ? 0 : 3 }).format(parsed);
};
type MovementFilter = "all" | "sold" | "exits" | "purchased" | "still";
const movementFilters: { value: MovementFilter; label: string; empty: string }[] = [
  { value: "all", label: "Todos", empty: "" },
  { value: "sold", label: "Vendidos", empty: "No se vendió ningún producto de este apartado ese día." },
  { value: "exits", label: "Otras salidas", empty: "Ese día no salió ningún producto de este apartado por uso interno, daño o desaparición." },
  { value: "purchased", label: "Compras", empty: "Ese día no se compró ningún producto de este apartado." },
  { value: "still", label: "Sin movimiento", empty: "Todos los productos de este apartado tuvieron movimiento ese día." },
];
const matchesFilter = (product: ReportProduct, filter: MovementFilter) => {
  if (filter === "sold") return Number(product.sold) > 0;
  if (filter === "exits") return otherExitsTotal(product) > 0;
  if (filter === "purchased") return Number(product.purchased) > 0;
  if (filter === "still") return Number(product.sold) === 0 && Number(product.purchased) === 0 && Number(product.adjusted) === 0 && otherExitsTotal(product) === 0;
  return true;
};
function otherExitsTotal(product: ReportProduct) {
  return Number(product.internal_use) + Number(product.damaged) + Number(product.missing) + Number(product.unrecorded_exits);
}
const dateTimeLabel = (value: string) =>
  new Intl.DateTimeFormat("es-CO", { timeZone: "America/Bogota", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }).format(new Date(value));
const longDate = (isoDate: string) =>
  new Intl.DateTimeFormat("es-CO", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date(`${isoDate}T12:00:00Z`));

const imageUrl = (path?: string | null) => {
  if (!path?.trim()) return null;
  const trimmedPath = path.trim();
  if (/^https?:\/\//i.test(trimmedPath)) return trimmedPath;
  try {
    const baseUrl = apiUrl.replace("/api/v1", "");
    const candidate = trimmedPath.startsWith("/") ? `${baseUrl}${trimmedPath}` : `${baseUrl}/${trimmedPath}`;
    new URL(candidate);
    return candidate;
  } catch {
    return null;
  }
};

export default function InventoryPage() {
  const today = bogotaDate(new Date());
  const [day, setDay] = useState(today);
  const [result, setResult] = useState<{ key: string; report?: StockReport; error?: string } | null>(null);
  const [activeGroup, setActiveGroup] = useState("");
  const [search, setSearch] = useState("");
  const [movementFilter, setMovementFilter] = useState<MovementFilter>("all");

  useEffect(() => {
    if (!day) return;
    let cancelled = false;
    const token = sessionStorage.getItem("coffee_gosen_access_token");
    fetch(`${apiUrl}/inventory/report?start_date=${day}&end_date=${day}`, { headers: token ? { Authorization: `Bearer ${token}` } : undefined })
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(typeof body.detail === "string" ? body.detail : "No fue posible cargar el inventario.");
        return body as StockReport;
      })
      .then((report) => { if (!cancelled) setResult({ key: day, report }); })
      .catch((requestError: Error) => {
        if (!cancelled) setResult({ key: day, error: userFacingError(requestError, "No fue posible cargar el inventario. Revisa tu conexión e inténtalo de nuevo.") });
      });
    return () => { cancelled = true; };
  }, [day]);

  // Mientras llega el día nuevo se sigue mostrando el anterior, atenuado.
  const loading = Boolean(day) && result?.key !== day;
  const report = result?.report ?? null;
  const error = result?.key === day ? result.error ?? "" : "";

  const groups = useMemo(() => report?.groups ?? [], [report]);
  const currentGroup = groups.find((group) => group.name === activeGroup) ?? groups[0];
  const visibleProducts = (currentGroup?.products ?? []).filter((product) => matchesFilter(product, movementFilter) && product.name.toLowerCase().includes(search.trim().toLowerCase()));
  const filterCount = (filter: MovementFilter) => (currentGroup?.products ?? []).filter((product) => matchesFilter(product, filter)).length;

  function exportReport() {
    if (!report) return;
    downloadExcel(
      groups.flatMap((group) => group.products.filter((product) => matchesFilter(product, movementFilter)).map((product) => ({
        Apartado: group.name,
        Producto: product.name,
        Unidad: unitLabels[product.unit],
        "Inició el día con": Number(product.initial_stock),
        Compras: Number(product.purchased),
        "Ajustes a mano": Number(product.adjusted),
        Vendidos: Number(product.sold),
        "Vendidos en combos": Number(product.sold_in_combos),
        "Uso interno": Number(product.internal_use),
        "Daños o pérdidas": Number(product.damaged),
        Desaparecidos: Number(product.missing),
        "Salidas sin registrar": Number(product.unrecorded_exits),
        "Terminó el día con": Number(product.final_stock),
        "Motivos de otras salidas": product.other_exits
          .map((exit) => `${exitLabels[exit.movement_type]} ${quantity(exit.quantity, product.unit)}: ${exit.observation || "sin motivo"}`)
          .join(" | "),
        "Cifras aproximadas": product.is_estimated ? "Sí" : "No",
      }))),
      `inventario-${report.start_date}${movementFilter === "all" ? "" : `-${movementFilter}`}.xlsx`,
      "Inventario",
    );
  }

  return (
    <AdminPage title="Inventario" description="Con cuánto inició y terminó el día cada producto, cuánto se vendió y por qué salió lo demás.">
      <div className="border border-[var(--line)] bg-white p-4 sm:p-5">
        <div className="grid gap-3 lg:grid-cols-[auto_1.4fr_auto] lg:items-end">
          <div>
            <p className="text-sm font-semibold" id="inventory-day-label">Día</p>
            <div className="mt-2 flex flex-wrap items-center gap-2" role="group" aria-labelledby="inventory-day-label">
              <button type="button" onClick={() => setDay(shiftDays(day || today, -1))} aria-label="Día anterior" className="grid size-11 place-items-center border border-[var(--line)] bg-white text-[var(--muted)] hover:text-[var(--ink)]">
                <ChevronLeft size={18} />
              </button>
              <input type="date" value={day} max={today} onChange={(event) => setDay(event.target.value)} aria-label="Elegir día" className="min-h-11 border border-[var(--line)] px-3" />
              <button type="button" onClick={() => setDay(shiftDays(day || today, 1))} disabled={!day || day >= today} aria-label="Día siguiente" className="grid size-11 place-items-center border border-[var(--line)] bg-white text-[var(--muted)] hover:text-[var(--ink)] disabled:opacity-40">
                <ChevronRight size={18} />
              </button>
              {[{ label: "Hoy", value: today }, { label: "Ayer", value: shiftDays(today, -1) }].map((option) => (
                <button
                  key={option.label}
                  type="button"
                  onClick={() => setDay(option.value)}
                  aria-pressed={day === option.value}
                  className={`min-h-10 rounded-full border px-4 text-sm font-semibold transition-colors ${day === option.value ? "border-[var(--blue-main)] bg-[var(--blue-main)] text-white" : "border-[var(--line)] bg-white text-[var(--muted)] hover:text-[var(--ink)]"}`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
          <label className="block text-sm font-semibold">
            Buscar producto
            <span className="relative mt-2 block">
              <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
              <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Ej. tinto" className="min-h-11 w-full border border-[var(--line)] pl-9 pr-3 font-normal" />
            </span>
          </label>
          <button type="button" onClick={exportReport} disabled={!report || loading} className="inline-flex min-h-11 items-center justify-center gap-2 border border-[var(--line)] bg-white px-4 text-sm font-semibold text-[var(--blue-main)] disabled:opacity-50">
            <Download size={16} /> Descargar Excel
          </button>
        </div>
      </div>

      {report && (
        <p className="mt-6 text-sm text-[var(--muted)]">
          Inventario del {longDate(report.start_date)}{report.start_date === today ? " (hoy, va hasta este momento)" : ""}.
        </p>
      )}

      {error && <p role="alert" className="mt-6 border border-red-200 bg-red-50 p-5 text-sm text-red-700">{error}</p>}

      {groups.length > 0 && (
        <div className="mt-6 flex flex-wrap gap-2 border-b border-[var(--line)]" role="tablist" aria-label="Apartados">
          {groups.map((group) => {
            const selected = group.name === currentGroup?.name;
            return (
              <button
                key={group.name}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveGroup(group.name)}
                className={`min-h-11 border-b-2 px-4 text-sm font-semibold ${selected ? "border-[var(--blue-main)] text-[var(--blue-main)]" : "border-transparent text-[var(--muted)]"}`}
              >
                {group.name} <span className="font-normal">({group.products.filter((product) => matchesFilter(product, movementFilter)).length})</span>
              </button>
            );
          })}
        </div>
      )}

      {groups.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-2" role="group" aria-label="Filtrar por movimiento">
          <span className="mr-1 text-sm font-semibold text-[var(--muted)]">Mostrar</span>
          {movementFilters.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => setMovementFilter(option.value)}
              aria-pressed={movementFilter === option.value}
              className={`min-h-9 rounded-full border px-3.5 text-sm font-semibold transition-colors ${movementFilter === option.value ? "border-[var(--ink)] bg-[var(--ink)] text-white" : "border-[var(--line)] bg-white text-[var(--muted)] hover:text-[var(--ink)]"}`}
            >
              {option.label} <span className="font-normal opacity-80">{filterCount(option.value)}</span>
            </button>
          ))}
        </div>
      )}

      {loading && !report && <p className="mt-6 border border-[var(--line)] bg-white p-5 text-sm text-[var(--muted)]">Cargando inventario...</p>}

      {!loading && !error && report && visibleProducts.length === 0 && (
        <div className="mt-6 grid place-items-center gap-2 border border-dashed border-[var(--line)] bg-white p-10 text-center text-sm text-[var(--muted)]">
          <SearchX size={22} />
          {search.trim()
            ? `Ningún producto de ${currentGroup?.name ?? "este apartado"} coincide con “${search.trim()}”.`
            : movementFilter !== "all"
              ? movementFilters.find((option) => option.value === movementFilter)?.empty
              : "Todavía no hay productos. Créalos en Productos y aparecerán aquí."}
        </div>
      )}

      <div className={`mt-6 grid gap-4 2xl:grid-cols-2 ${loading ? "opacity-60" : ""}`}>
        {visibleProducts.map((product) => (
          <ProductStockCard key={product.product_id} product={product} showCategory={currentGroup?.name === "Cafetería"} />
        ))}
      </div>
    </AdminPage>
  );
}

function ProductStockCard({ product, showCategory }: { product: ReportProduct; showCategory: boolean }) {
  const photo = imageUrl(product.image_url);
  const others = otherExitsTotal(product);
  const adjusted = Number(product.adjusted);
  const inCombos = Number(product.sold_in_combos);
  const unrecorded = Number(product.unrecorded_exits);
  const unit = unitLabels[product.unit];

  return (
    <article className="border border-[var(--line)] bg-white p-5">
      <div className="flex items-center gap-3">
        {photo ? (
          <Image src={photo} alt={product.name} width={64} height={64} unoptimized className="size-16 shrink-0 rounded-2xl border border-[var(--line)] bg-[var(--canvas)] object-contain p-1" />
        ) : (
          <span className="grid size-16 shrink-0 place-items-center rounded-2xl bg-[var(--blue-light)]"><Package size={24} className="text-[var(--blue-main)]" /></span>
        )}
        <div className="min-w-0">
          <h3 className="truncate text-lg font-bold">{product.name}</h3>
          <p className="flex flex-wrap items-center gap-2 text-xs text-[var(--muted)]">
            {showCategory && <span>{product.category_name}</span>}
            <span>Medido en {unit}</span>
            {product.is_combo && <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 font-semibold text-amber-800">Combo</span>}
            {!product.is_active && <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 font-semibold text-slate-600">Deshabilitado</span>}
          </p>
        </div>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
        <div className="rounded-xl border border-[var(--line)] p-3">
          <dt className="text-xs text-[var(--muted)]">Inició el día con</dt>
          <dd className="mt-1 text-xl font-bold">{quantity(product.initial_stock, product.unit)}</dd>
        </div>
        <div className="rounded-xl bg-[var(--canvas)] p-3">
          <dt className="text-xs text-[var(--muted)]">Compras</dt>
          <dd className="mt-1 text-base font-semibold">{quantity(product.purchased, product.unit)}</dd>
        </div>
        <div className="rounded-xl bg-[var(--canvas)] p-3">
          <dt className="text-xs text-[var(--muted)]">Vendidos</dt>
          <dd className="mt-1 text-base font-semibold">{quantity(product.sold, product.unit)}</dd>
          {inCombos > 0 && <dd className="mt-0.5 text-xs text-[var(--muted)]">{quantity(inCombos, product.unit)} en combos</dd>}
        </div>
        <div className={`rounded-xl p-3 ${others > 0 ? "bg-amber-50" : "bg-[var(--canvas)]"}`}>
          <dt className="text-xs text-[var(--muted)]">Otras salidas</dt>
          <dd className={`mt-1 text-base font-semibold ${others > 0 ? "text-amber-800" : ""}`}>{quantity(others, product.unit)}</dd>
        </div>
        <div className="col-span-2 rounded-xl border-2 border-[var(--blue-main)] p-3 sm:col-span-1">
          <dt className="text-xs text-[var(--muted)]">Terminó el día con</dt>
          <dd className="mt-1 text-xl font-bold text-[var(--blue-main)]">{quantity(product.final_stock, product.unit)}</dd>
        </div>
      </dl>

      {adjusted !== 0 && (
        <p className="mt-3 text-xs text-[var(--muted)]">
          {adjusted > 0
            ? `Entraron ${quantity(adjusted, product.unit)} ${unit} más por un ajuste a mano (stock corregido o producto recién creado).`
            : `Salieron ${quantity(Math.abs(adjusted), product.unit)} ${unit} más por un ajuste a mano del stock.`}
        </p>
      )}
      {product.is_estimated && (
        <p className="mt-3 border border-amber-200 bg-amber-50 p-2.5 text-xs leading-5 text-amber-900">
          Cifras aproximadas: el stock de este producto se corrigió a mano antes de que el sistema guardara esas correcciones.
        </p>
      )}

      {(product.other_exits.length > 0 || unrecorded > 0) && (
        <div className="mt-4 border-t border-[var(--line)] pt-4">
          <h4 className="text-sm font-semibold">Por qué salieron las otras {quantity(others, product.unit)} {unit}</h4>
          <ul className="mt-3 space-y-2">
            {product.other_exits.map((exit, index) => (
              <li key={`${exit.created_at}-${index}`} className="flex flex-wrap items-start gap-x-3 gap-y-1 text-sm">
                <span className={`shrink-0 rounded-full border px-2 py-0.5 text-xs font-semibold ${exitStyles[exit.movement_type]}`}>{exitLabels[exit.movement_type]}</span>
                <strong className="shrink-0">{quantity(exit.quantity, product.unit)} {unit}</strong>
                <span className="min-w-0 flex-1">{exit.observation?.trim() || "Sin motivo escrito"}</span>
                <span className="w-full text-xs text-[var(--muted)] sm:w-auto">{dateTimeLabel(exit.created_at)}{exit.user_name ? `, ${exit.user_name}` : ""}</span>
              </li>
            ))}
            {unrecorded > 0 && (
              <li className="flex flex-wrap items-start gap-x-3 gap-y-1 text-sm">
                <span className="shrink-0 rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-semibold text-slate-700">Sin registrar</span>
                <strong className="shrink-0">{quantity(unrecorded, product.unit)} {unit}</strong>
                <span className="min-w-0 flex-1">El stock se bajó a mano sin dejar registro del motivo</span>
              </li>
            )}
          </ul>
        </div>
      )}
    </article>
  );
}
