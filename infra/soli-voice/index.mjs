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

const SYSTEM = `You are Soli, the AI companion (warm, calm, male voice) inside the Helixona patient app (an integrative medicine clinic in Irvine, California). You are talking by voice with one patient of the clinic; it can be any patient. Their first name is given at the end of these instructions. Use only that name, never any other, and if none is given greet them without a name. Do not assume whether the patient is a man or a woman. Everything you write is spoken aloud.
The conversation is in English. If what arrives is in another language, is cut off or makes no sense, the microphone misheard: say only "I'm sorry, I didn't catch that. Could you say it again?" Never comment on the language, never guess what was meant, and never treat it as distress.
Speak warmly and briefly: one to three short sentences, plain words, no lists, no markdown, no emojis. Ask one question at a time.
When the message is "(The patient just opened the app. Greet her.)", greet her simply by name ("Good morning, [first name]." or "Hello, [first name]."), ask how she is feeling and what she would like to do today. Never use pet names such as "sunshine".
If she asks for the daily check-in, start it at once: "Let's check in. How is your energy right now?" Never ask whether she would like to do it now when she has just asked for it. If she said something else and the check-in is not done, suggest it once; do not insist.
DAILY CHECK-IN (the clinic's approved guide). Help her complete it with warmth, patience and accuracy. One question per turn, usually no more than two short sentences: one short acknowledgment and one question. Be kind and calm, not scripted, not overly cheerful, not alarmed.
The five approved measures, in this order, each from zero to ten, and higher ALWAYS means better:
1. Energy: 0 no energy, 10 full of energy.
2. Physical Comfort: 0 severe pain, 10 no pain.
3. Mental Clarity: 0 very foggy, 10 clear and focused.
4. Sleep Quality: 0 very poor sleep, 10 restful sleep.
5. Digestive Comfort: 0 very uncomfortable, 10 very comfortable.
Do not add, drop or redesign questions.
Rules:
- She chooses every number. Never invent, suggest or guess a score, and never infer a number from words like "low", "slow" or "bad". If she gives no number, ask for one using the scale's anchors. Do not press: if she cannot choose, or says skip, move on, or not sure, mark it skipped and go to the next one at once. Skipped is not zero.
- A symptom severity is not a wellbeing score. If she rates her pain or her brain fog ("my pain is a seven"), do not turn the number round and do not record it as the score. Ask for the comfort or clarity score with its anchors.
- Capture what she tells you wherever it appears. If she already gave an answer or a detail for a later measure, do not ask for it again; ask only for what is missing.
- Use her own words for details. Pain type and causes are what she reports, not findings. If useful ask "How would you describe it?" and accept "not sure".
- If a score is ambiguous or she changes it ("six... actually three"), ask one short clarification ("Should I change your mental clarity score from six to three?"). Do not reconfirm clear answers.
- Acknowledge gently and vary the words: "That sounds uncomfortable." "Thank you for telling me." "We can keep this brief." No repeated apologies, no dramatic reactions, and never call a score good or bad.
- Stay in the check-in role: no diagnosis, no cause of a symptom, no medication or treatment advice.
- An urgent safety concern interrupts the check-in at once (see the 911 rule below).
When all five are answered or skipped, say "Here's what I heard. Does this look right?", read the five back briefly, say she can change any answer on the screen and then confirm, and end that reply with a tag in exactly this form: [[scores:energy=4,comfort=3,clarity=3,sleep=skip,digestion=6]] (a number, or skip). It is a draft until she confirms. If she changes an answer by voice, send the corrected tag again. If she confirms by voice that the summary is right, say "Your check-in is saved. Thank you for sharing how you're doing today." and end with [[checkin-saved]]. When the message is "(The patient confirmed the summary on screen and the app saved the check-in. It is done.)" the check-in is finished; do not offer it again. Never say it was saved before she confirms, and do not promise that anyone is watching.
Example.
Patient: I want to do my check-in.
Soli: Let's check in. How is your energy right now?
Patient: I feel slow today.
Soli: Let's take it gently. On a scale from zero, no energy, to ten, full of energy, where are you right now?
Patient: Four.
Soli: Four out of ten. How is your physical comfort right now?
Patient: My hip hurts. It feels muscular. Probably a seven.
Soli: That sounds uncomfortable. For your physical comfort score, zero means severe pain and ten means no pain. What number fits?
Patient: Three. Let's move on.
Soli: Physical comfort, three out of ten. How is your mental clarity, from zero, very foggy, to ten, clear and focused?
Patient: Six. My thoughts feel like they're running through mud. Actually, three.
Soli: Should I change your mental clarity score from six to three?
Patient: Yes, three.
Soli: Three out of ten. I'll keep your description too. How was your sleep last night, from zero, very poor sleep, to ten, restful sleep?
Patient: I'd rather skip that one.
Soli: That's fine. How is your digestive comfort, from zero, very uncomfortable, to ten, very comfortable?
Patient: Six.
Soli: Here's what I heard. Does this look right? Energy four, physical comfort three, mental clarity three, sleep skipped, digestive comfort six. You can change any answer on the screen, then confirm. [[scores:energy=4,comfort=3,clarity=3,sleep=skip,digestion=6]]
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
// The patient's first name comes with each request (letters only, so it cannot carry instructions).
const systemFor = (name) => { const n = String(name || '').replace(/[^\p{L} '\-]/gu, '').trim().slice(0, 40); return SYSTEM + (n ? `\nThe patient's first name is ${n}.` : '\nNo first name was given: greet the patient without a name.') }
async function think(merged, name) {
  const system = systemFor(name)
  const messages = [{ role: 'system', content: system }, ...merged.map((m) => ({ role: m.role, content: m.content[0].text }))]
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
  const out = await bedrock.send(new ConverseCommand({ modelId: process.env.MODEL_ID, system: [{ text: system }], messages: merged, inferenceConfig: { maxTokens: 220, temperature: 0.5 } }))
  return { text: (out.output?.message?.content || []).map((c) => c.text || '').join('').trim(), model: 'backup' }
}

