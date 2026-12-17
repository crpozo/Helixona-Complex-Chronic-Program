import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, Check, LayoutGrid, Loader2, Mic, Minus, Phone, Plus, Send, Settings, Volume2, VolumeX } from 'lucide-react'
import { PhoneFrame, PatientTopBar } from '../../../components/PhoneFrame'
import { CLINIC_PHONE, officeOpen } from '../../../components/CallClinic'
import { CompanionOrb } from '../../../components/CompanionOrb'
import { patientSessions, useStore } from '../../../mock/store'
import { patientMode, setPatientMode, useTracking } from '../../../mock/tracking'
import { soliReply, speak, startListening, stopSpeaking, voiceUrl, type CheckinKey, type CheckinSummary, type Listener, type SoliAnswer, type SoliTurn } from '../../../lib/soliVoice'
import { GREET, localAnswer, measures, newScript } from './soliScript'
import { givenName, setGivenName } from '../../shell/roles'

/** Soli, the patient's AI companion. One voice conversation: Soli greets the patient, the patient says what she
 *  would like to do, and Soli helps (she recommends the daily check-in when it is not done and can do it by
 *  voice). The screen shows the transcript of what is said; there are no options to pick from. She never gives
 *  medical advice and points to the care team or 911 when she should. With the voice service connected the
 *  answers come from it; without it a small built-in script answers so the demo still works. */
