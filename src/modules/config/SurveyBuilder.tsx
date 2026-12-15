import { useState } from 'react'
import { ChevronDown, GitBranch, GripVertical, Plus, Send, Trash2 } from 'lucide-react'
import { MasterDetail, openDetail, Card, Field, Notice, PageHeader, Pill, QueueTable, Row, Tabs, Toast, VersionTag, type Column, type Tone } from '../../components/ui'
import { questionBank, surveyTemplates, type ContentState, type SurveyTemplate } from '../../mock/program'
import { notify } from '../../mock/store'

type BankQ = { id: string; text: string; type: string; score: string; help: string; low: string; high: string; changed: string; dirty?: boolean }
type Rule = { id: string; q: string; answer: string; then: 'ask' | 'tell'; target: string }
const qTypes = ['0–10 scale', 'Yes / No', 'Single choice', 'Multiple choice', 'Short text', 'Long text', 'Number', 'Date']
/* Scoring in plain words; the keys are the values kept in the question bank. */
const scoreLabels: Record<string, string> = { Raw: 'Score as answered', Weighted: 'Points for each answer', Branch: 'Opens a follow-up question', Flag: 'Tells the care team', '—': 'Not scored' }
const tellOptions = ['that the patient asked to be contacted', 'to review this answer', 'that the patient reported a reaction']
const answersFor = (q?: BankQ) => !q ? ['Yes'] : q.type === 'Yes / No' ? ['Yes', 'No'] : q.type === '0–10 scale' ? ['3 or lower', '5 or lower', '7 or higher', '9 or higher'] : q.type.includes('choice') ? ['Yes, worse', 'About the same', 'Better'] : ['filled in', 'left empty']
const short = (t: string) => (t.length > 58 ? t.slice(0, 56) + '…' : t)

export const stateTone: Record<ContentState, Tone> = { Draft: 'neutral', 'In review': 'warn', Approved: 'info', Published: 'ok', Retired: 'neutral' }
export function StateFlow({ state }: { state: ContentState }) {
  const steps: ContentState[] = ['Draft', 'In review', 'Approved', 'Published', 'Retired']
  const i = steps.indexOf(state)
  return <ol className="flex flex-wrap items-center gap-1 text-xs">{steps.map((s, j) => <li key={s} className="flex items-center gap-1"><span className={`rounded-full px-2 py-0.5 ${j === i ? 'bg-teal-600 text-white font-semibold' : j < i ? 'bg-teal-100 text-teal-800' : 'bg-sand-100 text-sand-400'}`}>{s}</span>{j < steps.length - 1 && <span className="text-sand-300">→</span>}</li>)}</ol>
}

