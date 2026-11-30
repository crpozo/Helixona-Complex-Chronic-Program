import { bookings } from './program'

/** A patient's schedule of visits and the orders on file in eCW (sample data).
 *  Visits combine sessions booked in this app with the appointments read from eCW. */
export interface Visit { id: string; date: string; time: string; what: string; where: string; withWhom: string; source: 'Booked here' | 'eCW'; ecw: string; ecwNo: string; status: 'Upcoming' | 'Completed' | 'Cancelled' | 'No-show' | 'Needs attention'; note?: string }
export interface Order { id: string; kind: 'Lab' | 'Imaging' | 'Treatment' | 'Medication' | 'Referral'; what: string; ordered: string; by: string; status: 'Ordered' | 'Scheduled' | 'Results in' | 'Completed' | 'Cancelled'; detail: string; document?: string }

const past: Omit<Visit, 'id'>[] = [
  { date: 'Oct 7, 2026', time: '9:00 AM · 45 min', what: 'Hydrogen nano bath', where: 'Nano bath room 1', withWhom: 'Front desk', source: 'Booked here', ecw: 'Copied to eCW · verified', ecwNo: 'A-448120', status: 'Completed' },
  { date: 'Oct 5, 2026', time: '11:00 AM · 30 min', what: 'Red light therapy', where: 'Red light bed 1', withWhom: 'Front desk', source: 'Booked here', ecw: 'Copied to eCW · verified', ecwNo: 'A-447902', status: 'Completed' },
  { date: 'Oct 2, 2026', time: '12:00 PM · 60 min', what: 'IV therapy (glutathione)', where: 'IV suite', withWhom: 'Nursing · Jen', source: 'eCW', ecw: 'Read from eCW', ecwNo: 'A-447511', status: 'Completed', note: 'Insurance visit · booked by the office' },
  { date: 'Sep 28, 2026', time: '9:00 AM · 45 min', what: 'Hydrogen nano bath', where: 'Nano bath room 1', withWhom: 'Front desk', source: 'Booked here', ecw: 'Copied to eCW · verified', ecwNo: 'A-446830', status: 'No-show' },
  { date: 'Sep 21, 2026', time: '8:00 AM · 40 min', what: 'Provider visit · Plan of Care review', where: 'Exam 2', withWhom: 'Provider', source: 'eCW', ecw: 'Read from eCW', ecwNo: 'A-445977', status: 'Completed', note: 'Insurance visit' },
]
const upcoming: Omit<Visit, 'id'>[] = [
  { date: 'Oct 14, 2026', time: '12:00 PM · 60 min', what: 'IV therapy (glutathione)', where: 'IV suite', withWhom: 'Nursing · Jen', source: 'eCW', ecw: 'Read from eCW', ecwNo: 'A-449204', status: 'Upcoming', note: 'Insurance visit · booked by the office' },
  { date: 'Oct 19, 2026', time: '8:00 AM · 40 min', what: 'Provider visit · Plan of Care review', where: 'Exam 2', withWhom: 'Provider', source: 'eCW', ecw: 'Read from eCW', ecwNo: 'A-449388', status: 'Upcoming', note: 'Insurance visit' },
]

export function visitsFor(patientId: string): Visit[] {
  const mine: Omit<Visit, 'id'>[] = bookings.filter((b) => b.patientId === patientId).map((b) => ({
    date: `${b.date}, 2026`, time: `${b.start}–${b.end}`, what: b.modality, where: b.resource, withWhom: b.source === 'eCW' ? 'Nurse practitioner' : 'Front desk',
    source: b.source === 'eCW' ? 'eCW' as const : 'Booked here' as const, ecw: b.ecw === 'Synced' ? 'Copied to eCW · verified' : b.ecw, ecwNo: b.id.startsWith('ECW') ? b.id.replace('ECW-', 'A-4') : b.ecw === 'Synced' ? `A-44${b.id.slice(-4)}` : 'Not in eCW yet',
    status: b.status === 'Exception' ? 'Needs attention' as const : 'Upcoming' as const,
  }))
  return [...mine, ...upcoming, ...past].map((v, i) => ({ ...v, id: `${patientId}-V${i}` }))
}

export function ordersFor(patientId: string): Order[] {
  const rows: Omit<Order, 'id'>[] = [
    { kind: 'Lab', what: 'Mold panel (urine mycotoxins)', ordered: 'Sep 21, 2026', by: 'Provider', status: 'Results in', detail: 'Collected Sep 24 · results Oct 3', document: 'Mycotoxin panel · Oct 3.pdf' },
    { kind: 'Lab', what: 'Inflammatory markers (CRP, ESR)', ordered: 'Sep 21, 2026', by: 'Provider', status: 'Ordered', detail: 'To be drawn before the Oct 19 visit' },
    { kind: 'Treatment', what: 'IV therapy · glutathione', ordered: 'Sep 21, 2026', by: 'Provider', status: 'Scheduled', detail: 'Every 2 weeks · 6 sessions · next Oct 14' },
    { kind: 'Treatment', what: 'Hydrogen nano bath', ordered: 'Sep 21, 2026', by: 'Provider', status: 'Scheduled', detail: '2 times a week · at least 3 days apart' },
    { kind: 'Medication', what: 'Ketotifen 1 mg (compounded)', ordered: 'Sep 21, 2026', by: 'Provider', status: 'Ordered', detail: "Sent to King's Pharmacy · fill status unknown" },
    { kind: 'Imaging', what: 'Brain MRI without contrast', ordered: 'Jul 13, 2026', by: 'Provider', status: 'Completed', detail: 'Done Jul 28 at an outside imaging center', document: 'MRI report · Jul 28.pdf' },
    { kind: 'Referral', what: 'Neurology consult', ordered: 'Jul 13, 2026', by: 'Provider', status: 'Completed', detail: 'Seen Aug 11', document: 'Consult note · Aug 11.pdf' },
  ]
  return rows.map((r, i) => ({ ...r, id: `${patientId}-O${i}` }))
}
