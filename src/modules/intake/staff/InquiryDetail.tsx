import React, { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Check, ChevronDown, Copy, EyeOff, FileText, Sparkles, Upload, UserCheck, UserPlus } from 'lucide-react'
import { Breadcrumb, Card, Field, Tabs, Notice } from '../../../components/ui'
import { emailTemplates, fill } from '../../../mock/emailTemplates'
import { ageOf } from '../../../mock/demographics'
import { statusLook } from './InquiryList'
import type { Inquiry, InquiryStatus } from '../../../mock/types'
import { addInquiry, currentUser, inquiryById, inquiryStatuses, notify, patchInquiry, useStore, insuranceOf, insurancePlans, priorityOf, inquiryAge, preferredName, fmtDate, fmtTime, addInquiryNote, addTask, noteKinds, notesForInquiry, interviewLinkSent, interviewOf, sendInterviewLink } from '../../../mock/store'

/** One inquiry: the data the advisor collects before admission (as listed by the clinic), the internal
 *  assessment, and the status. This is NOT a patient record; accepting it is what adds the person to the patient list. */
const heardWithName = ['Friend', 'Patient', 'Physician', 'Chat board']
const heardOptions = ['Friend', 'Patient', 'Physician', 'Chat board', 'Google search', 'Instagram', 'Facebook', 'Helixona website', 'Event or talk', 'Other']
const seg = (on: boolean) => `flex-1 whitespace-nowrap rounded-xl border px-3 py-2.5 text-sm font-medium ${on ? 'border-teal-500 bg-teal-50 text-sand-900' : 'border-sand-300 bg-white text-sand-600 hover:border-sand-400'}`
const zips: Record<string, [string, string]> = { '92618': ['Irvine', 'CA'], '92660': ['Newport Beach', 'CA'], '92691': ['Mission Viejo', 'CA'], '92651': ['Laguna Beach', 'CA'], '92653': ['Laguna Hills', 'CA'], '92626': ['Costa Mesa', 'CA'], '92705': ['Santa Ana', 'CA'], '92648': ['Huntington Beach', 'CA'], '92782': ['Tustin', 'CA'], '92677': ['Laguna Niguel', 'CA'], '89101': ['Las Vegas', 'NV'], '85001': ['Phoenix', 'AZ'] }

