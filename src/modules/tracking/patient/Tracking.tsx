import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Check, ChevronRight, Droplet, FileUp, Mic, PencilLine, Plus, Trash2, Watch, X } from 'lucide-react'
import { PhoneFrame, PatientTopBar, Sheet } from '../../../components/PhoneFrame'
import { CompanionOrb } from '../../../components/CompanionOrb'
import { cycleState, useStore } from '../../../mock/store'
import { addEntry, defOf, entriesFor, fmtAt, nowLocal, outsideSuggestions, removeEntry, trackDefs, useTracking, type TrackDef, type TrackGroup } from '../../../mock/tracking'

const ME = 'P-0031'
const tabs: [TrackGroup, string][] = [['vitals', 'Vitals & measurements'], ['activity', 'Activity & travel'], ['outside', 'Outside treatments']]

/** A small trend line: the last readings, oldest to newest. Shows direction only; it does not judge the values. */
function Trend({ values }: { values: number[] }) {
  if (values.length < 2) return null
  const min = Math.min(...values), max = Math.max(...values), span = max - min || 1
  const pts = values.map((v, i) => [4 + (i * 72) / (values.length - 1), 24 - ((v - min) / span) * 20] as const)
  const last = pts[pts.length - 1]
  return <svg viewBox="0 0 80 28" className="h-7 w-20 shrink-0" aria-hidden><polyline points={pts.map((p) => p.join(',')).join(' ')} fill="none" stroke="#8a8478" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /><circle cx={last[0]} cy={last[1]} r="2.6" fill="#141414" /></svg>
}

/** What the companion understood from a voice note (sample). The patient confirms before anything is saved. */
const heard: { kind: string; values: Record<string, string> }[] = [
  { kind: 'workout', values: { type: 'Walking', minutes: '30', exertion: 'Moderate' } },
  { kind: 'bp', values: { sys: '118', dia: '76' } },
  { kind: 'outside', values: { kind: 'Treatment', name: 'Sauna', detail: '140 degrees', duration: '45 minutes' } },
]
const transcript = '"I walked for thirty minutes this morning and it felt moderate. My blood pressure was 118 over 76. Yesterday I did forty-five minutes of sauna at 140 degrees."'

