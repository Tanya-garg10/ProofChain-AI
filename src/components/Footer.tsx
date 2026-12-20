import type { AppView } from './Navbar';

interface FooterProps {
  onNavigate: (view: AppView) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  return (
    <footer className="border-t border-stone-200/80 bg-[#faf9f7] mt-20">
      <div className="max-w-6xl mx-auto px-6 py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div>
          <p className="font-semibold text-slate-900 text-sm">ProofChain AI</p>
          <p className="text-xs text-slate-500 mt-1">
            Every Decision Needs Proof. Every Proof Needs a Source. · Klymb Vibe Code Hackathon · Context War
          </p>
        </div>
        <div className="flex items-center gap-6 text-xs font-medium text-slate-600">
          <button
            type="button"
            onClick={() => onNavigate('landing')}
            className="hover:text-slate-900 transition-colors cursor-pointer whitespace-nowrap"
          >
            Overview
          </button>
          <button
            type="button"
            onClick={() => onNavigate('playground')}
            className="hover:text-slate-900 transition-colors cursor-pointer whitespace-nowrap"
          >
            Playground
          </button>
          <button
            type="button"
            onClick={() => onNavigate('tests')}
            className="hover:text-slate-900 transition-colors cursor-pointer whitespace-nowrap"
          >
            Test Suite
          </button>
          <span className="font-mono text-slate-400 whitespace-nowrap">POST /api/context-war</span>
        </div>
      </div>
    </footer>
  );
}
