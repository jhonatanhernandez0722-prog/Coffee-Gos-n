/* Taza de café con arte latte vista desde arriba, dibujada en SVG para cambiar de color y dibujo según el sabor. */

export type LatteArt = "heart" | "tulip" | "rosetta" | "lattice" | "cocoa";
export type Garnish = "beans" | "vanilla" | "chocolate" | "caramel" | "cinnamon";
export type CupColors = { light: string; mid: string; dark: string; foam: string; accent: string };

/** Puntos pseudoaleatorios repetibles para el cacao y la canela espolvoreados (iguales en servidor y navegador). */
function dust(seed: number, count: number, radius: number) {
  let state = seed;
  const next = () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
  return Array.from({ length: count }, () => {
    const angle = next() * Math.PI * 2;
    const distance = Math.sqrt(next()) * radius;
    // Redondeado: Node y el navegador pueden diferir en el último decimal y React marcaría un desajuste.
    const round = (value: number) => Math.round(value * 100) / 100;
    return { x: round(Math.cos(angle) * distance), y: round(Math.sin(angle) * distance), r: round(0.7 + next() * 1.8), o: round(0.35 + next() * 0.5) };
  });
}

const heartPath = "M0 80C-42 62-100 22-94-28C-90-68-50-86-19-68C-8-62-2-51 0-43C2-51 8-62 19-68C50-86 90-68 94-28C100 22 42 62 0 80Z";

function Heart({ foam, ripple }: { foam: string; ripple: string }) {
  return <g>
    <path d={heartPath} fill={foam} />
    {[0.78, 0.56, 0.34].map((scale) => <path key={scale} d={heartPath} fill="none" stroke={ripple} strokeOpacity={0.22} strokeWidth={5 / scale} transform={`translate(0 ${(1 - scale) * 6}) scale(${scale})`} />)}
    <path d="M0-52C-1.5-10-1.5 40 0 102" stroke={ripple} strokeOpacity={0.35} strokeWidth={2.4} fill="none" strokeLinecap="round" />
  </g>;
}

function Tulip({ foam, ripple }: { foam: string; ripple: string }) {
  return <g>
    <path d="M-84-2C-84 52-36 84 0 88C36 84 84 52 84-2C62 30 32 44 0 46C-32 44-62 30-84-2Z" fill={foam} />
    <path d="M-64-36C-64 8-28 32 0 35C28 32 64 8 64-36C44-10 22 0 0 2C-22 0-44-10-64-36Z" fill={foam} />
    <path d="M-44-66C-46-32-22-12 0-10C22-12 46-32 44-66C30-46 14-40 0-39C-14-40-30-46-44-66Z" fill={foam} />
    <path d="M0-48C-30-60-36-88-17-96C-8-100 0-93 0-86C0-93 8-100 17-96C36-88 30-60 0-48Z" fill={foam} />
    <path d="M0-92C-1.2-40-1.2 40 0 100" stroke={ripple} strokeOpacity={0.4} strokeWidth={2.2} fill="none" strokeLinecap="round" />
  </g>;
}

function Rosetta({ foam, ripple }: { foam: string; ripple: string }) {
  // Hojas en forma de media luna: más anchas a un tercio de la base y cada vez más curvas hacia la punta.
  const ridges = Array.from({ length: 12 }, (_, index) => {
    const progress = index / 11;
    const y = 74 - index * 12.5;
    const width = Math.round(88 * Math.sin(Math.PI * (0.22 + progress * 0.7)));
    return `M${-width} ${Math.round(y - width * 0.62)}Q0 ${Math.round(y + width * 0.5)} ${width} ${Math.round(y - width * 0.62)}`;
  });
  return <g>
    {ridges.map((path) => <path key={path} d={path} stroke={foam} strokeWidth={10} fill="none" strokeLinecap="round" />)}
    <circle cx="0" cy="-80" r="11" fill={foam} />
    <path d="M0-80C-1-20-1 40 0 104" stroke={foam} strokeWidth={3.2} fill="none" strokeLinecap="round" />
    <path d="M0-74C-0.8-20-0.8 40 0 96" stroke={ripple} strokeOpacity={0.3} strokeWidth={1.4} fill="none" />
  </g>;
}

