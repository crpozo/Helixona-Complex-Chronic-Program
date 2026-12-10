# Screens — Helixona Complex Chronic Program mockups

Live mockup: **https://crpozo.github.io/Helixona-Complex-Chronic-Program/** (opens the app for the current role; the screen index is at `#/screens`)
Routes use a `#` prefix (e.g. `…/#/patient/intake`) so every link works on GitHub Pages. Use the **role switcher** in the top bar to change who you are viewing as; the **All screens** index lists everything below.

All data is fictional. The intake questionnaire is the Medical Director's content as supplied (`docs/source/NP - Questionnaires 2.xlsx` → `src/mock/questionnaireContent.ts`): New Patient Packet, SF-36, Mold, Metabolic, Lyme, Brain, and the L2/L3 Health Optimization forms (new and follow-up). Post-treatment survey and crash-report questions are still placeholders. Anything marked **To confirm** is an open item from CLAUDE.md §8, not a decision.

## Public — helixona.com entry points (built Oct 23, from the Oct 20 review)

| # | Route | Purpose | Open questions |
|---|---|---|---|
| P1 | `#/public/become-a-patient` | Replaces Typeform. Two doors: **Complex Chronic** (“Is your health struggling…”) asks name, phone, email, main concerns, PPO insurance, able to come to Irvine regularly → “We'll call you within one business day” (screening call before the long questionnaire). **Health Optimization** (“Feeling good and looking for ways to be even better?”) asks what they're looking for and sends the secure questionnaire link immediately, no human in the loop. | Exact qualifying questions and whether to mention the deposit on the form (Cassandra / Mira). |
| P2 | `#/public/book` | Treatment-only booking, no enrollment: therapy list with price and duration → time → returning (phone on file) or new patient, DOB, address, card via Stripe → informed consent for that therapy (annual) → confirmation with cancellation / no-show policy. Salt room allows up to 4 people with a note. **EBOO** and **Erchonia laser** require physician clearance and route to “Become a patient”. Booking is mirrored to eCW and verified. | Prices, durations and no-show fee amount; which therapies can be booked without clearance; Stripe account (Karina). |

## Priority 1 — Intake module (built)

### Patient (phone frame on desktop, full-screen on phones)

| # | Route | Purpose | Open questions |
|---|---|---|---|
| 1 | `#/patient/invite` | “You’ve been invited by Helixona” landing. Verify by secure email link **or** texted 6-digit code (both shown), then a “what we’ll do together” checklist. | Final sign-in method (Carlos). Whether the patient should see the advisor's name. |
| 2 | `#/patient/intake` | Opens with the “Your Healing Journey Begins Here” welcome (client copy, button “Begin My Health Story”), shown once per session. Forms follow the pathway chosen on the website inquiry: **Complex Chronic** gets all six: New Patient Packet, SF-36, Metabolic, Mold, Lyme, Brain; **Health Optimization (L2/L3)** gets the L2/L3 New Patient form, then the L2/L3 Follow-Up form for later visits. A review-only switch at the top flips between the two. Assigned forms → sections → questions, with progress, “Saved just now”, resume. Supports every type in the spreadsheet: short/long text, single/multi choice, yes/no, date, number, 1–10 scale, numbered lists, treatment list with 1–10 helpfulness, medication/supplement tables, symptom matrices (Never/Often/Frequently/Always, SF-36 scales, Lyme 0–4) with automatic category totals, digital signature. | Which forms are assigned by default to Complex Chronic; clinical publish by Dr. D. |
| 3 | `#/patient/uploads` | Required and optional document slots; take photo / choose file; inventory; **returned item** flow (advisor asks for a new copy). | Max file size and accepted types. Whether insurance card is already collected by the advisor. |
| 4 | `#/patient/forms` | Assigned documents with version and signer; open → must scroll to end → agree → typed **or** drawn signature → timestamped. Patient gets a copy by email. | Final form list, versions, and who signs (Shibani). Which forms need staff countersign. |
| 5 | `#/patient/submitted` | Confirmation + “what happens next” (advisor review → chart prep → Month 0 scheduling + fee). | Exact wording about Month 0 fee timing. |
| — | `#/patient/home` | “My program” home: next step, Healing Roadmap with the current stage, actors being worked on (lead first), package status tiles, program links, notification preferences, monitoring notice. | — |

