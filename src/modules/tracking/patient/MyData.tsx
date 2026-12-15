import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { ArrowLeft, Download, FileText, Flame, Zap } from 'lucide-react'
import { PhoneFrame, PatientTopBar, Wordmark } from '../../../components/PhoneFrame'
import { fmtDay, scoresFor, shiftDays, TODAY, type ScorePoint } from '../../../mock/scores'
import { myPlan, stageLabel } from '../../../mock/roadmap'
import { seedMeds } from '../../../mock/medications'
import { entriesFor, fmtAt, trackDefs, useTracking } from '../../../mock/tracking'

const ME = 'P-0031'
/** A higher number means feeling better, except pain, which runs the usual way (0 none, 10 worst). */
const cats: { key: string; label: string; get: (p: ScorePoint) => number }[] = [
  { key: 'energy', label: 'Energy', get: (p) => p.energy },
  { key: 'comfort', label: 'Pain (0 none · 10 worst)', get: (p) => p.pain },
  { key: 'sleep', label: 'Sleep quality', get: (p) => p.sleep },
  { key: 'digestion', label: 'Digestive comfort', get: (p) => p.digestion },
]
const periods: [string, number][] = [['30 days', 30], ['3 months', 92], ['All', 400]]
const avg = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN)
const one = (n: number) => (Number.isNaN(n) ? 'No data' : n.toFixed(1))

function useData(days: number) {
  const { points, events } = scoresFor(ME)
  const from = shiftDays(TODAY, -days), before = shiftDays(from, -days)
  const inP = points.filter((p) => p.date >= from)
  const prev = points.filter((p) => p.date >= before && p.date < from)
  const flares = events.filter((e) => (e.kind === 'flare' || e.kind === 'crash') && e.date >= from)
  const therapies = events.filter((e) => e.kind === 'therapy' && e.date >= from)
  return { inP, prev, flares, therapies, from }
}

function Line({ values, height = 56 }: { values: number[]; height?: number }) {
  if (values.length < 2) return <div className="text-xs text-sand-500">Not enough check-ins yet.</div>
  const w = 300, y = (v: number) => 4 + (1 - v / 10) * (height - 8)
  const pts = values.map((v, i) => `${(i * w) / (values.length - 1)},${y(v)}`).join(' ')
  return <svg viewBox={`0 0 ${w} ${height}`} preserveAspectRatio="none" className="w-full" style={{ height }} role="img" aria-label={`From ${values[0]} to ${values[values.length - 1]} out of 10`}>
    <line x1="0" x2={w} y1={y(5)} y2={y(5)} stroke="#e4e0d8" strokeDasharray="3 4" vectorEffect="non-scaling-stroke" />
    <polyline points={pts} fill="none" stroke="#a8843f" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
  </svg>
}

