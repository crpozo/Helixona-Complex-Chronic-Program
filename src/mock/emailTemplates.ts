/** The advisor's saved emails. She picks one, the app fills in the person's details, she can edit it and send.
 *  "One week before the first appointment" is the clinic's own wording; the others are samples
 *  until the advisor supplies hers. Names of staff are merge fields, so one change updates every email. */
export interface EmailTemplate { id: string; name: string; when: string; sample?: boolean; subject: string; body: string }

export const mergeDefaults: Record<string, string> = {
  'Provider': 'your provider', 'Care coordinator': 'Yazmin', 'Medical assistant': 'Vee', 'Nurse practitioner': 'Mira', 'Functional neurology leader': 'our functional neurology leader',
  'Appointment date': 'Thursday, October 22', 'Appointment time': '9:00 AM', 'Check-in time': '8:45 AM', 'Coordinator time': '10:00 AM',
  'Patient portal link': 'the patient portal link', 'App link': 'https://helixona.repeatmd.app', 'Office phone': '(949) 257-2644',
}

export const emailTemplates: EmailTemplate[] = [
  { id: 'after-screening', name: 'After the phone screening', when: 'Right after the interview', sample: true,
    subject: 'Thank you for speaking with us, {First name}',
    body: `Hello {First name},

Thank you for taking the time to speak with me today. It was a pleasure to learn more about you and what you are hoping to achieve.

Our admission team reviews every inquiry. I will be in touch within 1–2 business days with the next step.

If any questions come up in the meantime, you can reply to this email or call {Office phone}.

Warm regards,
{Advisor}` },
  { id: 'week-before', name: 'One week before the first appointment', when: '7 days before the new patient appointment',
    subject: 'Welcome to Helixona – Your Upcoming New Patient Appointment',
    body: `Hello {First name},

Welcome to Helixona! We are so excited to meet you and look forward to seeing you at your upcoming appointment.

Your New Patient Appointment is scheduled for {Appointment date} at {Appointment time} with {Provider}.

Following your appointment with {Provider}, our Patient Care Coordinator, {Care coordinator}, will meet with you to review your care plan, walk you through the next steps, and answer any questions you may have.

Your First Visit Schedule:
• {Check-in time} – Check-in and vitals with Medical Assistant {Medical assistant}
• {Appointment time} – Appointment with {Provider}
• {Coordinator time} – Meeting with Patient Care Coordinator {Care coordinator}

*A warm reminder: Kindly note that if you arrive more than 10 minutes late for your appointment, we will need to reschedule your appointment. Thank you for your understanding and cooperation!

Meet Your Care Team
At Helixona, you will have a dedicated care team working closely together to support you throughout your journey and ensure you receive attentive, coordinated care.

Your care team will include, but is not limited to:
• Medical Director: {Provider}
• Nurse Practitioner: {Nurse practitioner}
• Functional Neurology Leader: {Functional neurology leader}

Depending on your individual care plan, some follow-up appointments may be scheduled with our Nurse Practitioner, {Nurse practitioner}. Please know that if your ongoing visits are transitioned to {Nurse practitioner}, {Provider} will continue to direct your care, and your entire care team will remain in close communication to ensure continuity and coordination throughout your treatment.

Before Your First Visit – RepeatMD App
To help make your first visit as smooth as possible, we recommend downloading the RepeatMD app before your appointment:
{App link}

There is no need to purchase any services through the app at this time. Your Patient Care Coordinator, {Care coordinator}, will walk you through the app and explain everything after your appointment with the provider.

Submitting Medical Records or Lab Results
If you would like to share any previous medical records or recent lab results before your visit, you are welcome to send them through your Patient Portal: {Patient portal link}

We are truly looking forward to welcoming you to Helixona and being part of your care journey!

If you have any questions before your appointment or need assistance with anything, please don't hesitate to reach out. I am always happy to help.

Warm regards,
{Advisor}` },
  { id: 'documents', name: 'Documents we still need', when: 'When something is missing', sample: true,
    subject: 'A few documents before we continue, {First name}',
    body: `Hello {First name},

To complete your file we still need the following:
• A copy of your insurance card, front and back
• Your insurance plan document

You can reply to this email with the documents attached. If it is easier, call {Office phone} and I will help you.

Warm regards,
{Advisor}` },
]

export function fill(text: string, values: Record<string, string>) {
  return text.replace(/\{([^}]+)\}/g, (_, k: string) => values[k] ?? mergeDefaults[k] ?? `{${k}}`)
}
