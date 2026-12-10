import { useSyncExternalStore } from 'react'

/** Health tracking recorded by the patient (clinic's "Body Metrics" sheet, Dec 2026): vitals and measurements,
 *  activity and travel, and treatments or procedures done outside Helixona. Any item can be entered by hand,
 *  several times a day, or arrive from a connected device. Sample data only. */
export type TrackGroup = 'vitals' | 'activity' | 'outside'
export interface TrackField { key: string; label: string; type: 'number' | 'text' | 'select'; options?: string[]; unit?: string; placeholder?: string; optional?: boolean }
export interface TrackDef { key: string; group: TrackGroup; label: string; hint: string; fields: TrackField[]; format: (v: Record<string, string>) => string; num?: (v: Record<string, string>) => number; chartUnit?: string }
export interface TrackEntry { id: string; patientId: string; kind: string; at: string; values: Record<string, string>; source: string; note?: string; file?: string }

const exertion = ['Very light', 'Light', 'Moderate', 'Hard', 'Very hard']
export const trackDefs: TrackDef[] = [
  { key: 'bp', group: 'vitals', label: 'Blood pressure', hint: 'Top and bottom number', chartUnit: 'top number',
    fields: [{ key: 'sys', label: 'Top number (systolic)', type: 'number', unit: 'mmHg', placeholder: '118' }, { key: 'dia', label: 'Bottom number (diastolic)', type: 'number', unit: 'mmHg', placeholder: '76' }, { key: 'pulse', label: 'Pulse', type: 'number', unit: 'bpm', optional: true }],
    format: (v) => `${v.sys}/${v.dia} mmHg${v.pulse ? ` · pulse ${v.pulse}` : ''}`, num: (v) => Number(v.sys) },
  { key: 'glucose', group: 'vitals', label: 'Blood sugar', hint: 'As often as you measure it', chartUnit: 'mg/dL',
    fields: [{ key: 'value', label: 'Reading', type: 'number', unit: 'mg/dL', placeholder: '96' }, { key: 'when', label: 'When was it taken?', type: 'select', options: ['Fasting', 'Before a meal', 'After a meal', 'At bedtime', 'Other'] }],
    format: (v) => `${v.value} mg/dL · ${(v.when || 'Other').toLowerCase()}`, num: (v) => Number(v.value) },
  { key: 'temp', group: 'vitals', label: 'Temperature', hint: 'Body temperature', chartUnit: '°F',
    fields: [{ key: 'value', label: 'Temperature', type: 'number', unit: '°F', placeholder: '98.4' }],
    format: (v) => `${v.value} °F`, num: (v) => Number(v.value) },
  { key: 'weight', group: 'vitals', label: 'Weight', hint: 'Same scale, same time of day if you can', chartUnit: 'lb',
    fields: [{ key: 'value', label: 'Weight', type: 'number', unit: 'lb', placeholder: '142' }],
    format: (v) => `${v.value} lb`, num: (v) => Number(v.value) },
  { key: 'sleep', group: 'vitals', label: 'Sleep', hint: 'Time asleep and how it felt', chartUnit: 'hours',
    fields: [{ key: 'hours', label: 'Time asleep', type: 'number', unit: 'hours', placeholder: '7.5' }, { key: 'quality', label: 'Quality', type: 'select', options: ['Very poor', 'Poor', 'Fair', 'Good', 'Very good'] }],
    format: (v) => `${v.hours} h${v.quality ? ` · ${v.quality.toLowerCase()}` : ''}`, num: (v) => Number(v.hours) },
  { key: 'steps', group: 'activity', label: 'Steps', hint: 'Activity level for the day', chartUnit: 'steps',
    fields: [{ key: 'value', label: 'Steps', type: 'number', placeholder: '4200' }],
    format: (v) => `${Number(v.value).toLocaleString('en-US')} steps`, num: (v) => Number(v.value) },
  { key: 'workout', group: 'activity', label: 'Exercise or workout', hint: 'What you did, for how long, and how hard it felt',
    fields: [{ key: 'type', label: 'Type', type: 'select', options: ['Walking', 'Yoga', 'Swimming', 'Elliptical', 'Running', 'Cycling', 'Strength', 'Stretching', 'Other'] }, { key: 'minutes', label: 'Duration', type: 'number', unit: 'minutes', placeholder: '30' }, { key: 'exertion', label: 'How hard did it feel?', type: 'select', options: exertion }],
    format: (v) => `${v.type || 'Exercise'} · ${v.minutes} min${v.exertion ? ` · ${v.exertion.toLowerCase()}` : ''}`, num: (v) => Number(v.minutes) },
  { key: 'travel', group: 'activity', label: 'Travel', hint: 'Some people flare after travel',
    fields: [{ key: 'type', label: 'How did you travel?', type: 'select', options: ['Car', 'Plane', 'Ship', 'Train', 'Bus', 'Other'] }, { key: 'hours', label: 'Duration', type: 'number', unit: 'hours', placeholder: '3' }, { key: 'where', label: 'Where to?', type: 'text', optional: true, placeholder: 'Optional' }],
    format: (v) => `${v.type || 'Travel'} · ${v.hours} h${v.where ? ` · ${v.where}` : ''}` },
  { key: 'outside', group: 'outside', label: 'Treatment or procedure', hint: 'Anything done outside Helixona',
    fields: [
      { key: 'kind', label: 'What was it?', type: 'select', options: ['Treatment', 'Procedure', 'Other'] },
      { key: 'name', label: 'Name', type: 'text', placeholder: 'Sauna, massage, knee surgery…' },
      { key: 'detail', label: 'Details', type: 'text', optional: true, placeholder: 'For example: 140 degrees, right knee' },
      { key: 'duration', label: 'Duration', type: 'text', optional: true, placeholder: '45 minutes' },
      { key: 'where', label: 'Where or with whom', type: 'text', optional: true, placeholder: 'Clinic, spa or provider' },
    ],
    format: (v) => [v.name, v.detail, v.duration].filter(Boolean).join(' · ') },
]
export const defOf = (k: string) => trackDefs.find((d) => d.key === k)!
export const outsideSuggestions = ['Sauna', 'Red light bed', 'Cold plunge', 'Massage', 'Chiropractic', 'Acupuncture', 'Surgery', 'Colonoscopy']