function Lattice({ foam, accent }: { foam: string; accent: string }) {
  const lines = [-72, -36, 0, 36, 72];
  return <g>
    <circle r="106" fill={foam} />
    <circle cx="10" cy="-6" r="30" fill="url(#macchiato-mark)" />
    <g clipPath="url(#foam-clip)" stroke={accent} strokeWidth={6} strokeLinecap="round" opacity={0.9}>
      {lines.map((offset) => <line key={`a${offset}`} x1={offset - 120} y1={-120} x2={offset + 120} y2={120} />)}
      {lines.map((offset) => <line key={`b${offset}`} x1={offset + 120} y1={-120} x2={offset - 120} y2={120} />)}
    </g>
    <circle r="92" fill="none" stroke={accent} strokeWidth={5} opacity={0.85} strokeDasharray="210 40 150 60" />
  </g>;
}

function Garnishes({ kind }: { kind: Garnish }) {
  if (kind === "beans") {
    return <g filter="url(#garnish-shadow)">
      {[{ x: -158, y: 104, r: 32 }, { x: -116, y: 152, r: -24 }, { x: -170, y: 52, r: 70 }].map((bean) => <g key={`${bean.x}`} transform={`translate(${bean.x} ${bean.y}) rotate(${bean.r})`}>
        <ellipse rx="15" ry="21" fill="url(#bean-fill)" />
        <path d="M0-17C-6-8 6 6 0 17" stroke="#24110a" strokeWidth="3" fill="none" strokeLinecap="round" />
      </g>)}
    </g>;
  }
  if (kind === "vanilla") {
    return <g filter="url(#garnish-shadow)">
      {/* Dos vainas: forma alargada que se afina en las puntas, con brillo y estrías. */}
      {[{ rotate: 0, shift: 0 }, { rotate: 14, shift: 12 }].map((pod) => <g key={pod.rotate} transform={`rotate(${pod.rotate}) translate(${pod.shift} 0)`}>
        <path d="M-30 190C-92 182-150 146-180 84C-176 80-172 80-168 84C-140 138-88 170-28 178C-22 182-24 189-30 190Z" fill="url(#vanilla-fill)" />
        <path d="M-40 180C-94 170-142 138-168 90" stroke="#7a5233" strokeWidth="1.6" fill="none" opacity="0.7" />
        <path d="M-50 184C-100 172-144 142-170 96" stroke="#140904" strokeWidth="1" fill="none" opacity="0.5" />
      </g>)}
      <g transform="translate(-150 150)">
        {[0, 72, 144, 216, 288].map((angle) => <ellipse key={angle} cx="0" cy="-11" rx="6.5" ry="11" fill="#f7ecc8" transform={`rotate(${angle})`} />)}
        <circle r="5" fill="#e2b94e" />
      </g>
    </g>;
  }
  if (kind === "chocolate") {
    return <g filter="url(#garnish-shadow)">
      {[{ x: -160, y: 96, r: 18 }, { x: -112, y: 150, r: -14 }].map((piece) => <g key={piece.x} transform={`translate(${piece.x} ${piece.y}) rotate(${piece.r})`}>
        <rect x="-20" y="-20" width="40" height="40" rx="4" fill="#3a1d12" />
        <rect x="-16" y="-16" width="32" height="32" rx="3" fill="#4a2618" />
        <path d="M0-16V16M-16 0H16" stroke="#2c140c" strokeWidth="2.5" />
        <path d="M-16-16H16" stroke="#6b3b25" strokeWidth="1.5" />
      </g>)}
    </g>;
  }
  if (kind === "caramel") {
    return <g filter="url(#garnish-shadow)">
      {[{ x: -158, y: 100, r: 24 }, { x: -110, y: 152, r: -18 }].map((candy) => <g key={candy.x} transform={`translate(${candy.x} ${candy.y}) rotate(${candy.r})`}>
        <rect x="-19" y="-15" width="38" height="30" rx="8" fill="url(#caramel-fill)" />
        <ellipse cx="-6" cy="-7" rx="9" ry="4" fill="#fff6e0" opacity="0.55" />
      </g>)}
    </g>;
  }
  return <g filter="url(#garnish-shadow)">
    {[{ x: -150, y: 118, r: -48 }, { x: -128, y: 142, r: -40 }].map((stick) => <g key={stick.x} transform={`translate(${stick.x} ${stick.y}) rotate(${stick.r})`}>
      <rect x="-62" y="-9" width="124" height="18" rx="9" fill="url(#cinnamon-fill)" />
      <path d="M-56-3H54M-54 4H52" stroke="#5a2a12" strokeWidth="1.4" opacity="0.6" />
      <ellipse cx="60" cy="0" rx="5" ry="9" fill="#6e3518" />
      <path d="M60-6C64-4 64 4 60 5C57 3 57-2 60-2" stroke="#a7633a" strokeWidth="1.5" fill="none" />
    </g>)}
  </g>;
}