### Staff (desktop)

| # | Route | Role | Purpose | Open questions |
|---|---|---|---|---|
| 6 | `#/staff/inquiries` | Advisor | Typeform inquiries with pathway, source (incl. campaign), status, owner, next action; tabs for Complex Chronic vs. other pathways. | Duplicate-matching rules. Who owns non-Complex-Chronic inquiries. |
| 7 | `#/staff/patients/new` | Advisor | Create patient record (pre-filled from inquiry) and send invitation: method, channels, expiry, message preview with no patient-identifying content. | Reminder cadence (Priority 3 templates). |
| 7 | `#/staff/patients` and `#/staff/patients/P-0045?tab=invitation` | All staff | Patients by internal ID with invitation state (sent → delivered → opened → started → submitted; expired/reissued), intake %, chart-prep status. Invitation tracker with delivery history and reissue/remind actions. | — |
| 8 | `#/staff/patients/P-0043?tab=interview` | Advisor | Internal qualification interview, clearly marked **never visible to the patient**, stored separately from the medical record. Insurance details collected during interview. | Interview question set (advisor team). |
| 9 | `#/staff/patients/P-0043?tab=admissions` | Advisor / Karina | Admissions outcome: Accepted for Month 0 / Denied / Patient fell off, with reason codes (ADM-, DEN-, FO-), effective date, alternate pathway, notes, staff member. | Final reason-code list. |
| 10 | `#/staff/intake-review` and `#/staff/patients/P-0043?tab=intake` | Advisor | Queue + detail: completeness checklist (questionnaire, each document, each form), **Return item to patient** with reason and message, non-clinical follow-up note, **Mark ready for chart prep** (blocked until complete, with override). | Whether “mark ready anyway” should exist. |
| 11 | `#/staff/chart-prep` and `#/staff/chart-prep/P-0044` | Charlene | Queue by chart-prep status (Awaiting intake → Submitted → Reviewed → Ready → Placed in eCW / Exception). Detail: formatted note with **Copy to clipboard**, **Download PDF**, document inventory, and both placement paths: **eCW connector** (8 verified steps, duplicate marker, nightly schedule, verification state) and **Copy & paste** (3 steps + confirmation). | Exact eCW note location and PDF category (Charlene). eCW web vs. desktop client. |
| 12 | `#/staff/ecw-exceptions` | Charlene / technical admin | Exception queue: job type (J2 note+PDF, J3 booking mirror, J4 schedule read-back), patient ID, failed step, severity (critical = after a write, no auto-retry), screenshot placeholder, **Retry** / **Done manually · close** with required note. | Connector health thresholds. |

## Priority 2 — Surveys, alerts, membership (built)

