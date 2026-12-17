import { givenName } from '../../shell/roles'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getPathway } from '../../../mock/questionnaire'
import { KeyRound, Link2, ShieldCheck } from 'lucide-react'
import { PhoneFrame, Wordmark } from '../../../components/PhoneFrame'
import { Pill } from '../../../components/ui'
import { notify } from '../../../mock/store'

export default function InvitationLanding() {
  const nav = useNavigate()
  const [step, setStep] = useState<'landing' | 'verify-link' | 'verify-code' | 'verified'>('landing')
  const [code, setCode] = useState(['', '', '', '', '', ''])

  return (
    <PhoneFrame>
      <div className="flex flex-1 flex-col">
        <div className={`bg-teal-800 px-6 text-center text-white ${step === 'landing' ? 'pt-[max(3.75rem,env(safe-area-inset-top))] pb-10' : 'pt-[max(3.75rem,env(safe-area-inset-top))] pb-10'}`}>
          <div className="flex justify-center"><Wordmark light size="md" /></div>
          {step === 'landing' && <>
            <h1 className="mt-6 font-display text-[30px] leading-[1.1] font-semibold">You've been invited by Helixona</h1>
            <p className="mx-auto mt-3 max-w-[20rem] text-teal-100 text-[15px] leading-relaxed">Ana, your patient advisor, has set up your private intake for {getPathway() === 'chronic' ? 'the Complex Chronic Program. Allow 45–90 minutes; you' : 'Health Optimization. You'} can stop and come back anytime.</p>
          </>}
        </div>

        <div className="-mt-5 flex flex-1 flex-col rounded-t-3xl bg-sand-50 px-5 pt-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          {step === 'landing' && (
            <>
              <div className="my-auto">
              <div className="card p-4">
                <div className="eyebrow">Invitation for</div>
                <div className="mt-0.5 flex items-baseline justify-between gap-2"><span className="text-base font-semibold text-sand-900">Marisol A.</span><span className="text-xs text-sand-500">Expires Oct 10, 2026</span></div>
                <div className="mt-2.5 flex flex-wrap gap-1.5"><Pill tone="teal">Intake questionnaire</Pill><Pill tone="teal">10 documents to sign</Pill></div>
              </div>
              <p className="mt-7 text-center text-[15px] font-medium text-sand-700">First, let's confirm it's you. Choose one:</p>
              <div className="mt-3 space-y-3">
                <button onClick={() => setStep('verify-link')} className="card flex w-full items-center gap-4 p-4 text-left hover:border-teal-300">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700"><Link2 size={20} /></span>
                  <span className="flex-1"><span className="block font-semibold text-sand-900">Send me a secure link</span><span className="block text-sm text-sand-500">Emailed to m•••••@example.com</span></span>
                </button>
                <button onClick={() => setStep('verify-code')} className="card flex w-full items-center gap-4 p-4 text-left hover:border-teal-300">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700"><KeyRound size={20} /></span>
                  <span className="flex-1"><span className="block font-semibold text-sand-900">Text me a 6-digit code</span><span className="block text-sm text-sand-500">To the phone ending in •0142</span></span>
                </button>
              </div>
              </div>
              <div className="pt-4 text-center text-xs leading-relaxed text-sand-500">
                <p>Your answers are encrypted and only visible to your Helixona care team.</p>
              </div>
            </>
          )}

          {step === 'verify-link' && (
            <div className="my-auto text-center">
              <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-teal-50 text-teal-700"><Link2 size={28} /></span>
              <h2 className="mt-4 text-xl font-semibold text-sand-900">Check your email</h2>
              <p className="mt-2 text-sand-600">We sent a secure link to <strong>m•••••@example.com</strong>. Tap it on this phone to continue. The link works once and expires in 30 minutes.</p>
              <button onClick={() => setStep('verified')} className="btn-primary btn-lg mt-8 w-full">I tapped the link (demo)</button>
              <button onClick={() => setStep('landing')} className="btn-ghost mt-2 w-full">Use a code instead</button>
            </div>
          )}

          {step === 'verify-code' && (
            <div className="my-auto text-center">
              <h2 className="text-xl font-semibold text-sand-900">Enter the code we texted you</h2>
              <p className="mt-1 text-sand-600 text-sm">Sent to the phone ending in •0142.</p>
              <div className="mt-6 flex justify-between gap-2">
                {code.map((c, i) => (
                  <input key={i} inputMode="numeric" maxLength={1} value={c}
                    onChange={(e) => { const n = [...code]; n[i] = e.target.value.replace(/\D/g, ''); setCode(n); const next = e.target.nextElementSibling as HTMLInputElement | null; if (e.target.value && next) next.focus() }}
                    className="h-14 w-12 rounded-xl border border-sand-300 bg-white text-center text-2xl font-semibold focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-400" />
                ))}
              </div>
              <button onClick={() => setStep('verified')} className="btn-primary btn-lg mt-8 w-full">Continue</button>
              <button className="btn-ghost mt-2 w-full" onClick={() => notify('A new code was sent by text')}>Resend code</button>
            </div>
          )}

          {step === 'verified' && (
            <div className="flex flex-1 flex-col text-center">
              <div className="my-auto">
              <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-ok-100 text-ok-700"><ShieldCheck size={24} /></span>
              <h2 className="mt-2.5 text-xl font-semibold text-sand-900">Welcome{givenName() && `, ${givenName()}`}</h2>
              <p className="mt-1 text-[15px] text-sand-600">You're verified. Here's what we'll do together:</p>
              <ol className="mt-6 space-y-3 text-left">
                {[['Health questionnaire', getPathway() === 'chronic' ? 'Allow 45–90 minutes · save and return anytime' : 'Save and return anytime'], ['Upload documents', 'Insurance card, ID, medication list, recent labs'], ['Review and sign 10 consents', 'Takes about 15 minutes']].map(([t, d], i) => (
                  <li key={t} className="card flex items-center gap-3 p-4">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-teal-600 text-sm font-bold text-white">{i + 1}</span>
                    <span><span className="block font-semibold text-sand-900">{t}</span><span className="block text-sm text-sand-500">{d}</span></span>
                  </li>
                ))}
              </ol>
              </div>
              <div className="h-5 shrink-0" />
              <button onClick={() => { try { sessionStorage.removeItem('hlx-story-intro') } catch { /* ignore */ } nav('/patient/intake') }} className="btn-primary btn-lg mt-auto w-full">Start the questionnaire</button>
            </div>
          )}
        </div>
      </div>
    </PhoneFrame>
  )
}