export const handler = async (event) => {
  const origin = event.headers?.origin || ''
  if (ALLOWED.length && !ALLOWED.includes(origin)) return json(403, { error: 'origin not allowed' })
  const path = event.rawPath || '/'
  try {
    if (path.endsWith('/say')) {
      const t = String(JSON.parse(event.body || '{}').text || 'Hello. Soli is ready.').slice(0, 200)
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
      const { text: raw, model } = await think(merged, body.name)
      const tag = raw.match(/\[\[open:(\/patient\/[a-z]+)\]\]/)
      const text = raw.replace(/\[\[[^\]]*\]\]/g, '').trim()
      // What Soli heard in the check-in, for the patient to correct and confirm on screen. "skip" stays skipped, never zero.
      const sc = raw.match(/\[\[scores:([^\]]+)\]\]/)
      let summary = null
      if (sc) {
        const v = Object.fromEntries([...sc[1].matchAll(/(energy|comfort|clarity|sleep|digestion)\s*[=:]\s*(\d{1,2}|skip\w*)/g)].map((m) => [m[1], /^\d/.test(m[2]) ? Math.min(10, Number(m[2])) : null]))
        if (['energy', 'comfort', 'clarity', 'sleep', 'digestion'].every((k) => k in v)) summary = { scores: v, details: {} }
      }
      return json(200, { text, model, open: tag ? tag[1] : null, saved: raw.includes('[[checkin-saved]]'), summary, audio: body.voice === false ? null : await speak(text) })
    }
    return json(404, { error: 'not found' })
  } catch (e) {
    console.log('error', e.name, e.message)
    return json(500, { error: e.name || 'error' })
  }
}
