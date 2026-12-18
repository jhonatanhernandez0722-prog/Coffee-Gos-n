import Link from "next/link";
import { ArrowUpRight, BarChart3, PackageCheck, ShieldCheck } from "lucide-react";
import { FlavorHero } from "@/components/flavor-hero";

const facts = [
  { icon: BarChart3, value: "En un vistazo", label: "Ventas, ingresos y alertas del día" },
  { icon: PackageCheck, value: "Stock claro", label: "Cada movimiento queda trazado" },
  { icon: ShieldCheck, value: "Sin sorpresas", label: "Créditos y egresos bajo control" },
];

const modules = ["Comanda", "Productos", "Inventario", "Clientes", "Créditos", "Movimientos", "Egresos", "Donaciones", "QR de pago", "Métricas", "Arqueo de caja", "Balance general"];

export default function Home() {
  return (
    <main>
      <FlavorHero />
      <div className="landing relative overflow-hidden">
        <div aria-hidden="true" className="landing-grid pointer-events-none absolute inset-0" />

        <div id="modulos" className="ticker relative z-10 overflow-hidden border-y border-[rgba(233,184,114,0.2)] bg-[rgba(0,0,0,0.25)] py-5" aria-label="Módulos del sistema">
          <div className="ticker-track">
            {[...modules, ...modules].map((module, index) => (
              <span key={`${module}-${index}`} aria-hidden={index >= modules.length} className="flex items-center gap-3 font-heading text-2xl font-semibold tracking-tight text-[rgba(255,246,234,0.78)]">
                <span className="size-1.5 rounded-full bg-[var(--crema)]" />{module}
              </span>
            ))}
          </div>
        </div>

        <section id="vision" className="relative z-10 mx-auto max-w-7xl px-6 py-20 lg:px-10 lg:py-28">
          <h2 className="max-w-2xl font-heading text-4xl font-bold leading-tight tracking-tight sm:text-5xl">Todo lo que pasa en la barra, claro y a tiempo.</h2>
          <div className="mt-12 grid gap-4 lg:grid-cols-3">
            {facts.map(({ icon: Icon, value, label }) => (
              <div key={value} className="group rounded-3xl border border-[rgba(233,184,114,0.18)] bg-[linear-gradient(160deg,rgba(255,246,234,0.07),rgba(255,246,234,0.015))] p-8 transition hover:border-[rgba(233,184,114,0.5)]">
                <span className="grid size-12 place-items-center rounded-2xl bg-[rgba(233,184,114,0.12)] text-[var(--crema)] transition group-hover:bg-[var(--crema)] group-hover:text-[var(--roast)]"><Icon size={22} /></span>
                <p className="mt-8 font-heading text-2xl font-semibold tracking-tight text-[var(--foam)]">{value}</p>
                <p className="mt-2 max-w-xs leading-7 text-[#ecd6bd]">{label}</p>
              </div>
            ))}
          </div>
        </section>

        <footer className="relative z-10 border-t border-[rgba(233,184,114,0.15)]">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-8 text-sm text-[#cfb49a] lg:px-10">
            <span>Coffee Gosen</span>
            <Link href="/login" className="inline-flex min-h-11 items-center gap-2 font-semibold text-[var(--crema)] hover:text-[var(--foam)]">Entrar al sistema <ArrowUpRight size={15} /></Link>
          </div>
        </footer>
      </div>
    </main>
  );
}