export function LatteCup({ id, art, garnish, colors }: { id: string; art: LatteArt; garnish: Garnish; colors: CupColors }) {
  // Los id de los filtros llevan el sabor para no chocar entre las tazas de la página.
  const ref = (name: string) => `url(#${id}-${name})`;
  const cocoa = art === "cocoa" ? dust(7, 320, 108) : art === "tulip" ? dust(19, 60, 96) : [];
  return <svg viewBox="-250 -250 500 500" className="block size-full overflow-visible" aria-hidden="true" focusable="false">
    <defs>
      <radialGradient id={`${id}-saucer`} cx="0.42" cy="0.38" r="0.62">
        <stop offset="0" stopColor="#ffffff" />
        <stop offset="0.72" stopColor="#f4efe8" />
        <stop offset="1" stopColor="#d8cfc3" />
      </radialGradient>
      <radialGradient id={`${id}-porcelain`} cx="0.4" cy="0.36" r="0.66">
        <stop offset="0" stopColor="#ffffff" />
        <stop offset="0.8" stopColor="#f6f2ec" />
        <stop offset="1" stopColor="#ddd5ca" />
      </radialGradient>
      <linearGradient id={`${id}-wall`} x1="0.15" y1="0.1" x2="0.85" y2="0.9">
        <stop offset="0" stopColor="#d6ccbf" />
        <stop offset="0.55" stopColor="#f3eee7" />
        <stop offset="1" stopColor="#ffffff" />
      </linearGradient>
      <radialGradient id={`${id}-coffee`} cx="0.5" cy="0.5" r="0.5">
        <stop offset="0" stopColor={colors.light} />
        <stop offset="0.62" stopColor={colors.mid} />
        <stop offset="0.9" stopColor={colors.dark} />
        <stop offset="1" stopColor={colors.dark} />
      </radialGradient>
      <radialGradient id={`${id}-foam`} cx="0.5" cy="0.42" r="0.6">
        <stop offset="0" stopColor="#ffffff" />
        <stop offset="0.7" stopColor={colors.foam} />
        <stop offset="1" stopColor={colors.foam} />
      </radialGradient>
      <filter id={`${id}-crema`} x="-10%" y="-10%" width="120%" height="120%">
        <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="3" result="noise" />
        <feColorMatrix in="noise" type="matrix" values="0 0 0 0 0.16  0 0 0 0 0.07  0 0 0 0 0.02  0 0 0 -2.2 1.35" />
        <feComposite in2="SourceGraphic" operator="in" />
      </filter>
      <filter id={`${id}-pour`} x="-10%" y="-10%" width="120%" height="120%">
        <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="8" result="warp" />
        <feDisplacementMap in="SourceGraphic" in2="warp" scale="7" xChannelSelector="R" yChannelSelector="G" result="warped" />
        <feGaussianBlur in="warped" stdDeviation="0.9" />
      </filter>
    </defs>

    {/* Plato */}
    <circle cx="16" cy="26" r="222" fill="#1a0c06" opacity="0.34" filter="url(#cup-shadow)" />
    <circle r="222" fill={ref("saucer")} />
    <circle r="172" fill="none" stroke="#b9ae9f" strokeOpacity="0.28" strokeWidth="16" filter="url(#soft-wide)" />
    <circle r="216" fill="none" stroke="#ffffff" strokeOpacity="0.8" strokeWidth="3" />
    <Garnishes kind={garnish} />

    {/* Taza y asa */}
    <circle cx="10" cy="16" r="152" fill="#3b2a1d" opacity="0.3" filter="url(#soft-wide)" />
    <g filter="url(#garnish-shadow)">
      <rect x="118" y="-27" width="104" height="54" rx="27" fill={ref("porcelain")} />
      <rect x="150" y="-11" width="52" height="22" rx="11" fill="#e2d9cd" />
    </g>
    <circle r="152" fill={ref("porcelain")} />
    <circle r="152" fill="none" stroke="#bdb2a4" strokeOpacity="0.35" strokeWidth="1.5" />
    <circle r="137" fill={ref("wall")} />

    {/* Café */}
    <circle r="124" fill={ref("coffee")} />
    <circle r="124" fill={colors.dark} filter={ref("crema")} opacity="0.5" />
    <g clipPath="url(#coffee-clip)">
      <g filter={ref("pour")}>
        {art === "heart" && <Heart foam={ref("foam")} ripple={colors.mid} />}
        {art === "cocoa" && <g transform="scale(0.92)"><Heart foam={ref("foam")} ripple={colors.mid} /></g>}
        {art === "tulip" && <Tulip foam={ref("foam")} ripple={colors.mid} />}
        {art === "rosetta" && <Rosetta foam={colors.foam} ripple={colors.mid} />}
        {art === "lattice" && <Lattice foam={ref("foam")} accent={colors.accent} />}
      </g>
      {cocoa.map((dot, index) => <circle key={index} cx={dot.x} cy={dot.y} r={art === "cocoa" ? dot.r * 0.6 : dot.r} fill={colors.accent} opacity={art === "cocoa" ? dot.o * 0.7 : dot.o} />)}
    </g>
    <circle r="123" fill="none" stroke="#1d0d06" strokeOpacity="0.32" strokeWidth="7" filter="url(#soft-wide)" />
    <path d="M-120-46A128 128 0 0 1-46-120" stroke="#ffffff" strokeOpacity="0.85" strokeWidth="4" fill="none" strokeLinecap="round" />
  </svg>;
}

