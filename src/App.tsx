import React, { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { AuctionProvider, useAuction } from './context/AuctionContext';
import { HomeView, type AppSection } from './components/HomeView';
import { TeamsAndPurseView } from './components/TeamsAndPurseView';
import { PlayersView } from './components/PlayersView';
import { LiveAuctionView } from './components/LiveAuctionView';
import { ResultsView } from './components/ResultsView';
import { SquadsView } from './components/SquadsView';
import { AdminDashboardView } from './components/AdminDashboardView';

const NAV_ITEMS: Array<{ id: AppSection; label: string }> = [
  { id: 'teams', label: 'Teams' },
  { id: 'players', label: 'Players' },
  { id: 'auction', label: 'Live Auction' },
  { id: 'results', label: 'Results' },
  { id: 'squads', label: 'Squads' },
];

function AppShell() {
  const [section, setSection] = useState<AppSection>('home');
  const [selectedSquadTeamId, setSelectedSquadTeamId] = useState<number | null>(
    null
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const { authUser, error, refreshState } = useAuction();

  const navigate = (next: AppSection) => {
    setSection(next);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectTeamSquad = (teamId: number, target: AppSection) => {
    setSelectedSquadTeamId(teamId);
    navigate(target);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#070A12] text-slate-100">
      {/* Three-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#070A12]/95 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => navigate('home')}
            className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-white hover:text-amber-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            CIME Cricket League
          </button>

          {/* Zone 2: 5 Single-Line Navigation Links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            {NAV_ITEMS.map((item) => {
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (item.id === 'squads') setSelectedSquadTeamId(null);
                    navigate(item.id);
                  }}
                  className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'border-amber-400 text-amber-400 font-semibold'
                      : 'border-transparent text-slate-300 hover:text-white hover:border-white/25'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary Action + Mobile Drawer Toggle */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => navigate('admin')}
              className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                section === 'admin'
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
              }`}
            >
              {authUser ? `Admin (${authUser.role})` : 'Admin'}
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="md:hidden p-2 rounded-lg border border-white/10 text-slate-200 hover:bg-white/5 cursor-pointer"
            >
              {mobileMenuOpen ? (
                <X className="w-5 h-5" />
              ) : (
                <Menu className="w-5 h-5" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Menu */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-white/10 bg-[#0B1120] px-4 py-3 flex flex-col gap-1">
            <button
              type="button"
              onClick={() => navigate('home')}
              className={`text-left px-3 py-2.5 rounded-lg text-sm font-medium ${
                section === 'home'
                  ? 'bg-amber-500/15 text-amber-400'
                  : 'text-slate-200'
              }`}
            >
              Home
            </button>
            {NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id === 'squads') setSelectedSquadTeamId(null);
                  navigate(item.id);
                }}
                className={`text-left px-3 py-2.5 rounded-lg text-sm font-medium ${
                  section === item.id
                    ? 'bg-amber-500/15 text-amber-400'
                    : 'text-slate-200'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-8">
        {error && (
          <div
            role="alert"
            className="mb-6 rounded-xl border border-rose-500/40 bg-rose-950/40 px-4 py-3 flex items-center justify-between gap-4 text-sm text-rose-200"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={refreshState}
              className="px-3 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-xs font-semibold cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {section === 'home' && <HomeView onNavigate={navigate} />}
        {section === 'teams' && (
          <TeamsAndPurseView onSelectTeam={handleSelectTeamSquad} />
        )}
        {section === 'players' && <PlayersView onNavigate={navigate} />}
        {section === 'auction' && <LiveAuctionView onNavigate={navigate} />}
        {section === 'results' && <ResultsView />}
        {section === 'squads' && (
          <SquadsView
            key={selectedSquadTeamId ?? 'all'}
            initialTeamId={selectedSquadTeamId}
          />
        )}
        {section === 'admin' && <AdminDashboardView onNavigate={navigate} />}
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-white/10 bg-[#05080F] py-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400">
          <span>
            CIME Cricket League · College of IT &amp; Management Education,
            Bhubaneswar
          </span>
          <span>MCA 1st Year Exclusive Player Auction</span>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <AuctionProvider>
      <AppShell />
    </AuctionProvider>
  );
}
