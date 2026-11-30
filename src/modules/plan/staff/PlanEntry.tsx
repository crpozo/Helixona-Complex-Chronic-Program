import { useState } from 'react'
import { Plus, RefreshCw, Trash2 } from 'lucide-react'
import { Card, ToConfirm } from '../../../components/ui'
import { notify } from '../../../mock/store'
import { modalities } from '../../../mock/program'

/** Plan of Care entry (the clinic's "POC Entry Page" sheet, Nov 30, 2026).
 *  Treatments are entered here: how many times per day, week or month (week by default) and, optionally,
 *  the total number recommended. IV orders are typed in from the Plan of Care in eCW. Medications are
 *  read from eCW and supplements from Fullscript; neither is typed here. */
/** The treatments set up in Admin setup · Modalities, plus the ones on the clinic's sheet that are not set up there yet. */
const sheetOnly = ['Nano foot bath · oxygen', 'Nano foot bath · hydrogen', 'Community BioCharger session', 'EBOO', 'Microcurrent', 'Microcurrent (new)']
export const pocTreatments = [...modalities.map((m) => m.name), ...sheetOnly]
type Per = 'day' | 'week' | 'month'
interface Row { treatment: string; times: string; per: Per; total: string }
const start: Row[] = [
  { treatment: 'Salt room', times: '1', per: 'week', total: '' },
  { treatment: 'Oxygen nano bath', times: '1', per: 'month', total: '' },
  { treatment: 'Hydrogen nano bath', times: '2', per: 'week', total: '12' },
  { treatment: 'Hydrogen inhalation', times: '5', per: 'week', total: '' },
]

export default function PlanEntry({ patientName }: { patientName: string }) {
  const [rows, setRows] = useState<Row[]>(start)
  const [ivs, setIvs] = useState([{ what: 'Glutathione IV', how: 'Every 2 weeks · 6 sessions' }])
  const patch = (i: number, p: Partial<Row>) => setRows(rows.map((r, k) => (k === i ? { ...r, ...p } : r)))
  const unused = pocTreatments.filter((t) => !rows.some((r) => r.treatment === t))
  return (
    <Card title="Plan of Care entry" subtitle={`What ${patientName} should do, and how often. Saving creates a new version of the plan.`} actions={<button className="btn-primary px-4 py-2" onClick={() => notify('Plan saved as a new version · waiting for the provider to authorize')}>Save new version</button>}>
      <div className="label">Treatments</div>
      <p className="help mb-2">The list comes from Admin setup · Modalities.</p>
      <div className="overflow-x-auto"><table className="w-full min-w-[620px] text-sm"><thead><tr className="text-left"><th className="eyebrow pb-2 pr-3">Treatment</th><th className="eyebrow pb-2 pr-3">How often</th><th className="eyebrow pb-2 pr-3">Total recommended <span className="font-normal">(optional)</span></th><th /></tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i} className="border-t border-sand-100">
          <td className="py-2 pr-3"><select aria-label="Treatment" className="input" value={r.treatment} onChange={(e) => patch(i, { treatment: e.target.value })}>{[r.treatment, ...unused].map((t) => <option key={t}>{t}</option>)}</select></td>
          <td className="py-2 pr-3"><div className="flex items-center gap-2"><input aria-label="Times" inputMode="numeric" className="input w-16 text-center" value={r.times} onChange={(e) => patch(i, { times: e.target.value.replace(/\D/g, '') })} /><span className="whitespace-nowrap text-sand-600">{r.times === '1' ? 'time' : 'times'} per</span><select aria-label="Per" className="input w-auto" value={r.per} onChange={(e) => patch(i, { per: e.target.value as Per })}><option value="day">day</option><option value="week">week</option><option value="month">month</option></select></div></td>
          <td className="py-2 pr-3"><div className="flex items-center gap-2"><input aria-label="Total recommended" inputMode="numeric" placeholder="—" className="input w-20 text-center" value={r.total} onChange={(e) => patch(i, { total: e.target.value.replace(/\D/g, '') })} /><span className="text-sand-500">sessions</span></div></td>
          <td className="py-2 text-right"><button aria-label={`Remove ${r.treatment}`} className="btn-ghost px-2 py-1 text-sand-500" onClick={() => setRows(rows.filter((_, k) => k !== i))}><Trash2 size={15} /></button></td>
        </tr>)}</tbody></table></div>
      <button disabled={unused.length === 0} className="btn-secondary mt-2 px-4 py-2" onClick={() => setRows([...rows, { treatment: unused[0], times: '1', per: 'week', total: '' }])}><Plus size={15} /> Add a treatment</button>

      <div className="mt-6 grid gap-5 lg:grid-cols-3">
        <div>
          <div className="label">IV orders</div>
          <p className="help mb-2">Typed in here from the Plan of Care in eCW.</p>
          <div className="space-y-2">{ivs.map((v, i) => <div key={i} className="space-y-1.5 rounded-xl border border-sand-200 p-2.5"><input aria-label="IV" className="input" placeholder="IV and dose" value={v.what} onChange={(e) => setIvs(ivs.map((x, k) => (k === i ? { ...x, what: e.target.value } : x)))} /><input aria-label="How often" className="input" placeholder="How often and how many" value={v.how} onChange={(e) => setIvs(ivs.map((x, k) => (k === i ? { ...x, how: e.target.value } : x)))} /></div>)}</div>
          <button className="btn-ghost mt-1 px-2 py-1 text-sm" onClick={() => setIvs([...ivs, { what: '', how: '' }])}><Plus size={14} /> Add an IV</button>
        </div>
        <div>
          <div className="label">Medications</div>
          <p className="help mb-2">Read from eCW. Not typed here.</p>
          <ul className="space-y-1 rounded-xl bg-sand-100 p-3 text-sm text-sand-800"><li>Low-dose naltrexone 3 mg, every night</li><li>Cholestyramine 4 g, once a day</li><li>Ketotifen 1 mg (compounded), twice a day</li></ul>
          <button className="btn-ghost mt-1 px-2 py-1 text-sm" onClick={() => notify('Medication list read from eCW just now')}><RefreshCw size={14} /> Read from eCW again</button>
        </div>
        <div>
          <div className="label">Supplements</div>
          <p className="help mb-2">Read from Fullscript. Not typed here.</p>
          <ul className="space-y-1 rounded-xl bg-sand-100 p-3 text-sm text-sand-800"><li>Magnesium glycinate 400 mg, every night</li><li>Vitamin D3 5,000 IU, every morning</li><li>Binder blend, 2 capsules before bed</li></ul>
          <button className="btn-ghost mt-1 px-2 py-1 text-sm" onClick={() => notify('Supplement list read from Fullscript just now')}><RefreshCw size={14} /> Read from Fullscript again</button>
        </div>
      </div>
      <div className="mt-4"><ToConfirm>who enters the plan and who authorizes it; whether Fullscript and eCW medication lists can be read automatically</ToConfirm></div>
    </Card>
  )
}