const respectLevels: [string, string, string][] = [
  ['', 'Not yet assessed', 'The default until the advisor completes the evaluation.'],
  ['1', 'Respectful & Collaborative', 'Communicates respectfully, asks questions, expresses concerns appropriately, and participates in a productive conversation.'],
  ['2', 'Distressed but Respectful', 'May be frustrated, emotional, skeptical, or overwhelmed, but does not engage in personal attacks, harassment, or intimidation.'],
  ['3', 'Communication Support Needed', 'Interaction includes significant interruptions, raised voice, or difficulty sustaining productive communication. Context and possible accommodations should be explored.'],
  ['4', 'Significant Boundary Concerns', 'Repeated personal insults, demeaning statements, or hostile behavior continue after respectful clarification of communication expectations.'],
  ['5', 'Threatening or Abusive Conduct', 'Credible threats, intimidating conduct, discriminatory harassment, or other behavior creating a specific safety concern.'],
]
const reviewReasons = ['Patient level', 'Mutual respect assessment', 'Insurance', 'Distance or travel', 'Finances', 'Clinical fit', 'Other']
const waitlistReasons = ['No opening in the program right now', 'Waiting for insurance information', 'Waiting for documents', 'Person asked to start later', 'Provider capacity', 'Other']
const extraForms = ['Travel and driver arrangement (lives more than 40 minutes away)', 'Insurance plan document request', 'Records release authorization', 'Financial commitment acknowledgment']
const fmtPhone = (v: string) => { const d = v.replace(/\D/g, '').slice(0, 10); return d.length > 6 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : d.length > 3 ? `(${d.slice(0, 3)}) ${d.slice(3)}` : d }
const money = (k1: string, k2: string, input: (k: string, ph?: string) => React.ReactNode) => <div className="flex items-center gap-2"><span className="text-sand-500">$</span>{input(k1, 'Total')}<span className="whitespace-nowrap text-xs text-sand-500">met $</span>{input(k2, 'Amount met')}</div>
function UploadSlot({ label, value, onPick }: { label: string; value?: string; onPick: (name: string) => void }) {
  return <label className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2.5 text-sm ${value ? 'border-ok-600/30 bg-ok-100 text-ok-700' : 'border-dashed border-sand-300 bg-sand-50 text-sand-700 hover:bg-sand-100'}`}>{value ? <Check size={15} /> : <Upload size={15} />}<span className="min-w-0 flex-1 truncate"><strong>{label}</strong>{value ? ` · ${value}` : ''}</span><span className="text-xs">{value ? 'Replace' : 'Upload'}</span><input type="file" className="hidden" onChange={(e) => { const n = e.target.files?.[0]?.name; if (n) onPick(n) }} /></label>
}

function Choice3({ value, onChange, options }: { value: string; onChange: (v: string) => void; options: string[] }) {
  return <div className="flex gap-2">{options.map((o) => <button key={o} type="button" onClick={() => onChange(o)} aria-pressed={value === o} className={seg(value === o)}>{o}</button>)}</div>
}
const Internal = () => <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-plum-100 px-2 py-0.5 text-[11px] font-medium text-plum-600"><EyeOff size={11} /> Internal use only</span>

export default function InquiryDetail() {
  useStore()
  const { id = '' } = useParams()
  const nav = useNavigate()
  const me = currentUser()
  const isNew = id === 'new'
  const inq = isNew ? undefined : inquiryById(id)
  const [f, setF] = useState<Record<string, string>>((): Record<string, string> => inq ? {
    first: inq.name.split(' ')[0], last: inq.name.split(' ').slice(1).join(' '), preferred: preferredName(inq) ?? '', dob: `${2026 - inquiryAge(inq)}-03-14`, sex: '', street: '', zip: Object.keys(zips).find((z) => zips[z][0] === inq.city) ?? '', city: inq.city, state: inq.state, phone: '(949) 555-0100', inDedTotal: '1,500', inDedMet: '900', inOopTotal: '5,000', inOopMet: '1,800', email: `${inq.name.split(' ')[0].toLowerCase()}@example.com`,
    path: inq.pathway === 'Complex Chronic' ? 'chronic' : 'optimization', payer: insuranceOf(inq) === 'Cash' ? 'Cash' : 'Insurance', insurer: insuranceOf(inq) === 'Cash' ? '' : insuranceOf(inq), oonDoc: 'Not yet', dedTotal: '3,000', dedMet: '1,250', oopTotal: '8,000', oopMet: '2,400',
    heard: /Referral · Dr/.test(inq.source) ? 'Physician' : /existing patient/.test(inq.source) ? 'Patient' : /Instagram/.test(inq.source) ? 'Instagram' : /Google/.test(inq.source) ? 'Google search' : 'Helixona website', heardName: /Dr\. Patel/.test(inq.source) ? 'Dr. Patel' : '',
    struggling: inq.reason, history: '', howLong: 'More than 2 years', specialists: '4', commit: 'Yes', iv: 'Discuss', submitted: '2026-10-06', screened: '', level: '', priority: priorityOf(inq), advisorNotes: '', teamReview: '', decisionDate: '', notified: '', denyReason: '', goal: '', goalOther: '', heardDetails: '',
  } : { path: '', payer: '', commit: '', iv: '', heard: '', submitted: '2026-10-09', oonDoc: 'Not yet' })
  const set = (k: string, v: string) => setF((x) => ({ ...x, [k]: v }))
  const setZip = (v: string) => setF((x) => ({ ...x, zip: v, ...(zips[v] ? { city: zips[v][0], state: zips[v][1] } : {}) }))
  const fullName = `${f.first ?? ''} ${f.last ?? ''}`.trim()
  const age = /^\d{4}-\d{2}-\d{2}$/.test(f.dob ?? '') ? ageOf(`${f.dob.slice(5, 7)}/${f.dob.slice(8, 10)}/${f.dob.slice(0, 4)}`) : undefined
  const got = (v?: string) => (v ? `$${v}` : 'requested, not yet received')
  const us = (iso?: string) => (iso ? `${iso.slice(5, 7)}.${iso.slice(8, 10)}.${iso.slice(2, 4)}` : 'not yet')
  const notes = inq ? notesForInquiry(inq.id) : []
  const summaryLines = [f.struggling ?? '', f.howLong ?? '',
    f.payer === 'Cash' ? 'Cash patient' : (f.insurer === 'Other' ? f.insurerOther : f.insurer) || 'Insurance not recorded',
    ...(f.payer === 'Cash' ? [] : [`Plan doc: ${f.planDoc ? 'received' : 'requested, not yet received'}`, `In-network deductible: ${got(f.inDedTotal)}${f.inDedMet ? ` · met $${f.inDedMet}` : ''}`, `OON deductible: ${got(f.dedTotal)}${f.dedMet ? ` · met $${f.dedMet}` : ''}`, `OON out-of-pocket max: ${got(f.oopTotal)}${f.oopMet ? ` · met $${f.oopMet}` : ''}`]),
    `Heard from: ${f.heard || 'not recorded'}${f.heardName ? `, ${f.heardName}` : ''}`,
    `Age ${age ?? 'not recorded'}${f.sex ? ` · ${f.sex}` : ''}`, `Applied ${us(f.submitted)}`, `Screened ${us(f.screened)}`, [f.city, f.state].filter(Boolean).join(', ') || 'City not recorded',
    `Specialists: ${f.specialists || 'not recorded'}`, `IVs: ${f.iv || 'not asked'}`, `Time commitment: ${f.commit || 'not asked'}`,
    `Level ${f.level || 'not set'} · priority ${f.priority || 'not set'} · respect assessment ${f.respect || 'not yet assessed'}`]
  const [sec, setSec] = useState('about')
  const [mail, setMail] = useState({ id: '', subject: '', body: '' })
  const pickMail = (id: string) => { const t = emailTemplates.find((x) => x.id === id); const v = { 'First name': f.preferred || f.first || '', 'Advisor': me.name.split(' · ')[0] }; setMail(t ? { id, subject: fill(t.subject, v), body: fill(t.body, v) } : { id: '', subject: '', body: '' }) }
  const [note, setNote] = useState({ kind: 'Call', text: '', remind: false, due: '', time: '', task: '' })
  const [formSent, setFormSent] = useState<string[]>([])
  const [docs, setDocs] = useState<string[]>(inq ? ['Lab results · Sep 2026.pdf', 'Records from previous specialist.pdf'] : [])
  const [analysis, setAnalysis] = useState<'none' | 'reading' | 'done'>('none')
  const status: InquiryStatus = inq?.status ?? 'Lead received'
  const owner = inq?.owner ?? me.name
  const input = (k: string, ph = '', type = 'text') => <input type={type} className="input" value={f[k] ?? ''} placeholder={ph} onChange={(e) => set(k, e.target.value)} />
  const setStatus = (st: InquiryStatus) => { if (!inq) return; patchInquiry(inq.id, { status: st }); notify(st === 'Waitlisted' ? 'Waitlisted · added to the email list' : st === 'Denied' ? 'Declined · choose whether to keep in contact' : `Status: ${st}`) }
  const create = () => {
    const newId = addInquiry({ name: fullName, pathway: f.path === 'optimization' ? 'Health Optimization (L2/L3)' : 'Complex Chronic', source: f.heard ? `${f.heard}${f.heardName ? ' · ' + f.heardName : ''}` : 'Phone call', city: f.city || '—', state: f.state || 'CA', reason: f.struggling || f.goal || '—', status: 'Lead received', owner: me.name } as Omit<Inquiry, 'id' | 'receivedAt'>)
    notify(`Inquiry saved for ${fullName} · it is an inquiry, not a patient`); nav(`/staff/inquiries/${newId}`)
  }
  if (!isNew && !inq) return <Notice tone="bad">Inquiry not found.</Notice>

  return (
    <>
      <Breadcrumb items={[{ label: 'Inquiries', to: '/staff/inquiries' }, { label: isNew ? 'New inquiry' : inq!.name }]} />
      {/* A coloured band so nobody mistakes this page for a patient record */}
      <div className="mb-5 rounded-2xl border border-plum-600/25 bg-plum-100/60 px-5 py-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-plum-600">Inquiry · not a patient</div>
            <h1 className="font-display text-3xl font-semibold text-sand-900">{isNew ? 'New inquiry' : inq!.name}</h1>
            <p className="mt-0.5 text-sm text-sand-600">{isNew ? 'Record a call or a walk-in the same way the website form does. Nothing is sent to the person.' : `Received ${inq!.receivedAt} · no chart, no invitation and no charges until accepted.`}</p>
          </div>
          {!isNew && <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-2 text-xs font-medium text-sand-600">Status
              <span className="relative inline-flex items-center">
                <select aria-label="Change status" value={status} onChange={(e) => setStatus(e.target.value as InquiryStatus)} style={{ color: statusLook[status].color, background: statusLook[status].tint, borderColor: statusLook[status].color + '66' }} className="cursor-pointer appearance-none rounded-full border py-2 pl-4 pr-9 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-teal-400">{inquiryStatuses.map((st) => <option key={st} value={st}>{st}</option>)}</select>
                <ChevronDown size={15} className="pointer-events-none absolute right-3" style={{ color: statusLook[status].color }} />
              </span>
            </label>
            {owner === 'Unassigned'
              ? <button onClick={() => { patchInquiry(inq!.id, { owner: me.name }); notify('This inquiry is now yours') }} className="btn-primary"><UserCheck size={15} /> Take ownership</button>
              : <span className="inline-flex items-center gap-2 rounded-full border border-sand-300 bg-white px-3 py-1.5 text-sm"><UserCheck size={14} className="text-teal-700" />Owner: <strong>{owner}</strong>{owner !== me.name && <button onClick={() => { patchInquiry(inq!.id, { owner: me.name }); notify(`Taken over from ${owner} · recorded`) }} className="text-xs text-teal-700 underline">take over</button>}</span>}
          </div>}
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <Tabs value={sec} onChange={setSec} tabs={[{ key: 'about', label: 'Contact' }, { key: 'insurance', label: 'Insurance' }, { key: 'health', label: 'Health' }, { key: 'docs', label: 'Documents' }, ...(isNew ? [] : [{ key: 'admission', label: 'Assessment & admission' }])]} />
          {sec === 'about' && <>
          <Card title="What brings them to Helixona?" subtitle="The same two options as the website.">
            <div className="grid gap-3 sm:grid-cols-2">
              {([['chronic', 'Chronic or Complex Chronic Recovery', 'Living with an ongoing or complex health condition; wants a deeper, treatment-focused approach.'], ['optimization', 'Health Optimization', 'Wants to improve or protect health through individual therapies, experiences or targeted programs.']] as const).map(([k, t, d]) => (
                <button key={k} type="button" onClick={() => set('path', k)} aria-pressed={f.path === k} className={`rounded-xl border p-4 text-left ${f.path === k ? 'border-teal-500 bg-teal-50' : 'border-sand-300 bg-white hover:border-sand-400'}`}><span className="block font-display text-xl font-semibold text-sand-900">{t}</span><span className="mt-1 block text-sm text-sand-600">{d}</span></button>))}
            </div>
            {f.path === 'optimization' && <div className="mt-4"><Field label="What are they looking for?" required>
              <div className="grid gap-2 sm:grid-cols-2">{['Provider visit to build an optimization plan', 'Diagnostics and lab work', 'Therapies (IV, red light, nano bath, salt room…)', 'Not sure yet', 'Other'].map((o) => <button key={o} type="button" onClick={() => set('goal', o)} aria-pressed={f.goal === o} className={`rounded-xl border px-3 py-2.5 text-left text-sm font-medium ${f.goal === o ? 'border-teal-500 bg-teal-50 text-sand-900' : 'border-sand-300 bg-white text-sand-700'}`}>{o}</button>)}</div>
              {f.goal === 'Other' && <input autoFocus className="input mt-2" placeholder="Write what they are looking for" value={f.goalOther ?? ''} onChange={(e) => set('goalOther', e.target.value)} />}
            </Field></div>}
          </Card>
          </>}

          {sec === 'about' && <>
          <Card title="Contact">
            <div className="grid gap-4 sm:grid-cols-6">
              <div className="sm:col-span-2"><Field label="First name" required>{input('first')}</Field></div>
              <div className="sm:col-span-2"><Field label="Last name" required>{input('last')}</Field></div>
              <div className="sm:col-span-2"><Field label="Preferred name / nickname">{input('preferred', 'What they like to be called')}</Field></div>
              <div className="sm:col-span-2"><Field label="Date of birth">{input('dob', '', 'date')}</Field></div>
              <div className="sm:col-span-1"><Field label="Age"><div className="input bg-sand-100 text-sand-700" aria-live="polite">{age !== undefined && age >= 0 ? age : '—'}</div></Field></div>
              <div className="sm:col-span-3"><Field label="Biological sex"><Choice3 value={f.sex ?? ''} onChange={(v) => set('sex', v)} options={['Female', 'Male', 'Intersex']} /></Field></div>
              <div className="sm:col-span-6"><Field label="Address">{input('street', 'Street and number')}</Field></div>
              <div className="sm:col-span-2"><Field label="ZIP code" hint="Fills in the city and state"><input className="input" inputMode="numeric" maxLength={5} value={f.zip ?? ''} placeholder="92618" onChange={(e) => setZip(e.target.value.replace(/\D/g, ''))} /></Field></div>
              <div className="sm:col-span-3"><Field label="City">{input('city')}</Field></div>
              <div className="sm:col-span-1"><Field label="State">{input('state')}</Field></div>
              <div className="sm:col-span-3"><Field label="Phone" required hint="Type the digits only"><input className="input" inputMode="numeric" placeholder="9495550100" value={f.phone ?? ''} onChange={(e) => set('phone', fmtPhone(e.target.value))} /></Field></div>
              <div className="sm:col-span-3"><Field label="Email">{input('email', '', 'email')}</Field></div>
            </div>
          </Card>
          </>}

          {sec === 'insurance' && <>
          <Card title="Insurance">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Cash or insurance patient?" required><Choice3 value={f.payer ?? ''} onChange={(v) => set('payer', v)} options={['Insurance', 'Cash']} /></Field>
              {f.payer !== 'Cash' && <Field label="Insurance plan"><select className="input" value={insurancePlans.includes(f.insurer ?? '') || !f.insurer ? f.insurer ?? '' : 'Other'} onChange={(e) => { set('insurer', e.target.value); if (inq && e.target.value !== 'Other') patchInquiry(inq.id, { insurance: e.target.value }) }}><option value="">Select…</option>{insurancePlans.map((p) => <option key={p}>{p}</option>)}<option>Other</option></select>
                {f.insurer === 'Other' && <input autoFocus className="input mt-2" placeholder="Type the insurance plan" value={f.insurerOther ?? ''} onChange={(e) => set('insurerOther', e.target.value)} />}</Field>}
            </div>
            {f.payer !== 'Cash' && <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Field label="In-network deductible · this year">{money('inDedTotal', 'inDedMet', input)}</Field>
              <Field label="In-network out-of-pocket maximum · this year">{money('inOopTotal', 'inOopMet', input)}</Field>
              <Field label="Out-of-network deductible · this year">{money('dedTotal', 'dedMet', input)}</Field>
              <Field label="Out-of-network out-of-pocket maximum · this year">{money('oopTotal', 'oopMet', input)}</Field>
              <div><div className="label">Primary insurance card</div><div className="grid gap-2 sm:grid-cols-2"><UploadSlot label="Front" value={f.card1f} onPick={(n) => set('card1f', n)} /><UploadSlot label="Back" value={f.card1b} onPick={(n) => set('card1b', n)} /></div></div>
              <div><div className="label">Secondary / supplemental card</div><div className="grid gap-2 sm:grid-cols-2"><UploadSlot label="Front" value={f.card2f} onPick={(n) => set('card2f', n)} /><UploadSlot label="Back" value={f.card2b} onPick={(n) => set('card2b', n)} /></div></div>
              <div><div className="label">Insurance plan document</div><UploadSlot label="Plan document" value={f.planDoc} onPick={(n) => { set('planDoc', n); set('oonDoc', 'Yes') }} /></div>
              <div><div className="label">Insurance plan analysis</div><UploadSlot label="Plan analysis" value={f.planAnalysis} onPick={(n) => set('planAnalysis', n)} /><p className="help mt-1">Needed for the admissions meeting.</p></div>
              <div className="sm:col-span-2"><Field label="Out-of-network plan document submitted (if applicable)"><Choice3 value={f.oonDoc ?? ''} onChange={(v) => set('oonDoc', v)} options={['Yes', 'Not yet', 'Does not apply']} /></Field></div>
            </div>}
          </Card>
          </>}

          {sec === 'about' && <>
          <Card title="How did they hear about us?">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Source"><select className="input" value={f.heard ?? ''} onChange={(e) => set('heard', e.target.value)}><option value="">Select…</option>{heardOptions.map((o) => <option key={o}>{o}</option>)}</select></Field>
              {heardWithName.includes(f.heard ?? '') && <Field label={f.heard === 'Chat board' ? 'Which chat board?' : `${f.heard}'s name`} required>{input('heardName', f.heard === 'Physician' ? 'Physician and practice' : 'Name')}</Field>}
              <div className="sm:col-span-2"><Field label="Details (optional)">{input('heardDetails', 'Anything else about how they found us')}</Field></div>
            </div>
          </Card>
          </>}

          {sec === 'health' && <>
          <Card title="Health">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2"><Field label="What they are struggling with right now" required><textarea rows={2} className="input" value={f.struggling ?? ''} onChange={(e) => set('struggling', e.target.value)} /></Field></div>
              <div className="sm:col-span-2"><Field label="Health history"><textarea rows={3} className="input" value={f.history ?? ''} onChange={(e) => set('history', e.target.value)} placeholder="Diagnoses, treatments tried, what helped" /></Field></div>
              <Field label="How long have they been struggling"><select className="input" value={f.howLong ?? ''} onChange={(e) => set('howLong', e.target.value)}><option value="">Select…</option>{['Less than 6 months', '6 to 12 months', '1 to 2 years', 'More than 2 years', 'More than 5 years', 'More than 10 years', 'More than 20 years'].map((o) => <option key={o}>{o}</option>)}</select></Field>
              <Field label="How many specialists they have seen"><select className="input" value={f.specialists ?? ''} onChange={(e) => set('specialists', e.target.value)}><option value="">Select…</option>{['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10+', '20+'].map((n) => <option key={n}>{n}</option>)}</select></Field>
              <Field label="Willing to commit time to treatment 1–3 times per week"><Choice3 value={f.commit ?? ''} onChange={(v) => set('commit', v)} options={['Yes', 'No', 'Discuss']} /></Field>
              <Field label="Willing to receive IV infusions if recommended"><Choice3 value={f.iv ?? ''} onChange={(v) => set('iv', v)} options={['Yes', 'No', 'Discuss']} /></Field>
            </div>
          </Card>
          </>}

          {sec === 'docs' && <>
          <Card title="Documents and AI analysis" subtitle="Upload what the person sends (records, labs, insurance plan). The AI Agent reads them and drafts a summary for the advisor.">
            <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-sand-300 bg-sand-50 px-4 py-4 text-sm text-sand-700 hover:bg-sand-100"><Upload size={18} /><span><strong>Upload documents</strong> · PDF, photo or scan</span><input type="file" multiple className="hidden" onChange={(e) => { const names = Array.from(e.target.files ?? []).map((x) => x.name); if (names.length) { setDocs([...docs, ...names]); setAnalysis('none') } }} /></label>
            {docs.length > 0 && <ul className="mt-3 divide-y divide-sand-100 rounded-xl border border-sand-200">{docs.map((d) => <li key={d} className="flex items-center justify-between gap-3 px-3 py-2 text-sm"><span className="flex items-center gap-2 text-sand-800"><FileText size={15} className="text-sand-500" />{d}</span><span className="text-xs text-sand-500">Uploaded by {me.name}</span></li>)}</ul>}
            <button disabled={docs.length === 0 || analysis === 'reading'} onClick={() => { setAnalysis('reading'); setTimeout(() => setAnalysis('done'), 1200) }} className="btn-secondary mt-3"><Sparkles size={15} /> {analysis === 'reading' ? 'Reading the documents…' : analysis === 'done' ? 'Analyze again' : 'Analyze with the AI Agent'}</button>
            {analysis === 'done' && <div className="mt-3 rounded-xl border border-plum-600/30 bg-plum-100/50 p-4 text-sm text-sand-800">
              <div className="flex items-center gap-2 font-semibold text-sand-900"><Sparkles size={15} /> AI Agent summary · draft <span className="rounded-md border border-dashed border-plum-600/40 px-1.5 py-0.5 text-[10.5px] font-semibold uppercase tracking-wide text-plum-600">Sample</span></div>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                <li><strong>Reported conditions:</strong> long-standing fatigue and joint pain; prior work-up by 4 specialists.</li>
                <li><strong>Labs found:</strong> one panel from Sep 2026; inflammatory markers above the lab's range, thyroid within range.</li>
                <li><strong>Current medications listed:</strong> 3 prescriptions, 2 supplements.</li>
                <li><strong>Insurance:</strong> out-of-network plan document not found in the uploads.</li>
                <li><strong>Missing:</strong> imaging reports mentioned in the records, photo ID.</li>
              </ul>
              <p className="mt-2 text-xs text-sand-600">Read from {docs.length} document{docs.length === 1 ? '' : 's'} · {new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}. A draft to save reading time, not a clinical opinion. Check it against the documents before the admission review.</p>
            </div>}
          </Card>
          </>}

          {sec === 'admission' && <>
          {!isNew && <Card title={<span className="flex items-center">Assessment and admission<Internal /></span>} subtitle="Never shown to the person. Kept apart from the medical record.">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Application / inquiry submitted">{input('submitted', '', 'date')}</Field>
              <Field label="Assessment / screening complete">{input('screened', '', 'date')}</Field>
              <Field label="Patient level"><Choice3 value={f.level ?? ''} onChange={(v) => set('level', v)} options={['1', '2', '3']} /></Field>
              <Field label="Patient priority"><Choice3 value={f.priority ?? ''} onChange={(v) => { set('priority', v); if (inq) patchInquiry(inq.id, { priority: v }) }} options={['High', 'Mid', 'Low']} /></Field>
              <div className="sm:col-span-2">
                <div className="label">Patient interaction & mutual respect assessment <span className="text-bad-600">*</span></div>
                <p className="help mb-2">Completed by the advisor after the interview. Stays "Not yet assessed" until someone chooses a level; no level is ever assigned automatically.</p>
                <div className="space-y-2">{respectLevels.map(([n, name, def]) => { const on = (f.respect ?? '') === n; return (
                  <button key={n || 'none'} type="button" role="radio" aria-checked={on} onClick={() => set('respect', n)} className={`flex w-full items-start gap-3 rounded-xl border px-3.5 py-2.5 text-left ${on ? 'border-sand-900 bg-teal-50' : 'border-sand-300 bg-white hover:bg-sand-50'}`}>
                    <span className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-bold ${on ? 'bg-sand-900 text-white' : 'bg-sand-100 text-sand-700'}`}>{n || '–'}</span>
                    <span><span className="block text-sm font-semibold text-sand-900">{name}</span><span className="block text-sm text-sand-600">{def}</span></span>
                  </button>) })}</div>
                <p className="help mt-2">These levels are Helixona-developed behavioral classifications, not a validated psychological screening instrument.</p>
              </div>
              <div className="sm:col-span-2"><Field label="New patient advisor’s assessment notes"><textarea rows={3} className="input" value={f.advisorNotes ?? ''} onChange={(e) => set('advisorNotes', e.target.value)} /></Field></div>
              <div className="sm:col-span-2"><Field label="Admission team’s review, notes and decision"><textarea rows={3} className="input" value={f.teamReview ?? ''} onChange={(e) => set('teamReview', e.target.value)} placeholder="Who reviewed, what was discussed, the decision" /></Field></div>
              <div className="sm:col-span-2 rounded-2xl border border-sand-200 bg-sand-50 p-4">
                <div className="label">Admission decision</div>
                <div className="mt-2 grid grid-cols-2 gap-2 lg:grid-cols-4">{([['Accept patient', 'Accepted', 'Adds to the patient list'], ['Discuss / review', 'Waiting for admission review', 'Goes to the admission team'], ['Waitlist', 'Waitlisted', 'Adds to the waitlist and the email list'], ['Decline', 'Denied', 'Keep in contact, or stop all contact']] as [string, InquiryStatus, string][]).map(([label, st, hint]) => { const on = f.decision === st; return (
                  <button key={st} type="button" aria-pressed={on} onClick={() => { set('decision', st); setStatus(st) }} className={`rounded-xl border px-3 py-3 text-left ${on ? 'border-sand-900 bg-white shadow-[0_0_0_1px_#141414]' : 'border-sand-300 bg-white hover:bg-sand-100'}`}><span className={`block text-sm font-semibold ${st === 'Denied' ? 'text-bad-700' : 'text-sand-900'}`}>{label}</span><span className="mt-0.5 block text-xs text-sand-500">{hint}</span></button>) })}</div>
                {f.decision === 'Denied' && <div className="mt-3">
                  <div className="text-sm font-medium text-sand-800">What happens with contact? <span className="text-bad-600">*</span></div>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">{([['keep', 'Decline · keep in contact', 'Stays on the email list. We can write if we open in a new area or have something that fits.'], ['stop', 'Decline · stop all contact', 'Removed from every list. No emails, texts or calls from Helixona.']] as const).map(([k, t, d]) => { const on = f.declineContact === k; return (
                    <button key={k} type="button" role="radio" aria-checked={on} onClick={() => { set('declineContact', k); notify(k === 'keep' ? 'Declined · stays on the email list' : 'Declined · all contact stops') }} className={`rounded-xl border px-3.5 py-3 text-left ${on ? 'border-sand-900 bg-white shadow-[0_0_0_1px_#141414]' : 'border-sand-300 bg-white hover:bg-sand-100'}`}><span className={`block text-sm font-semibold ${k === 'stop' ? 'text-bad-700' : 'text-sand-900'}`}>{t}</span><span className="mt-0.5 block text-xs text-sand-500">{d}</span></button>) })}</div>
                </div>}
                {f.decision === 'Denied' && <div className="mt-3"><div className="text-sm font-medium text-sand-800">Reason for declining <span className="text-bad-600">*</span></div><div className="mt-2 flex flex-wrap gap-2">{['Distance', 'Does not meet clinical criteria', 'Looking for a primary care provider (PCP)', 'Finances', 'Cannot commit to the schedule', 'Better served by another kind of care', 'Conduct or mutual respect concerns', 'Other'].map((r) => <button key={r} type="button" aria-pressed={f.denyReason === r} onClick={() => set('denyReason', r)} className={`rounded-full border px-3 py-1.5 text-sm ${f.denyReason === r ? 'border-sand-900 bg-sand-900 text-white' : 'border-sand-300 bg-white text-sand-700'}`}>{r}</button>)}</div>{f.denyReason === 'Other' && <input className="input mt-2" placeholder="Write the reason" value={f.denyOther ?? ''} onChange={(e) => set('denyOther', e.target.value)} />}</div>}
                {f.decision === 'Waiting for admission review' && <div className="mt-3"><div className="text-sm font-medium text-sand-800">What does the admission team need to discuss? <span className="text-bad-600">*</span></div><div className="mt-2 flex flex-wrap gap-2">{reviewReasons.map((r) => { const cur = (f.reviewWhy ?? '').split('|').filter(Boolean); const on = cur.includes(r); return <button key={r} type="button" aria-pressed={on} onClick={() => set('reviewWhy', (on ? cur.filter((x) => x !== r) : [...cur, r]).join('|'))} className={`rounded-full border px-3 py-1.5 text-sm ${on ? 'border-sand-900 bg-sand-900 text-white' : 'border-sand-300 bg-white text-sand-700'}`}>{r}</button> })}</div>{(f.reviewWhy ?? '').includes('Other') && <input className="input mt-2" placeholder="Write the reason in your own words" />}</div>}
                {f.decision === 'Waitlisted' && <div className="mt-3"><div className="text-sm font-medium text-sand-800">Reason for the waitlist <span className="text-bad-600">*</span></div><div className="mt-2 flex flex-wrap gap-2">{waitlistReasons.map((r) => { const cur = (f.waitWhy ?? '').split('|').filter(Boolean); const on = cur.includes(r); return <button key={r} type="button" aria-pressed={on} onClick={() => set('waitWhy', (on ? cur.filter((x) => x !== r) : [...cur, r]).join('|'))} className={`rounded-full border px-3 py-1.5 text-sm ${on ? 'border-sand-900 bg-sand-900 text-white' : 'border-sand-300 bg-white text-sand-700'}`}>{r}</button> })}</div>{(f.waitWhy ?? '').includes('Other') && <input className="input mt-2" placeholder="Write the reason in your own words" />}</div>}
                {f.decision && <p className="help mt-2">Recorded by {me.name} · {new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</p>}
              </div>
              <Field label="Admission committee review date">{input('decisionDate', '', 'date')}</Field>
              <Field label="Person notified of the decision"><div className="grid grid-cols-2 gap-2">{input('notified', '', 'date')}<select aria-label="How they were notified" className="input" value={f.notifiedBy ?? ''} onChange={(e) => set('notifiedBy', e.target.value)}><option value="">Method…</option><option>Email</option><option>Phone</option></select></div></Field>
            </div>
          </Card>}
          </>}
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs text-sand-500">Saved as {me.name} · every change is recorded with who and when</span>
            {isNew ? <button disabled={!f.first?.trim() || !f.last?.trim() || !f.phone?.trim() || !f.path} onClick={create} className="btn-primary btn-lg">Save inquiry</button> : <button onClick={() => notify('Inquiry saved')} className="btn-primary">Save changes</button>}
          </div>
        </div>

        <div className="space-y-5">
          {isNew ? (
            <Card title="This creates an inquiry">
              <p className="text-sm leading-relaxed text-sand-700">The person is <strong>not a patient</strong> after you save. No chart, invitation or charge is created. You become the owner and the status starts at <strong>Lead received</strong>.</p>
              <p className="mt-2 text-sm leading-relaxed text-sand-700">They are added to the patient list only when the inquiry is <strong>Accepted</strong>.</p>
            </Card>
          ) : (<>
            {inq && <Card title="Interview" subtitle="The person chooses a time from your interview hours.">
              {interviewOf(inq.id)
                ? <div className="rounded-xl bg-ok-100 px-3 py-2.5 text-sm text-ok-700"><strong>{fmtDate(interviewOf(inq.id)!.date)} · {fmtTime(interviewOf(inq.id)!.time)}</strong><span className="block text-xs">Chosen by the {interviewOf(inq.id)!.bookedBy} · {interviewOf(inq.id)!.when} · on your Teams calendar</span></div>
                : <p className="text-sm text-sand-600">{interviewLinkSent(inq.id) ? `Link sent ${interviewLinkSent(inq.id)} · waiting for the person to choose a time.` : 'No interview scheduled yet.'}</p>}
              <div className="mt-3 flex flex-col gap-2">
                <button className="btn-primary" onClick={() => { sendInterviewLink(inq.id); if (!interviewOf(inq.id)) patchInquiry(inq.id, { status: 'Waiting for response' }); notify('Scheduling link sent by text and email') }}>{interviewOf(inq.id) ? 'Send link to reschedule' : interviewLinkSent(inq.id) ? 'Send the link again' : 'Send scheduling link'}</button>
                <Link to={`/public/interview/${inq.id}`} className="btn-secondary">See what the person sees</Link>
                <Link to="/staff/interviews" className="btn-ghost text-sm">My interview hours</Link>
              </div>
            </Card>}
            {inq && <Card title="Notes and communication" subtitle="Every call, email and text with this person. Saved with the time and the status it had.">
              <div className="flex flex-wrap gap-1.5">{noteKinds.map((k) => <button key={k} type="button" aria-pressed={note.kind === k} onClick={() => setNote({ ...note, kind: k })} className={`rounded-full border px-2.5 py-1 text-xs font-medium ${note.kind === k ? 'border-sand-900 bg-sand-900 text-white' : 'border-sand-300 bg-white text-sand-700'}`}>{k}</button>)}</div>
              <textarea rows={3} className="input mt-2" placeholder="What was said or sent, and what comes next" value={note.text} onChange={(e) => setNote({ ...note, text: e.target.value })} />
              <label className="mt-2 flex items-center gap-2 text-sm text-sand-700"><input type="checkbox" checked={note.remind} onChange={(e) => setNote({ ...note, remind: e.target.checked })} /> Remind me about this</label>
              {note.remind && <div className="mt-2 space-y-2"><textarea rows={2} className="input" placeholder="What to do (for example call back about the plan document)" value={note.task} onChange={(e) => setNote({ ...note, task: e.target.value })} /><div className="grid grid-cols-2 gap-2"><input type="date" aria-label="Reminder date" className="input" value={note.due} onChange={(e) => setNote({ ...note, due: e.target.value })} /><input type="time" aria-label="Reminder time" className="input" value={note.time} onChange={(e) => setNote({ ...note, time: e.target.value })} /></div></div>}
              <button disabled={!note.text.trim() || (note.remind && !note.due)} className="btn-primary mt-2 w-full" onClick={() => { addInquiryNote({ inquiryId: inq.id, kind: note.kind, text: note.text.trim(), status }); if (note.remind) addTask({ title: note.task.trim() || `Follow up: ${note.text.trim().slice(0, 60)}`, due: note.due, time: note.time || undefined, about: inq.name, link: `/staff/inquiries/${inq.id}` }); notify(note.remind ? 'Note saved · reminder added to Tasks' : 'Note saved'); setNote({ kind: note.kind, text: '', remind: false, due: '', time: '', task: '' }) }}>Save note</button>
              <ul className="mt-3 space-y-2">{notes.map((n) => <li key={n.id} className="rounded-xl border border-sand-200 p-2.5 text-sm"><div className="flex flex-wrap items-center justify-between gap-1 text-xs text-sand-500"><span><strong className="text-sand-800">{n.kind}</strong> · {n.author} · {n.when}</span><span className="rounded-full bg-sand-100 px-2 py-0.5">{n.status}</span></div><p className="mt-1 text-sand-800">{n.text}</p></li>)}{notes.length === 0 && <li className="text-sm text-sand-500">No notes yet.</li>}</ul>
              <Link to="/staff/tasks" className="btn-ghost mt-2 w-full text-sm">Open Tasks & reminders</Link>
            </Card>}
            {inq && <Card title="Send an email" subtitle="Pick one of your saved emails. The person's details are filled in; edit anything before sending.">
              <select aria-label="Saved email" className="input" value={mail.id} onChange={(e) => pickMail(e.target.value)}><option value="">Choose a saved email…</option>{emailTemplates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
              {mail.id && <>
                <p className="help mt-1">{emailTemplates.find((t) => t.id === mail.id)!.when}{emailTemplates.find((t) => t.id === mail.id)!.sample ? ' · sample wording, to be replaced with yours' : ''}</p>
                <label className="mt-2 block text-sm font-medium text-sand-800">Subject<input className="input mt-1" value={mail.subject} onChange={(e) => setMail({ ...mail, subject: e.target.value })} /></label>
                <label className="mt-2 block text-sm font-medium text-sand-800">Message<textarea rows={12} className="input mt-1 text-[14px] leading-relaxed" value={mail.body} onChange={(e) => setMail({ ...mail, body: e.target.value })} /></label>
                {/\{[^}]+\}/.test(mail.subject + mail.body) && <p className="mt-1 text-xs font-medium text-warn-700">Some details are still in {'{braces}'}. Fill them in before sending.</p>}
                <button className="btn-primary mt-2 w-full" onClick={() => { addInquiryNote({ inquiryId: inq.id, kind: 'Email', text: `Email sent: ${mail.subject}`, status }); notify(`Email sent to ${f.email || 'the person'}`); setMail({ id: '', subject: '', body: '' }) }}>Send to {f.first || 'the person'}</button>
              </>}
              <Link to="/staff/config/messages" className="btn-ghost mt-1 w-full text-sm">Edit my saved emails</Link>
            </Card>}
            {inq && <Card title="Email a form" subtitle="An extra form for this person, sent by email as a secure link.">
              <ul className="space-y-2">{extraForms.map((x) => <li key={x} className="flex items-center justify-between gap-2 text-sm"><span className="text-sand-800">{x}</span>{formSent.includes(x) ? <span className="whitespace-nowrap text-xs font-medium text-ok-700">Sent · waiting</span> : <button className="btn-secondary whitespace-nowrap px-3 py-1.5 text-[11px]" onClick={() => { setFormSent([...formSent, x]); addInquiryNote({ inquiryId: inq.id, kind: 'Email', text: `Form sent: ${x}`, status }); notify('Form emailed') }}>Send</button>}</li>)}</ul>
            </Card>}
            <Card title="Status" subtitle="In order. Click a step to move this inquiry there.">
              <ol className="space-y-1">
                {inquiryStatuses.map((st, i) => { const cur = inquiryStatuses.indexOf(status); const on = st === status; const done = i < cur && !['Waitlisted', 'Denied'].includes(status); return (
                  <li key={st}><button onClick={() => setStatus(st)} aria-current={on} className={`flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-sm ${on ? 'bg-sand-900 font-semibold text-white' : 'text-sand-700 hover:bg-sand-100'}`}>
                    <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${on ? 'bg-teal-400 text-sand-900' : done ? 'bg-ok-100 text-ok-700' : 'border border-sand-300 text-sand-500'}`}>{done ? <Check size={11} /> : i + 1}</span>
                    <span className="flex-1">{st}</span>
                    {st === 'Accepted' && <span className={`text-[11px] font-normal ${on ? 'text-white/70' : 'text-sand-500'}`}>adds to patient list</span>}{st === 'Waitlisted' && <span className={`text-[11px] font-normal ${on ? 'text-white/70' : 'text-sand-500'}`}>adds to waitlist and email list</span>}{st === 'Denied' && <span className={`text-[11px] font-normal ${on ? 'text-white/70' : 'text-sand-500'}`}>reason · keep or stop contact</span>}
                  </button></li>) })}
              </ol>
              {status === 'Denied' && <div className="mt-3"><Field label="Reason for denial" required><select className="input" value={f.denyReason ?? ''} onChange={(e) => set('denyReason', e.target.value)}><option value="">Select…</option>{['Distance', 'Does not meet clinical criteria', 'Looking for a primary care provider (PCP)', 'Finances', 'Cannot commit to the schedule', 'Better served by another kind of care', 'Conduct or mutual respect concerns', 'Other'].map((o) => <option key={o}>{o}</option>)}</select></Field></div>}
              {status === 'Waitlisted' && <div className="mt-3"><Notice tone="warn">On the waitlist and the email list. They hear from us when a place opens.</Notice></div>}
            </Card>
            {status === 'Accepted' && <Card title="Now that they are accepted">
              <ul className="space-y-2.5">
                {[['Create the eCW account', 'System', inq!.patientId ? 'done' : 'queued'], ['Send new patient survey and consents', 'System', inq!.patientId ? 'done' : 'queued'], ['Schedule the A&P appointment', owner, 'to do']].map(([t, who, st]) => (
                  <li key={t} className="flex items-start gap-2.5 text-sm"><span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${st === 'done' ? 'bg-ok-100 text-ok-700' : 'border border-sand-300 text-sand-400'}`}>{st === 'done' && <Check size={12} />}</span><span className="flex-1"><span className="block text-sand-900">{t}</span><span className="block text-xs text-sand-500">{who} · {st}</span></span></li>))}
              </ul>
              {inq!.patientId
                ? <button onClick={() => nav(`/staff/patients/${inq!.patientId}`)} className="btn-secondary mt-4 w-full">Open the patient record</button>
                : <button onClick={() => nav(`/staff/patients/new?inquiry=${inq!.id}`)} className="btn-primary mt-4 w-full"><UserPlus size={15} /> Add to patient list</button>}
              <p className="help mt-2">Adding to the patient list creates the patient record and sends the invitation.</p>
            </Card>}
            <Card title="Summary" subtitle="Written from this page, for the admissions meeting." actions={<button className="btn-ghost px-2 py-1 text-xs" onClick={() => { navigator.clipboard?.writeText(summaryLines.join('\n')); notify('Summary copied') }}><Copy size={13} /> Copy</button>}>
              <p className="text-sm font-medium text-sand-900">{f.struggling || 'No health summary yet'}</p>
              <p className="mt-1 text-sm text-sand-600">{f.howLong ? `${f.howLong} with conditions / symptoms` : 'Duration not recorded'}</p>
              <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-sand-800">{summaryLines.slice(2).map((l) => <li key={l}>{l}</li>)}</ul>
              {notes[0] && <p className="mt-3 border-t border-sand-100 pt-3 text-sm text-sand-700"><strong>Latest note · {notes[0].when.split(' · ')[0]}:</strong> {notes[0].text} <span className="text-sand-500">· {notes[0].author}</span></p>}
              <div className="mt-3 grid grid-cols-2 gap-2">{[['Card front', f.card1f], ['Card back', f.card1b]].map(([l, v]) => <div key={l} className={`flex h-20 items-center justify-center rounded-lg border text-center text-xs ${v ? 'border-ok-600/30 bg-ok-100 text-ok-700' : 'border-dashed border-sand-300 text-sand-400'}`}>{v ? <span className="px-2"><strong className="block">{l}</strong>{v}</span> : `${l} · not uploaded`}</div>)}</div>
              <p className="help mt-2">Owner {owner} · received {inq!.receivedAt.split(' · ')[0]}</p>
            </Card>
          </>)}
        </div>
      </div>
    </>
  )
}
