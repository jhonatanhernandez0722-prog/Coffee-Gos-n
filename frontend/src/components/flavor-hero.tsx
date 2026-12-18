"use client";

import Image from "next/image";
import Link from "next/link";
import { CSSProperties, PointerEvent, useCallback, useState } from "react";
import { ArrowLeft, ArrowRight, ArrowUpRight, Pause, Play } from "lucide-react";
import { CoffeeBean, CupColors, Garnish, LatteArt, LatteCup, LatteCupDefs } from "@/components/latte-cup";

type Flavor = {
  id: string;
  name: string;
  word: string;
  description: string;
  background: string;
  ink: string;
  cup: CupColors;
  art: LatteArt;
  garnish: Garnish;
  profile: { label: string; value: number }[];
};

const flavors: Flavor[] = [
  {
    id: "capuchino",
    name: "Capuchino",
    word: "Capuchino",
    description: "Espresso doble con leche texturizada y una capa gruesa de espuma.",
    background: "#7a4128",
    ink: "#fff6ea",
    cup: { light: "#c99058", mid: "#9a5a2c", dark: "#4a2412", foam: "#fbf1e2", accent: "#4a2412" },
    art: "heart",
    garnish: "beans",
    profile: [{ label: "Intensidad", value: 4 }, { label: "Dulzor", value: 1 }, { label: "Cremosidad", value: 4 }],
  },
  {
    id: "vainilla",
    name: "Latte de vainilla",
    word: "Vainilla",
    description: "Espresso suave con leche cremosa y vainilla. Dulce, sin tapar el café.",
    background: "#eedfbf",
    ink: "#3a2416",
    cup: { light: "#dcae78", mid: "#b07a45", dark: "#5b331a", foam: "#fffaf0", accent: "#5b331a" },
    art: "rosetta",
    garnish: "vanilla",
    profile: [{ label: "Intensidad", value: 2 }, { label: "Dulzor", value: 4 }, { label: "Cremosidad", value: 5 }],
  },
  {
    id: "mocaccino",
    name: "Mocaccino",
    word: "Mocaccino",
    description: "Espresso, chocolate amargo y leche, con cacao espolvoreado encima.",
    background: "#2e1a13",
    ink: "#f6e6d3",
    cup: { light: "#94593a", mid: "#62341d", dark: "#2a140a", foam: "#f3e3cf", accent: "#3b1a0c" },
    art: "cocoa",
    garnish: "chocolate",
    profile: [{ label: "Intensidad", value: 4 }, { label: "Dulzor", value: 3 }, { label: "Cremosidad", value: 3 }],
  },
  {
    id: "caramelo",
    name: "Caramelo macchiato",
    word: "Caramelo",
    description: "Leche con vainilla, un shot de espresso encima y caramelo en enrejado.",
    background: "#ad5f17",
    ink: "#fff6ea",
    cup: { light: "#dba066", mid: "#a8662e", dark: "#55290f", foam: "#fff6e8", accent: "#b8691f" },
    art: "lattice",
    garnish: "caramel",
    profile: [{ label: "Intensidad", value: 3 }, { label: "Dulzor", value: 5 }, { label: "Cremosidad", value: 4 }],
  },
  {
    id: "canela",
    name: "Latte de canela",
    word: "Canela",
    description: "Espresso y leche espumada, con canela molida sobre la espuma.",
    background: "#8e2f1f",
    ink: "#fff3ea",
    cup: { light: "#cb8c58", mid: "#9c5a2f", dark: "#4b2312", foam: "#fdf3e6", accent: "#7a3414" },
    art: "tulip",
    garnish: "cinnamon",
    profile: [{ label: "Intensidad", value: 3 }, { label: "Dulzor", value: 2 }, { label: "Cremosidad", value: 4 }],
  },
];

