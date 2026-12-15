import { Phone } from 'lucide-react'

/** Office hours: Monday to Friday, 8 AM to 5 PM Pacific. */
export function officeOpen(now = new Date()): boolean {
  const p = new Date(now.toLocaleString('en-US', { timeZone: 'America/Los_Angeles' }))
  return p.getDay() >= 1 && p.getDay() <= 5 && p.getHours() >= 8 && p.getHours() < 17
}
export const CLINIC_PHONE = '(949) 257-2644'

/** One tap to call the clinic. Active only during office hours; outside them it is greyed out and says so. */
export function CallClinic({ label = 'Call the clinic', className = '', compact = false }: { label?: string; className?: string; compact?: boolean }) {
  const open = officeOpen()
  const size = compact ? 'mx-auto flex w-fit px-5 py-2 text-xs' : 'btn-lg w-full'
  const icon = compact ? 14 : 17
  return (
    <div className={className}>
      {open
        ? <a href="tel:+19492572644" className={`btn-secondary ${size}`}><Phone size={icon} /> {label}</a>
        : <button type="button" disabled aria-disabled className={`btn-secondary ${size} cursor-not-allowed border-sand-300 bg-sand-100 text-sand-400 opacity-100`}><Phone size={icon} /> {label}</button>}
      <p className="mt-1 text-center text-xs text-sand-500">{open ? `Open now · ${CLINIC_PHONE} · Mon–Fri, 8 AM–5 PM` : 'The office is currently closed. Open Mon–Fri, 8 AM–5 PM. For a medical emergency, call 911.'}</p>
    </div>
  )
}
