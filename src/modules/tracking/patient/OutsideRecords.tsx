import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Camera, FileText, FileUp, Plus, Trash2, X } from 'lucide-react'
import { PhoneFrame, PatientTopBar, Sheet } from '../../../components/PhoneFrame'
import { addRecord, outsideRecords, recordTypes, removeRecord, useTracking } from '../../../mock/tracking'

const day = (iso: string) => new Date(`${iso}T12:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })

/** Records made somewhere else (another doctor, clinic, lab or hospital), uploaded by the patient at any time. */
export default function OutsideRecords() {
  useTracking()
  const [adding, setAdding] = useState(false)
  const [type, setType] = useState('')
  const [from, setFrom] = useState('')
  const [date, setDate] = useState('')
  const [file, setFile] = useState('')
  const [note, setNote] = useState('')
  const reset = () => { setAdding(false); setType(''); setFrom(''); setDate(''); setFile(''); setNote('') }
  const list = outsideRecords()
  return (
    <PhoneFrame>
      <PatientTopBar title="Outside records" back={<Link to="/patient/home" className="btn-ghost px-2 py-1 text-sm"><ArrowLeft size={16} /></Link>} />
      <div className="px-5 pb-8">
        <h1 className="font-display text-2xl font-semibold text-sand-900">Records from other providers</h1>
        <p className="mt-1 text-[15px] text-sand-600">Had a test, a visit or a procedure with another doctor or clinic? Upload the document here so your care team has the full picture.</p>
        <button onClick={() => setAdding(true)} className="btn-primary btn-lg mt-4 w-full"><Plus size={16} /> Upload a document</button>

        <div className="mt-6 flex items-center justify-between"><span className="eyebrow">What you have sent</span><span className="text-xs text-sand-500">{list.length} {list.length === 1 ? 'document' : 'documents'}</span></div>
        <ul className="mt-2 space-y-2">{list.map((r) => <li key={r.id} className="card p-3.5">
          <div className="flex items-start gap-3"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-teal-50 text-teal-700"><FileText size={17} /></span>
            <span className="flex-1"><span className="block font-semibold text-sand-900">{r.type}</span><span className="block text-xs text-sand-500">{r.from} · {day(r.date)}</span><span className="mt-1 block text-xs text-sand-700">{r.file}</span>{r.note && <span className="block text-xs text-sand-500">{r.note}</span>}</span>
            {r.status === 'Sent to your care team' && <button onClick={() => removeRecord(r.id)} aria-label="Remove document" className="p-1 text-sand-400"><Trash2 size={15} /></button>}</div>
          <div className="mt-2 inline-block rounded-full bg-sand-100 px-2.5 py-1 text-xs font-semibold text-sand-800">{r.status}</div>
        </li>)}{list.length === 0 && <li className="text-sm text-sand-500">Nothing uploaded yet.</li>}</ul>
        <p className="mt-4 rounded-xl bg-sand-100 px-3 py-2 text-xs leading-relaxed text-sand-600">Your care team looks at new documents within 1–2 business days. Uploading a document is not a way to report something urgent; in an emergency call 911.</p>
      </div>

      {adding && <Sheet label="Upload a document">
        <div className="max-h-[92%] w-full overflow-y-auto rounded-t-3xl bg-white p-5 pb-7">
          <div className="flex items-center justify-between"><h2 className="font-display text-xl font-semibold text-sand-900">Upload a document</h2><button onClick={reset} aria-label="Close" className="p-1 text-sand-500"><X size={18} /></button></div>
          <div className="mt-3"><span className="text-xs font-semibold text-sand-600">What kind of document is it?</span>
            <div className="mt-1 flex flex-wrap gap-1.5">{recordTypes.map((t) => <button key={t} onClick={() => setType(t)} aria-pressed={type === t} className={`rounded-full border px-3 py-2 text-sm ${type === t ? 'border-sand-900 bg-sand-900 font-semibold text-white' : 'border-sand-300 bg-white text-sand-700'}`}>{t}</button>)}</div></div>
          <label className="mt-3 block"><span className="text-xs font-semibold text-sand-600">Which doctor, clinic or lab is it from?</span><input className="input mt-1 text-[16px]" placeholder="Name of the provider or clinic" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
          <label className="mt-3 block"><span className="text-xs font-semibold text-sand-600">Date on the document</span><input type="date" className="input mt-1 text-[16px]" value={date} onChange={(e) => setDate(e.target.value)} /></label>
          <div className="mt-3"><span className="text-xs font-semibold text-sand-600">The document</span>
            {file ? <div className="mt-1 flex items-center justify-between rounded-xl border border-sand-200 px-3 py-2.5 text-sm"><span className="flex items-center gap-1.5"><FileUp size={14} /> {file}</span><button onClick={() => setFile('')} className="text-xs text-sand-500 underline">Remove</button></div>
              : <div className="mt-1 grid grid-cols-2 gap-2"><button onClick={() => setFile('Document.pdf')} className="btn-secondary"><FileUp size={15} /> Choose a file</button><button onClick={() => setFile('Photo_of_document.jpg')} className="btn-secondary"><Camera size={15} /> Take a photo</button></div>}</div>
          <label className="mt-3 block"><span className="text-xs font-semibold text-sand-600">Anything we should know? (optional)</span><textarea className="input mt-1 text-[16px]" rows={2} value={note} onChange={(e) => setNote(e.target.value)} /></label>
          <button disabled={!type || !from.trim() || !date || !file} onClick={() => { addRecord({ type, from: from.trim(), date, file, note: note.trim() || undefined }); reset() }} className="btn-primary btn-lg mt-4 w-full">Send to my care team</button>
        </div>
      </Sheet>}
    </PhoneFrame>
  )
}
