import type { CheckinKey, CheckinSummary, SoliAnswer } from '../../../lib/soliVoice'

/** Soli's built-in conversation, used when the voice service is not connected. It follows the clinic's
 *  "Soli Daily Check-In Guide" (docs/source, Dec 15, 2026): the five approved measures with their exact anchors,
 *  higher always means better; the patient chooses every number (Soli never suggests one); a symptom severity is
 *  not a wellbeing score, so Soli asks again with the anchors; "move on" is respected and a skipped answer is not
 *  a zero; at the end the patient reviews what Soli heard and nothing is submitted before she confirms. */
export const GREET = '(The patient just opened the app. Greet her.)'

export const measures: { key: CheckinKey; label: string; low: string; high: string; symptom?: RegExp }[] = [
  { key: 'energy', label: 'Energy', low: 'no energy', high: 'full of energy' },
  { key: 'comfort', label: 'Physical Comfort', low: 'severe pain', high: 'no pain', symptom: /pain|hurt|ache|aching|sore/ },
  { key: 'clarity', label: 'Mental Clarity', low: 'very foggy', high: 'clear and focused', symptom: /fog/ },
  { key: 'sleep', label: 'Sleep Quality', low: 'very poor sleep', high: 'restful sleep' },
  { key: 'digestion', label: 'Digestive Comfort', low: 'very uncomfortable', high: 'very comfortable' },
]
const ask = (i: number) => {
  const m = measures[i]
  if (i === 0) return 'How is your energy right now?'
  if (m.key === 'sleep') return `How was your sleep last night, from zero, ${m.low}, to ten, ${m.high}?`
  return `How is your ${m.label.toLowerCase()} right now, from zero, ${m.low}, to ten, ${m.high}?`
}
const anchors = (i: number) => `zero means ${measures[i].low} and ten means ${measures[i].high}`

export interface ScriptState { step: number; phase: 'ask' | 'anchor' | 'change'; from: number; to: number; scores: CheckinSummary['scores']; details: CheckinSummary['details']; review: boolean; done: boolean; offered: boolean }
const blank = (): CheckinSummary['scores'] => ({ energy: null, comfort: null, clarity: null, sleep: null, digestion: null })
export const newScript = (): ScriptState => ({ step: -1, phase: 'ask', from: 0, to: 0, scores: blank(), details: {}, review: false, done: false, offered: false })