/** Filtros y recortes compartidos por todas las tazas; se monta una sola vez en la página. */
export function LatteCupDefs() {
  return <svg width="0" height="0" className="absolute" aria-hidden="true" focusable="false">
    <defs>
      <clipPath id="coffee-clip"><circle r="124" /></clipPath>
      <clipPath id="foam-clip"><circle r="102" /></clipPath>
      <filter id="cup-shadow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="16" /></filter>
      <filter id="soft-wide" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="5" /></filter>
      <filter id="garnish-shadow" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="3" dy="5" stdDeviation="3.5" floodColor="#2a1408" floodOpacity="0.35" /></filter>
      <linearGradient id="bean-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#7a4428" /><stop offset="1" stopColor="#3a1d10" /></linearGradient>
      <radialGradient id="macchiato-mark"><stop offset="0" stopColor="#6b3a1c" stopOpacity="0.75" /><stop offset="0.6" stopColor="#8a5530" stopOpacity="0.35" /><stop offset="1" stopColor="#8a5530" stopOpacity="0" /></radialGradient>
      <linearGradient id="vanilla-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#4a2c18" /><stop offset="0.5" stopColor="#2a160b" /><stop offset="1" stopColor="#1a0d06" /></linearGradient>
      <linearGradient id="caramel-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#e7a85a" /><stop offset="1" stopColor="#a65a19" /></linearGradient>
      <linearGradient id="cinnamon-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#a8623a" /><stop offset="0.5" stopColor="#8a4824" /><stop offset="1" stopColor="#5e2c13" /></linearGradient>
    </defs>
  </svg>;
}

/** Grano de café suelto para el fondo. */
export function CoffeeBean({ className = "" }: { className?: string }) {
  return <svg viewBox="-24 -32 48 64" className={className} aria-hidden="true" focusable="false">
    <ellipse rx="21" ry="29" fill="url(#bean-fill)" />
    <ellipse cx="-6" cy="-10" rx="6" ry="11" fill="#ffffff" opacity="0.12" />
    <path d="M0-25C-9-12 9 8 0 25" stroke="#1f0e07" strokeWidth="4" fill="none" strokeLinecap="round" />
  </svg>;
}
