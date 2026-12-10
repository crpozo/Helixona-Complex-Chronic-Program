import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Check, LayoutGrid, Mic, MicOff, Send, Settings, Volume2, VolumeX } from 'lucide-react'
import { PhoneFrame, PatientTopBar } from '../../../components/PhoneFrame'
import { CallClinic } from '../../../components/CallClinic'
import { CompanionOrb } from '../../../components/CompanionOrb'
import { cancelPatientSession, patientSessions, undoCancelSession, useStore } from '../../../mock/store'
import { addEntry, nowLocal, patientMode, setPatientMode, useTracking } from '../../../mock/tracking'

/** Soli, the patient's AI companion ("Ask Helixona"). It can run the app for the patient: it lists what is open
 *  today, does the daily check-in as a conversation, records measurements, cancels a session with an undo, and
 *  opens the right screen for everything else. It never gives medical advice and always points to the care team
 *  or 911 when it should. The same things can always be done in the regular screens. */
interface Msg { who: 'me' | 'ai'; text: string; links?: [string, string][]; acts?: [string, string][]; options?: string[] }
const faq: Record<string, Msg> = {
  'What happens in Step 3?': { who: 'ai', text: 'Step 3 is "Identify Lead Actors". Your provider looks for the sources of your illness and decides which one to treat first. Yours right now are Mold (lead) and Lyme.', links: [['See my Plan of Care', '/patient/plan']] },
  'How do I prepare for a nano bath?': { who: 'ai', text: 'Drink water beforehand, avoid a heavy meal in the hour before, and bring a change of clothes. The session lasts 45 minutes. If you feel unwell that day, message the clinic before coming.', links: [['Book a nano bath', '/patient/book'], ['Message the clinic', '/patient/messages']] },
  'When is my next payment?': { who: 'ai', text: 'Your next membership payment is $2,000 on Nov 1, charged to the card on file.', links: [['Open payments & receipts', '/patient/payments']] },
}
const fallback: Msg = { who: 'ai', text: 'I can help with your check-in, your sessions, your medications, your measurements and how to use this app. For anything about your symptoms or treatment, a person on your care team should answer.', links: [['Talk to a person', '/patient/messages'], ['Report a flare or crash', '/patient/crash']] }