interface Line { who: 'me' | 'ai'; text: string }
export default function Assistant() {
  useStore(); useTracking()
  const nav = useNavigate()
  const [lines, setLines] = useState<Line[]>([])
  const [partial, setPartial] = useState('')
  const [text, setText] = useState('')
  const [sound, setSound] = useState(true)
  const [listening, setListening] = useState(false)
  const [thinking, setThinking] = useState(false)
  const [speaking, setSpeaking] = useState(false)
  const [saved, setSaved] = useState(false)
  const [note, setNote] = useState('')
  const end = useRef<HTMLDivElement>(null)
  const mic = useRef<Listener | null>(null)
  const rec = useRef<{ stop: () => void } | null>(null)
  const hist = useRef<SoliTurn[]>([])
  const local = useRef(newScript())
  const [summary, setSummary] = useState<CheckinSummary | null>(null)
  const busy = useRef(false)
  const soundRef = useRef(sound); soundRef.current = sound
  const live = useRef(true)
  // Soli never assumes who she is talking to: she uses the name the person gave, or none.
  const [name, setName] = useState(givenName)
  const nameRef = useRef(name); nameRef.current = name
  const [draftName, setDraftName] = useState('')
  // Soli is woken up as soon as the screen opens: her greeting and voice are fetched ahead, and the microphone
  // stays locked until she is ready, so the patient never talks to a Soli that is still starting.
  const [ready, setReady] = useState(!voiceUrl())
  const [starting, setStarting] = useState(false)
  const greeting = useRef<SoliAnswer | null>(null)
  useEffect(() => {
    if (!voiceUrl()) return
    let on = true
    const limit = new Promise<null>((r) => setTimeout(() => r(null), 12000))
    Promise.race([soliReply([{ role: 'user', text: GREET }], true, nameRef.current).catch(() => null), limit]).then((a) => { if (on) { greeting.current = a; setReady(true) } })
    return () => { on = false }
  }, [])
  // Scroll only the phone's own scroll area. scrollIntoView also moved the page and the top bar out of view.
  useEffect(() => {
    const box = end.current?.parentElement as HTMLElement | null
    if (box) box.scrollTo({ top: box.scrollHeight, behavior: 'smooth' })
  }, [lines, partial, thinking, summary])
  useEffect(() => () => { live.current = false; mic.current?.stop(); rec.current?.stop(); stopSpeaking() }, [])

  /** One exchange: what the patient said goes in, Soli's answer comes back, is shown and spoken. */
  const turn = async (said: string) => {
    if (busy.current) return
    busy.current = true; setThinking(true); setNote('')
    if (said !== GREET) setLines((x) => [...x, { who: 'me', text: said }])
    hist.current.push({ role: 'user', text: said })
    let ans: SoliAnswer
    try {
      if (!voiceUrl()) throw new Error('offline')
      if (said === GREET && greeting.current) { ans = greeting.current; greeting.current = null }
      else ans = await soliReply(hist.current, soundRef.current, nameRef.current)
    } catch {
      const s = patientSessions()[0]
      const r = localAnswer(said, local.current, nameRef.current, s ? `${s.what}, ${s.when}` : undefined); local.current = r.st; ans = r.ans
    }
    if (!live.current) return
    hist.current.push({ role: 'assistant', text: ans.text })
    setThinking(false); setLines((x) => [...x, { who: 'ai', text: ans.text }])
    if (ans.saved) { setSaved(true); local.current = { ...local.current, done: true } }
    if (ans.summary) { setSummary(ans.summary); setSaved(false) }
    if (soundRef.current) { setSpeaking(true); await speak(ans.text, ans.audio); setSpeaking(false) }
    busy.current = false
    if (ans.open && live.current) setTimeout(() => live.current && nav(ans.open!), soundRef.current ? 400 : 1800)
  }

  const saveCheckin = () => {
    setSaved(true); local.current = { ...local.current, done: true }
    const t = "Your check-in is saved. Thank you for sharing how you're doing today."
    hist.current.push({ role: 'user', text: '(The patient confirmed the summary on screen and the app saved the check-in. It is done.)' }, { role: 'assistant', text: t })
    setLines((x) => [...x, { who: 'ai', text: t }])
  }
  const stopMic = () => { mic.current?.stop(); mic.current = null; rec.current?.stop(); rec.current = null; setListening(false); setPartial('') }
  /** The browser's own speech recognition: used when the voice service is not connected. */
  const browserMic = () => {
    const W = window as unknown as Record<string, new () => { lang: string; continuous: boolean; onresult: (e: { results: ArrayLike<{ 0: { transcript: string }; isFinal: boolean }>; resultIndex: number }) => void; onend: () => void; onerror: () => void; start: () => void; stop: () => void }>
    const SR = W.SpeechRecognition ?? W.webkitSpeechRecognition
    if (!SR) { setNote('This browser has no microphone dictation. You can type below.'); return false }
    try {
      const r = new SR(); r.lang = 'en-US'; r.continuous = true
      r.onresult = (e) => { const x = e.results[e.resultIndex]; if (x.isFinal && !busy.current) turn(x[0].transcript.trim()) }
      r.onend = () => setListening(false); r.onerror = () => setListening(false)
      r.start(); rec.current = r; setListening(true); return true
    } catch { return false }
  }
  const toggleMic = async () => {
    if (listening) {
      // Tapping the mic when done must keep what was said: the service has not yet marked that words as final.
      const said = partial.trim()
      stopMic()
      if (said) turn(said)
      return
    }
    if (!ready || starting) return
    setNote('')
    if (voiceUrl()) {
      try {
        setStarting(true)
        mic.current = await startListening({ onPartial: setPartial, onFinal: (t) => turn(t), muted: () => busy.current, onEnd: (why) => { mic.current = null; setListening(false); setPartial(''); if (why) setNote(why) } })
        setListening(true)
      } catch { setListening(false); if (!browserMic()) setNote('The microphone could not be opened. Allow it in your browser, or type below.') }
    } else browserMic()
    setStarting(false)
    if (hist.current.length === 0) turn(GREET)
  }
  const send = () => { const q = text.trim(); if (!q) return; setText(''); if (hist.current.length === 0) hist.current.push({ role: 'user', text: GREET }, { role: 'assistant', text: 'Hello.' }); turn(q) }

  const talking = lines.length > 0 || !!partial || thinking
  const roomy = typeof window !== 'undefined' && (window.innerHeight >= 840 || window.matchMedia('(min-width: 768px)').matches)
  const hello = (() => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening' })()
  const wait = !ready || starting
  const state = !ready ? 'Soli is getting ready…' : starting ? 'Connecting the microphone…' : speaking ? 'Soli is speaking' : thinking ? 'Soli is thinking…' : listening ? 'Listening… tap the mic when you are done' : lines.length ? 'Tap the mic to keep talking' : 'Soli is ready · tap the microphone to talk'
  return (
    <PhoneFrame>
      <PatientTopBar title="Soli" back={patientMode() === 'companion' ? <Link to="/patient/settings" aria-label="Settings" className="btn-ghost px-2 py-1 text-sm"><Settings size={16} /></Link> : <Link to="/patient/home" className="btn-ghost px-2 py-1 text-sm"><ArrowLeft size={16} /></Link>}
        right={<button onClick={() => { if (sound) stopSpeaking(); setSound(!sound) }} aria-pressed={sound} aria-label={sound ? 'Turn Soli’s voice off' : 'Turn Soli’s voice on'} className="btn-ghost px-2 py-1 text-sm">{sound ? <Volume2 size={17} /> : <VolumeX size={17} />}</button>} />
      {/* The whole screen fits the phone. Before the talk starts the sphere, the greeting and the microphone sit
          together in the middle; once it starts the sphere moves up small and the transcript takes the room.
          Typing and the two small actions stay docked at the bottom. */}
      <div className="flex min-h-0 flex-1 flex-col px-5 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {!talking && <div className="flex min-h-0 flex-1 flex-col items-center justify-center text-center">
          <CompanionOrb size={roomy ? 200 : 132} active={listening} />
          <h1 className="mt-7 font-display text-[28px] font-semibold leading-tight text-sand-900">{hello}{name && <>, <span className="text-[#a8843f]">{name}</span></>}</h1>
          <div className="mt-1.5 flex items-center gap-1.5 text-sm text-sand-500"><span className={`h-1.5 w-1.5 rounded-full ${listening || speaking || thinking ? 'bg-[#a8843f]' : 'bg-sand-400'}`} />{state}</div>
          <button type="button" onClick={toggleMic} disabled={wait} aria-busy={wait} aria-pressed={listening} aria-label={wait ? 'Soli is getting ready' : listening ? 'Stop listening' : 'Talk to Soli'} className={`disabled:opacity-60 mt-4 flex h-[72px] w-[72px] items-center justify-center rounded-full border shadow-lg transition-colors ${listening ? 'border-teal-500 bg-teal-400 text-sand-900' : 'border-sand-200 bg-white text-sand-800'}`}>{wait ? <Loader2 size={26} className="animate-spin" /> : <Mic size={28} />}</button>
          {note && <p className="mt-2 text-center text-xs text-sand-600" role="status">{note}</p>}
          {!name && <form onSubmit={(e) => { e.preventDefault(); const v = draftName.trim(); if (!v) return; setGivenName(v); greeting.current = null; setName(givenName()) }} className="mt-4 flex items-center gap-2">
            <input value={draftName} onChange={(e) => setDraftName(e.target.value)} aria-label="What should Soli call you?" placeholder="What should Soli call you?" className="input h-9 w-48 py-1 text-center text-sm" />
            <button type="submit" className="btn-ghost px-3 py-1.5 text-xs">Save</button>
          </form>}
        </div>}

        {talking && <>
          <div className="flex shrink-0 items-center justify-center gap-3 pb-2">
            <CompanionOrb size={56} active={speaking || thinking || listening} quiet />
            <div className="text-left"><div className="font-display text-lg font-semibold leading-tight text-sand-900">Soli</div><div className="flex items-center gap-1.5 text-xs text-sand-500"><span className={`h-1.5 w-1.5 rounded-full ${listening || speaking || thinking ? 'bg-[#a8843f]' : 'bg-sand-400'}`} />{state}</div></div>
          </div>
        <div className="-mx-1 min-h-0 flex-1 space-y-2.5 overflow-y-auto px-1 py-1" aria-live="polite">
          {lines.map((m, i) => <div key={i} className={`flex ${m.who === 'me' ? 'justify-end' : 'justify-start'}`}><div className={`max-w-[84%] rounded-2xl px-3.5 py-2.5 text-[15px] leading-relaxed ${m.who === 'me' ? 'bg-teal-100 text-sand-900' : 'bg-white text-sand-800 shadow-sm'}`}>{m.text}</div></div>)}
          {partial && <div className="flex justify-end"><div className="max-w-[84%] rounded-2xl bg-teal-50 px-3.5 py-2.5 text-[15px] italic leading-relaxed text-sand-500">{partial}</div></div>}
          {summary && !saved && <div className="card border-teal-400 p-3.5">
            <div className="text-sm font-semibold text-sand-900">Here's what I heard. Does this look right?</div>
            <p className="text-xs text-sand-500">For all five, a higher number means better. Change any answer, then confirm. Nothing is sent before you confirm.</p>
            <div className="mt-2 divide-y divide-sand-200">
              {measures.map(({ key: k, label, low, high }) => { const v = summary.scores[k]; const put = (n: number | null) => setSummary({ ...summary, scores: { ...summary.scores, [k as CheckinKey]: n } }); return <div key={k} className="py-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div><div className="text-sm font-medium text-sand-900">{label}</div><div className="text-[11px] text-sand-500">0 {low} · 10 {high}</div></div>
                  <div className="flex items-center gap-2">
                    <button type="button" aria-label={`Lower ${label}`} onClick={() => put(v === null ? 5 : Math.max(0, v - 1))} className="flex h-8 w-8 items-center justify-center rounded-full border border-sand-300 text-sand-800"><Minus size={14} /></button>
                    <span className={`text-center font-semibold text-sand-900 ${v === null ? 'w-14 text-xs' : 'w-10 text-base'}`}>{v === null ? 'Skipped' : `${v}/10`}</span>
                    <button type="button" aria-label={`Raise ${label}`} onClick={() => put(v === null ? 5 : Math.min(10, v + 1))} className="flex h-8 w-8 items-center justify-center rounded-full border border-sand-300 text-sand-800"><Plus size={14} /></button>
                  </div>
                </div>
                {summary.details[k] && <p className="mt-0.5 text-xs text-sand-600">“{summary.details[k]}”</p>}
              </div> })}
            </div>
            <button type="button" onClick={saveCheckin} className="btn-primary mt-3 w-full py-2.5 text-sm">Confirm and submit</button>
          </div>}
          {saved && <div className="flex items-center justify-center gap-1.5 text-xs font-semibold text-sand-700"><Check size={14} /> Check-in saved</div>}
          <div ref={end} />
        </div>
          <div className="mt-1 flex shrink-0 flex-col items-center">
            <button type="button" onClick={toggleMic} disabled={wait} aria-busy={wait} aria-pressed={listening} aria-label={wait ? 'Soli is getting ready' : listening ? 'Stop listening' : 'Talk to Soli'} className={`disabled:opacity-60 mt-1.5 flex h-14 w-14 items-center justify-center rounded-full border shadow-lg transition-colors ${listening ? 'border-teal-500 bg-teal-400 text-sand-900' : 'border-sand-200 bg-white text-sand-800'}`}>{wait ? <Loader2 size={22} className="animate-spin" /> : <Mic size={24} />}</button>
            {note && <p className="mt-2 text-center text-xs text-sand-600" role="status">{note}</p>}
          </div>
        </>}

        <form onSubmit={(e) => { e.preventDefault(); send() }} className="mt-3 flex shrink-0 gap-2"><input className="input text-[16px]" placeholder="Or type instead…" aria-label="Type to Soli" value={text} onChange={(e) => setText(e.target.value)} /><button type="submit" aria-label="Send" disabled={!text.trim() || thinking || speaking} className="btn-primary px-4"><Send size={16} /></button></form>
        <div className="mt-2.5 grid shrink-0 grid-cols-2 gap-2">
          {officeOpen()
            ? <a href="tel:+19492572644" className="btn-secondary px-2 py-2 text-[11px]"><Phone size={13} /> Call the clinic</a>
            : <button type="button" disabled aria-disabled className="btn-secondary cursor-not-allowed border-sand-300 bg-sand-100 px-2 py-2 text-[11px] text-sand-400 opacity-100"><Phone size={13} /> Office closed</button>}
          {patientMode() === 'companion'
            ? <button onClick={() => { setPatientMode('classic'); nav('/patient/home') }} className="btn-secondary px-2 py-2 text-[11px]"><LayoutGrid size={13} /> Use the app</button>
            : <button onClick={() => setPatientMode('companion')} className="btn-secondary px-2 py-2 text-[11px]">Make Soli my home</button>}
        </div>
        <p className="mt-2 shrink-0 text-center text-[11px] leading-snug text-sand-500">{officeOpen() ? `${CLINIC_PHONE} · Mon–Fri, 8 AM–5 PM. ` : 'Office open Mon–Fri, 8 AM–5 PM. '}Soli is an AI companion, not a clinician, and nobody listens live. In an emergency call 911.</p>
      </div>
    </PhoneFrame>
  )
}
