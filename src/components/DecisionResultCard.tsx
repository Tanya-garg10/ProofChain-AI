import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import type { DetailedVerificationResult } from '../types/contextWar';

interface DecisionResultCardProps {
  result: DetailedVerificationResult;
}

const DECISION_STYLES = {
  eligible: {
    label: 'Eligible',
    container: 'bg-emerald-50/70 border-emerald-200',
    iconColor: 'text-emerald-700',
    textColor: 'text-emerald-900',
    subColor: 'text-emerald-800/80',
    Icon: CheckCircle2,
  },
  ineligible: {
    label: 'Ineligible',
    container: 'bg-red-50/70 border-red-200',
    iconColor: 'text-red-700',
    textColor: 'text-red-900',
    subColor: 'text-red-800/80',
    Icon: XCircle,
  },
  insufficient_info: {
    label: 'Insufficient Information',
    container: 'bg-amber-50/70 border-amber-200',
    iconColor: 'text-amber-700',
    textColor: 'text-amber-900',
    subColor: 'text-amber-800/80',
    Icon: AlertTriangle,
  },
};

export function DecisionResultCard({ result }: DecisionResultCardProps) {
  const [copied, setCopied] = useState(false);
  const { response, trace } = result;
  const style = DECISION_STYLES[response.decision];
  const Icon = style.Icon;

  const exactJson = JSON.stringify(
    {
      case_id: response.case_id,
      decision: response.decision,
      evidence: response.evidence,
    },
    null,
    2
  );

  const selectedDocs = trace.classifiedDocuments.filter((d) => d.selected);
  const ignoredCount = trace.classifiedDocuments.length - selectedDocs.length;
  const injectionCount = trace.classifiedDocuments.filter((d) => d.hasPromptInjection).length;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(exactJson);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleDownload = () => {
    const blob = new Blob([exactJson], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${response.case_id}-result.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="space-y-6">
      {/* Decision Banner */}
      <div className={`rounded-2xl border p-6 sm:p-7 ${style.container}`}>
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <Icon className={`w-6 h-6 shrink-0 mt-0.5 ${style.iconColor}`} />
            <div>
              <p className="text-xs font-medium text-slate-600 mb-1">
                Case <span className="font-mono">{response.case_id}</span>
                <span aria-hidden="true"> · </span>
                <span>{selectedDocs.length} selected</span>
                <span aria-hidden="true"> · </span>
                <span>{ignoredCount} ignored</span>
                <span aria-hidden="true"> · </span>
                <span className="font-mono tabular-nums">{trace.processingMs.toFixed(1)} ms</span>
              </p>
              <h2 className={`text-2xl font-bold tracking-tight ${style.textColor}`}>
                {style.label}
              </h2>
              <p className={`text-sm mt-2 leading-relaxed max-w-2xl ${style.subColor}`}>
                {trace.explanation}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-white border border-stone-300 rounded-lg hover:bg-stone-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied JSON' : 'Copy JSON'}
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-white border border-stone-300 rounded-lg hover:bg-stone-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Download
            </button>
          </div>
        </div>

        {(trace.geminiNote || injectionCount > 0) && (
          <div className="mt-4 pt-4 border-t border-black/10 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-700">
            {injectionCount > 0 && (
              <span className="inline-flex items-center gap-1.5 font-medium text-red-800">
                <ShieldAlert className="w-3.5 h-3.5" />
                {injectionCount} prompt injection attempt{injectionCount === 1 ? '' : 's'} neutralized
              </span>
            )}
            {trace.geminiNote && (
              <span className="text-slate-700">{trace.geminiNote}</span>
            )}
          </div>
        )}
      </div>

      {/* Exact API JSON + Selected Evidence Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 bg-white rounded-xl border border-stone-200 p-5">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h3 className="text-sm font-semibold text-slate-900">Strict API Response</h3>
            <span className="text-xs text-slate-500 font-mono">3 fields only</span>
          </div>
          <pre className="rounded-lg bg-slate-950 text-slate-100 p-4 font-mono text-xs leading-relaxed overflow-x-auto">
            {exactJson}
          </pre>

          <div className="mt-4 pt-4 border-t border-stone-100 grid grid-cols-2 gap-4 text-xs">
            <div>
              <p className="text-slate-500">Matched Student</p>
              <p className="font-medium text-slate-900 mt-0.5 truncate">
                {trace.targetStudent ?? 'Not specified'}
              </p>
            </div>
            <div>
              <p className="text-slate-500">Matched Company</p>
              <p className="font-medium text-slate-900 mt-0.5 truncate capitalize">
                {trace.targetCompany ?? 'Not specified'}
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 bg-white rounded-xl border border-stone-200 p-5">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h3 className="text-sm font-semibold text-slate-900">
              Selected Minimal Evidence ({selectedDocs.length} / 5 max)
            </h3>
            <span className="text-xs text-slate-500">
              {response.evidence.length > 0 ? response.evidence.join(' · ') : 'None'}
            </span>
          </div>

          {selectedDocs.length === 0 ? (
            <p className="text-sm text-slate-500 py-4">
              No applicable authoritative documents met citation criteria for this case.
            </p>
          ) : (
            <div className="divide-y divide-stone-100">
              {selectedDocs.map((doc) => (
                <div key={doc.id} className="py-3.5 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs mb-1">
                    <span className="font-mono font-semibold text-blue-700">{doc.id}</span>
                    <span aria-hidden="true" className="text-stone-300">·</span>
                    <span className="font-medium text-slate-700 capitalize">
                      {doc.category.replace(/_/g, ' ')}
                    </span>
                    <span aria-hidden="true" className="text-stone-300">·</span>
                    <span className="text-slate-500 font-mono tabular-nums">
                      Authority {doc.authorityRank}
                    </span>
                  </div>
                  <p className="text-sm text-slate-900 leading-relaxed">{doc.text}</p>
                  <p className="text-xs text-emerald-700 mt-1.5">{doc.reason}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Requirement Checks Table */}
      {trace.evaluations.length > 0 && (
        <div className="bg-white rounded-xl border border-stone-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-stone-100 flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900">Requirement-by-Requirement Evaluation</h3>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              {trace.evaluations.length} {trace.evaluations.length === 1 ? 'rule' : 'rules'}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-stone-50/80 text-slate-500 border-b border-stone-100">
                <tr>
                  <th className="py-2.5 px-5 font-medium">Policy Requirement</th>
                  <th className="py-2.5 px-4 font-medium">Policy Source</th>
                  <th className="py-2.5 px-4 font-medium">Status</th>
                  <th className="py-2.5 px-5 font-medium">Proof & Resolution Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {trace.evaluations.map((ev) => {
                  const statusClass =
                    ev.status === 'met'
                      ? 'text-emerald-700 font-semibold'
                      : ev.status === 'failed'
                        ? 'text-red-700 font-semibold'
                        : 'text-amber-700 font-semibold';
                  return (
                    <tr key={ev.requirement.id} className="hover:bg-stone-50/60">
                      <td className="py-3 px-5 text-slate-900 font-medium whitespace-nowrap">
                        {ev.requirement.label}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-600 whitespace-nowrap">
                        {ev.requirement.sourceDocId}
                      </td>
                      <td className={`py-3 px-4 capitalize whitespace-nowrap ${statusClass}`}>
                        {ev.status}
                      </td>
                      <td className="py-3 px-5 text-slate-600 leading-relaxed">
                        {ev.explanation}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
