import { useState, type ReactNode } from 'react'
import { FileText, Pencil, Plus, Search, Trash2, Upload } from 'lucide-react'
import { MasterDetail, openDetail, Card, Field, MultiSelect, Notice, PageHeader, Pill, QueueTable, Row, Tabs, ToConfirm, VersionTag, type Column } from '../../components/ui'
import { modalities, type Modality } from '../../mock/program'
import { actorCatalog, locations, pathways, stages } from '../../mock/roadmap'
import { sessionOptions, bundles } from '../../mock/billing'
import { notify } from '../../mock/store'

type Loc = { name: string; ecw: string; kind: string }
type Len = { min: string; price: string; buffer: string; patient: boolean }
type Bound = 'at or below' | 'at or above' | 'between'
type Prereq = { id: string; label: string; kind: 'check' | 'lab'; lab?: string; bound?: Bound; a?: string; b?: string; unit?: string; note?: string }

/* Sample lab list for lab-value prerequisites. The real list comes from the lab source once it is confirmed. */
const labCategories = ['Cardiovascular', 'Metabolic', 'Liver', 'Thyroid', 'Blood count', 'Other'] as const
const labCatalog: { name: string; category: (typeof labCategories)[number]; unit: string }[] = [
  { name: 'LDL cholesterol', category: 'Cardiovascular', unit: 'mg/dL' }, { name: 'HDL cholesterol', category: 'Cardiovascular', unit: 'mg/dL' }, { name: 'Triglycerides', category: 'Cardiovascular', unit: 'mg/dL' }, { name: 'hs-CRP', category: 'Cardiovascular', unit: 'mg/L' },
  { name: 'Hemoglobin A1c', category: 'Metabolic', unit: '%' }, { name: 'Fasting glucose', category: 'Metabolic', unit: 'mg/dL' }, { name: 'Fasting insulin', category: 'Metabolic', unit: 'µIU/mL' },
  { name: 'ALT', category: 'Liver', unit: 'U/L' }, { name: 'AST', category: 'Liver', unit: 'U/L' }, { name: 'Total bilirubin', category: 'Liver', unit: 'mg/dL' },
  { name: 'TSH', category: 'Thyroid', unit: 'mIU/L' }, { name: 'Free T4', category: 'Thyroid', unit: 'ng/dL' }, { name: 'Free T3', category: 'Thyroid', unit: 'pg/mL' },
  { name: 'Hemoglobin', category: 'Blood count', unit: 'g/dL' }, { name: 'Platelets', category: 'Blood count', unit: 'K/µL' }, { name: 'Ferritin', category: 'Blood count', unit: 'ng/mL' },
  { name: 'G6PD', category: 'Other', unit: 'U/g Hb' }, { name: 'Creatinine', category: 'Other', unit: 'mg/dL' }, { name: 'Vitamin D, 25-OH', category: 'Other', unit: 'ng/mL' },
]
const startOptions = ['When the provider authorizes it in the Plan of Care', 'When the patient reaches a permitted roadmap stage', 'After the A&P is complete', 'After a required lab result is on file', 'Other']
const limitOptions = ['As prescribed in the Plan of Care', 'No limit', 'Maximum sessions per week', 'Maximum sessions per month', 'Maximum sessions in total']
const stopOptions = ['When the provider removes it from the Plan of Care', "When the patient's roadmap stage changes", 'When the recommended total is reached', 'When the membership is paused or ends', 'Other']
const boundText = (p: Prereq) => p.bound === 'between' ? `between ${p.a || '…'} and ${p.b || '…'} ${p.unit ?? ''}` : `${p.bound} ${p.a || '…'} ${p.unit ?? ''}`
const needsG6pd = (m: Modality) => /eboo|iv\b|infusion|ozone/i.test(`${m.name} ${m.category}`)

