"use client";

import Image from "next/image";
import Link from "next/link";
import { Oswald } from "next/font/google";
import { CSSProperties, PointerEvent, useCallback, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Coffee, CupSoda, Croissant, Pause, Play, Thermometer } from "lucide-react";

// Solo para la palabra gigante del fondo: condensada y fina.
const condensed = Oswald({ subsets: ["latin"], weight: "200", variable: "--font-condensed", display: "swap" });

type Combo = {
  id: string;
  name: string;
  description: string;
  background: string;
  details: Record<(typeof traits)[number]["key"], string>;
};

const traits = [
  { key: "drink", label: "Bebida", icon: CupSoda },
  { key: "side", label: "Acompañante", icon: Croissant },
  { key: "temperature", label: "Temperatura", icon: Thermometer },
] as const;

const dedito = "un dedito de queso recién horneado";
const empanada = "una empanada de carne recién horneada";

// En el carrusel, el combo de la derecha es el siguiente y el de la izquierda el anterior.
// Van intercalados: dos vecinos nunca repiten bebida ni acompañante, tampoco del último al primero.
const combos: Combo[] = [
  {
    id: "cafe-dedito",
    name: "Combo café y dedito",
    description: `Café negro y caliente con ${dedito}.`,
    background: "#8b5a36",
    details: { drink: "Café", side: "Dedito", temperature: "Caliente" },
  },
  {
    id: "gaseosa-empanada",
    name: "Combo gaseosa y empanada",
    description: `Coca-Cola de 250 ml bien fría con ${empanada}.`,
    background: "#b51d26",
    details: { drink: "Gaseosa", side: "Empanada", temperature: "Fría" },
  },
  {
    id: "chicha-dedito",
    name: "Combo chicha y dedito",
    description: `Chicha de arroz de Los Jugos de Omaida (300 ml) con ${dedito}.`,
    background: "#b5741c",
    details: { drink: "Chicha", side: "Dedito", temperature: "Fría" },
  },
  {
    id: "cafe-empanada",
    name: "Combo café y empanada",
    description: `Café negro y caliente con ${empanada}.`,
    background: "#6e4329",
    details: { drink: "Café", side: "Empanada", temperature: "Caliente" },
  },
  {
    id: "gaseosa-dedito",
    name: "Combo gaseosa y dedito",
    description: `Coca-Cola de 250 ml bien fría con ${dedito}.`,
    background: "#d7262e",
    details: { drink: "Gaseosa", side: "Dedito", temperature: "Fría" },
  },
  {
    id: "chicha-empanada",
    name: "Combo chicha y empanada",
    description: `Chicha de arroz de Los Jugos de Omaida (300 ml) con ${empanada}.`,
    background: "#956017",
    details: { drink: "Chicha", side: "Empanada", temperature: "Fría" },
  },
];

const beanFiles = {
  1: { width: 217, height: 260 },
  2: { width: 260, height: 260 },
  3: { width: 260, height: 148 },
  4: { width: 260, height: 253 },
} as const;
type BeanFile = keyof typeof beanFiles;

// Granos grandes junto al vaso del centro. Medidas en % del marco de ese combo (ancho y alto).
const frontBeans: { file: BeanFile; left: number; top: number; width: number; turn: number }[] = [
  { file: 2, left: -9, top: 15, width: 17, turn: -14 },
  { file: 3, left: 97, top: 26, width: 14, turn: -16 },
];

// Granos pequeños y desenfocados del fondo. Medidas en % de la zona de los vasos.
const farBeans: { file: BeanFile; left: number; top: number; size: number; blur: number; turn: number }[] = [
  { file: 4, left: 17, top: 33, size: 2, blur: 2, turn: 30 },
  { file: 1, left: 57, top: 9, size: 1.5, blur: 1.5, turn: 64 },
  { file: 2, left: 81, top: 23, size: 2.1, blur: 2.5, turn: -40 },
];

/** Con cada combo los granos se reacomodan: un desplazamiento y un giro distintos, siempre iguales para ese combo. */
function beanMove(comboIndex: number, beanIndex: number, turn: number, reach: number) {
  const dx = Math.round(Math.sin(comboIndex * 1.7 + beanIndex * 2.1) * reach);
  const dy = Math.round(Math.cos(comboIndex * 2.3 + beanIndex * 1.3) * reach * 0.7);
  return `translate(-50%, -50%) translate(${dx}px, ${dy}px) rotate(${turn + comboIndex * 38}deg)`;
}

const AUTO_ADVANCE_MS = 6500;