const ME = 'P-0031'
let seq = 100
const e = (kind: string, at: string, values: Record<string, string>, source = 'Entered by you', extra: Partial<TrackEntry> = {}): TrackEntry => ({ id: `T-${seq++}`, patientId: ME, kind, at, values, source, ...extra })
let entries: TrackEntry[] = [
  e('bp', '2026-10-09T07:40', { sys: '118', dia: '76', pulse: '68' }),
  e('bp', '2026-10-08T07:35', { sys: '121', dia: '78' }),
  e('bp', '2026-10-07T07:50', { sys: '124', dia: '80', pulse: '72' }),
  e('bp', '2026-10-05T08:05', { sys: '119', dia: '77' }),
  e('bp', '2026-10-03T07:45', { sys: '126', dia: '82' }),
  e('bp', '2026-10-01T07:30', { sys: '122', dia: '79' }),
  e('glucose', '2026-10-09T07:15', { value: '94', when: 'Fasting' }),
  e('glucose', '2026-10-08T20:10', { value: '128', when: 'After a meal' }),
  e('glucose', '2026-10-08T13:20', { value: '134', when: 'After a meal' }),
  e('glucose', '2026-10-08T07:10', { value: '97', when: 'Fasting' }),
  e('glucose', '2026-10-07T07:20', { value: '99', when: 'Fasting' }),
  e('temp', '2026-10-09T07:42', { value: '98.2' }),
  e('temp', '2026-10-07T21:00', { value: '99.1' }),
  e('temp', '2026-10-06T07:40', { value: '98.4' }),
  e('weight', '2026-10-08T07:00', { value: '141.6' }),
  e('weight', '2026-10-01T07:00', { value: '142.4' }),
  e('weight', '2026-09-24T07:00', { value: '143.0' }),
  e('sleep', '2026-10-09T06:50', { hours: '7.2', quality: 'Good' }, 'Oura Ring'),
  e('sleep', '2026-10-08T06:40', { hours: '5.9', quality: 'Poor' }, 'Oura Ring'),
  e('sleep', '2026-10-07T07:05', { hours: '6.8', quality: 'Fair' }, 'Oura Ring'),
  e('sleep', '2026-10-06T07:10', { hours: '7.6', quality: 'Good' }, 'Oura Ring'),
  e('steps', '2026-10-08T21:00', { value: '4380' }, 'Apple Watch'),
  e('steps', '2026-10-07T21:00', { value: '2910' }, 'Apple Watch'),
  e('steps', '2026-10-06T21:00', { value: '5120' }, 'Apple Watch'),
  e('workout', '2026-10-08T09:30', { type: 'Walking', minutes: '25', exertion: 'Light' }),
  e('workout', '2026-10-06T10:00', { type: 'Yoga', minutes: '40', exertion: 'Moderate' }),
  e('travel', '2026-10-04T14:00', { type: 'Car', hours: '3', where: 'San Diego' }),
  e('outside', '2026-10-07T17:30', { kind: 'Treatment', name: 'Sauna', detail: '140 degrees', duration: '45 minutes' }),
  e('outside', '2026-10-07T18:30', { kind: 'Treatment', name: 'Cold plunge', detail: '35 degrees', duration: '3 minutes' }),
  e('outside', '2026-10-07T16:30', { kind: 'Treatment', name: 'Red light bed', duration: '40 minutes' }),
  e('outside', '2026-09-16T08:00', { kind: 'Procedure', name: 'Colonoscopy', detail: 'Sedation', where: 'Outside gastroenterology clinic', anesthesia: 'Yes', anesthesiaType: 'Sedation' }, 'Entered by you', { file: 'Procedure_report_Sep16.pdf' }),
]