/** The daily check-in as a conversation. Same five categories as the form (draft wording until approved). */
const talk: { key: string; q: string; options: string[] }[] = [
  { key: 'Overall', q: 'Hello sunshine. How are you feeling today?', options: ['Good', 'Okay', 'Not great'] },
  { key: 'Energy', q: 'How is your energy today? 0 is the worst, 10 is the best.', options: ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10'] },
  { key: 'Physical comfort', q: 'And how comfortable does your body feel? 0 is the worst, 10 is the best.', options: ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10'] },
  { key: 'Mental clarity', q: 'Do you have brain fog today?', options: ['No, my mind is clear', 'A little', 'Quite a bit', 'A lot'] },
  { key: 'Sleep quality', q: 'How did you sleep last night?', options: ['Very well', 'Well', 'Okay', 'Poorly', 'Very poorly'] },
  { key: 'Digestive comfort', q: 'How is your digestion today?', options: ['Comfortable', 'A little off', 'Uncomfortable', 'Very uncomfortable'] },
  { key: 'Activity', q: 'Did you do anything today I should note? A walk, a trip, a treatment somewhere else? You can say it or type it.', options: ['Nothing to add', 'I went for a walk', 'I travelled'] },
]

export default function Assistant() {
  useStore(); useTracking()
  const nav = useNavigate()
  const [params] = useSearchParams()
  const [msgs, setMsgs] = useState<Msg[]>([{ who: 'ai', text: "Hi Marisol, I'm Soli, your Helixona companion. Tell me what you need and I'll take care of it." }])
  const [text, setText] = useState('')
  const [step, setStep] = useState(-1)
  const [got, setGot] = useState<Record<string, string>>({})
  const [saved, setSaved] = useState(false)
  const [sound, setSound] = useState(false)
  const [busy, setBusy] = useState(false)
  const end = useRef<HTMLDivElement>(null)
  const box = useRef<HTMLInputElement>(null)
  const [listening, setListening] = useState(false)
  const rec = useRef<{ stop: () => void } | null>(null)
  const askRef = useRef<(q: string) => void>(() => {})
  /* The mic uses the phone's own speech recognition where there is one; otherwise it opens the keyboard. */
  const toggleMic = () => {
    if (listening) { rec.current?.stop(); setListening(false); return }
    const W = window as unknown as Record<string, new () => { lang: string; onresult: (e: { results: { 0: { transcript: string } }[] }) => void; onend: () => void; onerror: () => void; start: () => void; stop: () => void }>
    const SR = W.SpeechRecognition ?? W.webkitSpeechRecognition
    if (!SR) { box.current?.focus(); return }
    try { const r = new SR(); r.lang = 'en-US'; r.onresult = (e) => askRef.current(e.results[0][0].transcript); r.onend = () => setListening(false); r.onerror = () => setListening(false); r.start(); rec.current = r; setListening(true) } catch { box.current?.focus() }
  }
  const started = useRef(false)
  const say = (m: Msg) => {
    setBusy(true); setTimeout(() => setBusy(false), 1400)
    if (sound && m.who === 'ai') try { window.speechSynthesis?.cancel(); window.speechSynthesis?.speak(new SpeechSynthesisUtterance(m.text)) } catch { /* no voice on this device */ }
    setMsgs((x) => [...x, m])
  }
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }) }, [msgs])
  const startTalk = () => { setGot({}); setSaved(false); setStep(0); say({ who: 'ai', text: talk[0].q, options: talk[0].options }) }
  useEffect(() => { if (params.get('talk') && !started.current) { started.current = true; startTalk() } }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const answerTalk = (a: string) => {
    const s = talk[step]; const next = { ...got, [s.key]: a }; setGot(next)
    setMsgs((x) => [...x, { who: 'me', text: a }])
    if (step + 1 < talk.length) { setStep(step + 1); const n = talk[step + 1]; say({ who: 'ai', text: (step === 0 && a === 'Not great' ? "I'm sorry today is hard. Let's go gently. " : step === 0 ? 'Thank you. ' : '') + n.q, options: n.options }) }
    else { setStep(-1); say({ who: 'ai', text: `Here is what I heard:\n${Object.entries(next).map(([k, v]) => `${k}: ${v}`).join('\n')}`, acts: [['Save my check-in', 'save'], ['Start over', 'talk']], links: [['Review it in the form', '/patient/survey'], ...(next.Overall === 'Not great' ? [['Report a flare or crash', '/patient/crash'] as [string, string]] : [])] }) }
  }

  const act = (key: string) => {
    if (key === 'talk') return startTalk()
    if (key === 'form') return nav('/patient/survey')
    if (key === 'save') { setSaved(true); if (got.Activity === 'I went for a walk') addEntry('workout', nowLocal(), { type: 'Walking', minutes: '20', exertion: 'Light' }, { note: 'From a conversation with Soli' }); return say({ who: 'ai', text: "Saved. Your care team will see today's check-in during clinic hours. Thank you for telling me.", links: [['Show my data', '/patient/data']] }) }
    if (key === 'cancel') { const s = patientSessions()[0]; if (!s) return; cancelPatientSession(s.id); return say({ who: 'ai', text: `Done. I cancelled ${s.what} on ${s.when}. Changed your mind?`, acts: [['Undo', 'undo']], links: [['Book another time', '/patient/book']] }) }
    if (key === 'undo') { undoCancelSession(); return say({ who: 'ai', text: 'It is back on your schedule, same time and place.' }) }
    if (key === 'keep') return say({ who: 'ai', text: 'Okay, I left it as it is.' })
  }

  const ask = (raw: string) => {
    const q = raw.trim(); if (!q) return
    setText('')
    if (step >= 0) return answerTalk(q)
    setMsgs((x) => [...x, { who: 'me', text: q }])
    const l = q.toLowerCase()
    if (l.includes('check-in') || l.includes('check in')) return say({ who: 'ai', text: 'Happy to. Would you like to talk it through with me, or fill in the form yourself?', acts: [['Talk with Soli', 'talk'], ['Fill in the form', 'form']] })
    if (l.includes('not feeling') || l.includes('flare') || l.includes('crash') || l.includes('worse')) return say({ who: 'ai', text: "I'm sorry you're not feeling well. If you have chest pain, trouble breathing, or think this may be an emergency, call 911 now. Otherwise I can open the flare or crash report, or put you in touch with a person.", links: [['Report a flare or crash', '/patient/crash'], ['Message the clinic', '/patient/messages']] })
    if (l.includes('measure') || l.includes('blood') || l.includes('weight') || l.includes('temperature')) return say({ who: 'ai', text: 'You can tell me out loud what you measured, or type it in.', links: [['Say it out loud', '/patient/tracking?voice=1'], ['Fill in a form', '/patient/tracking']] })
    if (l.includes('cancel')) { const s = patientSessions()[0]; return say(s ? { who: 'ai', text: `Your next session is ${s.what}, ${s.when}. Shall I cancel it? You can undo it right after.`, acts: [['Yes, cancel it', 'cancel'], ['No, keep it', 'keep']] } : { who: 'ai', text: 'You have no upcoming sessions to cancel.', links: [['Book a session', '/patient/book']] }) }
    if (l.includes('book') || l.includes('session') || l.includes('reschedule')) return say({ who: 'ai', text: 'Let me take you to the earliest times. Sessions are booked at least 2 hours ahead.', links: [['Book a session', '/patient/book']] })
    if (l.includes('medication') || l.includes('supplement')) return say({ who: 'ai', text: 'Here is your list. Open an item to change how you are taking it, or add something new. Your monthly check-in is due.', links: [['Open my medications', '/patient/medications']] })
    if (l.includes('upload') || l.includes('document') || l.includes('record')) return say({ who: 'ai', text: 'You can send a document from another doctor or clinic at any time.', links: [['Upload a document', '/patient/records']] })
    if (l.includes('data') || l.includes('summary') || l.includes('pdf')) return say({ who: 'ai', text: 'Here is everything you have reported, and a one-page summary you can save as a PDF.', links: [['Show my data', '/patient/data'], ['My health summary (PDF)', '/patient/summary']] })
    if (l.includes('watch') || l.includes('device')) return say({ who: 'ai', text: 'You can connect a watch or ring so sleep, steps and heart rate arrive by themselves.', links: [['Devices & watch', '/patient/devices']] })
    say(faq[q] ?? fallback)
  }

  askRef.current = ask
  const today: [string, string, string][] = [
    ['Daily check-in', 'Not done yet today', 'Do my daily check-in'],
    ['Lab report', 'Pages 3–4 are still missing', 'Upload a document'],
    ['Medications', 'Monthly check-in is due', 'Update my medications'],
    ...(patientSessions()[0] ? [['Next session', `${patientSessions()[0].what} · ${patientSessions()[0].when}`, 'Book a session'] as [string, string, string]] : []),
  ]
  const last = msgs[msgs.length - 1]
  const useNormally = () => { setPatientMode('classic'); nav('/patient/home') }

  return (
    <PhoneFrame>
      <PatientTopBar title="Soli · your companion" back={patientMode() === 'companion' ? <Link to="/patient/settings" aria-label="Settings" className="btn-ghost px-2 py-1 text-sm"><Settings size={16} /></Link> : <Link to="/patient/home" className="btn-ghost px-2 py-1 text-sm"><ArrowLeft size={16} /></Link>}
        right={<button onClick={() => { if (sound) try { window.speechSynthesis?.cancel() } catch { /* ignore */ } setSound(!sound) }} aria-pressed={sound} aria-label={sound ? 'Turn Soli’s voice off' : 'Turn Soli’s voice on'} className="btn-ghost px-2 py-1 text-sm">{sound ? <Volume2 size={17} /> : <VolumeX size={17} />}</button>} />
      <div className="flex flex-1 flex-col px-5 pb-5">
        <div className="flex flex-col items-center pb-2 pt-2 text-center">
          <h1 className="font-display text-[28px] font-semibold leading-tight text-sand-900">Good evening, <span className="text-[#a8843f]">Marisol</span></h1>
          <div className="mt-8 mb-7"><CompanionOrb size={184} active={busy || listening} /></div>
          <div className="text-xs text-sand-500">{sound ? 'Soli · voice on, she reads her answers aloud' : 'Soli · your Helixona AI companion'}</div>
        </div>

        {msgs.length === 1 && <div className="card mt-3 divide-y divide-sand-200">{today.map(([t, d, q]) => <button key={t} onClick={() => ask(q)} className="flex w-full items-center gap-3 px-3.5 py-2.5 text-left"><span className="flex-1"><span className="block text-xs text-sand-500">{t}</span><span className="block text-sm font-semibold text-sand-900">{d}</span></span><ArrowRight size={15} className="text-sand-400" /></button>)}</div>}

        <div className="mt-3 flex-1 space-y-2.5">
          {msgs.map((m, i) => <div key={i} className={`flex ${m.who === 'me' ? 'justify-end' : 'items-end justify-start gap-2'}`}>
            {m.who === 'ai' && <CompanionOrb size={24} quiet />}
            <div className={`max-w-[82%] whitespace-pre-line rounded-2xl px-3.5 py-2.5 text-[15px] leading-relaxed ${m.who === 'me' ? 'bg-sand-900 text-white' : 'border border-teal-200 bg-white text-sand-800'}`}>{m.text}
              {(m.links || m.acts) && <span className="mt-2 flex flex-wrap gap-1.5">
                {m.acts?.map(([l, k]) => <button key={l} disabled={i !== msgs.length - 1 || (k === 'save' && saved)} onClick={() => act(k)} className="inline-flex items-center gap-1 rounded-full bg-teal-400 px-3 py-1.5 text-xs font-semibold text-sand-900 disabled:opacity-40">{l}</button>)}
                {m.links?.map(([l, to]) => <Link key={l} to={to} className="inline-flex items-center gap-1 rounded-full bg-sand-900 px-3 py-1.5 text-xs font-semibold text-white">{l} <ArrowRight size={12} /></Link>)}
              </span>}
            </div></div>)}
          {saved && step < 0 && last.who === 'ai' && last.text.startsWith('Saved') && <div className="flex items-center justify-center gap-1.5 text-xs font-semibold text-sand-700"><Check size={14} /> Check-in saved</div>}
          <div ref={end} />
        </div>

        {step >= 0 && last.options
          ? <div className="mt-3"><div className="mb-1.5 text-[11px] text-sand-500">Question {step + 1} of {talk.length} · tap an answer, or say it with the microphone</div><div className="flex flex-wrap gap-1.5">{last.options.map((o) => <button key={o} onClick={() => answerTalk(o)} className="min-w-[44px] rounded-full border border-teal-500 bg-white px-3.5 py-2 text-sm font-semibold text-sand-900 hover:bg-teal-50">{o}</button>)}<button onClick={() => { setStep(-1); say({ who: 'ai', text: 'No problem, we can finish it later.', links: [['Fill in the form instead', '/patient/survey']] }) }} className="rounded-full px-3 py-2 text-sm text-sand-500 underline">Stop</button></div></div>
          : null}
        <div className="mt-4 flex flex-col items-center">
          <div className="flex items-center gap-1.5 text-sm text-sand-500"><span className={`h-1.5 w-1.5 rounded-full ${listening ? 'bg-[#a8843f]' : 'bg-sand-400'}`} />{listening ? 'Listening… tap again when you are done' : 'Tap the mic to talk'}</div>
          <button type="button" onClick={toggleMic} aria-pressed={listening} aria-label={listening ? 'Stop listening' : 'Talk to Soli'} className={`mt-2 flex h-16 w-16 items-center justify-center rounded-full border shadow-lg transition-colors ${listening ? 'border-teal-500 bg-teal-400 text-sand-900' : 'border-sand-200 bg-white text-sand-800'}`}>{listening ? <MicOff size={24} /> : <Mic size={24} />}</button>
        </div>
        <form onSubmit={(e) => { e.preventDefault(); ask(text) }} className="mt-4 flex gap-2"><input ref={box} className="input text-[16px]" placeholder={step >= 0 ? 'Or type your answer…' : 'Or type what you need…'} value={text} onChange={(e) => setText(e.target.value)} /><button type="submit" aria-label="Send" disabled={!text.trim()} className="btn-primary px-4"><Send size={16} /></button></form>
        <p className="mt-3 rounded-xl bg-sand-100 px-3 py-2 text-xs leading-relaxed text-sand-600">Soli is an AI companion, not a clinician. She does not give medical advice and nobody reads this chat live. In an emergency call 911.</p>
        <CallClinic className="mt-3" />
        {patientMode() === 'companion'
          ? <button onClick={useNormally} className="btn-ghost mt-2 w-full"><LayoutGrid size={15} /> Use the app normally</button>
          : <button onClick={() => setPatientMode('companion')} className="btn-ghost mt-2 w-full">Make Soli my home screen</button>}
      </div>
    </PhoneFrame>
  )
}
