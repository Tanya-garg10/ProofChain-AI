import { useMemo, useState } from 'react';
import { CheckCircle2, Search, ShieldAlert } from 'lucide-react';
import type { ClassifiedDocument } from '../types/contextWar';

interface EvidenceExplorerProps {
  documents: ClassifiedDocument[];
}

type DocFilter = 'all' | 'selected' | 'ignored' | 'policy' | 'record' | 'risk';

const FILTER_OPTIONS: Array<{ id: DocFilter; label: string }> = [
  { id: 'all', label: 'All Docs' },
  { id: 'selected', label: 'Selected' },
  { id: 'ignored', label: 'Ignored' },
  { id: 'policy', label: 'Policies' },
  { id: 'record', label: 'Student Records' },
  { id: 'risk', label: 'Drafts & Untrusted' },
];

const CATEGORY_LABELS: Record<string, string> = {
  policy_final: 'Final Policy',
  policy_correction: 'Policy Correction',
  policy_draft: 'Draft Policy',
  policy_superseded: 'Superseded Policy',
  policy_unverified: 'Unverified Policy',
  record_official: 'Official Record',
  record_correction: 'Official Correction',
  record_superseded: 'Superseded Record',
  claim_unverified: 'Unverified Claim',
  prompt_injection: 'Prompt Injection',
  irrelevant: 'Irrelevant Noise',
};

export function EvidenceExplorer({ documents }: EvidenceExplorerProps) {
  const [filter, setFilter] = useState<DocFilter>('all');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return documents.filter((doc) => {
      if (filter === 'selected' && !doc.selected) return false;
      if (filter === 'ignored' && doc.selected) return false;
      if (filter === 'policy' && !doc.isPolicy) return false;
      if (filter === 'record' && !doc.isStudentRecord) return false;
      if (
        filter === 'risk' &&
        doc.authorityLevel === 'authoritative' &&
        !doc.hasPromptInjection
      ) {
        return false;
      }

      if (!q) return true;
      return (
        doc.id.toLowerCase().includes(q) ||
        doc.text.toLowerCase().includes(q) ||
        doc.reason.toLowerCase().includes(q) ||
        (CATEGORY_LABELS[doc.category] ?? doc.category).toLowerCase().includes(q)
      );
    });
  }, [documents, filter, query]);

  const selectedCount = documents.filter((d) => d.selected).length;
  const ignoredCount = documents.length - selectedCount;

  return (
    <section
      id="evidence-explorer"
      className="bg-white rounded-2xl border border-stone-200 overflow-hidden"
    >
      <div className="p-6 border-b border-stone-200/80">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h3 className="text-lg font-bold tracking-tight text-slate-900">
              Evidence Explorer
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              {documents.length} total documents
              <span aria-hidden="true"> · </span>
              <span className="text-emerald-700 font-medium">{selectedCount} selected</span>
              <span aria-hidden="true"> · </span>
              <span>{ignoredCount} ignored</span>
            </p>
          </div>

          <div className="relative w-full lg:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search doc ID, text, or reason..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-stone-50 border border-stone-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
            />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-1 p-1 bg-stone-100 rounded-lg w-fit">
          {FILTER_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setFilter(opt.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                filter === opt.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="p-10 text-center text-sm text-slate-500">
          No documents match the current filter. Try clearing your search or switching tabs.
        </div>
      ) : (
        <div className="divide-y divide-stone-100">
          {filtered.map((doc) => {
            const label = CATEGORY_LABELS[doc.category] ?? doc.category;
            return (
              <div
                key={doc.id}
                className={`px-6 py-4 transition-colors ${
                  doc.selected ? 'bg-blue-50/45' : 'hover:bg-stone-50/60'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 mb-1.5">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                    <span className="font-mono font-semibold text-slate-900">{doc.id}</span>
                    <span aria-hidden="true" className="text-stone-300">·</span>
                    <span
                      className={`font-medium ${
                        doc.hasPromptInjection
                          ? 'text-red-700'
                          : doc.authorityLevel === 'authoritative'
                            ? 'text-blue-700'
                            : 'text-slate-500'
                      }`}
                    >
                      {label}
                    </span>
                    <span aria-hidden="true" className="text-stone-300">·</span>
                    <span className="text-slate-500 font-mono tabular-nums">
                      Rank {doc.authorityRank}
                    </span>
                    {doc.companyMatch !== 'none' && doc.isPolicy && (
                      <>
                        <span aria-hidden="true" className="text-stone-300">·</span>
                        <span className={doc.companyMatch === 'mismatch' ? 'text-red-600' : 'text-slate-500'}>
                          Company: {doc.companyMatch}
                        </span>
                      </>
                    )}
                    {doc.studentMatch !== 'none' && doc.isStudentRecord && (
                      <>
                        <span aria-hidden="true" className="text-stone-300">·</span>
                        <span className={doc.studentMatch === 'mismatch' ? 'text-red-600' : 'text-slate-500'}>
                          Student: {doc.studentMatch}
                        </span>
                      </>
                    )}
                  </div>

                  <div className="shrink-0 text-xs font-semibold flex items-center gap-1.5">
                    {doc.selected ? (
                      <span className="text-emerald-700 inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Selected Evidence
                      </span>
                    ) : doc.hasPromptInjection ? (
                      <span className="text-red-700 inline-flex items-center gap-1">
                        <ShieldAlert className="w-3.5 h-3.5" />
                        Blocked
                      </span>
                    ) : (
                      <span className="text-slate-400">Ignored</span>
                    )}
                  </div>
                </div>

                <p className="text-sm text-slate-800 leading-relaxed">{doc.text}</p>

                <p
                  className={`text-xs mt-1.5 ${
                    doc.selected
                      ? 'text-emerald-800'
                      : doc.hasPromptInjection
                        ? 'text-red-700'
                        : 'text-slate-500'
                  }`}
                >
                  {doc.reason}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
