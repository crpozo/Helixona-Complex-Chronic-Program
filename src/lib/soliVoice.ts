/** Soli's voice service (demo): speech-to-text, the answer (a model on its LLM Gateway) and the spoken reply
 *  (voice Montgomery) all come from AssemblyAI, behind one address in the clinic's AWS account (see `infra/soli-voice`).
 *  The address is set once here after the service is deployed. Without it Soli falls back to the browser's own
 *  voice and a small set of built-in answers, so the demo never breaks. */
const SOLI_VOICE_URL = 'https://lznfce52xbgmzazw22d5zoj2yy0eamjh.lambda-url.us-west-2.on.aws/'

export const voiceUrl = (): string => {
  let v = SOLI_VOICE_URL
  try { v = localStorage.getItem('hlx-soli-url') || v } catch { /* ignore */ }
  return v ? v.replace(/\/?$/, '/') : ''
}

export interface SoliTurn { role: 'user' | 'assistant'; text: string }
/** What Soli heard in a voice check-in, shown to the patient to correct and confirm. Every score runs 0 to 10 and
 *  higher means better. null = skipped (never the same as zero). Details are the patient's own words. */
export type CheckinKey = 'energy' | 'comfort' | 'clarity' | 'sleep' | 'digestion'
export interface CheckinSummary { scores: Record<CheckinKey, number | null>; details: Partial<Record<CheckinKey, string>> }
export interface SoliAnswer { text: string; open: string | null; saved: boolean; audio: string | null; summary?: CheckinSummary | null }

/** `name` is the first name of the patient who is signed in; the service never has a name of its own. */
export async function soliReply(messages: SoliTurn[], voice: boolean, name: string): Promise<SoliAnswer> {
  const r = await fetch(`${voiceUrl()}reply`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ messages, voice, name }) })
  if (!r.ok) throw new Error(`reply ${r.status}`)
  return r.json()
}

export interface Listener { stop: () => void }
/** Opens the microphone and streams it to the speech service. `onFinal` fires once each time the person stops talking. */
export async function startListening(o: { onPartial: (t: string) => void; onFinal: (t: string) => void; onEnd: (why?: string) => void; muted: () => boolean }): Promise<Listener> {
  const tr = await fetch(`${voiceUrl()}token`, { method: 'POST' })
  if (!tr.ok) throw new Error(`token ${tr.status}`)
  const { token } = await tr.json()
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 } })
  const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
  let ctx: AudioContext
  try { ctx = new Ctx({ sampleRate: 16000 }) } catch { ctx = new Ctx() }
  const ws = new WebSocket(`wss://streaming.assemblyai.com/v3/ws?sample_rate=${ctx.sampleRate}&encoding=pcm_s16le&token=${encodeURIComponent(token)}`)
  ws.binaryType = 'arraybuffer'
  // The app is in English: steer the speech service to English so a misheard word is not written in another language.
  ws.addEventListener('open', () => { try { ws.send(JSON.stringify({ type: 'UpdateConfiguration', language_codes: ['en'] })) } catch { /* ignore */ } })
  const src = ctx.createMediaStreamSource(stream)
  const proc = ctx.createScriptProcessor(2048, 1, 1)
  const quiet = ctx.createGain(); quiet.gain.value = 0
  proc.onaudioprocess = (e) => {
    if (ws.readyState !== WebSocket.OPEN || o.muted()) return
    const f = e.inputBuffer.getChannelData(0); const pcm = new Int16Array(f.length)
    for (let i = 0; i < f.length; i++) { const v = Math.max(-1, Math.min(1, f[i])); pcm[i] = v < 0 ? v * 0x8000 : v * 0x7fff }
    ws.send(pcm.buffer)
  }
  src.connect(proc); proc.connect(quiet); quiet.connect(ctx.destination)
  let done = -1, closed = false
  const close = (why?: string) => {
    if (closed) return; closed = true
    try { proc.disconnect(); src.disconnect() } catch { /* ignore */ }
    stream.getTracks().forEach((t) => t.stop()); ctx.close().catch(() => {})
    try { if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: 'Terminate' })) } catch { /* ignore */ }
    setTimeout(() => { try { ws.close() } catch { /* ignore */ } }, 300)
    o.onEnd(why)
  }
  ws.onmessage = (m) => {
    if (typeof m.data !== 'string') return
    let d: { type?: string; transcript?: string; end_of_turn?: boolean; turn_order?: number }
    try { d = JSON.parse(m.data) } catch { return }
    if (d.type === 'Turn' && !o.muted()) {
      const t = (d.transcript ?? '').trim()
      if (d.end_of_turn) { if (t && d.turn_order !== done) { done = d.turn_order ?? done + 1; o.onPartial(''); o.onFinal(t) } }
      else o.onPartial(t)
    }
    if (d.type === 'Termination') close()
  }
  ws.onerror = () => close('The speech service could not be reached.')
  ws.onclose = () => close()
  return { stop: () => close() }
}

let playing: HTMLAudioElement | null = null
export function stopSpeaking() { try { playing?.pause(); window.speechSynthesis?.cancel() } catch { /* ignore */ } playing = null }
/** Plays Soli's reply. Uses the service's recorded voice when there is one, otherwise the browser's voice. */
export function speak(text: string, audio: string | null): Promise<void> {
  stopSpeaking()
  return new Promise((res) => {
    const end = () => res()
    try {
      if (audio) { const a = new Audio(`data:audio/mpeg;base64,${audio}`); playing = a; a.onended = end; a.onerror = end; a.play().catch(end); return }
      if (!window.speechSynthesis || window.speechSynthesis.getVoices().length === 0) return setTimeout(end, 600)
      const u = new SpeechSynthesisUtterance(text); u.onend = end; u.onerror = end; window.speechSynthesis.speak(u)
      setTimeout(end, Math.min(20000, 2000 + text.length * 90))
    } catch { end() }
  })
}
