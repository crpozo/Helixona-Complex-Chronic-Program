import type { CheckinSummary, SoliAnswer } from '../../../lib/soliVoice'

/** Soli's built-in conversation, used when the voice service is not connected. It follows the same check-in
 *  interview the service is told to hold: one category at a time, the patient answers in her own words, Soli
 *  offers a number when she gives none, and at the end shows what she heard for the patient to correct and save.
 *  Energy, mental clarity, sleep and digestion run 0 = worst, 10 = best; pain is asked last on the usual pain
 *  scale, 0 = no pain, 10 = worst pain. */
export const GREET = '(The patient just opened the app. Greet her.)'

type Key = keyof Omit<CheckinSummary, 'notes'>
const cats: { key: Key; word: string; ask: string }[] = [
  { key: 'energy', word: 'energy', ask: 'How is your energy today?' },
  { key: 'clarity', word: 'mental clarity', ask: 'How clear is your thinking today? Any brain fog?' },
  { key: 'sleep', word: 'sleep', ask: 'How did you sleep last night?' },
  { key: 'digestion', word: 'digestion', ask: 'How has your digestion been today?' },
  { key: 'pain', word: 'pain', ask: 'The last one is pain, and this one runs the usual way: 0 is no pain and 10 is the worst pain. How is your pain today?' },
]

export interface ScriptState { step: number; phase: 'ask' | 'confirm' | 'follow'; guess: number; scores: Partial<Record<Key, number>>; notes: string[]; done: boolean; offered: boolean }
export const newScript = (): ScriptState => ({ step: -1, phase: 'ask', guess: 5, scores: {}, notes: [], done: false, offered: false })

const words: Record<string, number> = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 }
function numberIn(t: string): number | undefined {
  const d = t.match(/\b(10|[0-9])\b/); if (d) return Number(d[1])
  const w = t.toLowerCase().match(/\b(zero|one|two|three|four|five|six|seven|eight|nine|ten)\b/); return w ? words[w[1]] : undefined
}
function guessFrom(t: string, pain: boolean): number {
  const l = t.toLowerCase()
  if (pain) return /\b(no pain|none|nothing|pain.?free)\b/.test(l) ? 0 : /worst|unbearable|excruciat/.test(l) ? 9 : /really|very|a lot|bad|awful|terrible/.test(l) ? 7 : /little|mild|slight|bit/.test(l) ? 2 : 5
  return /terrible|awful|exhaust|drained|no energy|horrible|worst|didn.?t sleep/.test(l) ? 2 : /bad|low|poor|slow|fogg|rough|tired|not (good|great|well)|hard/.test(l) ? 3 : /great|excellent|amazing|wonderful|perfect/.test(l) ? 9 : /good|well|clear|rested/.test(l) ? 7 : 5
}
const hard = (key: Key, n: number) => (key === 'pain' ? n >= 6 : n <= 3)