/* A labelled group that is not a <label>, for fields that hold several controls. */
function Group({ label, hint, action, children }: { label: ReactNode; hint?: ReactNode; action?: ReactNode; children: ReactNode }) {
  return <div><div className="flex items-end justify-between gap-2"><span className="label">{label}</span>{action}</div>{children}{hint && <p className="help mt-1.5">{hint}</p>}</div>
}
function AllOrNone({ onAll, onClear }: { onAll: () => void; onClear: () => void }) {
  return <span className="mb-1 flex gap-1"><button type="button" className="btn-ghost px-2 py-0.5 text-xs" onClick={onAll}>Select all</button><button type="button" className="btn-ghost px-2 py-0.5 text-xs" onClick={onClear}>Clear</button></span>
}
/* Drop-down with an "Other" choice that opens a free-text box. */
function ChoiceOrOther({ options, value, onChange, other, onOther }: { options: string[]; value: string; onChange: (v: string) => void; other: string; onOther: (v: string) => void }) {
  return <><select className="input" value={value} onChange={(e) => onChange(e.target.value)}>{options.map((o) => <option key={o}>{o}</option>)}</select>{value === 'Other' && <input className="input mt-2" placeholder="Describe the condition" value={other} onChange={(e) => onOther(e.target.value)} />}</>
}

export default function ModalityConfig() {
  const [sel, setSel] = useState<Modality>(modalities[1])
  const [tab, setTab] = useState('identity')
  const [added, setAdded] = useState<Modality[]>([])
  /* Lists an admin maintains, shared by every modality. */
  const [categories, setCategories] = useState<string[]>(() => [...new Set(modalities.map((m) => m.category))].sort())
  const [locs, setLocs] = useState<Loc[]>(() => locations.map((l) => ({ ...l })))
  const [prereqs, setPrereqs] = useState<Prereq[]>([
    { id: 'PR-1', label: 'Informed consent signed', kind: 'check' },
    { id: 'PR-2', label: 'G6PD result on file', kind: 'check', note: 'A specific lab test. Ticked by default for EBOO and IV treatments.' },
    { id: 'PR-3', label: 'Plan of Care authorized', kind: 'check' },
    { id: 'PR-4', label: 'Physician clearance', kind: 'check', note: 'A separate clearance for this treatment, for example EBOO or the Erchonia laser.' },
  ])
  const columns: Column<Modality>[] = [
    { key: 'name', header: 'Modality', render: (r) => <><div className="font-semibold text-sand-900">{r.name}</div><div className="text-xs text-sand-500">{r.id} · {r.category}</div></> },
    { key: 'mode', header: 'Booking', render: (r) => <Pill tone={r.bookingMode === 'Book now' ? 'ok' : r.bookingMode === 'Request' ? 'warn' : 'neutral'} dot={false}>{r.bookingMode}</Pill> },
    { key: 'rules', header: 'Rules', render: (r) => <span className="text-xs text-sand-600">{r.duration} min · {r.minSpacingDays}+ days apart · up to {r.maxPerWeek} a week</span> },
    { key: 'survey', header: 'Follow-up', render: (r) => r.surveyOffsets.length ? <span className="text-xs">{r.surveyTemplate} · after {r.surveyOffsets.join(', ')} days</span> : <span className="text-xs text-sand-400">None</span> },
    { key: 'active', header: 'Status', render: (r) => <Pill tone={r.active ? 'ok' : 'neutral'}>{r.active ? 'Active' : 'Inactive'}</Pill> },
  ]
  return (
    <>
      <PageHeader eyebrow="Configuration · Program admin / physician" title="Modalities" description="Each treatment and its rules for booking, follow-up and alerts." actions={<button className="btn-primary" onClick={() => { const m: Modality = { ...modalities[0], id: `MOD-${11 + added.length}`, name: 'New modality', category: categories[0], active: false, version: 1, stages: [], leadActors: [], surveyOffsets: [], surveyTemplate: 'None', documents: [] }; setAdded([m, ...added]); setSel(m); setTab('identity'); openDetail(); notify('New modality started · fill in its details and save') }}>+ Add modality</button>} />
      <MasterDetail>
        <div><QueueTable rows={[...added, ...modalities]} columns={columns} rowKey={(r) => r.id} rowTone={(r) => (r.active ? 'ok' : 'neutral')} onRowClick={setSel} /></div>
        <div>
          <Card title={<span className="flex items-center gap-2">{sel.name} <VersionTag>config v{sel.version}</VersionTag></span>} subtitle={`${sel.id} · ${sel.category} · owner ${sel.owner}`} actions={<div className="flex gap-2"><button className="btn-secondary px-3 py-1.5 text-xs" onClick={() => notify('Audit history opened · every change with who and when')}>Audit history</button><button className="btn-primary px-3 py-1.5 text-xs" onClick={() => notify('Saved as a new version · goes live when published')}>Save as v{sel.version + 1}</button></div>}>
            <Tabs value={tab} onChange={setTab} tabs={[{ key: 'identity', label: 'Identity' }, { key: 'poc', label: 'Care plan' }, { key: 'sched', label: 'Scheduling' }, { key: 'sessions', label: 'Sessions' }, { key: 'prep', label: 'Prep' }, { key: 'survey', label: 'Follow-up' }, { key: 'alerts', label: 'Alerts' }, { key: 'docs', label: 'Documents' }]} />
            <Editor key={sel.id} sel={sel} tab={tab} categories={categories} setCategories={setCategories} locs={locs} setLocs={setLocs} prereqs={prereqs} setPrereqs={setPrereqs} />
          </Card>
        </div>
      </MasterDetail>
    </>
  )
}