export default function Tracking() {
  useStore(); useTracking()
  const [params] = useSearchParams()
  const [tab, setTab] = useState<TrackGroup>((params.get('tab') as TrackGroup) || 'vitals')
  const [form, setForm] = useState<TrackDef | null>(null)
  const [open, setOpen] = useState<string | null>(null)
  const [voice, setVoice] = useState<'off' | 'listening' | 'review'>(params.get('voice') ? 'listening' : 'off')
  const [keep, setKeep] = useState<number[]>([0, 1, 2])
  const [toast, setToast] = useState('')
  const defs = trackDefs.filter((d) => d.group === tab)
  const flash = (t: string) => { setToast(t); setTimeout(() => setToast(''), 2600) }

  return (
    <PhoneFrame>
      <PatientTopBar title="Health tracking" back={<Link to="/patient/home" className="btn-ghost px-2 py-1 text-sm"><ArrowLeft size={16} /></Link>} />
      <div className="px-5 pb-8">
        <h1 className="font-display text-2xl font-semibold text-sand-900">Health tracking</h1>
        <p className="mt-1 text-[15px] text-sand-600">Record a measurement whenever you take one, as many times a day as you like. Your care team sees it next to your check-ins.</p>

        <div className="mt-4 grid grid-cols-2 gap-2">
          <button onClick={() => { setVoice('listening'); setKeep([0, 1, 2]) }} className="card flex items-center gap-2.5 p-3 text-left"><CompanionOrb size={36} quiet /><span><span className="block text-sm font-semibold text-sand-900">Tell your companion</span><span className="block text-xs text-sand-500">Say it out loud</span></span></button>
          <button onClick={() => setForm(defs[0])} className="card flex items-center gap-2.5 p-3 text-left"><span className="flex h-9 w-9 items-center justify-center rounded-full bg-sand-100 text-sand-700"><PencilLine size={17} /></span><span><span className="block text-sm font-semibold text-sand-900">Fill in a form</span><span className="block text-xs text-sand-500">Type the numbers</span></span></button>
        </div>

        <div className="mt-5 flex gap-1 rounded-full bg-sand-100 p-1">{tabs.map(([k, l]) => <button key={k} onClick={() => { setTab(k); setOpen(null) }} aria-pressed={tab === k} className={`flex-1 rounded-full px-2 py-2 text-[12px] font-semibold leading-tight ${tab === k ? 'bg-sand-900 text-white' : 'text-sand-600'}`}>{l}</button>)}</div>

        {tab !== 'outside' && <ul className="mt-3 space-y-2">{defs.map((d) => { const list = entriesFor(ME, d.key); const latest = list[0]; const isOpen = open === d.key; return (
          <li key={d.key} className="card overflow-hidden">
            <div className="flex items-center gap-3 p-3.5">
              <button onClick={() => setOpen(isOpen ? null : d.key)} className="flex flex-1 items-center gap-3 text-left" aria-expanded={isOpen}>
                <span className="flex-1"><span className="block text-xs text-sand-500">{d.label}</span><span className="block text-[17px] font-semibold text-sand-900">{latest ? d.format(latest.values) : 'Nothing yet'}</span><span className="block text-xs text-sand-500">{latest ? `${fmtAt(latest.at)} · ${latest.source}` : d.hint}</span></span>
                {d.num && <Trend values={list.slice(0, 8).reverse().map((x) => d.num!(x.values))} />}
              </button>
              <button onClick={() => setForm(d)} aria-label={`Add ${d.label}`} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-teal-400 text-sand-900"><Plus size={18} /></button>
            </div>
            {isOpen && <div className="border-t border-sand-200 bg-sand-50 px-3.5 py-2">
              <div className="flex items-center justify-between text-xs text-sand-500"><span>History · {list.length} {list.length === 1 ? 'entry' : 'entries'}</span>{d.chartUnit && <span>Line shows {d.chartUnit}</span>}</div>
              <ul className="mt-1 divide-y divide-sand-200">{list.map((x) => <li key={x.id} className="flex items-center justify-between gap-2 py-2 text-sm"><span><span className="block font-medium text-sand-900">{d.format(x.values)}</span><span className="block text-xs text-sand-500">{fmtAt(x.at)} · {x.source}{x.note ? ` · ${x.note}` : ''}</span></span>{x.source === 'Entered by you' && <button onClick={() => removeEntry(x.id)} aria-label="Delete entry" className="p-1.5 text-sand-400"><Trash2 size={15} /></button>}</li>)}{list.length === 0 && <li className="py-2 text-sm text-sand-500">No entries yet.</li>}</ul>
            </div>}
          </li>) })}
          {tab === 'vitals' && cycleState(ME) === 'tracking' && <li><Link to="/patient/cycle" className="card flex items-center gap-3 p-3.5"><span className="flex h-9 w-9 items-center justify-center rounded-full bg-sand-100 text-sand-700"><Droplet size={17} /></span><span className="flex-1"><span className="block font-semibold text-sand-900">My cycle</span><span className="block text-xs text-sand-500">Record when a period starts, stops and how heavy it is</span></span><ChevronRight size={16} className="text-sand-400" /></Link></li>}
        </ul>}

        {tab === 'outside' && <>
          <p className="mt-3 text-sm text-sand-600">Anything done somewhere else: a sauna, a massage, a surgery or a test with another doctor. It helps your care team understand how you respond.</p>
          <button onClick={() => setForm(defOf('outside'))} className="btn-primary mt-3 w-full"><Plus size={15} /> Add a treatment or procedure</button>
          <ul className="mt-3 space-y-2">{entriesFor(ME, 'outside').map((x) => <li key={x.id} className="card p-3.5">
            <div className="flex items-start justify-between gap-2"><span><span className="block font-semibold text-sand-900">{x.values.name}</span><span className="block text-xs text-sand-500">{x.values.kind} · {fmtAt(x.at)}</span></span><button onClick={() => removeEntry(x.id)} aria-label="Delete entry" className="p-1 text-sand-400"><Trash2 size={15} /></button></div>
            <div className="mt-1 text-sm text-sand-700">{[x.values.detail, x.values.duration, x.values.where].filter(Boolean).join(' · ') || 'No details added'}</div>
            {x.values.anesthesia && <div className="text-xs text-sand-500">Anesthesia: {x.values.anesthesia}{x.values.anesthesiaType ? ` · ${x.values.anesthesiaType}` : ''}</div>}
            {x.file ? <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-sand-100 px-2.5 py-1 text-xs text-sand-700"><FileUp size={12} /> {x.file}</div> : x.values.kind === 'Procedure' && <Link to="/patient/records" className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-sand-900 underline">Upload the report</Link>}
          </li>)}</ul>
        </>}

        <Link to="/patient/devices" className="card mt-4 flex items-center gap-3 p-3.5"><span className="flex h-9 w-9 items-center justify-center rounded-full bg-teal-50 text-teal-700"><Watch size={17} /></span><span className="flex-1"><span className="block font-semibold text-sand-900">Connect a watch or device</span><span className="block text-xs text-sand-500">Sleep, steps, heart rate and more arrive by themselves</span></span><ChevronRight size={16} className="text-sand-400" /></Link>
        <p className="mt-4 rounded-xl bg-sand-100 px-3 py-2 text-xs leading-relaxed text-sand-600">Nobody watches these numbers live. Your care team reviews them during clinic hours. If a reading worries you or you feel very unwell, call 911.</p>
      </div>

      {form && <EntryForm def={form} onClose={() => setForm(null)} onPick={setForm} onSaved={(d) => { setForm(null); setTab(d.group); setOpen(d.key); flash(`${d.label} saved`) }} />}

      {voice !== 'off' && <Sheet label="Voice note">
        <div className="w-full rounded-t-3xl bg-white p-5 pb-7 text-center">
          <div className="flex justify-end"><button onClick={() => setVoice('off')} aria-label="Close" className="p-1 text-sand-500"><X size={18} /></button></div>
          {voice === 'listening' ? <>
            <div className="flex justify-center py-3"><CompanionOrb size={104} active /></div>
            <h2 className="font-display text-2xl font-semibold text-sand-900">I'm listening</h2>
            <p className="mt-1 text-[15px] text-sand-600">Tell me what you did or measured, in your own words. For example: a walk, a reading, a trip, a treatment somewhere else.</p>
            <button onClick={() => setVoice('review')} className="btn-primary btn-lg mt-4 w-full"><Mic size={16} /> I'm done talking</button>
          </> : <div className="text-left">
            <div className="flex items-center gap-3"><CompanionOrb size={44} quiet /><h2 className="font-display text-xl font-semibold text-sand-900">Here is what I understood</h2></div>
            <p className="mt-2 rounded-xl bg-sand-100 px-3 py-2 text-xs italic text-sand-600">{transcript}</p>
            <ul className="mt-3 space-y-2">{heard.map((h, i) => { const d = defOf(h.kind); const on = keep.includes(i); return (
              <li key={i}><button onClick={() => setKeep(on ? keep.filter((k) => k !== i) : [...keep, i])} aria-pressed={on} className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left ${on ? 'border-sand-900 bg-sand-50' : 'border-sand-200 opacity-60'}`}><span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border ${on ? 'border-sand-900 bg-sand-900 text-white' : 'border-sand-300'}`}>{on && <Check size={14} />}</span><span><span className="block text-xs text-sand-500">{d.label}</span><span className="block text-sm font-semibold text-sand-900">{d.format(h.values)}</span></span></button></li>) })}</ul>
            <p className="mt-2 text-xs text-sand-500">Untick anything I got wrong. Nothing is saved until you confirm.</p>
            <button disabled={keep.length === 0} onClick={() => { keep.forEach((i) => addEntry(heard[i].kind, nowLocal(), heard[i].values, { note: 'From a voice note' })); setVoice('off'); flash(`${keep.length} ${keep.length === 1 ? 'entry' : 'entries'} saved`) }} className="btn-primary btn-lg mt-3 w-full">Save {keep.length} {keep.length === 1 ? 'entry' : 'entries'}</button>
            <button onClick={() => setVoice('listening')} className="btn-ghost mt-1 w-full">Say it again</button>
          </div>}
        </div>
      </Sheet>}
      {toast && <div className="pointer-events-none absolute inset-x-5 bottom-5 z-40 rounded-xl bg-sand-900 px-4 py-3 text-center text-sm font-semibold text-white" role="status">{toast}</div>}
    </PhoneFrame>
  )
}

