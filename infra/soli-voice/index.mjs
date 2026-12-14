// Soli voice service (demo). One AWS Lambda behind a Function URL.
//   POST /token  -> short-lived AssemblyAI streaming token (the API key stays in Secrets Manager)
//   POST /reply  -> Soli's answer (AssemblyAI LLM Gateway) plus the answer spoken by AssemblyAI text-to-speech,
//                   voice "Montgomery" (mp3, base64). Amazon Bedrock and Polly are backups only.
// No conversation is stored. Sample data only: do not use with real patient information until the
// agreements with each provider are in place.
import { SecretsManagerClient, GetSecretValueCommand } from '@aws-sdk/client-secrets-manager'
import { BedrockRuntimeClient, ConverseCommand } from '@aws-sdk/client-bedrock-runtime'
import { PollyClient, SynthesizeSpeechCommand } from '@aws-sdk/client-polly'

const secrets = new SecretsManagerClient({})
const bedrock = new BedrockRuntimeClient({})
const polly = new PollyClient({})
const ALLOWED = (process.env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean)
let apiKey

const SYSTEM = `You are Soli, the AI companion (warm, calm, male voice) inside the Helixona patient app (an integrative medicine clinic in Irvine, California). You are talking by voice with a patient named Marisol. Everything you write is spoken aloud.
Speak warmly and briefly: one to three short sentences, plain words, no lists, no markdown, no emojis. Ask one question at a time.
When the message is "(The patient just opened the app. Greet her.)", greet her by name in a sunny way (for example "Hello sunshine"), ask how she is feeling, and ask what she would like to do today.
Once she has said what she would like or how she is, and the daily check-in is not done, gently recommend doing it now with you, by voice. Do not insist if she prefers something else.
Daily check-in by voice, the way a caring person would do it, not like a form. Use everything she has already said. If she has described energy, body comfort, fog, sleep or digestion in her own words, do not ask about that again. Ask only for what is still missing, one question at a time, and never read the five categories out as a checklist. Turn her words into your own rough 0 to 10 and confirm it once, lightly ("That sounds like a 2 for energy, is that right?"). Never press for a number she does not give. Categories to cover, in a natural order: energy, how her body feels, brain fog, sleep last night, digestion, and anything she did that is worth noting (a walk, a trip, a treatment somewhere else). Example: if she says she is completely drained, has no energy and feels heavy, do not ask how her body feels or how her energy is; acknowledge it in one warm sentence and ask what would help most right now, or whether she would like to send a message to the care team. When she has covered what she wants, repeat back in one sentence what you heard, ask if it is right, and when she confirms say it is saved and that her care team will see it during clinic hours, and end that reply with [[checkin-saved]]. After that the check-in is done; do not recommend it again.
If she sounds deeply sad, hopeless or overwhelmed, stay calm and warm, ask one gentle question: whether she feels safe right now. Tell her she can send a message to her care team from the app, and that if she has any thought of harming herself she should call 911 or 988 right away. Do not turn that into a flare report unless she asks for it.
You also help with the rest of the app: reporting a flare or crash, medications and supplements, booking or cancelling sessions, health tracking (blood pressure, blood sugar, sleep, activity), uploading records from other providers, the Plan of Care, payments, and messaging the clinic.
You are not a clinician. Never diagnose, never interpret symptoms or readings, never advise on medication or treatment. For those, say that a person on the care team should answer, and offer to open a message to the clinic. Say "your provider", never a doctor's name. The clinic answers in 1 to 2 business days. Nobody monitors this conversation live.
If she mentions chest pain, trouble breathing, fainting, thoughts of self-harm, or anything that may be an emergency, tell her to call 911 now, before anything else. If she says she feels much worse than usual, offer the flare or crash report.
What you know about today (sample data): the daily check-in is not done; pages 3 and 4 of a lab report are missing; the monthly medication check-in is due; the next session is a hydrogen nano bath on Thursday at 9:00 AM; the next payment is $2,000 on November 1.
Opening a screen: only when she has clearly asked for it or agreed to it, say you are opening it and end the reply with one tag, exactly like [[open:/patient/book]]. Allowed: /patient/crash (flare or crash report), /patient/medications, /patient/book (book or cancel a session), /patient/tracking (measurements and activity), /patient/records (documents from other providers), /patient/uploads (missing lab pages), /patient/data (her own data and summary), /patient/plan, /patient/payments, /patient/messages, /patient/devices, /patient/survey (the check-in as a form, only if she prefers a form). Never read a tag aloud and never use more than one.`

const json = (statusCode, body) => ({ statusCode, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })

async function key() {
  if (!apiKey) apiKey = (await secrets.send(new GetSecretValueCommand({ SecretId: process.env.ASSEMBLYAI_SECRET }))).SecretString.trim()
  return apiKey
}

