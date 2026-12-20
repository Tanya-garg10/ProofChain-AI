import { useState } from 'react';
import { Menu, X } from 'lucide-react';

export type AppView = 'landing' | 'playground' | 'tests';

interface NavbarProps {
  activeView: AppView;
  hasResult: boolean;
  onNavigate: (view: AppView, sectionId?: string) => void;
}

export function Navbar({ activeView, hasResult, onNavigate }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLink = (view: AppView, sectionId?: string) => {
    setMobileOpen(false);
    onNavigate(view, sectionId);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#faf9f7]/92 backdrop-blur-md border-b border-stone-200/80">
      <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => handleLink('landing')}
          className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-md"
        >
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <defs>
              <linearGradient id="pc-mark" x1="0" y1="0" x2="24" y2="24" gradientUnits="userSpaceOnUse">
                <stop stopColor="#1d4ed8" />
                <stop offset="1" stopColor="#7c3aed" />
              </linearGradient>
            </defs>
            <rect width="24" height="24" rx="6" fill="url(#pc-mark)" />
            <path
              d="M7.5 12.2L10.6 15.2L16.5 8.8"
              stroke="white"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          ProofChain AI
        </button>

        {/* Zone 2: Clean single-line text navigation links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
          <button
            type="button"
            onClick={() => handleLink('landing')}
            className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer pb-0.5 ${
              activeView === 'landing'
                ? 'text-slate-900 border-b border-blue-600'
                : 'hover:text-slate-900'
            }`}
          >
            Overview
          </button>
          <button
            type="button"
            onClick={() => handleLink('playground')}
            className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer pb-0.5 ${
              activeView === 'playground'
                ? 'text-slate-900 border-b border-blue-600'
                : 'hover:text-slate-900'
            }`}
          >
            Playground
          </button>
          <button
            type="button"
            onClick={() => handleLink('playground', hasResult ? 'evidence-explorer' : undefined)}
            className="whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 cursor-pointer pb-0.5"
          >
            Evidence
          </button>
          <button
            type="button"
            onClick={() => handleLink('tests')}
            className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer pb-0.5 ${
              activeView === 'tests'
                ? 'text-slate-900 border-b border-blue-600'
                : 'hover:text-slate-900'
            }`}
          >
            Test Suite
          </button>
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => handleLink('playground')}
            className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-xs font-semibold text-white brand-gradient-bg rounded-lg hover:opacity-92 transition-opacity whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-blue-600"
          >
            Start Verification
          </button>
          <button
            type="button"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-stone-200 text-slate-700 hover:bg-stone-100 cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-stone-200 bg-white px-6 py-4 space-y-2">
          <button
            type="button"
            onClick={() => handleLink('landing')}
            className="block w-full text-left py-2.5 text-sm font-medium text-slate-800 hover:text-blue-700"
          >
            Overview
          </button>
          <button
            type="button"
            onClick={() => handleLink('playground')}
            className="block w-full text-left py-2.5 text-sm font-medium text-slate-800 hover:text-blue-700"
          >
            Playground
          </button>
          <button
            type="button"
            onClick={() => handleLink('playground', hasResult ? 'evidence-explorer' : undefined)}
            className="block w-full text-left py-2.5 text-sm font-medium text-slate-800 hover:text-blue-700"
          >
            Evidence Explorer
          </button>
          <button
            type="button"
            onClick={() => handleLink('tests')}
            className="block w-full text-left py-2.5 text-sm font-medium text-slate-800 hover:text-blue-700"
          >
            Test Suite
          </button>
          <button
            type="button"
            onClick={() => handleLink('playground')}
            className="mt-2 w-full py-2.5 text-sm font-semibold text-white brand-gradient-bg rounded-lg"
          >
            Start Verification
          </button>
        </div>
      )}
    </header>
  );
}