export default function SurveyBuilder() {
  const [sel, setSel] = useState<SurveyTemplate>(surveyTemplates[0])
  const [tab, setTab] = useState('sections')
  const [added, setAdded] = useState<SurveyTemplate[]>([])
  const [toast, setToast] = useState<string | null>(null)
  const show = (m: string) => { setToast(m); setTimeout(() => setToast(null), 2200) }
  const [bank, setBank] = useState<BankQ[]>(() => questionBank.map((q) => ({ ...q, help: '', low: q.id === 'Q-PAIN' ? 'No pain' : 'Worst', high: q.id === 'Q-PAIN' ? 'Worst pain' : 'Best', changed: 'Provider · Sep 20, 2026' })))
  const [open, setOpen] = useState<string | null>(null)
  const [rules, setRules] = useState<Rule[]>([
    { id: 'R1', q: 'Q-REACTION', answer: 'Yes', then: 'ask', target: 'Q-REACTION-TXT' },
    { id: 'R2', q: 'Q-CONTACT', answer: 'Yes', then: 'tell', target: tellOptions[0] },
  ])
  const [inTotal, setInTotal] = useState<Record<string, 'better' | 'worse'>>({ 'Q-ENERGY': 'better', 'Q-PAIN': 'worse', 'Q-SLEEP': 'better' })
  const [totalName, setTotalName] = useState('Symptom load')
  const byId = (id: string) => bank.find((x) => x.id === id)
  const editQ = (id: string, patch: Partial<BankQ>) => setBank(bank.map((x) => (x.id === id ? { ...x, ...patch, dirty: true } : x)))
  const editRule = (id: string, patch: Partial<Rule>) => setRules(rules.map((r) => (r.id === id ? { ...r, ...patch } : r)))
  const addQ = () => { const id = `Q-NEW-${Date.now()}`; setBank([...bank, { id, text: '', type: 'Yes / No', score: '—', help: '', low: 'Worst', high: 'Best', changed: 'New · not saved yet', dirty: true }]); setOpen(id) }
  const removeQ = (q: BankQ) => { if (sections.some((sec) => sec.questions.some((x) => x.ref === q.id))) { show('This question is used in the template · remove it from the questions first'); return } setBank(bank.filter((x) => x.id !== q.id)); setRules(rules.filter((r) => r.q !== q.id && r.target !== q.id)); show('Question removed from the bank') }
  const saveBank = () => { if (bank.some((q) => !q.text.trim())) { show('Every question needs its wording'); return } setBank(bank.map((q) => (q.dirty ? { ...q, dirty: false, changed: 'You · just now' } : q))); show('Question bank saved') }
  const scales = bank.filter((q) => q.type === '0–10 scale' || q.type === 'Number')
  const ruleSelect = 'input inline-block w-auto max-w-full py-1.5 align-middle'
  const columns: Column<SurveyTemplate>[] = [
    { key: 'name', header: 'Template', render: (r) => <><div className="font-semibold text-sand-900">{r.name} <VersionTag>v{r.version}</VersionTag></div><div className="text-xs text-sand-500">{r.id} · {r.type} · {r.questions} questions</div></> },
    { key: 'state', header: 'State', render: (r) => <Pill tone={stateTone[r.state]}>{r.state}</Pill> },
    { key: 'assigned', header: 'Assigned to', render: (r) => r.assignedTo.length ? <div className="flex flex-wrap gap-1">{r.assignedTo.map((a) => <Pill key={a} dot={false}>{a}</Pill>)}</div> : <span className="text-sand-400">—</span> },
    { key: 'upd', header: 'Last change', render: (r) => <span className="text-xs text-sand-500">{r.updatedBy} · {r.updatedAt}</span> },
  ]
  const sections = [
    { title: 'Today', questions: [{ ref: 'Q-ENERGY', required: true }, { ref: 'Q-PAIN', required: true }, { ref: 'Q-SLEEP', required: false }] },
    { title: 'After your session', questions: [{ ref: 'Q-REACTION', required: true }, { ref: 'Q-REACTION-TXT', required: false }, { ref: 'Q-CONTACT', required: true }] },
  ]
  return (
    <>
      <Toast message={toast} />
      <PageHeader eyebrow="Configuration · Physician / program admin" title="Survey templates" description="Build surveys from the question bank, add scoring and branching, and publish versions. Publishing clinical content requires an authorized clinical publisher (Provider)." actions={<button className="btn-primary" onClick={() => { const t: SurveyTemplate = { id: `SRV-${String(7 + added.length).padStart(2, '0')}`, name: 'New template', type: 'Post-treatment', version: 1, state: 'Draft', questions: 0, assignedTo: [], updatedBy: 'You', updatedAt: 'Just now' }; setAdded([t, ...added]); setSel(t); setTab('sections'); openDetail(); notify('New template started as a draft · name it and add questions') }}><Plus size={16} /> New template</button>} />
      <MasterDetail>
        <div><QueueTable rows={[...added, ...surveyTemplates]} columns={columns} rowKey={(r) => r.id + r.version} rowTone={(r) => stateTone[r.state]} onRowClick={setSel} /></div>
        <div>
          <Card title={<span className="flex items-center gap-2">{sel.name} <VersionTag>v{sel.version}</VersionTag> <Pill tone={stateTone[sel.state]}>{sel.state}</Pill></span>} subtitle={`${sel.type} · ${sel.questions} questions · last change ${sel.updatedBy}, ${sel.updatedAt}${sel.publishedBy ? ` · published by ${sel.publishedBy}` : ''}`}
            actions={<div className="flex gap-2">{sel.state === 'Draft' && <button onClick={() => show('Sent for clinical review')} className="btn-secondary px-3 py-1.5 text-xs"><Send size={14} /> Send for review</button>}{sel.state === 'In review' && <button onClick={() => show('Approved by the provider')} className="btn-secondary px-3 py-1.5 text-xs">Approve</button>}{sel.state === 'Approved' && <button onClick={() => show('Published as v' + (sel.version) + ' · previous version retired')} className="btn-primary px-3 py-1.5 text-xs">Publish (Provider)</button>}{sel.state === 'Published' && <button onClick={() => show('Draft v' + (sel.version + 1) + ' created')} className="btn-secondary px-3 py-1.5 text-xs">New draft version</button>}</div>}>
            <div className="mb-4"><StateFlow state={sel.state} /></div>
            <Tabs value={tab} onChange={setTab} tabs={[{ key: 'sections', label: 'Questions' }, { key: 'bank', label: 'Question bank' }, { key: 'scoring', label: 'Scoring' }, { key: 'assign', label: 'Schedule' }, { key: 'versions', label: 'Versions' }]} />
            {tab === 'sections' && (
              <div className="space-y-4">
                {sections.map((s) => (
                  <div key={s.title} className="rounded-xl border border-sand-200">
                    <div className="flex items-center justify-between bg-sand-50 px-3 py-2"><span className="text-sm font-semibold">{s.title}</span><button className="btn-ghost px-2 py-1 text-xs" onClick={() => notify('Rename the section, then save')}>Rename</button></div>
                    <ul className="divide-y divide-sand-100">{s.questions.map((q) => { const b = byId(q.ref) ?? { text: 'Question removed from the bank', type: '' }; const cond = rules.find((r) => r.then === 'ask' && r.target === q.ref); return (
                      <li key={q.ref} className="flex items-center gap-3 px-3 py-2.5 text-sm"><GripVertical size={14} className="text-sand-300" /><span className="flex-1"><span className="text-sand-900">{b.text}</span><span className="block text-xs text-sand-500">{b.type} · {q.required ? 'Required' : 'Optional'}{cond && <span className="mt-0.5 flex items-start gap-1 text-plum-600"><GitBranch size={11} className="mt-0.5 shrink-0" /> Asked only when the answer to “{short(byId(cond.q)?.text ?? '')}” is {cond.answer}</span>}</span></span></li>) })}</ul>
                    <div className="px-3 py-2"><button className="btn-ghost px-2 py-1 text-xs" onClick={() => notify('Choose a question from the bank to add it')}><Plus size={13} /> Add question from bank</button></div>
                  </div>
                ))}
                <button className="btn-secondary w-full" onClick={() => notify('New section added')}><Plus size={15} /> Add section</button>
                <Notice tone="plum">Clinical wording comes from the Medical Director and is not edited by the software team. Editing is locked for Published versions; create a new draft version instead.</Notice>
              </div>
            )}
            {tab === 'bank' && (
              <div className="space-y-2">
                <p className="help">Edit a question right here. “More” opens its help text and the words at each end of a scale. Changes are kept when you save.</p>
                {bank.map((q) => (
                  <div key={q.id} className="rounded-xl border border-sand-200 p-2.5">
                    <div className="flex flex-wrap items-start gap-2">
                      <input className="input min-w-48 flex-1 py-1.5" aria-label="Question wording" placeholder="Question wording" value={q.text} onChange={(e) => editQ(q.id, { text: e.target.value })} />
                      <select className="input w-36 py-1.5" aria-label="Answer type" value={q.type} onChange={(e) => editQ(q.id, { type: e.target.value })}>{qTypes.map((t) => <option key={t}>{t}</option>)}</select>
                      <select className="input w-52 py-1.5" aria-label="Scoring" value={q.score} onChange={(e) => editQ(q.id, { score: e.target.value })}>{Object.entries(scoreLabels).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
                      <button type="button" className="btn-ghost px-2 py-1.5 text-xs" aria-expanded={open === q.id} onClick={() => setOpen(open === q.id ? null : q.id)}>More <ChevronDown size={13} className={open === q.id ? 'rotate-180' : ''} /></button>
                      <button type="button" aria-label="Remove this question" className="btn-ghost px-2 py-1.5 text-sand-500" onClick={() => removeQ(q)}><Trash2 size={14} /></button>
                    </div>
                    {open === q.id && <div className="mt-2 grid gap-3 sm:grid-cols-2">
                      <div className="sm:col-span-2"><Field label="Help text" hint="Shown under the question."><textarea rows={2} className="input" value={q.help} onChange={(e) => editQ(q.id, { help: e.target.value })} /></Field></div>
                      {q.type === '0–10 scale' && <><Field label="What 0 means"><input className="input" value={q.low} onChange={(e) => editQ(q.id, { low: e.target.value })} /></Field><Field label="What 10 means"><input className="input" value={q.high} onChange={(e) => editQ(q.id, { high: e.target.value })} /></Field></>}
                    </div>}
                    <div className="mt-1.5 flex items-center gap-2 text-xs text-sand-500"><span>Last change: {q.changed}</span>{q.dirty && <Pill tone="warn" dot={false}>Not saved</Pill>}</div>
                  </div>
                ))}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1"><button type="button" className="btn-secondary" onClick={addQ}><Plus size={15} /> Add a question</button><button type="button" className="btn-primary" onClick={saveBank}>Save question bank</button></div>
                <Notice tone="plum">Clinical wording comes from the Medical Director. Changes here are recorded with who and when, and reach patients only when a new version is published.</Notice>
              </div>
            )}
            {tab === 'scoring' && (
              <div className="space-y-6">
                {(['ask', 'tell'] as const).map((kind) => (
                  <div key={kind}>
                    <div className="label">{kind === 'ask' ? 'Follow-up questions' : 'Tell the care team'}</div>
                    <p className="help mb-2">{kind === 'ask' ? 'A question that is asked only after a certain answer.' : 'Answers the care team should hear about. Who is told, and how fast, is set in Alert rules.'}</p>
                    <ul className="space-y-2">{rules.filter((r) => r.then === kind).map((r) => (
                      <li key={r.id} className="flex items-start gap-2 rounded-xl border border-sand-200 p-2.5 text-sm leading-10 text-sand-700">
                        <span className="flex-1">When the answer to <select className={ruleSelect} aria-label="Question" value={r.q} onChange={(e) => editRule(r.id, { q: e.target.value, answer: answersFor(byId(e.target.value))[0] })}>{bank.map((q) => <option key={q.id} value={q.id}>{short(q.text)}</option>)}</select> is <select className={ruleSelect} aria-label="Answer" value={r.answer} onChange={(e) => editRule(r.id, { answer: e.target.value })}>{answersFor(byId(r.q)).map((a) => <option key={a}>{a}</option>)}</select>, {kind === 'ask' ? 'also ask' : 'tell the care team'} <select className={ruleSelect} aria-label={kind === 'ask' ? 'Question to ask' : 'What to tell'} value={r.target} onChange={(e) => editRule(r.id, { target: e.target.value })}>{kind === 'ask' ? bank.filter((q) => q.id !== r.q).map((q) => <option key={q.id} value={q.id}>{short(q.text)}</option>) : tellOptions.map((t) => <option key={t}>{t}</option>)}</select></span>
                        <button type="button" aria-label="Remove this rule" className="btn-ghost px-2 py-1.5 text-sand-500" onClick={() => setRules(rules.filter((x) => x.id !== r.id))}><Trash2 size={14} /></button>
                      </li>))}
                      {rules.every((r) => r.then !== kind) && <li className="rounded-xl border border-dashed border-sand-300 p-3 text-sm text-sand-500">No rule yet.</li>}</ul>
                    <button type="button" className="btn-ghost mt-2 px-2 py-1 text-xs" onClick={() => { const q = bank.find((x) => x.type === 'Yes / No') ?? bank[0]; setRules([...rules, { id: `R${Date.now()}`, q: q.id, answer: answersFor(q)[0], then: kind, target: kind === 'ask' ? (bank.find((x) => x.id !== q.id)?.id ?? q.id) : tellOptions[1] }]) }}><Plus size={13} /> Add a rule</button>
                  </div>
                ))}
                <div>
                  <div className="label">Total score</div>
                  <p className="help mb-2">Tick the questions that add up to one total, and say for each whether a higher answer is better or worse. The app turns them the same way before adding.</p>
                  <div className="mb-2 max-w-xs"><Field label="Name of the total"><input className="input" value={totalName} onChange={(e) => setTotalName(e.target.value)} /></Field></div>
                  <ul className="space-y-1.5">{scales.map((q) => { const on = q.id in inTotal; return (
                    <li key={q.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-sand-200 px-3 py-2 text-sm"><label className="flex flex-1 cursor-pointer items-center gap-2.5"><input type="checkbox" className="h-4 w-4 accent-teal-600" checked={on} onChange={() => { const n = { ...inTotal }; if (on) delete n[q.id]; else n[q.id] = 'worse'; setInTotal(n) }} /><span className="text-sand-900">{q.text}</span></label>{on && <select className="input w-44 py-1.5" aria-label="Direction" value={inTotal[q.id]} onChange={(e) => setInTotal({ ...inTotal, [q.id]: e.target.value as 'better' | 'worse' })}><option value="better">Higher is better</option><option value="worse">Higher is worse</option></select>}</li>) })}</ul>
                  <div className="mt-1 flex gap-1"><button type="button" className="btn-ghost px-2 py-0.5 text-xs" onClick={() => setInTotal(Object.fromEntries(scales.map((q) => [q.id, inTotal[q.id] ?? 'worse'])))}>Select all</button><button type="button" className="btn-ghost px-2 py-0.5 text-xs" onClick={() => setInTotal({})}>Clear</button></div>
                  <p className="mt-2 rounded-xl bg-sand-50 p-3 text-sm text-sand-600"><strong>In plain words:</strong> {Object.keys(inTotal).length ? `“${totalName}” adds up ${Object.keys(inTotal).length} answer${Object.keys(inTotal).length > 1 ? 's' : ''}. A higher total means the patient is feeling worse.` : 'No total score for this survey.'}</p>
                </div>
                <div className="max-w-md"><Field label="Compare with"><select className="input"><option>The patient's A&P baseline</option><option>The previous survey</option><option>The average of the last 4 weeks</option><option>Do not compare</option></select></Field></div>
                <Notice tone="info">Scores and care-team notices feed the alert rules. Those are set separately, so thresholds can change without publishing the survey again.</Notice>
              </div>
            )}
            {tab === 'assign' && (
              <div className="space-y-3 text-sm">
                <Row label="Assigned by">{sel.assignedTo.join(' · ') || '—'}</Row>
                <Row label="Schedule">Treatment-relative · +1, +3, +7 days (set per modality)</Row>
                <Row label="Reminders">1 reminder after 24 h · max 1</Row>
                <Row label="Stop rule">Sequence complete · patient paused · patient opted out</Row>
                <Row label="Patient override">Allowed (physician)</Row>
                <div className="grid gap-3 sm:grid-cols-2 pt-2"><Field label="Also assign to"><select className="input"><option>Program · Complex Chronic</option><option>Stage · Active care</option><option>Modality…</option><option>Physician · the provider</option><option>Patient…</option></select></Field><Field label="Effective from"><input type="date" className="input" /></Field></div>
              </div>
            )}
            {tab === 'versions' && (
              <table className="w-full text-sm"><thead><tr className="bg-sand-50 text-left"><th className="px-3 py-2 eyebrow">Version</th><th className="px-3 py-2 eyebrow">State</th><th className="px-3 py-2 eyebrow">Who · when · why</th></tr></thead><tbody>
                <tr className="border-t border-sand-100"><td className="px-3 py-2">v2</td><td className="px-3 py-2"><Pill tone="ok">Published</Pill></td><td className="px-3 py-2 text-sand-600">Provider · Sep 20, 2026 · Added sleep question after nursing feedback</td></tr>
                <tr className="border-t border-sand-100"><td className="px-3 py-2">v1</td><td className="px-3 py-2"><Pill>Retired</Pill></td><td className="px-3 py-2 text-sand-600">Provider · Sep 15, 2026 · Initial publication · retired Sep 20</td></tr>
              </tbody></table>
            )}
          </Card>
        </div>
      </MasterDetail>
    </>
  )
}