// Granos sueltos del fondo: posición base, tamaño y desenfoque (los más borrosos se sienten más cerca).
const beans = [
  { left: 5, top: 34, size: 46, blur: 0 },
  { left: 14, top: 76, size: 54, blur: 3 },
  { left: 31, top: 62, size: 22, blur: 1.5 },
  { left: 76, top: 8, size: 30, blur: 0 },
  { left: 92, top: 40, size: 56, blur: 1 },
  { left: 85, top: 80, size: 60, blur: 3.5 },
  { left: 66, top: 66, size: 20, blur: 1.5 },
];

/** Con cada sabor los granos se reacomodan: un desplazamiento y un giro distintos, siempre iguales para ese sabor. */
function beanPose(flavorIndex: number, beanIndex: number): CSSProperties {
  const dx = Math.round(Math.sin(flavorIndex * 1.7 + beanIndex * 2.1) * 46);
  const dy = Math.round(Math.cos(flavorIndex * 2.3 + beanIndex * 1.3) * 34);
  const turn = (flavorIndex * 67 + beanIndex * 41) % 360;
  return { transform: `translate(${dx}px, ${dy}px) rotate(${turn}deg)` };
}

const AUTO_ADVANCE_MS = 6500;

export function FlavorHero() {
  const [active, setActive] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [stopped, setStopped] = useState(false);
  const [swipeStart, setSwipeStart] = useState<number | null>(null);
  const flavor = flavors[active];
  const count = flavors.length;
  const paused = stopped || hovered || focused;

  const go = useCallback((step: number) => setActive((current) => (current + step + count) % count), [count]);

  function onPointerDown(event: PointerEvent) {
    if (event.pointerType !== "mouse") setSwipeStart(event.clientX);
  }
  function onPointerUp(event: PointerEvent) {
    if (swipeStart === null) return;
    const distance = event.clientX - swipeStart;
    setSwipeStart(null);
    if (Math.abs(distance) > 40) go(distance < 0 ? 1 : -1);
  }

  return <section
    id="sabores"
    className="flavor-hero"
    style={{ "--hero-bg": flavor.background, "--hero-ink": flavor.ink, "--hero-accent": flavor.cup.mid } as CSSProperties}
    aria-roledescription="carrusel"
    aria-label="Sabores de Coffee Gosen"
    onFocus={() => setFocused(true)}
    onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocused(false); }}
    onKeyDown={(event) => {
      if (event.key === "ArrowRight") go(1);
      if (event.key === "ArrowLeft") go(-1);
    }}
  >
    <LatteCupDefs />
    <div aria-hidden="true" className="flavor-grain pointer-events-none absolute inset-0" />

    <nav className="relative z-30 mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-5 py-5 sm:px-8">
      <Link href="/" className="flex items-center gap-3 whitespace-nowrap font-heading text-lg font-bold tracking-tight">
        <span className="relative size-11 shrink-0 overflow-hidden rounded-full ring-2 ring-[color-mix(in_oklab,var(--hero-ink)_35%,transparent)]">
          <Image src="/Coffe.png" alt="" fill sizes="44px" className="scale-[1.35] object-cover" priority />
        </span>
        <span>Coffee Gosen</span>
      </Link>
      <div className="flex items-center gap-1 sm:gap-2">
        <a href="#vision" className="hidden min-h-11 items-center rounded-full px-4 text-sm font-semibold opacity-85 transition hover:opacity-100 sm:inline-flex">El sistema</a>
        <Link href="/login" className="flavor-cta inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold sm:px-5"><span className="sm:hidden">Entrar</span><span className="hidden sm:inline">Entrar al sistema</span> <ArrowUpRight size={16} /></Link>
      </div>
    </nav>

    <h1 className="sr-only">Coffee Gosen, un lugar de provisión, fe y sabor</h1>

    <div className="flavor-stage" onPointerDown={onPointerDown} onPointerUp={onPointerUp} onPointerCancel={() => setSwipeStart(null)}>
      <div aria-hidden="true" className="flavor-words">
        {flavors.map((item, index) => <span key={item.id} className="flavor-word" data-active={index === active} style={{ "--letters": item.word.length } as CSSProperties}>{item.word}</span>)}
      </div>

      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        {beans.map((bean, index) => <span key={index} className="flavor-bean" style={{ left: `${bean.left}%`, top: `${bean.top}%`, width: bean.size, filter: bean.blur ? `blur(${bean.blur}px)` : undefined, animationDelay: `${index * -1.3}s` }}>
          <span className="block transition-transform duration-[1100ms] ease-[cubic-bezier(0.65,0,0.35,1)]" style={beanPose(active, index)}><CoffeeBean className="block w-full" /></span>
        </span>)}
      </div>

      {flavors.map((item, index) => {
        let offset = (index - active + count) % count;
        if (offset > count / 2) offset -= count;
        const distance = Math.abs(offset);
        const style = {
          "--offset": offset,
          "--distance": distance,
          "--scale": distance === 0 ? 1 : distance === 1 ? 0.52 : 0.3,
          "--turn": `${offset * -55}deg`,
          zIndex: 10 - distance,
        } as CSSProperties;
        return <button
          key={item.id}
          type="button"
          tabIndex={-1}
          aria-hidden="true"
          className="flavor-cup"
          data-position={distance === 0 ? "center" : distance === 1 ? "side" : "hidden"}
          style={style}
          onClick={() => { if (offset !== 0) go(offset); }}
        >
          <span className="flavor-cup-float"><LatteCup id={item.id} art={item.art} garnish={item.garnish} colors={item.cup} /></span>
        </button>;
      })}
    </div>

    <div className="flavor-panel relative z-20" onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}>
      <div className="mx-auto grid w-full max-w-7xl gap-6 px-5 py-7 sm:px-8 lg:grid-cols-[1.15fr_auto_1fr] lg:items-center lg:gap-10 lg:py-8">
        <div key={flavor.id} className="flavor-copy min-w-0" aria-live={paused ? "polite" : "off"}>
          <h2 className="font-heading text-2xl font-bold tracking-tight sm:text-3xl">{flavor.name}</h2>
          <p className="mt-2 max-w-lg leading-7 text-[#6b5242]">{flavor.description}</p>
        </div>

        <div className="flex items-center gap-3 lg:justify-center">
          <button type="button" onClick={() => go(-1)} aria-label="Sabor anterior" className="flavor-arrow"><ArrowLeft size={18} /></button>
          <div className="flex items-center" role="group" aria-label="Elegir sabor">
            {flavors.map((item, index) => <button
              key={item.id}
              type="button"
              onClick={() => setActive(index)}
              aria-label={item.name}
              aria-current={index === active ? "true" : undefined}
              className="flavor-dot"
              style={{ "--dot": item.cup.mid } as CSSProperties}
            >
              <span className="flavor-dot-mark">{index === active && <span key={`${item.id}-${active}`} className="flavor-dot-progress" data-paused={paused} style={{ animationDuration: `${AUTO_ADVANCE_MS}ms` }} onAnimationEnd={() => go(1)} />}</span>
            </button>)}
          </div>
          <button type="button" onClick={() => go(1)} aria-label="Sabor siguiente" className="flavor-arrow"><ArrowRight size={18} /></button>
          <button type="button" onClick={() => setStopped((value) => !value)} aria-label={stopped ? "Reanudar el cambio automático de sabor" : "Pausar el cambio automático de sabor"} className="flavor-arrow border-transparent">{stopped ? <Play size={15} /> : <Pause size={15} />}</button>
        </div>

        <dl className="grid grid-cols-3 gap-3 rounded-2xl border border-[#e3d3bf] px-4 py-3 sm:gap-5 lg:justify-self-end">
          {flavor.profile.map((trait) => <div key={trait.label} className="min-w-0">
            <dt className="text-xs text-[#6b5242]">{trait.label}</dt>
            <dd className="mt-1.5 flex gap-1" aria-label={`${trait.value} de 5`}>
              {[1, 2, 3, 4, 5].map((step) => <span key={step} className="h-1.5 w-4 rounded-full transition-colors duration-700 sm:w-5" style={{ background: step <= trait.value ? "var(--hero-accent)" : "#eadccb" }} />)}
            </dd>
          </div>)}
        </dl>
      </div>
    </div>
  </section>;
}
