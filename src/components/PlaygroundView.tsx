import { useEffect, useState } from 'react';
import { AlertCircle, Cpu, Loader2, Play, RotateCcw } from 'lucide-react';
import { SAMPLE_PLAYGROUND_CASES, TEST_CASE_FIXTURES } from '../lib/fixtures/testCases';
import type { DetailedVerificationResult, TestCaseFixture } from '../types/contextWar';
import { DecisionResultCard } from './DecisionResultCard';
import { EvidenceExplorer } from './EvidenceExplorer';

interface PlaygroundViewProps {
  initialFixtureId?: string | null;
  result: DetailedVerificationResult | null;
  onResult: (res: DetailedVerificationResult | null) => void;
  focusExplorerSignal?: number;
}

export function PlaygroundView({
  initialFixtureId,
  result,
  onResult,
  focusExplorerSignal,
}: PlaygroundViewProps) {
  const defaultCase =
    TEST_CASE_FIXTURES.find((c) => c.id === initialFixtureId) ?? TEST_CASE_FIXTURES[0];

  const [caseId, setCaseId] = useState(defaultCase.request.case_id);
  const [question, setQuestion] = useState(defaultCase.request.question);
  const [docsJson, setDocsJson] = useState(
    JSON.stringify(defaultCase.request.documents, null, 2)
  );
  const [useGemini, setUseGemini] = useState(false);
  const [geminiAvailable, setGeminiAvailable] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then((data: { geminiConfigured?: boolean }) => {
        setGeminiAvailable(Boolean(data.geminiConfigured));
      })
      .catch(() => setGeminiAvailable(false));
  }, []);

  useEffect(() => {
    if (initialFixtureId) {
      const target = TEST_CASE_FIXTURES.find((c) => c.id === initialFixtureId);
      if (target) {
        loadFixture(target, true);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFixtureId]);

  useEffect(() => {
    if (focusExplorerSignal && focusExplorerSignal > 0 && result) {
      const el = document.getElementById('evidence-explorer');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [focusExplorerSignal, result]);

  const runVerification = async (overridePayload?: {
    case_id: string;
    question: string;
    documents: unknown;
  }) => {
    setError(null);
    let parsedDocs: unknown;

    if (overridePayload) {
      parsedDocs = overridePayload.documents;
    } else {
      try {
        parsedDocs = JSON.parse(docsJson);
      } catch (e) {
        setError(
          `Invalid JSON in Documents Editor: ${e instanceof Error ? e.message : 'parse error'}`
        );
        return;
      }
    }

    setLoading(true);
    try {
      const payload = {
        case_id: (overridePayload ? overridePayload.case_id : caseId).trim(),
        question: (overridePayload ? overridePayload.question : question).trim(),
        documents: parsedDocs,
        use_gemini: useGemini && geminiAvailable,
      };

      const res = await fetch('/api/context-war/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        const detailText = Array.isArray(data.details)
          ? data.details.map((d: { path: string; message: string }) => `${d.path}: ${d.message}`).join(' · ')
          : data.error || 'Verification request failed.';
        setError(detailText);
        onResult(null);
        return;
      }

      onResult(data as DetailedVerificationResult);
    } catch (e) {
      setError(
        `Network error calling /api/context-war/analyze: ${
          e instanceof Error ? e.message : 'unknown error'
        }`
      );
    } finally {
      setLoading(false);
    }
  };

  const loadFixture = (fixture: TestCaseFixture, autoRun = false) => {
    setCaseId(fixture.request.case_id);
    setQuestion(fixture.request.question);
    setDocsJson(JSON.stringify(fixture.request.documents, null, 2));
    setError(null);
    if (autoRun) {
      void runVerification({
        case_id: fixture.request.case_id,
        question: fixture.request.question,
        documents: fixture.request.documents,
      });
    } else {
      onResult(null);
    }
  };

  const handleReset = () => {
    const base = TEST_CASE_FIXTURES[0];
    setCaseId(base.request.case_id);
    setQuestion(base.request.question);
    setDocsJson(JSON.stringify(base.request.documents, null, 2));
    setError(null);
    onResult(null);
  };

  let docCount = 0;
  try {
    const parsed = JSON.parse(docsJson);
    if (Array.isArray(parsed)) docCount = parsed.length;
  } catch {
    docCount = 0;
  }

  return (
    <div className="max-w-6xl mx-auto px-6 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-blue-700 mb-1.5">Verification Playground</p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Test any campus eligibility packet
          </h1>
          <p className="text-sm text-slate-600 mt-1.5">
            Paste up to 30+ documents as JSON, run the live server-side engine, and inspect every selected and ignored source.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-stone-300 rounded-lg hover:bg-stone-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => void runVerification()}
            className="inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold text-white brand-gradient-bg rounded-lg hover:opacity-92 transition-opacity disabled:opacity-60 cursor-pointer whitespace-nowrap shadow-sm"
          >
            {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
            {loading ? 'Verifying...' : 'Run Verification'}
          </button>
        </div>
      </div>

      {/* Sample Case Quick Selector */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-slate-500 mr-1">Load sample:</span>
        {SAMPLE_PLAYGROUND_CASES.map((sc) => (
          <button
            key={sc.id}
            type="button"
            onClick={() => loadFixture(sc, false)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
              caseId === sc.request.case_id
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-stone-200 hover:border-stone-300 hover:bg-stone-50'
            }`}
          >
            {sc.id} · {sc.title.split('(')[0].trim()}
          </button>
        ))}
      </div>

      {/* Input Workbench */}
      <div className="bg-white rounded-2xl border border-stone-200 p-6 space-y-5 shadow-[0_8px_28px_-22px_rgba(15,23,42,0.18)]">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
          <div className="md:col-span-3">
            <label htmlFor="cw-case-id" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Case ID
            </label>
            <input
              id="cw-case-id"
              type="text"
              value={caseId}
              onChange={(e) => setCaseId(e.target.value)}
              placeholder="CW-001"
              className="w-full px-3.5 py-2.5 text-sm font-mono bg-stone-50 border border-stone-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
            />
          </div>

          <div className="md:col-span-9">
            <label htmlFor="cw-question" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Verification Question
            </label>
            <input
              id="cw-question"
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Does Asha qualify for the Nexa drive?"
              className="w-full px-3.5 py-2.5 text-sm bg-stone-50 border border-stone-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
            />
          </div>
        </div>

        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
            <label htmlFor="cw-docs-json" className="text-xs font-semibold text-slate-700">
              Documents JSON Array ({docCount} {docCount === 1 ? 'document' : 'documents'})
            </label>
            <div className="flex items-center gap-4">
              {geminiAvailable && (
                <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={useGemini}
                    onChange={(e) => setUseGemini(e.target.checked)}
                    className="rounded border-stone-300 text-blue-600 focus:ring-blue-600"
                  />
                  <Cpu className="w-3.5 h-3.5 text-violet-600" />
                  Optional Gemini cross-check
                </label>
              )}
              <button
                type="button"
                onClick={() => {
                  try {
                    const p = JSON.parse(docsJson);
                    setDocsJson(JSON.stringify(p, null, 2));
                    setError(null);
                  } catch {
                    setError('Cannot format: JSON is currently invalid.');
                  }
                }}
                className="text-xs font-medium text-blue-700 hover:text-blue-800 cursor-pointer"
              >
                Format JSON
              </button>
            </div>
          </div>
          <textarea
            id="cw-docs-json"
            value={docsJson}
            onChange={(e) => setDocsJson(e.target.value)}
            rows={13}
            spellCheck={false}
            className="w-full p-4 text-xs font-mono leading-relaxed bg-slate-950 text-slate-100 rounded-xl border border-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-y"
          />
        </div>

        {error && (
          <div className="rounded-lg bg-red-50 border border-red-200 p-4 flex items-start gap-2.5 text-xs text-red-800">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
            <div>
              <p className="font-semibold">Validation or Request Error</p>
              <p className="mt-0.5">{error}</p>
            </div>
          </div>
        )}
      </div>

      {/* Results + Evidence Explorer */}
      {loading && (
        <div className="bg-white rounded-2xl border border-stone-200 p-10 text-center">
          <Loader2 className="w-6 h-6 animate-spin text-blue-600 mx-auto mb-3" />
          <p className="text-sm font-medium text-slate-700">Running verification engine...</p>
        </div>
      )}

      {!loading && result && (
        <div className="space-y-8">
          <DecisionResultCard result={result} />
          <EvidenceExplorer documents={result.trace.classifiedDocuments} />
        </div>
      )}

      {!loading && !result && !error && (
        <div className="bg-white rounded-2xl border border-stone-200 p-10 text-center">
          <p className="text-sm font-semibold text-slate-800">Ready to verify</p>
          <p className="text-xs text-slate-500 mt-1.5 max-w-md mx-auto">
            Click Run Verification above to evaluate the current case through POST /api/context-war/analyze and inspect the minimal proof set.
          </p>
        </div>
      )}
    </div>
  );
}
