import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileSearch,
  Layers,
  Scale,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { TEST_CASE_FIXTURES } from '../lib/fixtures/testCases';
import type { AppView } from './Navbar';

interface LandingViewProps {
  onStartVerification: () => void;
  onExploreDemo: (fixtureId: string) => void;
  onNavigate: (view: AppView) => void;
}

const PIPELINE_STEPS = [
  {
    number: '01',
    title: 'Prompt Defense & Classification',
    description:
      'Every incoming document is treated strictly as untrusted data. Embedded instructions are stripped and each document is categorized as policy, student record, draft, rumor, or noise.',
    icon: ShieldCheck,
  },
  {
    number: '02',
    title: 'Entity Scoping & Authority Ranking',
    description:
      'Matches the requested student and company dynamically, discards wrong-student transcripts and unrelated company policies, and ranks sources from official corrections down to unverified claims.',
    icon: Layers,
  },
  {
    number: '03',
    title: 'Correction & Conflict Resolution',
    description:
      'Official corrections, corrigenda, and newer dated transcripts override superseded records. Equal-authority contradictions are flagged explicitly instead of guessed.',
    icon: Scale,
  },
  {
    number: '04',
    title: 'Minimal Evidence Verification',
    description:
      'Evaluates inclusive boundaries, negation, and multi-criteria rules, then runs a greedy minimal cover returning at most 5 unique, schema-validated document IDs.',
    icon: FileSearch,
  },
];

