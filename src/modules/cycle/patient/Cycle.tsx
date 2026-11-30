import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Check, Droplet, Plus } from 'lucide-react'
import { PhoneFrame, PatientTopBar } from '../../../components/PhoneFrame'
import { Choice, ToConfirm } from '../../../components/ui'
import { addPeriod, cycleState, flows, patchPeriod, periodsFor, setCycleState, useStore, type Flow } from '../../../mock/store'

/** My cycle: for patients who still have a menstrual cycle. They record when a period started, when it
 *  stopped and how heavy it was, so the care team can see it next to check-ins, flares and treatments.
 *  A patient who no longer has a cycle says so once and the screen stops asking. */
const ME = 'P-0031'
const today = () => new Date().toISOString().slice(0, 10)
const fmt = (iso: string) => new Date(iso + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
const days = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000) + 1
const hint: Record<Flow, string> = { Spotting: 'A few drops', Light: 'Lighter than usual for me', Medium: 'About usual for me', Heavy: 'Heavier than usual for me', 'Very heavy': 'Soaking through or passing large clots' }

export default function Cycle() {
  useStore()
  const state = cycleState(ME)
  const periods = periodsFor(ME)
  const open = periods.find((p) => !p.end)
  const [adding, setAdding] = useState(false)
  const [d, setD] = useState<{ start: string; end: string; flow?: Flow; note: string }>({ start: today(), end: '', flow: undefined, note: '' })
  const [endFor, setEndFor] = useState(today())

  if (state === 'unset' || state === 'none') return (
    <PhoneFrame>
      <PatientTopBar title="My cycle" back={<Link to="/patient/home" className="btn-ghost px-2 py-1 text-sm"><ArrowLeft size={16} /></Link>} />
      <div className="px-5 pb-8">
        <h1 className="font-display text-2xl font-semibold text-sand-900">Do you currently have a menstrual cycle?</h1>
        <p className="mt-1 text-[15px] text-sand-600">If you do, you can record your periods here. Your care team sees them next to your check-ins and treatments.</p>
        <div className="mt-4 space-y-2">
          <Choice size="lg" label="Yes, I have periods" selected={false} onClick={() => setCycleState(ME, 'tracking')} />
          <Choice size="lg" label="No, I do not have periods" selected={state === 'none'} onClick={() => setCycleState(ME, 'none')} />
        </div>
        {state === 'none' && <p className="mt-3 rounded-xl bg-sand-100 px-3 py-2 text-sm text-sand-700">Saved. We will not ask again. You can change this here at any time.</p>}
        <Link to="/patient/home" className="btn-secondary mt-5 w-full">Back to my program</Link>
      </div>
    </PhoneFrame>
  )

  if (adding) return (
    <PhoneFrame>
      <PatientTopBar title="Record a period" back={<button onClick={() => setAdding(false)} className="btn-ghost px-2 py-1 text-sm"><ArrowLeft size={16} /></button>} />
      <div className="px-5 pb-8">
        <label className="block text-[16px] font-semibold text-sand-900">When did it start? <span className="text-bad-600">*</span><input type="date" className="input mt-2 text-[16px]" value={d.start} max={today()} onChange={(e) => setD({ ...d, start: e.target.value })} /></label>
        <label className="mt-5 block text-[16px] font-semibold text-sand-900">When did it stop?<input type="date" className="input mt-2 text-[16px]" value={d.end} min={d.start} max={today()} onChange={(e) => setD({ ...d, end: e.target.value })} /><span className="mt-1 block text-sm font-normal text-sand-500">Leave empty if it has not stopped yet. You can add the date later.</span></label>
        <div className="mt-5 text-[16px] font-semibold text-sand-900">How heavy was it at its heaviest? <span className="text-bad-600">*</span></div>
        <div className="mt-2 space-y-2">{flows.map((f) => <Choice key={f} size="lg" label={`${f} · ${hint[f]}`} selected={d.flow === f} onClick={() => setD({ ...d, flow: f })} />)}</div>
        <textarea rows={2} className="input mt-4 text-[16px]" placeholder="Anything else you want to note (optional)" value={d.note} onChange={(e) => setD({ ...d, note: e.target.value })} />
        <button disabled={!d.start || !d.flow} onClick={() => { addPeriod(ME, { start: d.start, end: d.end || undefined, flow: d.flow!, note: d.note.trim() || undefined }); setD({ start: today(), end: '', flow: undefined, note: '' }); setAdding(false) }} className="btn-primary btn-lg mt-5 w-full">Save</button>
        <p className="mt-3 text-center text-sm font-semibold text-bad-700">Very heavy bleeding with dizziness or fainting can be an emergency. Call 911.</p>
      </div>
    </PhoneFrame>
  )

  return (
    <PhoneFrame>
      <PatientTopBar title="My cycle" back={<Link to="/patient/home" className="btn-ghost px-2 py-1 text-sm"><ArrowLeft size={16} /></Link>} />
      <div className="px-5 pb-8">
        <h1 className="font-display text-2xl font-semibold text-sand-900">My cycle</h1>
        <p className="mt-1 text-[15px] text-sand-600">Record when each period starts and stops, and how heavy it was.</p>

        {open
          ? <div className="mt-4 rounded-2xl border border-bad-600/25 bg-bad-100/60 p-4">
              <div className="flex items-center gap-2 text-[16px] font-semibold text-sand-900"><Droplet size={17} className="text-bad-700" /> Period in progress · day {days(open.start, today())}</div>
              <p className="text-sm text-sand-600">Started {fmt(open.start)} · {open.flow.toLowerCase()} so far</p>
              <div className="mt-3 text-sm font-medium text-sand-800">How heavy is it now?</div>
              <div className="mt-2 flex flex-wrap gap-2">{flows.map((f) => <button key={f} aria-pressed={open.flow === f} onClick={() => patchPeriod(open.id, { flow: f })} className={`rounded-full border px-3 py-2 text-sm ${open.flow === f ? 'border-sand-900 bg-sand-900 text-white' : 'border-sand-300 bg-white text-sand-700'}`}>{f}</button>)}</div>
              <label className="mt-3 block text-sm font-medium text-sand-800">It stopped on<input type="date" className="input mt-1 text-[16px]" value={endFor} min={open.start} max={today()} onChange={(e) => setEndFor(e.target.value)} /></label>
              <button onClick={() => patchPeriod(open.id, { end: endFor })} className="btn-primary mt-2 w-full"><Check size={16} /> My period stopped</button>
            </div>
          : <button onClick={() => setAdding(true)} className="btn-primary btn-lg mt-4 w-full"><Droplet size={18} /> My period started</button>}

        <div className="mt-6 flex items-center justify-between"><span className="eyebrow">History</span>{!open && <button onClick={() => setAdding(true)} className="flex items-center gap-1 text-sm font-medium text-teal-700"><Plus size={15} /> Add a past period</button>}</div>
        <ul className="mt-2 space-y-2">{periods.filter((p) => p.end).map((p, i, arr) => { const prev = arr[i + 1]; return (
          <li key={p.id} className="card p-3.5">
            <div className="flex items-start justify-between gap-3">
              <div><div className="text-[15px] font-semibold text-sand-900">{fmt(p.start)} to {fmt(p.end!)}</div><div className="text-sm text-sand-600">{days(p.start, p.end!)} days{prev ? ` · ${days(prev.start, p.start) - 1} days since the one before` : ''}</div></div>
              <span className="whitespace-nowrap rounded-full bg-sand-100 px-2.5 py-1 text-xs font-semibold text-sand-800">{p.flow}</span>
            </div>
            <div className="mt-2 flex gap-1" aria-hidden>{flows.map((f, k) => <span key={f} className={`h-1.5 flex-1 rounded-full ${k <= flows.indexOf(p.flow) ? 'bg-bad-600' : 'bg-sand-200'}`} />)}</div>
            {p.note && <p className="mt-2 text-sm text-sand-600">{p.note}</p>}
          </li>) })}</ul>

        <button onClick={() => setCycleState(ME, 'unset')} className="btn-ghost mt-5 w-full text-sm">I no longer have periods</button>
        <div className="mt-2"><ToConfirm>which patients are asked, and whether flow is recorded per day or per period</ToConfirm></div>
      </div>
    </PhoneFrame>
  )
}