export function FlavorHero() {
  const [active, setActive] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [stopped, setStopped] = useState(false);
  const swipeStart = useRef<number | null>(null);
  const combo = combos[active];
  const count = combos.length;
  const paused = stopped || hovered || focused;

  const go = useCallback((step: number) => setActive((current) => (current + step + count) % count), [count]);

  function onPointerDown(event: PointerEvent) {
    if (event.pointerType !== "mouse") swipeStart.current = event.clientX;
  }
  function onPointerUp(event: PointerEvent) {
    if (swipeStart.current === null) return;
    const distance = event.clientX - swipeStart.current;
    swipeStart.current = null;
    if (Math.abs(distance) > 40) go(distance < 0 ? 1 : -1);
  }

  return <section
    id="combos"
    className={`frappe-hero ${condensed.variable}`}
    style={{ "--hero-bg": combo.background } as CSSProperties}
    aria-roledescription="carrusel"
    aria-label="Combos de Coffee Gosen"
    onFocus={() => setFocused(true)}
    onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocused(false); }}
    onKeyDown={(event) => {
      if (event.key === "ArrowRight") go(1);
      if (event.key === "ArrowLeft") go(-1);
    }}
  >
    <nav className="frappe-nav">
      <Link href="/" className="flex min-h-11 items-center gap-3 whitespace-nowrap font-heading text-lg font-bold tracking-tight">
        <span className="relative size-10 shrink-0 overflow-hidden rounded-full ring-2 ring-white/40">
          <Image src="/Coffe.png" alt="" fill sizes="40px" className="scale-[1.35] object-cover" loading="eager" />
        </span>
        <span>Coffee Gosen</span>
      </Link>
      <ul className="flex items-center">
        <li className="hidden sm:block"><Link href="/" aria-current="page" className="frappe-link">Inicio</Link></li>
        <li className="hidden sm:block"><a href="#vision" className="frappe-link">El sistema</a></li>
        <li className="hidden sm:block"><a href="#modulos" className="frappe-link">Módulos</a></li>
        <li><Link href="/login" className="frappe-link">Entrar</Link></li>
      </ul>
    </nav>

    <h1 className="sr-only">Coffee Gosen, un lugar de provisión, fe y sabor</h1>

    <div className="frappe-stage" onPointerDown={onPointerDown} onPointerUp={onPointerUp} onPointerCancel={() => { swipeStart.current = null; }}>
      {farBeans.map((bean, index) => <Image
        key={index}
        aria-hidden="true"
        src={`/granos/grano-${bean.file}.webp`}
        alt=""
        {...beanFiles[bean.file]}
        draggable={false}
        className="frappe-far-bean"
        style={{ left: `${bean.left}%`, top: `${bean.top}%`, width: `max(14px, ${bean.size}vw)`, filter: `blur(${bean.blur}px)`, transform: beanMove(active, index + 3, bean.turn, 18), animationDelay: `${index * -2.1}s` }}
      />)}

      <div className="frappe-frame">
        <span aria-hidden="true" className="frappe-word">Coffee</span>

        {combos.map((item, index) => {
          let offset = (index - active + count) % count;
          if (offset > count / 2) offset -= count;
          const distance = Math.abs(offset);
          return <button
            key={item.id}
            type="button"
            tabIndex={-1}
            aria-hidden="true"
            className="frappe-cup"
            data-position={distance === 0 ? "center" : distance === 1 ? "side" : "hidden"}
            style={{ "--offset": offset, "--distance": distance, zIndex: 10 - distance } as CSSProperties}
            onClick={() => { if (offset !== 0) go(offset); }}
          >
            <span className="frappe-cup-float">
              <Image
                src={`/combos/${item.id}.webp`}
                alt=""
                width={760}
                height={960}
                sizes="(max-width: 639px) 85vw, (max-width: 1023px) 60vw, 36vw"
                draggable={false}
                className="frappe-cup-img"
                loading={index === 0 ? "eager" : "lazy"}
                fetchPriority={index === 0 ? "high" : "auto"}
              />
            </span>
          </button>;
        })}

        {frontBeans.map((bean, index) => <span key={index} aria-hidden="true" className="frappe-front-bean" style={{ left: `${bean.left}%`, top: `${bean.top}%`, width: `${bean.width}%`, animationDelay: `${index * -3.2}s` }}>
          <Image src={`/granos/grano-${bean.file}.webp`} alt="" {...beanFiles[bean.file]} draggable={false} className="frappe-front-bean-img" style={{ transform: beanMove(active, index, bean.turn, 10) }} />
        </span>)}
      </div>

      <button type="button" onClick={() => setStopped((value) => !value)} aria-label={stopped ? "Reanudar el cambio automático de combo" : "Pausar el cambio automático de combo"} className="frappe-pause">
        {stopped ? <Play size={15} /> : <Pause size={15} />}
      </button>
    </div>

    <div className="frappe-panel" onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}>
      <div className="frappe-panel-inner">
        <div key={combo.id} className="frappe-copy min-w-0" aria-live={paused ? "polite" : "off"}>
          <h2 className="font-heading text-xl font-semibold tracking-tight sm:text-[1.4rem]">{combo.name}</h2>
          <p className="mt-2 min-h-12 max-w-[27rem] text-sm leading-6 text-[var(--panel-muted)]">{combo.description}</p>
        </div>

        <div className="flex items-center justify-center gap-4 sm:gap-6">
          <button type="button" onClick={() => go(-1)} aria-label="Combo anterior" className="frappe-arrow"><ArrowLeft size={16} /></button>
          <Link href="/login" className="frappe-order">Entrar al sistema</Link>
          <button type="button" onClick={() => go(1)} aria-label="Combo siguiente" className="frappe-arrow">
            <ArrowRight size={16} />
            <svg aria-hidden="true" viewBox="0 0 44 44" className="frappe-ring">
              <circle key={active} cx="22" cy="22" r="21.25" pathLength={100} data-paused={paused} style={{ animationDuration: `${AUTO_ADVANCE_MS}ms` }} onAnimationEnd={() => go(1)} />
            </svg>
          </button>
        </div>

        <dl className="frappe-stats">
          {traits.map(({ key, label, icon }) => {
            const Icon = key === "drink" && combo.details.drink === "Café" ? Coffee : icon;
            return <div key={key} className="frappe-stat">
            <Icon size={14} aria-hidden="true" className="mt-0.5 hidden shrink-0 sm:block text-[var(--panel-muted)]" />
            <div className="flex min-w-0 flex-col-reverse">
              <dt className="text-xs leading-4 text-[var(--panel-muted)]">{label}</dt>
              <dd className="text-[0.95rem] font-bold leading-5">{combo.details[key]}</dd>
            </div>
          </div>;
          })}
        </dl>
      </div>
    </div>
  </section>;
}
