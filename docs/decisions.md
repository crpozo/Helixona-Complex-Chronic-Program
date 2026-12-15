# Decision log

| Date | Decision | Supersedes | Why |
|---|---|---|---|
| 2026-10-02 | eCW integration via bot (browser automation), no API | Requirements §10 SCH-03/SCH-10 assumed an API | No eCW API available or contracted |
| 2026-10-02 | App owns availability/bookings for program modalities; eCW receives a mirror | Requirements §10 (eCW as scheduling system of record) | Bot cannot guarantee real-time availability; rooms/devices are not providers |
| 2026-10-06 | Build by module, intake first | Requirements §19 (full sequence) | MVP is large; first demo ~1.5 months |
| 2026-10-06 | Stripe as payment processor | Requirements §11 (processor unspecified) | Client decision |
| 2026-10-07 | Mockups deployed to GitHub Pages via Actions; hash routing so deep links work | — | Client reviews in the browser without hosting setup |
| 2026-10-07 | Brand tokens follow CLAUDE.md §6 (deep teal, warm neutrals, Source Sans 3 + Fraunces) pending the official Helixona palette | — | helixona.com was not reachable from the build environment; tokens live in one place (`src/index.css`) for a quick swap |
| 2026-10-08 | All Priority 1–3 mockups built in one pass (client asked not to wait for Priority 1 review) | CLAUDE.md §4 sequencing for mockups | Client request; the real build still ships by module, intake first |
| 2026-10-22 | Medical Director's questionnaire (New Patient Packet, SF-36, Mold, Metabolic, Lyme, Brain, L2/L3 Health Optimization new + follow-up) implemented exactly as supplied from the spreadsheet; L2/L3 read as the Health Optimization questionnaire per client | Placeholder questions | Content received; generator script keeps wording and order identical to the source |
| 2026-10-22 | Two intake pathways from the website: Complex Chronic (New Patient Packet + SF-36 + Metabolic + Mold) and Health Optimization = L2/L3 (New Patient, then Follow-Up); NP care routes to the front desk | Requirements §3 'self-directed care' | Client clarification |
| 2026-10-22 | Ten patient consents implemented as supplied (.docx → consentContent.ts); the paper signature block is replaced by the app e-signature with representative relationship | Placeholder forms | Content received from the client |
| 2026-10-22 | Production build is committed at the repository root so GitHub Pages serves it in branch mode too; removes the race between the branch build and the Actions deploy | Actions-only deploy | Pages source stayed on "Deploy from a branch" and intermittently published the raw source (blank page) |
| 2026-10-23 | Website inquiry form replaces Typeform: Complex Chronic path asks three qualifying questions and gets a screening call before the questionnaire link; Health Optimization path gets the link automatically | Inquiry list "from Typeform" | Weekly review Oct 20: don't send a 40-minute questionnaire to people who are not candidates |
| 2026-10-23 | Treatment-only "Book a treatment" flow (no enrollment): therapy → time → details + card (Stripe) → per-therapy informed consent → confirmation; EBOO and Erchonia laser need physician clearance; bookings mirror to eCW | — | Weekly review Oct 20; replaces RepeatMD (~6% fees) |
| 2026-10-23 | Daily health check-in with sliders (energy, fatigue, pain, brain fog, sleep) and follow-up on the treatments actually received; crash/flare wording and "How can we support you?" options as dictated by Dr. D. | Post-treatment +1/+3/+7 survey with 0–10 buttons | Weekly review Oct 20 |
| 2026-10-23 | Diet section gains low FODMAP, low histamine, Mediterranean/anti-inflammatory, kidney-friendly (CKD), acid reflux/GERD-friendly and low carb; SF-36 repeated every 6 months with graphical progress | Questionnaire exactly as in the spreadsheet | Requested by Dr. D. in the Oct 20 review (clinical content owner) |
| 2026-10-23 | Patient home: assessment visit is scheduled with the new patient coordinator (Marie) once documents are approved; card on file kept in the profile; Month 0 fee paid at booking or on the day | "Due at scheduling" | Weekly review Oct 20 |
| 2026-11-16 | Staff lists show patient full names; internal IDs are not shown | CLAUDE.md §6 (ID-only lists) and requirements privacy note | Client review: staff do not memorize IDs |
| 2026-11-16 | Intake review and Chart prep are views of one Patients screen, and tabs of the patient record | CLAUDE.md §4 items 10–11 as separate screens | Client review: everything about a patient in one place |
| 2026-11-16 | Alerts end as Resolved or Pending; no separate acknowledge step | Requirements alert lifecycle (acknowledge) | Client review |
| 2026-11-18 | “Month 0” is shown as “A&P” in the interface | Requirements and CLAUDE.md wording (Month 0) | Clinic status sheet |
| 2026-11-18 | Inquiries have their own statuses and page; Accepted adds the person to the patient list | Earlier flow where the advisor created a patient record directly from an inquiry | Clinic inquiry sheet; staff confused inquiries with patients |
| 2026-11-18 | Patients report a Flare or a Crash plus impact on daily activities, instead of a 0–10 severity | Crash report severity scale | Clinic definitions sheet |

## Nov 19, 2026 — Medications and flare reporting briefs

- Source: `docs/source/HCOS_Medication_Module.md` and `docs/source/HCOS_Flare_Reporting.md` (clinic exports dated Nov 17, 2026).
- The daily "I took it / I skipped it" log requested on Nov 18 is replaced by status per item plus a monthly confirmation, as the newer brief asks.
- The flare brief proposes a five-level functional scale; the mockup keeps the clinic sheet's four-level impact question (Nov 18). To reconcile with the Medical Director.
- The safety check lists chest pain and trouble breathing as warning signs that stop the report. They are still not offered as symptoms to document, in line with the Nov 12 rule.
- List + detail configuration screens (modalities, survey templates, alert rules, message templates, booking exceptions, AI Agent exceptions) now show the list at full width with the detail in a side panel.

## Nov 23, 2026 — Patient app and inquiries review

- Slider direction: at the live review the request was "good to the left, bad to the right"; the written brief sent afterwards (Daily Health Check-In v4) says 0 = worst, 10 = best, better to the right, and asked to follow it. The mockup follows the brief.
- The brief keeps Physical Exhaustion provisionally; the review asked to take the fatigue slider out. The mockup shows five sliders and lists the question as open.
- "Dr. D." was replaced by "your provider" on patient screens and "the provider" / "Provider" on staff screens.
- The interview calendar is described as Microsoft Teams (was Google).
- A screenshot shared as an example of the admissions summary contained a real person's details; none of it was copied. The summary uses the same layout with sample data.
- Dec 10, 2026: Soli (AI companion) with a first-visit choice between companion and regular app; health tracking, devices & watch, outside records, My data and a PDF health summary for the patient; two flare symptoms added. The clinic asked for a symptom about being winded without activity although §2 (Nov 12) says the report does not list shortness of breath: added as requested with a follow-up that stops the report and shows Call 911 when breathing is hard now or getting worse; flagged for the Medical Director.
- Dec 15, 2026: two instructions the same day disagree on the pain scale. In the review meeting the owner asked to ask pain last on the usual scale (0 none, 10 worst); the clinic's Soli Daily Check-In Guide, received afterwards, keeps Physical Comfort with higher = better and warns against turning a pain severity round. The guide was followed (it is the newer, written instruction); the question is open for clinical leadership. Most of that meeting was about the billing and appointments dashboard, which is a separate project and is not in this repository.