function EntryForm({ def, onClose, onSaved, onPick }: { def: TrackDef; onClose: () => void; onSaved: (d: TrackDef) => void; onPick: (d: TrackDef) => void }) {
  const [v, setV] = useState<Record<string, string>>({})
  const [at, setAt] = useState(nowLocal())
  const [note, setNote] = useState('')
  const [file, setFile] = useState('')
  const set = (k: string, val: string) => setV((p) => ({ ...p, [k]: val }))
  const ok = def.fields.every((f) => f.optional || (v[f.key] ?? '').trim() !== '')
  const procedure = def.key === 'outside' && v.kind === 'Procedure'
  return (
    <Sheet label={`Add ${def.label}`}>
      <div className="max-h-[92%] w-full overflow-y-auto rounded-t-3xl bg-white p-5 pb-7">
        <div className="flex items-center justify-between"><h2 className="font-display text-xl font-semibold text-sand-900">Add an entry</h2><button onClick={onClose} aria-label="Close" className="p-1 text-sand-500"><X size={18} /></button></div>
        <label className="mt-3 block"><span className="text-xs font-semibold text-sand-600">What are you recording?</span>
          <select className="input mt-1 text-[16px]" value={def.key} onChange={(e) => { setV({}); onPick(defOf(e.target.value)) }}>{trackDefs.map((d) => <option key={d.key} value={d.key}>{d.label}</option>)}</select></label>
        <div className="mt-3 space-y-3">{def.fields.map((f) => <div key={f.key}><span className="text-xs font-semibold text-sand-600">{f.label}{f.optional ? ' (optional)' : ''}</span>
          {f.type === 'select'
            ? <div className="mt-1 flex flex-wrap gap-1.5">{f.options!.map((o) => <button type="button" key={o} onClick={() => set(f.key, o)} aria-pressed={v[f.key] === o} className={`rounded-full border px-3 py-2 text-sm ${v[f.key] === o ? 'border-sand-900 bg-sand-900 font-semibold text-white' : 'border-sand-300 bg-white text-sand-700'}`}>{o}</button>)}</div>
            : <div className="mt-1 flex items-center gap-2"><input aria-label={f.label} className="input text-[16px]" inputMode={f.type === 'number' ? 'decimal' : undefined} placeholder={f.placeholder} value={v[f.key] ?? ''} onChange={(e) => set(f.key, f.type === 'number' ? e.target.value.replace(/[^\d.]/g, '') : e.target.value)} />{f.unit && <span className="shrink-0 text-sm text-sand-500">{f.unit}</span>}</div>}
          {def.key === 'outside' && f.key === 'name' && <div className="mt-1.5 flex flex-wrap gap-1.5">{outsideSuggestions.map((s) => <button type="button" key={s} onClick={() => set('name', s)} className="rounded-full bg-sand-100 px-2.5 py-1 text-xs text-sand-700">{s}</button>)}</div>}
        </div>)}
          {procedure && <div className="space-y-3 rounded-xl bg-sand-50 p-3">
            <div><span className="text-xs font-semibold text-sand-600">Were you put under anesthesia for it?</span><div className="mt-1 flex gap-1.5">{['Yes', 'No', 'Not sure'].map((o) => <button type="button" key={o} onClick={() => set('anesthesia', o)} aria-pressed={v.anesthesia === o} className={`rounded-full border px-3 py-2 text-sm ${v.anesthesia === o ? 'border-sand-900 bg-sand-900 font-semibold text-white' : 'border-sand-300 bg-white text-sand-700'}`}>{o}</button>)}</div></div>
            {v.anesthesia === 'Yes' && <div><span className="text-xs font-semibold text-sand-600">What type?</span><div className="mt-1 flex flex-wrap gap-1.5">{['General', 'Sedation', 'Spinal or epidural', 'Local', 'Not sure'].map((o) => <button type="button" key={o} onClick={() => set('anesthesiaType', o)} aria-pressed={v.anesthesiaType === o} className={`rounded-full border px-3 py-2 text-sm ${v.anesthesiaType === o ? 'border-sand-900 bg-sand-900 font-semibold text-white' : 'border-sand-300 bg-white text-sand-700'}`}>{o}</button>)}</div></div>}
            <div><span className="text-xs font-semibold text-sand-600">Operative or procedure report</span>
              {file ? <div className="mt-1 flex items-center justify-between rounded-xl border border-sand-200 bg-white px-3 py-2 text-sm"><span className="flex items-center gap-1.5"><FileUp size={14} /> {file}</span><button type="button" onClick={() => setFile('')} className="text-xs text-sand-500 underline">Remove</button></div>
                : <button type="button" onClick={() => setFile('Operative_report.pdf')} className="btn-secondary mt-1 w-full"><FileUp size={15} /> Upload the report</button>}</div>
          </div>}
          <label className="block"><span className="text-xs font-semibold text-sand-600">Date and time</span><input type="datetime-local" className="input mt-1 text-[16px]" value={at} max={nowLocal()} onChange={(e) => setAt(e.target.value)} /></label>
          <label className="block"><span className="text-xs font-semibold text-sand-600">Note (optional)</span><textarea className="input mt-1 text-[16px]" rows={2} value={note} onChange={(e) => setNote(e.target.value)} /></label>
        </div>
        <button disabled={!ok || !at} onClick={() => { addEntry(def.key, at, v, { note: note.trim() || undefined, file: file || undefined }); onSaved(def) }} className="btn-primary btn-lg mt-4 w-full">Save</button>
      </div>
    </Sheet>
  )
}