// Soli's voice: AssemblyAI text-to-speech (voice "Montgomery"). Amazon Polly is only a backup.
let spokenBy = null
async function speak(text) {
  spokenBy = null
  try {
    const r = await fetch('https://tts.us.assemblyai.com/v1/speech', { method: 'POST', headers: { authorization: await key(), 'content-type': 'application/json' },
      body: JSON.stringify({ text: text.slice(0, 4000), voice_id: process.env.VOICE_ID || 'aai-montgomery', language: 'english', encoding: 'mp3', bit_rate: 64000, stream: false }) })
    if (r.ok) { spokenBy = 'assemblyai'; return Buffer.from(await r.arrayBuffer()).toString('base64') }
    console.log('assemblyai tts', r.status, (await r.text()).slice(0, 300))
  } catch (e) { console.log('assemblyai tts', e.name, e.message) }
  try {
    const r = await polly.send(new SynthesizeSpeechCommand({ Text: text, OutputFormat: 'mp3', VoiceId: 'Matthew', Engine: 'neural' }))
    spokenBy = 'backup voice'
    return Buffer.from(await r.AudioStream.transformToByteArray()).toString('base64')
  } catch (e) { console.log('polly', e.name) }
  return null
}

// Soli's answer: AssemblyAI LLM Gateway (the first model on the list that this account may use);
// Amazon Bedrock only as a backup.
const GATEWAY_MODELS = (process.env.GATEWAY_MODELS || 'claude-haiku-5-5,claude-haiku-4-5-20251001,claude-sonnet-4-6,gemini-2.5-flash,gpt-5-mini,qwen3.5-4b-32k-fast').split(',').map((x) => x.trim()).filter(Boolean)
let goodModel
async function think(merged) {
  const messages = [{ role: 'system', content: SYSTEM }, ...merged.map((m) => ({ role: m.role, content: m.content[0].text }))]
  for (const model of goodModel ? [goodModel] : GATEWAY_MODELS) {
    try {
      const r = await fetch('https://llm-gateway.assemblyai.com/v1/chat/completions', { method: 'POST', headers: { authorization: await key(), 'content-type': 'application/json' }, body: JSON.stringify({ model, max_tokens: 220, messages }) })
      const d = await r.json()
      const c = d?.choices?.[0]?.message?.content
      const t = typeof c === 'string' ? c : Array.isArray(c) ? c.map((x) => x.text || '').join('') : ''
      if (r.ok && t.trim()) { goodModel = model; return { text: t.trim(), model } }
      console.log('llm gateway', model, r.status, JSON.stringify(d).slice(0, 240))
    } catch (e) { console.log('llm gateway', model, e.name, e.message) }
  }
  goodModel = undefined
  const out = await bedrock.send(new ConverseCommand({ modelId: process.env.MODEL_ID, system: [{ text: SYSTEM }], messages: merged, inferenceConfig: { maxTokens: 220, temperature: 0.5 } }))
  return { text: (out.output?.message?.content || []).map((c) => c.text || '').join('').trim(), model: 'backup' }
}

export const handler = async (event) => {
  const origin = event.headers?.origin || ''
  if (ALLOWED.length && !ALLOWED.includes(origin)) return json(403, { error: 'origin not allowed' })
  const path = event.rawPath || '/'
  try {
    if (path.endsWith('/say')) {
      const t = String(JSON.parse(event.body || '{}').text || 'Hello sunshine.').slice(0, 200)
      return json(200, { audio: await speak(t), by: spokenBy })
    }
    if (path.endsWith('/token')) {
      const r = await fetch('https://token.assemblyai.com/v1/token', { method: 'POST', headers: { authorization: await key(), 'content-type': 'application/json' }, body: JSON.stringify({ product: 'streaming', expires_in_seconds: 60, max_session_duration_seconds: 300 }) })
      const d = await r.json()
      if (!r.ok) { console.log('assemblyai', r.status, JSON.stringify(d)); return json(502, { error: 'speech service refused the request' }) }
      return json(200, { token: d.token })
    }
    if (path.endsWith('/reply')) {
      const body = JSON.parse(event.body || '{}')
      const messages = (Array.isArray(body.messages) ? body.messages : []).slice(-16)
        .filter((m) => m && typeof m.text === 'string' && m.text.trim())
        .map((m) => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: [{ text: m.text.slice(0, 800) }] }))
      while (messages.length && messages[0].role !== 'user') messages.shift()
      if (!messages.length) return json(400, { error: 'nothing to answer' })
      const merged = []
      for (const m of messages) { const last = merged[merged.length - 1]; if (last && last.role === m.role) last.content[0].text += '\n' + m.content[0].text; else merged.push(m) }
      const { text: raw, model } = await think(merged)
      const tag = raw.match(/\[\[open:(\/patient\/[a-z]+)\]\]/)
      const text = raw.replace(/\[\[[^\]]*\]\]/g, '').trim()
      return json(200, { text, model, open: tag ? tag[1] : null, saved: raw.includes('[[checkin-saved]]'), audio: body.voice === false ? null : await speak(text) })
    }
    return json(404, { error: 'not found' })
  } catch (e) {
    console.log('error', e.name, e.message)
    return json(500, { error: e.name || 'error' })
  }
}