const words: Record<string, number> = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 }
const numbersIn = (t: string): number[] => [...t.toLowerCase().matchAll(/\b(10|[0-9]|zero|one|two|three|four|five|six|seven|eight|nine|ten)\b/g)].map((m) => words[m[1]] ?? Number(m[1]))
/** What she said apart from the number, kept in her own words. */
const detailOf = (q: string) => { const t = q.replace(/\b(let'?s )?move on\b\.?/gi, '').trim(); return t.replace(/[^a-z]/gi, '').length > 12 ? t : '' }
const hello = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening' }
const yes = /\b(yes|yeah|yep|correct|right|sure|okay|ok|please|looks (good|right)|submit|confirm)\b/

export function localAnswer(q: string, st: ScriptState, name: string, nextSession?: string): { ans: SoliAnswer; st: ScriptState } {
  const l = q.toLowerCase()
  const say = (text: string, patch: Partial<ScriptState> = {}, extra: Partial<SoliAnswer> = {}) => ({ ans: { text, open: null, audio: null, saved: false, summary: null, ...extra }, st: { ...st, ...patch } })
  if (q === GREET) return say(`${hello()}${name ? `, ${name}` : ''}. How are you feeling, and what would you like to do today?`)
  // Words that are not English are the microphone mishearing, not something to answer.
  if (/[^\x00-\x7F’‘“”…–—]/.test(q) && /[åäöøæéèñüß]/i.test(q)) return say("I'm sorry, I didn't catch that. Could you say it again?")
  if (/chest pain|can.?t breathe|trouble breathing|faint|emergency|hurt myself|kill myself/.test(l)) return say('Please call 911 now. I am an app and nobody is watching this conversation live.', { step: -1, phase: 'ask' })

  if (st.step >= 0) {
    if (/\b(stop|later|not now|pause)\b/.test(l)) return say('Of course. Your answers so far are kept, and we can finish later.', { step: -1, phase: 'ask' })
    const i = st.step, m = measures[i]
    const keep = (d: string) => (d ? { ...st.details, [m.key]: st.details[m.key] ? `${st.details[m.key]} ${d}` : d } : st.details)
    const next = (score: number | null, details: CheckinSummary['details'], lead: string) => {
      const scores = { ...st.scores, [m.key]: score }
      if (i + 1 < measures.length) return say(`${lead} ${ask(i + 1)}`, { scores, details, step: i + 1, phase: 'ask' })
      return say(`${lead} Here's what I heard. Does this look right? You can change any answer on the screen, then confirm.`, { scores, details, step: -1, phase: 'ask', review: true }, { summary: { scores, details } })
    }
    const got = (n: number, details = st.details) => next(n, details, `${m.label}, ${n} out of ten.`)
    const nums = numbersIn(q)
    const moveOn = /\b(move on|skip|next|pass|not sure|don.?t know|no idea)\b/.test(l)

    if (st.phase === 'change') {
      if (nums.length) return got(nums[nums.length - 1])
      return next(/\b(no|nope|keep)\b/.test(l) ? st.from : st.to, st.details, `${/\b(no|nope|keep)\b/.test(l) ? st.from : st.to} out of ten. I'll keep your description too.`)
    }
    if (nums.length >= 2 && nums[0] !== nums[nums.length - 1] && /actually|no,|sorry|i mean|rather|change/.test(l))
      return say(`Should I change your ${m.label.toLowerCase()} score from ${nums[0]} to ${nums[nums.length - 1]}?`, { phase: 'change', from: nums[0], to: nums[nums.length - 1], details: keep(detailOf(q)) })
    // A symptom severity is not the wellbeing score: ask again with the anchors instead of turning the number round.
    if (st.phase === 'ask' && nums.length === 1 && m.symptom?.test(l)) {
      const what = m.key === 'comfort' ? 'pain' : 'brain fog'
      return say(`That sounds uncomfortable. For your ${m.label.toLowerCase()} score, ${anchors(i)}. What number fits?`, { phase: 'anchor', details: keep(`${detailOf(q)} (${what} severity reported separately as ${nums[0]}/10)`.trim()) })
    }
    if (nums.length) return got(nums[nums.length - 1], st.phase === 'ask' ? keep(detailOf(q)) : st.details)
    if (moveOn || st.phase === 'anchor') return next(null, keep(moveOn ? '' : detailOf(q)), "That's fine, we can leave that one.")
    return say(`${i === 0 ? "Let's take it gently." : 'Thank you for telling me.'} On a scale where ${anchors(i)}, where are you right now?`, { phase: 'anchor', details: keep(detailOf(q)) })
  }

  if (st.review && !st.done && yes.test(l)) return say("Your check-in is saved. Thank you for sharing how you're doing today.", { done: true, review: false }, { saved: true })
  // Asking for the check-in starts it at once. A plain "yes" starts it only after Soli has offered it.
  if (!st.done && (/check.?in/.test(l) || (st.offered && yes.test(l)) || /let.?s/.test(l))) return say(`Let's check in. ${ask(0)}`, { step: 0, phase: 'ask', scores: blank(), details: {}, review: false })
  if (/flare|crash|worse|awful|terrible/.test(l)) return say("I'm opening the flare or crash report for you.", {}, { open: '/patient/crash' })
  if (/cancel|book|session|reschedule|appointment/.test(l)) return say(`${nextSession ? `Your next session is ${nextSession}. ` : ''}I'm opening your sessions so you can book or cancel.`, {}, { open: '/patient/book' })
  if (/medic|supplement|pill/.test(l)) return say("I'm opening your medications and supplements. Your monthly check-in is due.", {}, { open: '/patient/medications' })
  if (/pressure|sugar|weight|temperature|sleep|steps|measure|walk/.test(l)) return say("I'm opening your health tracking so you can record it.", {}, { open: '/patient/tracking' })
  if (/lab|upload|document|record/.test(l)) return say("I'm opening your documents.", {}, { open: '/patient/records' })
  if (/data|summary|pdf/.test(l)) return say("I'm opening your data and your health summary.", {}, { open: '/patient/data' })
  if (/pay|bill|receipt/.test(l)) return say('Your next payment is $2,000 on November 1. I can open payments if you like.')
  if (/person|nurse|clinic|message|someone/.test(l)) return say("I'm opening a message to the clinic. They answer in 1 to 2 business days.", {}, { open: '/patient/messages' })
  if (st.done || st.offered) return say('Of course. What would you like to do?')
  return say("Thank you for telling me. Today's check-in is still open. Would you like to do it with me now?", { offered: true })
}