/* Devices the patient connected. A connected device fills in measurements by itself. */
export interface Device { key: string; name: string; maker: string; gives: string[] }
export const deviceCatalog: Device[] = [
  { key: 'apple', name: 'Apple Watch', maker: 'Apple Health', gives: ['Heart rate', 'Sleep', 'Steps', 'Workouts', 'Blood oxygen', 'Temperature'] },
  { key: 'oura', name: 'Oura Ring', maker: 'Oura', gives: ['Sleep', 'Heart rate', 'Temperature', 'Steps'] },
  { key: 'garmin', name: 'Garmin', maker: 'Garmin Connect', gives: ['Heart rate', 'Sleep', 'Steps', 'Workouts'] },
  { key: 'fitbit', name: 'Fitbit / Pixel Watch', maker: 'Google', gives: ['Heart rate', 'Sleep', 'Steps', 'Workouts'] },
  { key: 'whoop', name: 'WHOOP', maker: 'WHOOP', gives: ['Sleep', 'Heart rate', 'Workouts'] },
  { key: 'samsung', name: 'Samsung Galaxy Watch', maker: 'Samsung Health', gives: ['Heart rate', 'Sleep', 'Steps', 'Workouts'] },
  { key: 'withings', name: 'Withings scale or cuff', maker: 'Withings', gives: ['Weight', 'Blood pressure'] },
  { key: 'cgm', name: 'Glucose sensor', maker: 'Dexcom or FreeStyle Libre', gives: ['Blood sugar'] },
]
let connected: Record<string, string[]> = { apple: ['Steps', 'Workouts', 'Heart rate'], oura: ['Sleep'] }
let watchApp = false

/* Records made by other doctors and clinics, uploaded by the patient. */
export interface OutsideRecord { id: string; type: string; from: string; date: string; file: string; note?: string; status: string }
export const recordTypes = ['Lab results', 'Imaging (X-ray, MRI, CT)', 'Visit notes', 'Operative or procedure report', 'Hospital discharge summary', 'Prescription', 'Other']
let records: OutsideRecord[] = [
  { id: 'R-1', type: 'Lab results', from: 'Outside laboratory · ordered by primary care', date: '2026-09-19', file: 'Thyroid_panel_Sep19.pdf', status: 'Reviewed by your care team' },
  { id: 'R-2', type: 'Operative or procedure report', from: 'Outside gastroenterology clinic', date: '2026-09-16', file: 'Procedure_report_Sep16.pdf', status: 'Added to your chart' },
]

let version = 0
const listeners = new Set<() => void>()
const emit = () => { version++; listeners.forEach((l) => l()) }
export function useTracking() { return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, () => version) }

export const entriesFor = (patientId: string, kind?: string) => entries.filter((x) => x.patientId === patientId && (!kind || x.kind === kind)).sort((a, b) => b.at.localeCompare(a.at))
export function addEntry(kind: string, at: string, values: Record<string, string>, extra: Partial<TrackEntry> = {}) { const n = e(kind, at, values, 'Entered by you', extra); entries = [n, ...entries]; emit(); return n }
export function removeEntry(id: string) { entries = entries.filter((x) => x.id !== id); emit() }
export const connectedDevices = () => connected
export function setDevice(key: string, shares: string[] | null) { connected = { ...connected }; if (shares) connected[key] = shares; else delete connected[key]; emit() }
export const watchInstalled = () => watchApp
export function setWatchInstalled(v: boolean) { watchApp = v; emit() }
export const outsideRecords = () => records
export function addRecord(r: Omit<OutsideRecord, 'id' | 'status'>) { records = [{ ...r, id: `R-${seq++}`, status: 'Sent to your care team' }, ...records]; emit() }
export function removeRecord(id: string) { records = records.filter((r) => r.id !== id); emit() }

export const fmtAt = (iso: string) => { const d = new Date(iso); return `${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} · ${d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}` }
export const nowLocal = () => { const d = new Date(); const p = (n: number) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}` }

/* How the patient uses the app: guided by the companion, or the regular screens. Kept on the device. */
export type PatientMode = 'companion' | 'classic' | null
export const patientMode = (): PatientMode => { try { const v = localStorage.getItem('hlx-patient-mode'); return v === 'companion' || v === 'classic' ? v : null } catch { return null } }
export function setPatientMode(m: 'companion' | 'classic') { try { localStorage.setItem('hlx-patient-mode', m) } catch { /* ignore */ } emit() }