export function localAnswer(q: string, st: ScriptState, nextSession?: string): { ans: SoliAnswer; st: ScriptState } {
  const l = q.toLowerCase()
  const say = (text: string, patch: Partial<ScriptState> = {}, open: string | null = null, summary: CheckinSummary | null = null) => ({ ans: { text, open, audio: null, saved: false, summary }, st: { ...st, ...patch } })
  if (q === GREET) return say('Hello, Marisol. It is good to see you. How are you feeling, and what would you like to do today?')
  if (/chest pain|can.?t breathe|trouble breathing|faint|emergency|hurt myself|kill myself/.test(l)) return say('Please call 911 now. I am an app and nobody is watching this conversation live.', { step: -1, phase: 'ask' })

  if (st.step >= 0) {
    if (/\b(stop|later|not now)\b/.test(l)) return say('No problem. We can finish it later.', { step: -1, phase: 'ask' })
    const c = cats[st.step]
    const advance = (n: number, note?: string) => {
      const scores = { ...st.scores, [c.key]: n }
      const notes = note ? [...st.notes, note] : st.notes
      const lead = hard(c.key, n) && st.phase !== 'confirm' ? `I'm sorry to hear that. I have ${n} for ${c.word}.` : `Thank you, ${n} for ${c.word}.`
      if (c.key === 'pain' && n > 0 && st.phase !== 'follow' && !/muscle|joint/.test(l)) return say(`${lead} Is it more in the muscles or in the joints?`, { scores, notes, phase: 'follow' })
      if (st.step + 1 < cats.length) return say(`${lead} ${cats[st.step + 1].ask}`, { scores, notes, step: st.step + 1, phase: 'ask' })
      const s = scores as Record<Key, number>
      const summary: CheckinSummary = { energy: s.energy, clarity: s.clarity, sleep: s.sleep, digestion: s.digestion, pain: s.pain, notes }
      return say(`Thank you, Marisol. Here is what I heard: energy ${s.energy}, mental clarity ${s.clarity}, sleep ${s.sleep}, digestion ${s.digestion}, and pain ${s.pain}. You can change anything on the screen, then save it.`, { scores, notes, step: -1, phase: 'ask' }, null, summary)
    }
    const detail = q.trim().length > 14 ? `${c.word[0].toUpperCase()}${c.word.slice(1)}: ${q.trim()}` : undefined
    if (st.phase === 'follow') {
      const s = { ...st.scores } as Record<Key, number>
      const notes = [...st.notes, `Pain: ${q.trim()}`]
      const summary: CheckinSummary = { energy: s.energy, clarity: s.clarity, sleep: s.sleep, digestion: s.digestion, pain: s.pain, notes }
      return say(`Thank you for telling me. Here is what I heard: energy ${s.energy}, mental clarity ${s.clarity}, sleep ${s.sleep}, digestion ${s.digestion}, and pain ${s.pain}. You can change anything on the screen, then save it.`, { notes, step: -1, phase: 'ask' }, null, summary)
    }
    const n = numberIn(q)
    if (st.phase === 'confirm') return advance(n ?? st.guess)
    if (n !== undefined) return advance(n, detail)
    const g = guessFrom(q, c.key === 'pain')
    return say(`${hard(c.key, g) ? "I'm sorry to hear that." : 'Thank you for telling me.'} Would you say that is about a ${g}, or what number would you give your ${c.word}?`, { phase: 'confirm', guess: g, notes: detail ? [...st.notes, detail] : st.notes })
  }

  // Asking for the check-in starts it at once. A plain "yes" starts it only after Soli has offered it.
  if (!st.done && (/check.?in/.test(l) || (st.offered && /\b(yes|yeah|sure|okay|ok|please|let.?s)\b/.test(l)))) return say(`Good, let's do it. ${cats[0].ask}`, { step: 0, phase: 'ask', scores: {}, notes: [] })
  if (/flare|crash|worse|awful|terrible/.test(l)) return say("I'm sorry you're not feeling well. I'm opening the flare or crash report for you.", {}, '/patient/crash')
  if (/cancel|book|session|reschedule|appointment/.test(l)) return say(`${nextSession ? `Your next session is ${nextSession}. ` : ''}I'm opening your sessions so you can book or cancel.`, {}, '/patient/book')
  if (/medic|supplement|pill/.test(l)) return say("I'm opening your medications and supplements. Your monthly check-in is due.", {}, '/patient/medications')
  if (/pressure|sugar|weight|temperature|sleep|steps|measure|walk/.test(l)) return say("I'm opening your health tracking so you can record it.", {}, '/patient/tracking')
  if (/lab|upload|document|record/.test(l)) return say("I'm opening your documents.", {}, '/patient/records')
  if (/data|summary|pdf/.test(l)) return say("I'm opening your data and your health summary.", {}, '/patient/data')
  if (/pay|bill|receipt/.test(l)) return say('Your next payment is $2,000 on November 1. I can open payments if you like.')
  if (/person|nurse|clinic|message|someone/.test(l)) return say("I'm opening a message to the clinic. They answer in 1 to 2 business days.", {}, '/patient/messages')
  if (st.done || st.offered) return say('Of course. What would you like to do?')
  return say("Thank you for telling me. You haven't done today's check-in yet. Shall we do it together now? It takes about a minute.", { offered: true })
}