| # | Route | Role | Purpose | Open questions |
|---|---|---|---|---|
| 13 | `#/staff/config/surveys` | Physician / admin | Survey template list and builder: sections from the question bank, required/optional, branching, scoring and calculated fields, assignment (program, stage, modality, physician, patient), schedule and stop rules, versions; draft → in review → approved → published → retired, with an authorized clinical publisher. | Who besides Dr. D. may publish. |
| 14 | `#/staff/config/modalities` | Physician / Karina / admin | One record per modality: identity and eCW mapping, Plan of Care rules, scheduling rules (duration, buffer, resources, spacing, max per week, lead time, cancellation), preparation and contraindication prompts, survey follow-up offsets, alert logic, documents. Shows the plain-language rule text patients see. | Whether rooms/devices exist as eCW resources. Final modality list. |
| 15 | `#/staff/config/alerts` | Physician | Alert rule editor (trigger, level, recipients incl. backup, response target, escalation, after-hours, patient emergency language) and the **precedence view**: global → program → stage → modality → physician → patient override, showing which layer applied and what was inherited. Levels & labels tab. | Final labels and thresholds per level. |
| 16 | `#/patient/survey` | Patient | Post-treatment check-in (+1/+3/+7 days) with the monitoring notice; contact request flows to an alert. | Real survey content (Medical Director). |
| 16 | `#/patient/crash` | Patient | Crash / flare report: severity, symptoms, onset, treatment context, free text, request contact; red-flag symptoms show emergency language and a 911 button. | Red-flag symptom list (clinical). |
| 17 | `#/staff/alerts` | Nursing / physician | Alert queue: unassigned, assigned, acknowledged, overdue, escalated, resolved, reopened; level pills; take / acknowledge / escalate / resolve with reason code and follow-up note; history shows rule and applied layer. | Resolution reason codes. eCW placement of follow-up notes (ALT-08). |
| 17 | `#/staff/alerts/patient/P-0041` | Nursing / physician | Longitudinal view: energy, pain, sleep over time with treatments and alerts marked; survey history; alerts for the patient. | Which scores to chart by default. |
| 18 | `#/staff/registry` | Karina | Membership registry: every status from requirements §12 with phase, Month 0 dates, membership dates, pauses, active months, monthly amount, last change (who · when · why). | — |
| 18 | `#/staff/registry/P-0019` | Karina / physician | Member detail: status history, key dates and total active months, allowed transitions with their effects (pause, Month 9 decisions, graduate, withdraw, discharge are never automatic), lifecycle rules table. | Reason-code catalogue per transition. |

## Priority 3 — Booking, payments, notifications (built)

| # | Route | Role | Purpose | Open questions |
|---|---|---|---|---|
| 19 | `#/patient/book` | Patient | Only authorized services; per modality **Book now**, **Request**, or **Not in your care plan**; spacing and weekly limits in plain language; slot picker enforces spacing; result shows **Reserved** (waiting for confirmation) vs. request pending; insurance visits read-only from eCW. | Preparation instructions wording. |
| 20 | `#/staff/calendar` | Karina / nursing | Resource calendar with one lane per room/device (NP and IV lanes read-only from eCW); booking exceptions tab: eCW slot conflict (patient booking stays valid), mirror failed, requests to approve. | Whether rooms/devices exist as eCW resources. |
| 21 | `#/patient/agreement` | Patient | Gated on “Program offered”: agreement summary ($2,000 × 9, Month 0 separate), document, signature, then Stripe-hosted card or ACH setup, then welcome. | Final agreement and authorization text (attorney). |
| 21 | `#/patient/payments` | Patient | Anniversary schedule, Month 0 as a separate one-time charge, receipts and signed copies, change payment method. | — |
| 22 | `#/staff/payments` | Karina | Failed-payment queue: amount, attempt, reason category, next action, communication history; retry, log call, send update link; **scheduling hold only with staff confirmation**; upcoming and all payments. | Retry cadence, grace period, hold policy, refunds (Karina + attorney). |
| 23 | `#/staff/config/messages` | Admin / Karina | Message templates: event, audience, channel, timing, max sends, stop rule, merge fields, preview and test-send, versions; delivery log with result per message. | Final copy for each message family (Helixona). |
| 24 | `#/staff/dashboards` | Cassandra / Carlos | Tiles for intake completion, chart prep, alerts, booking exceptions, contract completion, payment failures, active members, Month 9 reviews; enrollment funnel; surveys and alerts by week; connector health; pilot defect log; audit & security summary. | Which numbers go on the weekly report. |

## Added Nov 6–12, 2026