function Editor({ sel, tab, categories, setCategories, locs, setLocs, prereqs, setPrereqs }: { sel: Modality; tab: string; categories: string[]; setCategories: (v: string[]) => void; locs: Loc[]; setLocs: (v: Loc[]) => void; prereqs: Prereq[]; setPrereqs: (v: Prereq[]) => void }) {
  // Identity
  const [category, setCategory] = useState(sel.category)
  const [addingCat, setAddingCat] = useState(false)
  const [newCat, setNewCat] = useState('')
  const [location, setLocation] = useState(sel.location)
  const [editLocs, setEditLocs] = useState(false)
  const [newLoc, setNewLoc] = useState('')
  const [newLocKind, setNewLocKind] = useState('Room')
  // Care plan
  const [permitted, setPermitted] = useState<string[]>(sel.stages.map(String))
  const [actors, setActors] = useState<string[]>(sel.leadActors.length ? sel.leadActors : actorCatalog)
  const [auth, setAuth] = useState(sel.authRequired)
  const [start, setStart] = useState(startOptions[0]); const [startOther, setStartOther] = useState('')
  const [stop, setStop] = useState(stopOptions[0]); const [stopOther, setStopOther] = useState('')
  const [limit, setLimit] = useState('As prescribed in the Plan of Care')
  const [limitN, setLimitN] = useState(String(sel.maxPerWeek))
  // Scheduling
  const [resources, setResources] = useState<string[]>(sel.resources)
  const [lengths, setLengths] = useState<Len[]>((sessionOptions[sel.id] ?? []).map((o) => ({ min: String(o.min), price: String(o.price), buffer: String(sel.buffer), patient: sel.bookingMode !== 'Staff only' })))
  const setLen = (i: number, patch: Partial<Len>) => setLengths(lengths.map((x, j) => (j === i ? { ...x, ...patch } : x)))
  // Prep
  const [reminder, setReminder] = useState('Please arrive 10 minutes early, wear comfortable clothing and drink water beforehand. Full instructions are in your Helixona app.')
  const [pdf, setPdf] = useState<{ name: string; by: string } | null>(sel.prep ? { name: `${sel.name.replace(/\s+/g, '_')}_instructions.pdf`, by: `${sel.owner} · Nov 30, 2026` } : null)
  const [ticked, setTicked] = useState<Record<string, string[]>>(() => Object.fromEntries(pathways.map((p) => [p, ['PR-1', ...(needsG6pd(sel) ? ['PR-2'] : []), ...(sel.authRequired[p] ? ['PR-3'] : [])]])))
  const [adding, setAdding] = useState(false)
  const [draft, setDraft] = useState<Prereq>({ id: '', label: '', kind: 'check', bound: 'at or below', a: '', b: '', unit: '' })
  const [labCat, setLabCat] = useState<string>('All')
  const [labQuery, setLabQuery] = useState('')

  const ecw = locs.find((l) => l.name === location)?.ecw ?? '—'
  const resourceOptions = [...new Set([...modalities.flatMap((m) => m.resources), ...resources])].map((r) => ({ value: r, label: r, hint: /tech|nurse|staff/i.test(r) ? 'Staff' : 'Room or equipment' })).concat(locs.filter((l) => !resources.includes(l.name)).map((l) => ({ value: l.name, label: l.name, hint: l.kind })))
  const shownLabs = labCatalog.filter((l) => (labCat === 'All' || l.category === labCat) && l.name.toLowerCase().includes(labQuery.trim().toLowerCase()))
  const tick = (p: string, id: string) => setTicked({ ...ticked, [p]: ticked[p].includes(id) ? ticked[p].filter((x) => x !== id) : [...ticked[p], id] })
  const addCategory = () => { const c = newCat.trim(); if (!c) return; if (!categories.includes(c)) setCategories([...categories, c].sort()); setCategory(c); setNewCat(''); setAddingCat(false); notify(`Category “${c}” added`) }
  const renameLoc = (i: number, name: string) => { if (locs[i].name === location) setLocation(name); setLocs(locs.map((l, j) => (j === i ? { ...l, name } : l))) }
  const removeLoc = (i: number) => { if (locs[i].name === location) { notify('This modality uses that location · choose another one first'); return } setLocs(locs.filter((_, j) => j !== i)); notify('Location removed') }
  const addLoc = () => { const n = newLoc.trim(); if (!n) return; setLocs([...locs, { name: n, ecw: '—', kind: newLocKind }]); setNewLoc(''); notify(`Location “${n}” added`) }
  const savePrereq = () => {
    const isLab = draft.kind === 'lab'
    if (isLab ? !draft.lab || !draft.a || (draft.bound === 'between' && !draft.b) : !draft.label.trim()) { notify(isLab ? 'Choose the lab and its acceptable value' : 'Name the prerequisite'); return }
    const p: Prereq = { ...draft, id: `PR-${Date.now()}`, label: isLab ? `${draft.lab} ${boundText(draft)}`.trim() : draft.label.trim() }
    setPrereqs([...prereqs, p]); setTicked(Object.fromEntries(pathways.map((w) => [w, [...ticked[w], p.id]]))); setAdding(false); setDraft({ id: '', label: '', kind: 'check', bound: 'at or below', a: '', b: '', unit: '' }); setLabQuery('')
    notify('Prerequisite added · available to every modality')
  }

  return (
    <>
      {tab === 'identity' && <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Display name"><input className="input" defaultValue={sel.name} /></Field>
        <Group label="Category" action={<button type="button" className="btn-ghost mb-1 px-2 py-0.5 text-xs" onClick={() => setAddingCat(!addingCat)}><Plus size={12} /> Add a category</button>}>
          <select className="input" aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>{categories.map((c) => <option key={c}>{c}</option>)}</select>
          {addingCat && <div className="mt-2 flex gap-2"><input className="input" autoFocus placeholder="New category name" value={newCat} onChange={(e) => setNewCat(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addCategory()} /><button type="button" className="btn-secondary shrink-0 px-3" onClick={addCategory}>Add</button></div>}
        </Group>
        <Group label="Location" action={<button type="button" className="btn-ghost mb-1 px-2 py-0.5 text-xs" onClick={() => setEditLocs(!editLocs)}><Pencil size={12} /> {editLocs ? 'Done' : 'Edit locations'}</button>} hint="Rooms, devices and seats. An administrator can add, rename or remove them here.">
          <select className="input" aria-label="Location" value={location} onChange={(e) => setLocation(e.target.value)}>{locs.map((l) => <option key={l.name} value={l.name}>{l.name}</option>)}</select>
        </Group>
        <Group label="eCW resource" hint="Set automatically from the location. The AI Agent books the mirror appointment on this eCW resource."><div className="input flex items-center justify-between bg-sand-100 text-sand-800"><span className="font-mono text-[14px]">{ecw === '—' ? 'Not linked yet' : ecw}</span><span className="text-xs text-sand-500">from location</span></div><div className="mt-2"><ToConfirm>whether rooms/devices exist as eCW resources</ToConfirm></div></Group>
        {editLocs && <div className="rounded-2xl border border-sand-200 bg-sand-50 p-3 sm:col-span-2">
          <div className="label">Locations</div>
          <ul className="space-y-1.5">{locs.map((l, i) => <li key={i} className="flex items-center gap-2"><input className="input py-1.5" aria-label="Location name" value={l.name} onChange={(e) => renameLoc(i, e.target.value)} /><span className="w-16 shrink-0 text-xs text-sand-500">{l.kind}</span><button type="button" aria-label={`Remove ${l.name}`} className="btn-ghost shrink-0 px-2 py-1.5 text-sand-500" onClick={() => removeLoc(i)}><Trash2 size={14} /></button></li>)}</ul>
          <div className="mt-2 flex gap-2 border-t border-sand-200 pt-2"><input className="input py-1.5" placeholder="New location name" value={newLoc} onChange={(e) => setNewLoc(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addLoc()} /><select className="input w-28 shrink-0 py-1.5" aria-label="Kind" value={newLocKind} onChange={(e) => setNewLocKind(e.target.value)}><option>Room</option><option>Device</option><option>Seat</option></select><button type="button" className="btn-secondary shrink-0 px-3 py-1.5" onClick={addLoc}><Plus size={14} /> Add</button></div>
        </div>}
        <Field label="Active"><select className="input" defaultValue={sel.active ? 'Yes' : 'No'}><option>Yes</option><option>No</option></select></Field>
        <div className="grid grid-cols-2 gap-3"><Field label="Effective from"><input type="date" className="input" defaultValue="2026-09-01" /></Field><Field label="Until" hint="Leave empty for no end date."><input type="date" className="input" /></Field></div>
      </div>}

      {tab === 'poc' && <div className="grid gap-4 sm:grid-cols-2">
        <Group label="Physician authorization required" hint="Depends on the patient's pathway."><div className="space-y-2">{pathways.map((p) => <div key={p} className="flex items-center justify-between gap-3 rounded-xl border border-sand-200 px-3 py-2"><span className="text-sm text-sand-800">{p}</span><select className="input w-28 py-1.5" aria-label={p} value={auth[p] ? 'Yes' : 'No'} onChange={(e) => setAuth({ ...auth, [p]: e.target.value === 'Yes' })}><option>Yes</option><option>No</option></select></div>)}</div></Group>
        <div className="space-y-4">
          <Group label="Roadmap stages allowed" action={<AllOrNone onAll={() => setPermitted(stages.map((st) => String(st.n)))} onClear={() => setPermitted([])} />} hint="Healing Roadmap steps in which a patient may book this modality. Select all, then untick the few that do not apply."><MultiSelect options={stages.map((st) => ({ value: String(st.n), label: `Step ${st.n} · ${st.title}` }))} value={permitted} onChange={(v) => setPermitted([...v].sort())} placeholder="Choose steps…" /></Group>
          <Group label="Lead actors" action={<AllOrNone onAll={() => setActors(actorCatalog)} onClear={() => setActors([])} />} hint={`${actors.length} of ${actorCatalog.length} selected. The modality is offered to patients whose lead actor is ticked.`}><MultiSelect options={actorCatalog.map((a) => ({ value: a, label: a }))} value={actors} onChange={setActors} placeholder="Choose lead actors…" /></Group>
        </div>
        <Group label="Start condition"><ChoiceOrOther options={startOptions} value={start} onChange={setStart} other={startOther} onOther={setStartOther} /></Group>
        <Group label="Stop condition"><ChoiceOrOther options={stopOptions} value={stop} onChange={setStop} other={stopOther} onOther={setStopOther} /></Group>
        <div className="sm:col-span-2"><Group label="Patient-specific limits" hint={`A limit written in the patient's Plan of Care replaces this modality's usual spacing (${sel.minSpacingDays}+ days apart) and maximum (up to ${sel.maxPerWeek} a week) for that patient.`}>
          <div className="flex flex-wrap items-center gap-2"><select className="input w-72" aria-label="Patient-specific limit" value={limit} onChange={(e) => setLimit(e.target.value)}>{limitOptions.map((o) => <option key={o}>{o}</option>)}</select>
            {limit.startsWith('Maximum') && <><input className="input w-20 text-center" inputMode="numeric" aria-label="How many sessions" value={limitN} onChange={(e) => setLimitN(e.target.value.replace(/\D/g, ''))} /><span className="text-sm text-sand-600">session{limitN === '1' ? '' : 's'}</span></>}</div>
        </Group></div>
      </div>}

      {tab === 'sched' && <div className="grid gap-4 sm:grid-cols-3"><Field label="Usual duration (min)" hint="Lengths and prices are on the Sessions tab."><input className="input" defaultValue={sel.duration} /></Field><Field label="Usual buffer (min)"><input className="input" defaultValue={sel.buffer} /></Field><Field label="Booking mode"><select className="input" defaultValue={sel.bookingMode}><option>Book now</option><option>Request</option><option>Staff only</option></select></Field><Field label="Minimum spacing (days)"><input className="input" defaultValue={sel.minSpacingDays} /></Field><Field label="Max per week"><input className="input" defaultValue={sel.maxPerWeek} /></Field><Field label="Lead time (hours)"><input className="input" defaultValue={sel.leadTimeHours} /></Field><Field label="Cancellation window (hours)"><input className="input" defaultValue={sel.cancelWindowHours} /></Field>
        <div className="sm:col-span-2"><Group label="Required resources (rooms, equipment, staff)" hint="Chosen from the clinic's rooms, devices and staff. A session is offered only when every one of them is free."><MultiSelect options={resourceOptions} value={resources} onChange={setResources} placeholder="Choose rooms, equipment or staff…" /></Group></div>
        <div className="sm:col-span-3 rounded-xl bg-sand-50 p-3 text-sm text-sand-600"><strong>Shown to patients as:</strong> “{sel.name}: {sel.duration} minutes. At least {sel.minSpacingDays} day{sel.minSpacingDays > 1 ? 's' : ''} between sessions, up to {sel.maxPerWeek} per week. Book at least {sel.leadTimeHours} hours ahead; cancel up to {sel.cancelWindowHours} hours before.”</div></div>}
      {tab === 'sessions' && <div>
        <p className="help mb-3">The lengths this treatment is sold in. Each length has its own duration, price and buffer, for example 15, 30 and 60 minutes. Booking offers the lengths patients may book and charges the matching price.</p>
        {bundles[sel.id] && <p className="mb-3 rounded-lg bg-sand-100 px-3 py-2 text-sm text-sand-700"><strong>Bundles:</strong> {bundles[sel.id]}</p>}
        <div className="overflow-x-auto rounded-2xl border border-sand-200"><table className="w-full text-sm"><thead><tr className="bg-sand-50 text-left"><th className="px-3 py-2 eyebrow">Duration (min)</th><th className="px-3 py-2 eyebrow">Price ($)</th><th className="px-3 py-2 eyebrow">Buffer after (min)</th><th className="px-3 py-2 eyebrow">Patients can book</th><th className="px-3 py-2" /></tr></thead>
          <tbody>{lengths.map((o, i) => <tr key={i} className="border-t border-sand-100">
            <td className="px-3 py-2"><input className="input w-20 py-1.5 text-center" inputMode="numeric" aria-label="Duration in minutes" value={o.min} onChange={(e) => setLen(i, { min: e.target.value.replace(/\D/g, '') })} /></td>
            <td className="px-3 py-2"><input className="input w-24 py-1.5" inputMode="decimal" aria-label="Price" value={o.price} onChange={(e) => setLen(i, { price: e.target.value.replace(/[^\d.]/g, '') })} /></td>
            <td className="px-3 py-2"><input className="input w-20 py-1.5 text-center" inputMode="numeric" aria-label="Buffer in minutes" value={o.buffer} onChange={(e) => setLen(i, { buffer: e.target.value.replace(/\D/g, '') })} /></td>
            <td className="px-3 py-2"><select className="input w-36 py-1.5" aria-label="Patients can book" value={o.patient ? 'Yes' : 'Staff only'} onChange={(e) => setLen(i, { patient: e.target.value === 'Yes' })}><option>Yes</option><option>Staff only</option></select></td>
            <td className="px-3 py-2 text-right"><button type="button" aria-label="Remove this length" className="btn-ghost px-2 py-1.5 text-sand-500" onClick={() => { setLengths(lengths.filter((_, j) => j !== i)); notify('Session length removed') }}><Trash2 size={14} /></button></td></tr>)}
            {lengths.length === 0 && <tr><td colSpan={5} className="px-3 py-5 text-center text-sand-500">No session lengths yet.</td></tr>}</tbody></table></div>
        <button type="button" onClick={() => setLengths([...lengths, { min: '', price: '', buffer: String(sel.buffer), patient: true }])} className="mt-3 flex w-full items-center justify-center gap-1 rounded-xl border border-dashed border-sand-300 p-2.5 text-sm text-sand-600 hover:border-teal-400"><Plus size={14} /> Add a length</button>
        {lengths.some((o) => o.min && o.price) && <div className="mt-3 rounded-xl bg-sand-50 p-3 text-sm text-sand-600"><strong>Shown to patients as:</strong> {lengths.filter((o) => o.patient && o.min && o.price).map((o) => `${o.min} min · $${o.price}`).join('   ·   ') || 'Nothing (staff book every length)'}</div>}
      </div>}

      {tab === 'prep' && <div className="space-y-5">
        <Group label="Reminder text" hint="Short. Goes in the appointment reminder text message. Do not name the treatment or include anything about the patient's health.">
          <textarea rows={5} className="input leading-relaxed" aria-label="Reminder text" value={reminder} onChange={(e) => setReminder(e.target.value)} />
          <div className={`mt-1 text-right text-xs ${reminder.length > 160 ? 'font-semibold text-warn-700' : 'text-sand-500'}`}>{reminder.length} / 160 characters{reminder.length > 160 ? ' · longer than one text message' : ''}</div>
        </Group>
        <Group label="Full patient instructions" hint="A PDF the patient can open from the reminder and from the booking screen.">
          {pdf ? <div className="flex items-center gap-3 rounded-xl border border-sand-200 px-3 py-2.5"><FileText size={18} className="shrink-0 text-teal-700" /><span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold text-sand-900">{pdf.name}</span><span className="block text-xs text-sand-500">Uploaded by {pdf.by}</span></span><label className="btn-secondary cursor-pointer px-3 py-1.5 text-xs">Replace<input type="file" accept="application/pdf" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) { setPdf({ name: f.name, by: 'you · just now' }); notify('Instructions replaced') } }} /></label><button type="button" aria-label="Remove the PDF" className="btn-ghost px-2 py-1.5 text-sand-500" onClick={() => setPdf(null)}><Trash2 size={14} /></button></div>
            : <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-sand-300 px-3 py-5 text-sm text-sand-600 hover:border-teal-400"><Upload size={16} /> Upload a PDF<input type="file" accept="application/pdf" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) { setPdf({ name: f.name, by: 'you · just now' }); notify('Instructions uploaded') } }} /></label>}
        </Group>
        <Group label="Prerequisites" action={<button type="button" className="btn-ghost mb-1 px-2 py-0.5 text-xs" onClick={() => setAdding(!adding)}><Plus size={12} /> Add a prerequisite</button>} hint="Set per pathway, because they depend on the treatment and on who the patient is. Everything ticked for the patient's pathway must be true before that patient can book.">
          <div className="overflow-x-auto rounded-2xl border border-sand-200"><table className="w-full text-sm"><thead><tr className="bg-sand-50"><th className="px-3 py-2 text-left eyebrow">Prerequisite</th>{pathways.map((w) => <th key={w} className="px-2 py-2 text-center"><span className="eyebrow block">{w}</span><span className="flex justify-center gap-1"><button type="button" className="btn-ghost px-1.5 py-0.5 text-[11px]" onClick={() => setTicked({ ...ticked, [w]: prereqs.map((x) => x.id) })}>Select all</button><button type="button" className="btn-ghost px-1.5 py-0.5 text-[11px]" onClick={() => setTicked({ ...ticked, [w]: [] })}>Clear</button></span></th>)}</tr></thead>
            <tbody>{prereqs.map((p) => <tr key={p.id} className="border-t border-sand-100"><td className="px-3 py-2.5 text-sand-900">{p.label} {p.kind === 'lab' && <Pill tone="info" dot={false}>Lab value</Pill>}{p.note && <span className="block text-xs text-sand-500">{p.note}</span>}</td>{pathways.map((w) => <td key={w} className="px-2 py-2.5 text-center"><input type="checkbox" className="h-4 w-4 accent-teal-600" aria-label={`${p.label} · ${w}`} checked={ticked[w].includes(p.id)} onChange={() => tick(w, p.id)} /></td>)}</tr>)}</tbody></table></div>
          {adding && <div className="mt-3 space-y-3 rounded-2xl border border-sand-200 bg-sand-50 p-3">
            <div className="grid gap-3 sm:grid-cols-2"><Field label="Type"><select className="input" value={draft.kind} onChange={(e) => setDraft({ ...draft, kind: e.target.value as Prereq['kind'] })}><option value="check">Checklist item</option><option value="lab">Lab value</option></select></Field>
              {draft.kind === 'check' && <Field label="Prerequisite"><input className="input" placeholder="For example: Driver arranged" value={draft.label} onChange={(e) => setDraft({ ...draft, label: e.target.value })} /></Field>}</div>
            {draft.kind === 'lab' && <>
              <div><div className="label">Lab {draft.lab && <span className="font-normal text-sand-600">· {draft.lab}</span>}</div>
                <div className="flex flex-wrap gap-2"><select className="input w-44" aria-label="Lab category" value={labCat} onChange={(e) => setLabCat(e.target.value)}><option>All</option>{labCategories.map((c) => <option key={c}>{c}</option>)}</select><div className="relative min-w-40 flex-1"><Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sand-400" /><input className="input pl-8" placeholder="Search labs" value={labQuery} onChange={(e) => setLabQuery(e.target.value)} /></div></div>
                <div className="mt-2 flex max-h-32 flex-wrap gap-1.5 overflow-auto">{shownLabs.map((l) => <button type="button" key={l.name} onClick={() => setDraft({ ...draft, lab: l.name, unit: l.unit })} className={`rounded-full border px-2.5 py-1 text-xs ${draft.lab === l.name ? 'border-teal-600 bg-teal-600 font-semibold text-white' : 'border-sand-300 bg-white text-sand-800 hover:border-teal-400'}`}>{l.name} <span className="opacity-70">· {l.category}</span></button>)}{shownLabs.length === 0 && <span className="text-xs text-sand-500">No lab matches.</span>}</div></div>
              <div><div className="label">Acceptable value</div><div className="flex flex-wrap items-center gap-2"><select className="input w-36" aria-label="Bound" value={draft.bound} onChange={(e) => setDraft({ ...draft, bound: e.target.value as Bound })}><option>at or below</option><option>at or above</option><option>between</option></select><input className="input w-24" inputMode="decimal" aria-label="Value" value={draft.a} onChange={(e) => setDraft({ ...draft, a: e.target.value.replace(/[^\d.]/g, '') })} />{draft.bound === 'between' && <><span className="text-sm text-sand-600">and</span><input className="input w-24" inputMode="decimal" aria-label="Upper value" value={draft.b} onChange={(e) => setDraft({ ...draft, b: e.target.value.replace(/[^\d.]/g, '') })} /></>}<input className="input w-28" aria-label="Unit" placeholder="Unit" value={draft.unit} onChange={(e) => setDraft({ ...draft, unit: e.target.value })} /></div></div>
              <Notice tone="info" title="What the patient sees when the value is not met">“A required lab value is not met. Please talk with your provider before booking.” The provider can override this for a patient.</Notice>
              <ToConfirm>where lab results are read from, and who may override</ToConfirm>
            </>}
            <div className="flex justify-end gap-2"><button type="button" className="btn-ghost px-3 py-1.5 text-sm" onClick={() => setAdding(false)}>Cancel</button><button type="button" className="btn-primary px-3 py-1.5 text-sm" onClick={savePrereq}>Add prerequisite</button></div>
          </div>}
        </Group>
        <Field label="Contraindication prompts (supplied by clinical leadership)"><textarea rows={2} className="input" defaultValue="Ask: pregnancy, pacemaker, open wounds. Placeholder — final list from Medical Director." /></Field><Field label="Required acknowledgements"><input className="input" defaultValue="“I have read the preparation instructions”" /></Field></div>}
      {tab === 'survey' && <div className="grid gap-4 sm:grid-cols-2"><Field label="Follow-up survey required"><select className="input" defaultValue={sel.surveyOffsets.length ? 'Yes' : 'No'}><option>Yes</option><option>No</option></select></Field><Field label="Survey template"><select className="input" defaultValue={sel.surveyTemplate}><option>Post-treatment check-in v2</option><option>Laser follow-up v1</option><option>None</option></select></Field><Field label="Offsets after treatment (days)"><input className="input" defaultValue={sel.surveyOffsets.join(', ')} /></Field><Field label="Reminders"><input className="input" defaultValue="1 after 24 h · max 1" /></Field><Field label="Stop rule"><input className="input" defaultValue="Sequence complete · next session booked · patient paused" /></Field><Field label="Patient-initiated reporting"><select className="input"><option>Crash / flare report always available</option></select></Field></div>}
      {tab === 'alerts' && <div className="space-y-3 text-sm"><Row label="Rule set">{sel.alertRuleSet}</Row><Row label="Severity mapping">Program default (Informational → Emergency instruction)</Row><Row label="Recipients">Nursing (assigned) · treating physician for urgent</Row><Row label="Response target">Per level · see Alert rules</Row><Row label="After-hours">Queue + emergency language</Row><Row label="Emergency language"><VersionTag>Patient notice v1</VersionTag></Row><a href="#/staff/config/alerts" className="btn-secondary mt-2">Open alert rules</a></div>}
      {tab === 'docs' && <div className="space-y-3"><Row label="Required before first session">{sel.documents.join(', ') || 'None'}</Row><Row label="Re-sign when">Document version changes</Row><div className="mt-2"><ToConfirm>consent list and versions from Shibani</ToConfirm></div></div>}
    </>
  )
}
