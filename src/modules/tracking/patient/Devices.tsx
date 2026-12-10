import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, CalendarCheck, Check, HeartPulse, Pill as PillIcon, Siren } from 'lucide-react'
import { PhoneFrame, PatientTopBar, Sheet } from '../../../components/PhoneFrame'
import { CompanionOrb } from '../../../components/CompanionOrb'
import { connectedDevices, deviceCatalog, setDevice, setWatchInstalled, useTracking, watchInstalled, type Device } from '../../../mock/tracking'

/** Connect a watch, ring or other tracker so measurements arrive by themselves, and put Helixona on the watch.
 *  Connections are simulated in the mockup. */
export default function Devices() {
  useTracking()
  const [pick, setPick] = useState<Device | null>(null)
  const [shares, setShares] = useState<string[]>([])
  const [other, setOther] = useState('')
  const [asked, setAsked] = useState(false)
  const on = connectedDevices()
  const start = (d: Device) => { setPick(d); setShares(on[d.key] ?? d.gives) }
  return (
    <PhoneFrame>
      <PatientTopBar title="Devices & watch" back={<Link to="/patient/home" className="btn-ghost px-2 py-1 text-sm"><ArrowLeft size={16} /></Link>} />
      <div className="px-5 pb-8">
        <h1 className="font-display text-2xl font-semibold text-sand-900">Devices & watch</h1>
        <p className="mt-1 text-[15px] text-sand-600">Connect what you already wear. You choose what it shares, and you can disconnect at any time.</p>

        <div className="mt-5 eyebrow">Helixona on your watch</div>
        <div className="card mt-2 p-4">
          <div className="flex items-center gap-4">
            <div className="shrink-0 rounded-[26px] border-[5px] border-sand-900 bg-sand-900 p-2" aria-hidden>
              <div className="flex h-[112px] w-[92px] flex-col items-center justify-between rounded-[16px] bg-black px-2 py-2 text-white">
                <div className="flex w-full items-center justify-between text-[8px] text-teal-300"><span>Helixona</span><span>9:41</span></div>
                <CompanionOrb size={30} quiet />
                <div className="grid w-full grid-cols-3 gap-1">{[<HeartPulse size={11} />, <Siren size={11} />, <PillIcon size={11} />].map((ic, i) => <span key={i} className="flex h-6 items-center justify-center rounded-full bg-white/15 text-teal-300">{ic}</span>)}</div>
                <div className="flex w-full items-center gap-1 text-[7.5px] text-white/80"><CalendarCheck size={9} /> Thu 9:00 AM</div>
              </div>
            </div>
            <div className="text-sm text-sand-600"><div className="font-semibold text-sand-900">A small Helixona on your wrist</div>Daily check-in in a few taps, report a flare, medication reminders and your next session. Works on Apple Watch, Garmin and Wear OS watches.</div>
          </div>
          {watchInstalled()
            ? <div className="mt-3 flex items-center justify-between rounded-xl bg-sand-100 px-3 py-2 text-sm"><span className="flex items-center gap-1.5 font-semibold text-sand-900"><Check size={15} /> On your watch</span><button onClick={() => setWatchInstalled(false)} className="text-xs text-sand-600 underline">Remove</button></div>
            : <button onClick={() => setWatchInstalled(true)} className="btn-primary mt-3 w-full">Add Helixona to my watch</button>}
          <p className="mt-2 text-xs text-sand-500">The watch shows reminders without health details. It is not an emergency device; in an emergency call 911.</p>
        </div>

        <div className="mt-6 eyebrow">Connect a device</div>
        <ul className="mt-2 space-y-2">{deviceCatalog.map((d) => { const c = on[d.key]; return (
          <li key={d.key} className="card flex items-center gap-3 p-3.5">
            <span className="flex-1"><span className="block font-semibold text-sand-900">{d.name}</span><span className="block text-xs text-sand-500">{c ? `Connected · sharing ${c.join(', ').toLowerCase()}` : `${d.maker} · ${d.gives.join(', ').toLowerCase()}`}</span></span>
            <button onClick={() => start(d)} className={c ? 'btn-secondary px-3 py-1.5 text-[11px]' : 'btn-primary px-3 py-1.5 text-[11px]'}>{c ? 'Manage' : 'Connect'}</button>
          </li>) })}</ul>

        <div className="card mt-3 p-4">
          <div className="font-semibold text-sand-900">Using something else?</div>
          <p className="text-sm text-sand-600">Tell us which device you use and we will let you know when it can be connected.</p>
          {asked ? <p className="mt-2 flex items-center gap-1.5 text-sm font-semibold text-sand-900"><Check size={15} /> Thank you. We noted your request.</p>
            : <div className="mt-2 flex gap-2"><input className="input text-[16px]" placeholder="Device name" value={other} onChange={(e) => setOther(e.target.value)} /><button disabled={!other.trim()} onClick={() => setAsked(true)} className="btn-secondary px-3">Send</button></div>}
        </div>
        <p className="mt-4 rounded-xl bg-sand-100 px-3 py-2 text-xs leading-relaxed text-sand-600">Device readings are not watched live. Your care team reviews them during clinic hours.</p>
      </div>

      {pick && <Sheet label={`Connect ${pick.name}`}>
        <div className="w-full rounded-t-3xl bg-white p-5 pb-7">
          <h2 className="font-display text-xl font-semibold text-sand-900">{pick.name}</h2>
          <p className="mt-1 text-sm text-sand-600">Choose what {pick.name} may share with Helixona.</p>
          <div className="mt-3 space-y-2">{pick.gives.map((g) => { const sel = shares.includes(g); return (
            <button key={g} onClick={() => setShares(sel ? shares.filter((s) => s !== g) : [...shares, g])} aria-pressed={sel} className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left text-[15px] ${sel ? 'border-sand-900 bg-sand-50 font-semibold text-sand-900' : 'border-sand-300 text-sand-700'}`}><span className={`flex h-6 w-6 items-center justify-center rounded-md border ${sel ? 'border-sand-900 bg-sand-900 text-white' : 'border-sand-300'}`}>{sel && <Check size={14} />}</span>{g}</button>) })}</div>
          <button disabled={shares.length === 0} onClick={() => { setDevice(pick.key, shares); setPick(null) }} className="btn-primary btn-lg mt-4 w-full">{on[pick.key] ? 'Save' : `Connect ${pick.name}`}</button>
          {on[pick.key] && <button onClick={() => { setDevice(pick.key, null); setPick(null) }} className="btn-secondary mt-2 w-full">Disconnect</button>}
          <button onClick={() => setPick(null)} className="btn-ghost mt-1 w-full">Cancel</button>
        </div>
      </Sheet>}
    </PhoneFrame>
  )
}