| Route | Role | Purpose | Open questions |
|---|---|---|---|
| `#/patient/home` | Patient | Vertical, tappable Healing Roadmap with a figure on the current step; actors with the lead first; Scheduled visits tile with the count. | — |
| `#/patient/settings` | Patient | Email and text message toggles per kind of message. | Which messages may never be switched off. |
| `#/patient/book` | Patient | Bookable therapies first; unavailable ones below with **Request a review**; plan review request. | Who receives review requests. |
| `#/patient/crash` | Patient | Severity slider, Other symptom, contact request notifies the care team in eCW, fixed 911 line for shortness of breath or chest pain. | Who in eCW receives the notification and in what form. |
| `#/staff/patients/new` | Advisor / Marie | Website options (Chronic or Complex Chronic Recovery, Health Optimization) with their questions, for phone inquiries. | — |
| `#/staff/patients/P-0043?tab=comms` | All staff | Communication log: channel, topic, direction, result, who, when; add an entry. | Topic list. |

## Changed Nov 16, 2026

| Route | Role | Purpose | Open questions |
|---|---|---|---|
| `#/staff/patients` | All staff | The one patients screen. Views: all, intake review, chart prep, eCW exceptions, waitlist & pending. Search and filters, metric tiles each user arranges, latest-note column (mine / anyone). Replaces `#/staff/intake-review` and `#/staff/chart-prep`, which redirect here. | — |
| `#/staff/patients/P-0043` | All staff | Patient record with photo. Tabs: Overview (dashboard), Invitation, Advisor interview, Admissions outcome (incl. Waitlist, Pending information), Intake review, Chart prep, Notes / Communication, Scores & check-ins, History. Update status works. | Photo source. |
| `#/staff/patients/P-0043?tab=info` | All staff | Patient information: age, date of birth, sex, language, full address, phone, email, preferred contact, emergency contact, insurance, primary care physician, pharmacy. Age and address also show in the record header. | Which fields come from eCW vs. intake. |
| `#/staff/patients/P-0041?tab=scores` | Nursing / physician | Scores over time: period buttons (1W to All) and custom dates; crash and pain-flare icons; prescription-change overlay; therapy filters; progress badges; history with crash, therapy and prescription columns; Quality of Life questionnaire every 3 months. | Source of prescription changes. |
| `#/staff/alerts` | Nursing | Names; outcome Resolved or Pending with the pending action; escalate confirmation; dictation on the note; AI Agent documents in eCW by default. | Pending-action list. |
| `#/staff/registry/P-0031?tab=transition` | Karina | New statuses, start and end date, updated agreement sent for e-signature, agreement status card. | E-signature provider; agreement text. |
| `#/staff/payments` | Karina | Order-style list: patient, plan, charge, period, amount, date, payment status, membership, last processed, next action. Filters, custom dates, saved views, details with retry and receipt. Family plans tab. | Family pricing. |
| `#/staff/payments/reconciliation` | Karina | Charged vs paid out vs bank, by payout and month; items to check; export. | Bank feed source. |
| `#/staff/calendar` | Karina / nursing | Time on the left, treatments on top; time steps; day, week, month, year; read eCW again. | — |
| `#/staff/calendar/new` | Front desk / nursing | Staff booking: patient, treatment, length with price, date, time, room; checked against eCW. | Prices. |
| `#/patient/messages`, `#/patient/assistant` | Patient | Chat and email with the clinic; AI assistant for program questions. | Who answers; assistant scope. |

## Changed Nov 18, 2026 (from the clinic's two sheets)