/** The patient's own data: check-in scores over time, flares and crashes, and the history, with downloads. */
export default function MyData() {
  useTracking()
  const [days, setDays] = useState(92)
  const { inP, prev, flares } = useData(days)
  const csv = () => {
    const rows = [['Date', ...cats.map((c) => c.label)], ...inP.map((p) => [p.date, ...cats.map((c) => String(c.get(p)))])]
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([rows.map((r) => r.join(',')).join('\n')], { type: 'text/csv' })); a.download = 'my-helixona-check-ins.csv'; a.click()
  }
  return (
    <PhoneFrame>
      <PatientTopBar title="My data" back={<Link to="/patient/home" className="btn-ghost px-2 py-1 text-sm"><ArrowLeft size={16} /></Link>} />
      <div className="px-5 pb-8">
        <h1 className="font-display text-2xl font-semibold text-sand-900">My data</h1>
        <p className="mt-1 text-[15px] text-sand-600">Everything you have reported, in one place. A higher number means you were feeling better.</p>
        <Link to="/patient/summary" className="btn-primary btn-lg mt-4 w-full"><FileText size={16} /> My health summary (PDF)</Link>

        <div className="mt-5 flex gap-1 rounded-full bg-sand-100 p-1">{periods.map(([l, d]) => <button key={l} onClick={() => setDays(d)} aria-pressed={days === d} className={`flex-1 rounded-full px-2 py-2 text-xs font-semibold ${days === d ? 'bg-sand-900 text-white' : 'text-sand-600'}`}>{l}</button>)}</div>

        <ul className="mt-3 space-y-2">{cats.map((c) => { const vals = inP.map(c.get); const a = avg(vals), b = avg(prev.map(c.get)); const diff = a - b; return (
          <li key={c.key} className="card p-3.5">
            <div className="flex items-end justify-between gap-2"><span><span className="block text-xs text-sand-500">{c.label}</span><span className="text-[22px] font-semibold text-sand-900">{one(a)}</span><span className="text-xs text-sand-500"> average out of 10</span></span>
              {!Number.isNaN(diff) && <span className="text-xs text-sand-600">{Math.abs(diff) < 0.3 ? 'About the same as before' : `${diff > 0 ? 'Up' : 'Down'} ${Math.abs(diff).toFixed(1)} from the period before`}</span>}</div>
            <div className="mt-2"><Line values={vals} /></div>
            {vals.length > 1 && <div className="flex justify-between text-[11px] text-sand-500"><span>{fmtDay(inP[0].date)}</span><span>{fmtDay(inP[inP.length - 1].date)}</span></div>}
          </li>) })}</ul>

        <div className="mt-6 eyebrow">Flares and crashes</div>
        <ul className="mt-2 card divide-y divide-sand-200">{flares.map((f) => <li key={f.date + f.label} className="flex items-start gap-3 px-3.5 py-3"><span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${f.kind === 'crash' ? 'bg-sand-900 text-teal-300' : 'bg-bad-100 text-bad-700'}`}>{f.kind === 'crash' ? <Zap size={15} /> : <Flame size={15} />}</span><span><span className="block text-sm font-semibold text-sand-900">{f.kind === 'crash' ? 'Crash' : 'Flare'} · {fmtDay(f.date, true)}</span><span className="block text-xs text-sand-500">{f.detail ?? f.label}</span></span></li>)}{flares.length === 0 && <li className="px-3.5 py-3 text-sm text-sand-500">None reported in this period.</li>}</ul>

        <div className="mt-6 flex items-center justify-between"><span className="eyebrow">Check-in history</span><button onClick={csv} className="inline-flex items-center gap-1 text-xs font-semibold text-sand-900 underline"><Download size={13} /> Download spreadsheet</button></div>
        <div className="card mt-2 overflow-hidden"><table className="w-full text-sm"><thead><tr className="border-b border-sand-200 text-left text-[11px] text-sand-500"><th className="px-3 py-2 font-medium">Date</th>{cats.map((c) => <th key={c.key} className="px-1 py-2 text-center font-medium">{c.label.split(' ')[0]}</th>)}</tr></thead>
          <tbody>{[...inP].reverse().map((p) => <tr key={p.date} className="border-b border-sand-100 last:border-0"><td className="whitespace-nowrap px-3 py-2 text-sand-800">{fmtDay(p.date)}</td>{cats.map((c) => <td key={c.key} className="px-1 py-2 text-center tabular-nums text-sand-900">{c.get(p)}</td>)}</tr>)}</tbody></table></div>

        <Link to="/patient/tracking" className="btn-secondary mt-4 w-full">Open my measurements and activity</Link>
        <p className="mt-4 rounded-xl bg-sand-100 px-3 py-2 text-xs leading-relaxed text-sand-600">These are your own reports. They are not a diagnosis. Questions about what they mean are for your provider.</p>
      </div>
    </PhoneFrame>
  )
}

/** One-page health summary the patient can save as a PDF or print, for themselves or another doctor. */
function SummaryDoc() {
  const days = 92
  const { inP, prev, flares, therapies, from } = useData(days)
  const latest = trackDefs.map((d) => ({ d, x: entriesFor(ME, d.key)[0] })).filter((r) => r.x && r.d.group !== 'outside')
  const outside = entriesFor(ME, 'outside').slice(0, 6)
  const h = 'mt-5 border-b border-sand-300 pb-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-sand-600'
  return (
    <div className="bg-white p-6 text-[13px] leading-relaxed text-sand-800">
      <div className="flex items-start justify-between gap-3"><Wordmark size="sm" /><div className="text-right text-[11px] text-sand-500">Prepared {fmtDay(TODAY, true)}<br />{fmtDay(from, true)} to {fmtDay(TODAY, true)}</div></div>
      <h1 className="mt-4 font-display text-[26px] font-semibold leading-tight text-sand-900">Health summary</h1>
      <div className="text-sand-600">Marisol Andrade · {myPlan.pathway} program</div>

      <div className={h}>Where I am in the program</div>
      <p className="mt-1.5">{stageLabel(myPlan.stage)}. Working on: {myPlan.actors.map((a) => (a === myPlan.leadActor ? `${a} (treated first)` : a)).join(', ') || 'to be decided'}.</p>

      <div className={h}>How I have been feeling · daily check-ins</div>
      <table className="mt-1.5 w-full"><thead><tr className="text-left text-[11px] text-sand-500"><th className="py-1 font-medium">Out of 10, higher is better</th><th className="py-1 text-right font-medium">This period</th><th className="py-1 text-right font-medium">Period before</th><th className="py-1 text-right font-medium">Latest</th></tr></thead>
        <tbody>{cats.map((c) => <tr key={c.key} className="border-t border-sand-200"><td className="py-1.5 font-medium text-sand-900">{c.label}</td><td className="py-1.5 text-right tabular-nums">{one(avg(inP.map(c.get)))}</td><td className="py-1.5 text-right tabular-nums">{one(avg(prev.map(c.get)))}</td><td className="py-1.5 text-right tabular-nums">{inP.length ? c.get(inP[inP.length - 1]) : 'No data'}</td></tr>)}</tbody></table>
      <p className="mt-1 text-[11px] text-sand-500">{inP.length} check-ins in this period.</p>

      <div className={h}>Flares and crashes</div>
      {flares.length ? <ul className="mt-1.5 space-y-0.5">{flares.map((f) => <li key={f.date + f.label}><strong>{f.kind === 'crash' ? 'Crash' : 'Flare'}</strong> · {fmtDay(f.date, true)}{f.detail ? ` · ${f.detail}` : ''}</li>)}</ul> : <p className="mt-1.5">None reported.</p>}

      <div className={h}>Medications and supplements · as I report taking them</div>
      <ul className="mt-1.5 space-y-0.5">{seedMeds.map((m) => <li key={m.id}><strong>{m.name}</strong> {m.dose} · {m.when.toLowerCase()} · {m.status.toLowerCase()}</li>)}</ul>

      <div className={h}>Latest measurements and activity</div>
      <ul className="mt-1.5 grid grid-cols-2 gap-x-4 gap-y-0.5">{latest.map(({ d, x }) => <li key={d.key}><strong>{d.label}:</strong> {d.format(x.values)} <span className="text-[11px] text-sand-500">({fmtAt(x.at).split(' · ')[0]})</span></li>)}</ul>

      <div className={h}>Sessions at Helixona</div>
      <p className="mt-1.5">{therapies.length ? therapies.map((t) => `${t.label} (${fmtDay(t.date)})`).join(', ') : 'None in this period.'}</p>

      <div className={h}>Treatments and procedures elsewhere</div>
      {outside.length ? <ul className="mt-1.5 space-y-0.5">{outside.map((x) => <li key={x.id}><strong>{x.values.name}</strong>{[x.values.detail, x.values.duration].filter(Boolean).map((s) => ` · ${s}`).join('')} · {fmtAt(x.at).split(' · ')[0]}</li>)}</ul> : <p className="mt-1.5">None recorded.</p>}

      <p className="mt-6 border-t border-sand-300 pt-2 text-[10.5px] text-sand-500">This summary is made from what the patient reported in the Helixona app and from connected devices. It is not a medical record, a diagnosis or medical advice. Helixona · Irvine, CA · (949) 257-2644</p>
    </div>
  )
}

export function HealthSummary() {
  useTracking()
  useEffect(() => { document.body.classList.add('print-summary'); return () => document.body.classList.remove('print-summary') }, [])
  return (
    <PhoneFrame>
      <PatientTopBar title="Health summary" back={<Link to="/patient/data" className="btn-ghost px-2 py-1 text-sm"><ArrowLeft size={16} /></Link>} />
      <div className="px-4 pb-8">
        <p className="text-[15px] text-sand-600">A one-page summary of the last 3 months. Save it as a PDF to keep, or to give to another doctor.</p>
        <button onClick={() => window.print()} className="btn-primary btn-lg mt-3 w-full"><Download size={16} /> Save as PDF or print</button>
        <div className="card mt-4 overflow-hidden">{<SummaryDoc />}</div>
        <p className="mt-3 text-xs text-sand-500">The PDF is saved on your own device. Helixona does not send it to anyone.</p>
      </div>
      {createPortal(<div className="print-portal"><SummaryDoc /></div>, document.body)}
    </PhoneFrame>
  )
}
