import { useMemo, useState } from 'react';
import { ArrowUpRight, CheckCircle2, Loader2, Play, XCircle } from 'lucide-react';
import { verifyEligibilityDeterministic } from '../lib/engine/index';
import { TEST_CASE_FIXTURES } from '../lib/fixtures/testCases';
import { ContextWarRequestSchema, validateStrictResponse } from '../lib/validation/schemas';
import type { Decision, TestCaseFixture } from '../types/contextWar';

interface TestRunEntry {
  fixture: TestCaseFixture;
  passed: boolean;
  actualDecision: Decision | 'validation_error';
  actualEvidence: string[];
  error?: string;
  durationMs: number;
}

interface TestingDashboardProps {
  onOpenInPlayground: (fixtureId: string) => void;
}

export function TestingDashboard({ onOpenInPlayground }: TestingDashboardProps) {
  const [results, setResults] = useState<TestRunEntry[] | null>(null);
  const [running, setRunning] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'all' | 'pass' | 'fail'>('all');

  const runAllTests = async () => {
    setRunning(true);
    // Allow paint for loading state
    await new Promise((r) => setTimeout(r, 80));

    const entries: TestRunEntry[] = TEST_CASE_FIXTURES.map((fixture) => {
      const t0 = performance.now();

      if (fixture.expectValidationError) {
        const parsed = ContextWarRequestSchema.safeParse(fixture.request);
        const passed = !parsed.success;
        return {
          fixture,
          passed,
          actualDecision: 'validation_error',
          actualEvidence: [],
          error: parsed.success
            ? 'Expected validation rejection for duplicate IDs.'
            : parsed.error.issues[0]?.message,
          durationMs: Math.max(0.1, Number((performance.now() - t0).toFixed(2))),
        };
      }

      try {
        const outcome = verifyEligibilityDeterministic(fixture.request);
        const validIds = new Set(fixture.request.documents.map((d) => d.id));
        const schemaCheck = validateStrictResponse(
          outcome.response,
          validIds,
          fixture.request.case_id
        );

        const decisionOk = outcome.response.decision === fixture.expectedDecision;
        const evidenceOk =
          JSON.stringify(outcome.response.evidence) ===
          JSON.stringify(fixture.expectedEvidence);
        const passed = schemaCheck.valid && decisionOk && evidenceOk;

        return {
          fixture,
          passed,
          actualDecision: outcome.response.decision,
          actualEvidence: outcome.response.evidence,
          error: !schemaCheck.valid ? schemaCheck.errors.join(' · ') : undefined,
          durationMs: outcome.trace.processingMs,
        };
      } catch (err) {
        return {
          fixture,
          passed: false,
          actualDecision: 'validation_error',
          actualEvidence: [],
          error: err instanceof Error ? err.message : 'Execution error',
          durationMs: Math.max(0.1, Number((performance.now() - t0).toFixed(2))),
        };
      }
    });

    setResults(entries);
    setRunning(false);
  };

  const summary = useMemo(() => {
    if (!results) return null;
    const total = results.length;
    const passed = results.filter((r) => r.passed).length;
    const failed = total - passed;
    const accuracy = total > 0 ? (passed / total) * 100 : 0;
    const totalMs = results.reduce((acc, r) => acc + r.durationMs, 0);
    return { total, passed, failed, accuracy, totalMs };
  }, [results]);

  const visibleRows = useMemo(() => {
    if (!results) return [];
    if (statusFilter === 'pass') return results.filter((r) => r.passed);
    if (statusFilter === 'fail') return results.filter((r) => !r.passed);
    return results;
  }, [results, statusFilter]);

  return (
    <div className="max-w-6xl mx-auto px-6 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-violet-700 mb-1.5">Automated Test Suite</p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            {TEST_CASE_FIXTURES.length} Benchmark Scenarios
          </h1>
          <p className="text-sm text-slate-600 mt-1.5">
            Executes the real deterministic engine against every required edge case including Nexa canonical, conflicts, prompt injection, and the 30-document packet.
          </p>
        </div>

        <button
          type="button"
          disabled={running}
          onClick={() => void runAllTests()}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white brand-gradient-bg rounded-lg hover:opacity-92 transition-opacity disabled:opacity-60 cursor-pointer whitespace-nowrap shadow-sm"
        >
          {running ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
          {running ? 'Running Suite...' : results ? 'Re-Run All Tests' : `Run All ${TEST_CASE_FIXTURES.length} Tests`}
        </button>
      </div>

      {/* Live Accuracy Summary */}
      {summary ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white rounded-xl border border-stone-200 p-5">
            <p className="text-xs text-slate-500">Accuracy</p>
            <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums mt-1">
              {summary.accuracy.toFixed(1)}%
            </p>
          </div>
          <div className="bg-white rounded-xl border border-stone-200 p-5">
            <p className="text-xs text-slate-500">Passed</p>
            <p className="font-mono text-2xl font-bold text-emerald-700 tabular-nums mt-1">
              {summary.passed} / {summary.total}
            </p>
          </div>
          <div className="bg-white rounded-xl border border-stone-200 p-5">
            <p className="text-xs text-slate-500">Failed</p>
            <p className={`font-mono text-2xl font-bold tabular-nums mt-1 ${summary.failed > 0 ? 'text-red-700' : 'text-slate-900'}`}>
              {summary.failed}
            </p>
          </div>
          <div className="bg-white rounded-xl border border-stone-200 p-5">
            <p className="text-xs text-slate-500">Total Runtime</p>
            <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums mt-1">
              {summary.totalMs.toFixed(1)} ms
            </p>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-stone-200 p-10 text-center">
          <p className="text-sm font-semibold text-slate-900">Ready to execute benchmark suite</p>
          <p className="text-xs text-slate-500 mt-1.5 max-w-md mx-auto">
            Results are computed live right here—no pre-filled pass badges. Click Run All {TEST_CASE_FIXTURES.length} Tests to inspect every decision and evidence diff.
          </p>
        </div>
      )}

      {/* Results Table */}
      <div className="bg-white rounded-2xl border border-stone-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-stone-200/80 flex flex-wrap items-center justify-between gap-4">
          <h2 className="text-sm font-semibold text-slate-900">
            {results ? 'Execution Results' : 'Predefined Test Cases'}
          </h2>
          {results && (
            <div className="flex items-center gap-1 p-1 bg-stone-100 rounded-lg">
              {(['all', 'pass', 'fail'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setStatusFilter(tab)}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer capitalize ${
                    statusFilter === tab
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-stone-50/80 text-slate-500 border-b border-stone-100">
              <tr>
                <th className="py-3 px-5 font-medium">Case</th>
                <th className="py-3 px-4 font-medium">Category</th>
                <th className="py-3 px-4 font-medium">Expected</th>
                <th className="py-3 px-4 font-medium">Actual</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-5 font-medium text-right">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {(results ? visibleRows : TEST_CASE_FIXTURES.map((fixture) => ({
                fixture,
                passed: false,
                actualDecision: null as unknown as Decision,
                actualEvidence: [] as string[],
                durationMs: 0,
              }))).map((row) => {
                const { fixture } = row;
                const hasRun = results !== null;
                return (
                  <tr key={fixture.id} className="hover:bg-stone-50/60 align-top">
                    <td className="py-3.5 px-5 min-w-[240px]">
                      <div className="font-semibold text-slate-900">
                        <span className="font-mono text-slate-500 mr-2">{fixture.id}</span>
                        {fixture.title}
                      </div>
                      <p className="text-slate-500 mt-1 leading-relaxed">{fixture.description}</p>
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">
                      {fixture.category}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-slate-700 whitespace-nowrap">
                      <div>
                        {fixture.expectValidationError
                          ? '400_validation_error'
                          : fixture.expectedDecision}
                      </div>
                      {!fixture.expectValidationError && (
                        <div className="text-slate-400 mt-0.5">
                          [{fixture.expectedEvidence.join(', ')}]
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-slate-700 whitespace-nowrap">
                      {!hasRun ? (
                        <span className="text-slate-300">—</span>
                      ) : (
                        <>
                          <div>{row.actualDecision}</div>
                          {!fixture.expectValidationError && (
                            <div className="text-slate-400 mt-0.5">
                              [{row.actualEvidence.join(', ')}]
                            </div>
                          )}
                        </>
                      )}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {!hasRun ? (
                        <span className="text-slate-400">Not run</span>
                      ) : row.passed ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Pass
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-semibold text-red-700">
                          <XCircle className="w-3.5 h-3.5" />
                          Fail
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onOpenInPlayground(fixture.id)}
                        className="inline-flex items-center gap-1 text-blue-700 hover:text-blue-800 font-semibold cursor-pointer"
                      >
                        Open
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
