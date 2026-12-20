import { useState } from 'react';
import { Footer } from './components/Footer';
import { LandingView } from './components/LandingView';
import { Navbar, type AppView } from './components/Navbar';
import { PlaygroundView } from './components/PlaygroundView';
import { TestingDashboard } from './components/TestingDashboard';
import type { DetailedVerificationResult } from './types/contextWar';

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('landing');
  const [selectedFixtureId, setSelectedFixtureId] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<DetailedVerificationResult | null>(null);
  const [focusExplorerSignal, setFocusExplorerSignal] = useState(0);

  const handleNavigate = (view: AppView, sectionId?: string) => {
    setActiveView(view);
    if (sectionId === 'evidence-explorer') {
      setFocusExplorerSignal((n) => n + 1);
      return;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleExploreDemo = (fixtureId: string) => {
    setSelectedFixtureId(fixtureId);
    setActiveView('playground');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#faf9f7] text-slate-900">
      <Navbar
        activeView={activeView}
        hasResult={lastResult !== null}
        onNavigate={handleNavigate}
      />

      <main className="flex-1">
        {activeView === 'landing' && (
          <LandingView
            onStartVerification={() => handleNavigate('playground')}
            onExploreDemo={handleExploreDemo}
            onNavigate={handleNavigate}
          />
        )}

        {activeView === 'playground' && (
          <PlaygroundView
            initialFixtureId={selectedFixtureId}
            result={lastResult}
            onResult={setLastResult}
            focusExplorerSignal={focusExplorerSignal}
          />
        )}

        {activeView === 'tests' && (
          <TestingDashboard onOpenInPlayground={handleExploreDemo} />
        )}
      </main>

      <Footer onNavigate={handleNavigate} />
    </div>
  );
}
