/** The companion's avatar: a golden bubble with slow "healing wavelengths" moving through it, rings that
 *  breathe outward, and a few sparkles. Purely decorative; animation stops when the device asks for less motion. */
const wave = (amp: number, y: number) => { let d = `M0 ${y}`; for (let i = 0; i < 8; i++) d += ` q 12.5 ${i % 2 ? amp : -amp} 25 0`; return d }
const sparkles: [number, number, number, number][] = [[8, 14, 0.16, 0], [86, 8, 0.11, 0.9], [96, 62, 0.14, 1.7], [2, 70, 0.1, 2.4], [70, 96, 0.09, 1.2]]

export function CompanionOrb({ size = 96, active = false, quiet = false }: { size?: number; active?: boolean; quiet?: boolean }) {
  return (
    <span className={`orb-wrap ${active ? 'orb-active' : ''}`} style={{ width: size, height: size }} aria-hidden>
      {!quiet && <><span className="orb-ring" /><span className="orb-ring orb-ring-2" /></>}
      <span className="orb">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="orb-waves">
          <g className="orb-wave w1"><path d={wave(7, 42)} /></g>
          <g className="orb-wave w2"><path d={wave(5, 54)} /></g>
          <g className="orb-wave w3"><path d={wave(9, 64)} /></g>
        </svg>
        <span className="orb-shine" />
      </span>
      {!quiet && sparkles.map(([x, y, s, delay], i) => (
        <svg key={i} viewBox="0 0 24 24" className="orb-sparkle" style={{ left: `${x}%`, top: `${y}%`, width: size * s, height: size * s, animationDelay: `${delay}s` }}>
          <path d="M12 0c.9 6.6 4.4 10.1 12 12-7.6 1.9-11.1 5.4-12 12-.9-6.6-4.4-10.1-12-12 7.6-1.9 11.1-5.4 12-12z" />
        </svg>
      ))}
    </span>
  )
}
