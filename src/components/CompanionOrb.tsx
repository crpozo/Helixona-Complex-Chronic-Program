/** Soli's avatar: a golden sphere with soft light drifting inside it like liquid, faint "healing wavelengths"
 *  across it, a warm glow and glowing sparkles around it. Purely decorative; all movement stops when the device
 *  asks for less motion. `quiet` is the small still version used next to messages and on buttons. */
const wave = (amp: number, y: number) => { let d = `M0 ${y}`; for (let i = 0; i < 8; i++) d += ` q 12.5 ${i % 2 ? amp : -amp} 25 0`; return d }
const sparkles: [number, number, number, number][] = [[6, 10, 0.13, 0], [101, 46, 0.16, 1.2], [80, 99, 0.1, 2.2], [-3, 62, 0.09, 0.6]]

export function CompanionOrb({ size = 96, active = false, quiet = false }: { size?: number; active?: boolean; quiet?: boolean }) {
  return (
    <span className={`orb-wrap ${active ? 'orb-active' : ''} ${quiet ? 'orb-quiet' : ''}`} style={{ width: size, height: size, ['--orb' as string]: `${size}px` }} aria-hidden>
      <span className="orb">
        <span className="orb-blob b1" /><span className="orb-blob b2" /><span className="orb-blob b3" /><span className="orb-blob b4" />
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="orb-waves">
          <g className="orb-wave w1"><path d={wave(6, 44)} /></g>
          <g className="orb-wave w2"><path d={wave(4, 55)} /></g>
          <g className="orb-wave w3"><path d={wave(7, 65)} /></g>
        </svg>
        <span className="orb-rim" />
      </span>
      {!quiet && sparkles.map(([x, y, s, delay], i) => (
        <svg key={i} viewBox="0 0 24 24" className="orb-sparkle" style={{ left: `${x}%`, top: `${y}%`, width: size * s, height: size * s, animationDelay: `${delay}s` }}>
          <path d="M12 0c.9 6.6 4.4 10.1 12 12-7.6 1.9-11.1 5.4-12 12-.9-6.6-4.4-10.1-12-12 7.6-1.9 11.1-5.4 12-12z" />
        </svg>
      ))}
    </span>
  )
}