| Route | Role | Purpose | Open questions |
|---|---|---|---|
| `#/staff/inquiries` | Advisor / Marie | People who are not patients. One count per inquiry status for the chosen period (presets or custom dates); opens on All; owner column with **Take it**. | — |
| `#/staff/inquiries/INQ-2210` | Advisor / Marie | The inquiry page, clearly marked “not a patient”: contact, insurance, how they heard, health, commitment, internal assessment and admission review; status in order; when Accepted, the three tasks and **Add to patient list**. | Level and priority definitions. |
| `#/staff/inquiries/new` | Advisor / Marie | Record a phone or walk-in inquiry. Saves an inquiry, not a patient. | — |
| `#/staff/patients/new?inquiry=…` | Advisor | Add an accepted inquiry to the patient list and send the invitation; packages are a multi-select, plus extra single documents. | — |
| `#/staff/patients` | All staff | Only accepted people. Views: all, documentation, chart prep, eCW exceptions. Owner and “take ownership” on the record. | — |
| `#/staff/patients/P-0041?tab=scores` | Nursing / physician | Tab **Data**: energy, pain, sleep, digestion; flares and crashes from patient reports with the definitions on hand; medications and supplements with reported adherence. | Source of the medication list. |
| `#/staff/patients/P-0043?tab=story` | All staff | Health story: every questionnaire answer by form and section. | — |
| `#/staff/admin/packages` | Admin | Define packages of questionnaires, consents and document requests, and when to use each. | Who may edit. |
| `#/staff/admin/users` | Admin only | People, their role and what they see; permission matrix per role. | Final matrix. |
| `#/patient/crash` | Patient | Choose Flare or Crash (clinic definitions), then how much it affects daily activities. | — |
| `#/patient/medications` | Patient | What the doctor ordered, date started, and “I took it / I skipped it” for today. | — |

“Month 0” is shown as **A&P** on every screen.

## Shared patterns

- **Queues** share one table pattern: severity stripe + status pill (text, never color alone), who/when/why on every row.
- **Who · when · why** appears on every list and detail (actor, timestamp, reason code) because the real system is fully audited.
- **Version tags** on anything clinical: “Questionnaire v3 · published by Dr. D. on Sep 15, 2026”.
- **Monitoring notice** (“not continuously monitored, not a substitute for 911”) on the patient home, the survey and the crash-report screens.

## Brand

Helixona's live site was not reachable from the build environment, so the palette follows CLAUDE.md §6: deep teal accent (`#0F6E6A`), warm neutral grays, Source Sans 3 for UI and Fraunces for headings. All colors are tokens in `src/index.css` (`@theme`) and can be swapped in one place when the official palette is supplied. The wordmark/helix mark is a placeholder.

## Interview scheduling (Nov 19, 2026)

| Route | Purpose | Open questions |
|---|---|---|
| `/staff/interviews` | Advisor's interview calendar: Google Calendar connection, weekly windows, interview length, scheduled interviews, what people can choose | One calendar per advisor or shared |
| `/public/interview/:id` | Person picks or changes the interview time from the link the advisor sent | Booking and change limits; phone or video |

## Added Nov 23, 2026

| Route | Purpose | Open questions |
|---|---|---|
| `/patient/plan` | Plan of Care: current plan in full and what changed in each version | Where the plan is written today |
| `/patient/sharing` | Share with someone who helps me: person, what they may see, signed authorization | Authorization wording (attorney) |
| `/patient/settings` | Settings: membership, payments, sharing, and notification channels incl. app notifications | |
| `/staff/tasks` | Tasks & reminders, grouped by person; created from inquiry notes or added here | Whether tasks also come from patient notes |
| `/patient/cycle` | My cycle: start, stop and heaviness of each period; shown to staff on the Data tab | Who is asked; per day or per period |
| `/patient/assistant` | Soli, the AI companion: what is open today, check-in as a conversation, actions with undo, links to every screen; first-visit choice between Soli and the regular app is on `/patient/home` | AI service, voice and wording |
| `/patient/tracking` | Health tracking: vitals & measurements, activity & travel, outside treatments; form or voice note | Which readings alert the care team |
| `/patient/devices` | Devices & watch: connect a tracker, choose what it shares, Helixona on the watch | Which connections are possible |
| `/patient/records` | Records from other providers: upload at any time | Where they land in eCW |
| `/patient/data` | My data: the patient's own check-in trends and history, download | |
| `/patient/summary` | Health summary: one page, save as PDF or print | What it may include |