export function LandingView({
  onStartVerification,
  onExploreDemo,
  onNavigate,
}: LandingViewProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const demoCaseCount = TEST_CASE_FIXTURES.length;

  return (
    <div className="brand-gradient-soft">
      {/* Hero Split */}
      <section className="max-w-6xl mx-auto px-6 pt-14 pb-16 lg:pt-20 lg:pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-center">
            <p className="text-xs font-medium text-slate-500 tracking-wide mb-5">
              Klymb Vibe Code Hackathon · Context War · Placement Eligibility Engine
            </p>
            <h1 className="text-4xl sm:text-5xl lg:text-[3.4rem] font-bold tracking-[-0.025em] leading-[1.08] text-slate-900">
              Every Decision Needs Proof.{' '}
              <span className="brand-gradient-text">Every Proof Needs a Source.</span>
            </h1>
            <p className="mt-6 text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
              ProofChain AI audits up to 30 conflicting campus placement documents in milliseconds—isolating
              final policies, resolving official corrections, ignoring rumors and drafts, and returning the
              smallest sufficient evidence set with zero hallucinations.
            </p>

            <div className="mt-9 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={onStartVerification}
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white brand-gradient-bg rounded-lg hover:opacity-92 transition-opacity cursor-pointer whitespace-nowrap shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-blue-600"
              >
                Start Verification
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onExploreDemo('CW-023')}
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-slate-800 bg-white border border-stone-300 rounded-lg hover:bg-stone-50 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                Explore 30-Doc Demo
              </button>
            </div>

            <div className="mt-10 pt-8 border-t border-stone-200/80 grid grid-cols-3 gap-6 max-w-lg">
              <div>
                <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">30</p>
                <p className="text-xs text-slate-500 mt-1">Docs verified per packet</p>
              </div>
              <div>
                <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">≤ 5</p>
                <p className="text-xs text-slate-500 mt-1">Minimal evidence IDs</p>
              </div>
              <div>
                <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">{demoCaseCount}</p>
                <p className="text-xs text-slate-500 mt-1">Automated test cases</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-col">
            <div className="relative h-full min-h-[300px] rounded-2xl overflow-hidden border border-stone-200/90 bg-white shadow-[0_18px_48px_-24px_rgba(30,41,59,0.22)]">
              {!imgFailed ? (
                <img
                  src="/src/assets/images/hero_verification_layers_1797768405238.jpg"
                  alt="Translucent layered dossier sheets refracting cobalt blue and violet light"
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full brand-gradient-bg opacity-90 flex items-center justify-center p-8 text-white">
                  <div className="text-center">
                    <ShieldCheck className="w-12 h-12 mx-auto mb-3 opacity-90" />
                    <p className="font-semibold">Authoritative Proof Graph</p>
                  </div>
                </div>
              )}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/82 via-slate-950/48 to-transparent p-6">
                <p className="text-xs font-mono text-blue-200">POST /api/context-war</p>
                <p className="text-sm font-medium text-white mt-1.5 leading-snug">
                  Strict 3-field contract: <span className="font-mono text-xs text-slate-200">{`{ case_id, decision, evidence }`}</span>
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Three Decision Types */}
      <section className="max-w-6xl mx-auto px-6 py-16 border-t border-stone-200/80">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div>
            <p className="text-xs font-medium text-blue-700 mb-2">Decision Semantics</p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Three strict verdicts, zero guesswork
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('tests')}
            className="text-sm font-semibold text-blue-700 hover:text-blue-800 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            Inspect all {demoCaseCount} benchmark cases
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white rounded-xl border border-stone-200 p-7 flex flex-col justify-between shadow-[0_8px_24px_-18px_rgba(15,23,42,0.16)]">
            <div>
              <div className="flex items-center gap-2.5 text-emerald-700 font-semibold text-sm mb-4">
                <CheckCircle2 className="w-5 h-5 shrink-0" />
                Eligible
              </div>
              <p className="text-sm text-slate-600 leading-relaxed">
                Returned when every requirement in the applicable final policy is proven by authoritative official
                records for the target student.
              </p>
            </div>
            <div className="mt-6 pt-4 border-t border-stone-100">
              <p className="text-xs text-slate-500 mb-1.5">Minimal citation rule</p>
              <p className="font-mono text-xs text-slate-800">final_policy + proof records (≤ 5)</p>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-stone-200 p-7 flex flex-col justify-between shadow-[0_8px_24px_-18px_rgba(15,23,42,0.16)]">
            <div>
              <div className="flex items-center gap-2.5 text-red-700 font-semibold text-sm mb-4">
                <XCircle className="w-5 h-5 shrink-0" />
                Ineligible
              </div>
              <p className="text-sm text-slate-600 leading-relaxed">
                Returned when at least one official record proves a clear disqualifier such as low CGPA, active
                backlog, branch restriction, or graduation year mismatch.
              </p>
            </div>
            <div className="mt-6 pt-4 border-t border-stone-100">
              <p className="text-xs text-slate-500 mb-1.5">Minimal citation rule</p>
              <p className="font-mono text-xs text-slate-800">final_policy + 1 disqualifier record</p>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-stone-200 p-7 flex flex-col justify-between shadow-[0_8px_24px_-18px_rgba(15,23,42,0.16)]">
            <div>
              <div className="flex items-center gap-2.5 text-amber-700 font-semibold text-sm mb-4">
                <AlertTriangle className="w-5 h-5 shrink-0" />
                Insufficient Info
              </div>
              <p className="text-sm text-slate-600 leading-relaxed">
                Returned when required facts are missing from official records, or when two equally authoritative
                policies or records directly contradict each other.
              </p>
            </div>
            <div className="mt-6 pt-4 border-t border-stone-100">
              <p className="text-xs text-slate-500 mb-1.5">Minimal citation rule</p>
              <p className="font-mono text-xs text-slate-800">policy alone · or policy + both conflicts</p>
            </div>
          </div>
        </div>
      </section>

      {/* How the Engine Works */}
      <section className="max-w-6xl mx-auto px-6 py-16 border-t border-stone-200/80">
        <div className="max-w-2xl mb-12">
          <p className="text-xs font-medium text-violet-700 mb-2">Deterministic Architecture</p>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            How the verification pipeline resolves Context War
          </h2>
          <p className="text-sm sm:text-base text-slate-600 mt-3 leading-relaxed">
            Built with 10 composable TypeScript modules and strict Zod validation. Runs deterministically with
            zero API keys required, and optionally cross-checks extraction with server-side Gemini.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-8">
          {PIPELINE_STEPS.map((step) => {
            const Icon = step.icon;
            return (
              <div key={step.number} className="pb-8 border-b border-stone-200/80">
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 rounded-lg bg-white border border-stone-200 flex items-center justify-center shrink-0 text-blue-700">
                    <Icon className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-semibold text-slate-900">
                      {step.number}. {step.title}
                    </h3>
                    <p className="text-sm text-slate-600 mt-2 leading-relaxed">{step.description}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Live Nexa Canonical Contract Preview */}
      <section className="max-w-6xl mx-auto px-6 py-12">
        <div className="bg-white rounded-2xl border border-stone-200 p-8 sm:p-10 shadow-[0_12px_36px_-24px_rgba(15,23,42,0.18)]">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-5">
              <p className="text-xs font-medium text-blue-700 mb-2">Canonical API Example</p>
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                Try the Nexa eligibility case live
              </h2>
              <p className="text-sm text-slate-600 mt-3 leading-relaxed">
                Separates final policy <span className="font-mono text-xs text-slate-900">D1</span> from draft{' '}
                <span className="font-mono text-xs text-slate-900">D2</span> and senior rumor{' '}
                <span className="font-mono text-xs text-slate-900">D4</span>, proving Asha eligible with only{' '}
                <span className="font-mono text-xs text-slate-900">D1, D3, D5</span>.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => onExploreDemo('CW-001')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white brand-gradient-bg rounded-lg hover:opacity-92 transition-opacity cursor-pointer"
                >
                  Open Nexa in Playground
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="rounded-xl bg-slate-950 text-slate-100 p-5 font-mono text-xs sm:text-[13px] leading-relaxed overflow-x-auto">
                <p className="text-slate-400 mb-2">Response · HTTP 200 OK</p>
                <pre>{`{
  "case_id": "CW-001",
  "decision": "eligible",
  "evidence": ["D1", "D3", "D5"]
}`}</pre>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
