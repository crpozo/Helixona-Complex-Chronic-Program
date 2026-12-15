import { useEffect, useRef, type ReactNode } from 'react'

/** Patient routes render inside a phone frame on desktop; full-bleed on real phones. */
export function PhoneFrame({ children }: { children: ReactNode }) {
  // On a real phone the screen takes exactly the height left under whatever sits above it, so a short screen
  // shows whole, with no page scroll.
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const fit = () => {
      const el = box.current; if (!el) return
      if (window.matchMedia('(min-width: 768px)').matches) { el.style.height = ''; return }
      el.style.height = `${Math.max(480, window.innerHeight - Math.round(el.getBoundingClientRect().top + window.scrollY))}px`
    }
    fit(); window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [])
  return (
    <div className="flex justify-center md:py-8">
      <div className="relative w-full max-w-[420px] md:rounded-[2.6rem] md:border-[10px] md:border-sand-900 md:bg-sand-900 md:shadow-2xl">
        <div className="hidden md:block absolute left-1/2 top-0 z-10 h-6 w-32 -translate-x-1/2 rounded-b-2xl bg-sand-900" />
        <div ref={box} className="phone-scroll relative flex h-[100dvh] min-h-0 flex-col overflow-y-auto bg-sand-50 md:h-[min(860px,calc(100vh-170px))] md:min-h-[560px] md:rounded-[2rem]">
          {children}
        </div>
      </div>
    </div>
  )
}

export function PatientTopBar({ title, back, right }: { title?: string; back?: ReactNode; right?: ReactNode }) {
  return (
    <div className="sticky top-0 z-10 flex items-center justify-between gap-2 bg-sand-50/95 px-4 pt-7 pb-3 backdrop-blur md:pt-9">
      <div className="min-w-[48px]">{back}</div>
      <div className="truncate text-sm font-semibold text-sand-800">{title}</div>
      <div className="min-w-[48px] text-right">{right}</div>
    </div>
  )
}

/** Helixona wordmark: the official logo (white letters + gold X on dark; dark letters on light). */
export function Wordmark({ size = 'md', light = false }: { size?: 'sm' | 'md' | 'lg'; light?: boolean }) {
  const h = size === 'lg' ? 44 : size === 'sm' ? 28 : 34
  const base = import.meta.env.BASE_URL
  return <img src={`${base}${light ? 'logo-on-dark.png' : 'logo-on-light.png'}`} alt="Helixona" style={{ height: h, width: 'auto' }} className="block shrink-0 select-none self-start object-contain" draggable={false} />
}

/** A bottom sheet over the phone screen. While it is open the screen behind it is held still, and it goes back
 *  to where the patient was when the sheet closes. */
export function Sheet({ label, children }: { label: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const sc = ref.current?.closest('.phone-scroll') as HTMLElement | null
    if (!sc) return
    const top = sc.scrollTop; sc.scrollTop = 0; sc.style.overflowY = 'hidden'
    return () => { sc.style.overflowY = ''; sc.scrollTop = top }
  }, [])
  return <div ref={ref} className="absolute inset-0 z-30 flex items-end bg-sand-900/40" role="dialog" aria-modal="true" aria-label={label}>{children}</div>
}
