import React from 'react';
import { ArrowRight, Calendar, Gavel, Shield, Trophy, Users } from 'lucide-react';
import { useAuction } from '../context/AuctionContext';
import { TeamCrest } from './BrandVisuals';

export type AppSection =
  | 'home'
  | 'teams'
  | 'players'
  | 'auction'
  | 'results'
  | 'squads'
  | 'admin';

const LEAGUE_FIXTURES = [
  { match: 'M1', a: 'Team Brotherhood', b: 'Team Boundary Mafia' },
  { match: 'M2', a: 'Fearless Warriors', b: 'Team Black Venom' },
  { match: 'M3', a: 'Team Brotherhood', b: 'Fearless Warriors' },
  { match: 'M4', a: 'Team Boundary Mafia', b: 'Team Black Venom' },
  { match: 'M5', a: 'Team Brotherhood', b: 'Team Black Venom' },
  { match: 'M6', a: 'Team Boundary Mafia', b: 'Fearless Warriors' },
];

const PLAYOFF_FIXTURES = [
  { match: 'M7', stage: 'Qualifier 1', fixture: 'Rank 1 vs. Rank 2 (Winner to Final)' },
  { match: 'M8', stage: 'Eliminator', fixture: 'Rank 3 vs. Rank 4 (Loser Out)' },
  { match: 'M9', stage: 'Qualifier 2', fixture: 'Loser of Q1 vs. Winner of Eliminator' },
  { match: 'M10', stage: 'FINAL', fixture: 'Winner of Q1 vs. Winner of Q2' },
];

export function HomeView({
  onNavigate,
}: {
  onNavigate: (section: AppSection) => void;
}) {
  const { snapshot } = useAuction();
  const settings = snapshot?.settings;
  const teams = snapshot?.teams ?? [];
  const players = snapshot?.players ?? [];
  const soldCount = players.filter((p) => p.status === 'SOLD').length;
  const totalCombinedPurse = settings
    ? settings.pursePerTeam * settings.numberOfTeams
    : 400;

  return (
    <div className="space-y-14 pb-16">
      {/* Stadium Hero Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-6 flex flex-col justify-between rounded-2xl border border-white/10 bg-[#0D1426] p-7 sm:p-10">
          <div className="space-y-5">
            <p className="text-xs font-medium tracking-wider uppercase text-amber-400">
              College of IT &amp; Management Education · Bhubaneswar
            </p>
            <h1
              className="font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-white leading-[1.02]"
              style={{ textWrap: 'balance' }}
            >
              CIME Cricket League Player Auction
            </h1>
            <p className="text-base text-slate-300 leading-relaxed max-w-xl">
              Official franchise bidding platform exclusively for{' '}
              <span className="text-white font-semibold">MCA 1st Year</span>{' '}
              student-athletes. Four franchises compete with synchronized live
              purses, strict bid caps, and instant squad allocation.
            </p>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-slate-400 pt-1">
              <span>4 Franchises</span>
              <span aria-hidden="true">·</span>
              <span>MCA 1st Year Exclusive</span>
              <span aria-hidden="true">·</span>
              <span>Venue: CIME Campus · 1:30 PM</span>
            </div>
          </div>

          <div className="pt-8 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => onNavigate('auction')}
              className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Gavel className="w-4 h-4" />
              <span>Enter Live Auction Room</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('players')}
              className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-slate-100 font-medium text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Users className="w-4 h-4 text-amber-400" />
              <span>Browse Player Pool ({players.length})</span>
            </button>
          </div>
        </div>

        <div className="lg:col-span-6 rounded-2xl overflow-hidden border border-amber-500/25 bg-[#0B1120] relative min-h-[280px]">
          <img
            src="/assets/aistudio/IMG-20261203-WA0015_d20e0cc1.jpg"
            alt="CIME Cricket League Official Player Auction Poster"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#070A12]/90 via-[#070A12]/40 to-transparent pointer-events-none" />
        </div>
      </section>

      {/* Mandatory Auction Settings Strip */}
      <section aria-labelledby="auction-rules-heading">
        <div className="flex flex-wrap items-baseline justify-between gap-4 mb-5">
          <div>
            <h2
              id="auction-rules-heading"
              className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight"
            >
              Official Auction Purse &amp; Bidding Rules
            </h2>
            <p className="text-sm text-slate-400 mt-1">
              Enforced automatically by server transactions ·{' '}
              {settings?.rulesLocked
                ? 'Rules locked during active auction'
                : 'Configurable by Head Admin prior to first bid'}
            </p>
          </div>
          <span className="text-xs font-mono-num text-slate-400">
            {soldCount} Sold · {players.length} Registered
          </span>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-xl border border-white/10 bg-[#0D1426] p-5">
            <div className="text-xs text-slate-400">Purse Per Team</div>
            <div className="font-mono-num text-2xl sm:text-3xl font-bold text-amber-400 mt-1.5">
              {settings?.pursePerTeam ?? 100} cr
            </div>
            <div className="text-xs text-slate-500 mt-1">
              {settings?.numberOfTeams ?? 4} teams · {totalCombinedPurse} cr total
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#0D1426] p-5">
            <div className="text-xs text-slate-400">Starting Bid</div>
            <div className="font-mono-num text-2xl sm:text-3xl font-bold text-white mt-1.5">
              {settings?.startingBid ?? 2} cr
            </div>
            <div className="text-xs text-slate-500 mt-1">
              Opening price per player
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#0D1426] p-5">
            <div className="text-xs text-slate-400">Minimum Increment</div>
            <div className="font-mono-num text-2xl sm:text-3xl font-bold text-white mt-1.5">
              +{settings?.bidIncrement ?? 2} cr
            </div>
            <div className="text-xs text-slate-500 mt-1">
              Every counter-bid step
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#0D1426] p-5">
            <div className="text-xs text-slate-400">Max Bid Per Player</div>
            <div className="font-mono-num text-2xl sm:text-3xl font-bold text-amber-400 mt-1.5">
              {settings?.maxPlayerBid ?? 70} cr
            </div>
            <div className="text-xs text-slate-500 mt-1">
              Hard cap · Squad max {settings?.squadLimitPerTeam ?? 12}
            </div>
          </div>
        </div>
      </section>

      {/* Four Participating Franchises */}
      <section aria-labelledby="teams-overview-heading">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          <div>
            <h2
              id="teams-overview-heading"
              className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight"
            >
              Participating Franchises
            </h2>
            <p className="text-sm text-slate-400 mt-1">
              Live remaining purse and squad slots across all four CCL teams
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('teams')}
            className="text-sm font-medium text-amber-400 hover:text-amber-300 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>Open Purse Dashboard</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {teams.map((team) => {
            const pct =
              team.initialPurse > 0
                ? Math.min(100, Math.round((team.spent / team.initialPurse) * 100))
                : 0;
            return (
              <button
                key={team.id}
                type="button"
                onClick={() => onNavigate('squads')}
                className="text-left rounded-xl border border-white/10 bg-[#0D1426] hover:border-white/20 p-5 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3.5">
                  <TeamCrest slug={team.slug} size={46} />
                  <div className="min-w-0">
                    <div className="font-display text-lg font-bold text-white truncate">
                      {team.name}
                    </div>
                    <div className="text-xs text-slate-400 truncate">
                      {team.captainName ? `Capt. ${team.captainName}` : team.shortCode}
                    </div>
                  </div>
                </div>

                <div className="mt-5 grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <div className="text-xs text-slate-400">Remaining</div>
                    <div className="font-mono-num text-xl font-bold text-white">
                      {team.remaining} cr
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-400">Squad</div>
                    <div className="font-mono-num text-xl font-bold text-slate-200">
                      {team.playersCount}/{team.squadLimit}
                    </div>
                  </div>
                </div>

                <div className="mt-4">
                  <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: team.primaryColor,
                      }}
                    />
                  </div>
                  <div className="flex justify-between text-[11px] font-mono-num text-slate-500 mt-1.5">
                    <span>Spent: {team.spent} cr</span>
                    <span>{pct}%</span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Official CCL Tournament Format & Schedule */}
      <section className="rounded-2xl border border-white/10 bg-[#0D1426] p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
              Tournament Structure &amp; Match Format
            </h2>
            <p className="text-sm text-slate-400 mt-1">
              Single Round-Robin (6 Matches) · IPL-Style Playoffs (4 Matches) ·
              Win = 2 pts · Tied Match = Super Over
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs text-amber-400 font-medium">
            <Trophy className="w-4 h-4" />
            <span>10 Total Matches</span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-200 mb-3">
              <Calendar className="w-4 h-4 text-amber-400" />
              <span>1. League Stage (Each team plays 3 matches)</span>
            </div>
            <div className="overflow-x-auto rounded-xl border border-white/10">
              <table className="w-full text-sm text-left">
                <thead className="bg-white/5 text-xs text-slate-400">
                  <tr>
                    <th className="py-2.5 px-3 font-medium">Match</th>
                    <th className="py-2.5 px-3 font-medium">Fixture</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {LEAGUE_FIXTURES.map((f) => (
                    <tr key={f.match} className="hover:bg-white/[0.02]">
                      <td className="py-2.5 px-3 font-mono-num text-xs text-amber-400 font-semibold">
                        {f.match}
                      </td>
                      <td className="py-2.5 px-3 text-slate-200">
                        {f.a} <span className="text-slate-500">vs.</span> {f.b}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-200 mb-3">
              <Shield className="w-4 h-4 text-amber-400" />
              <span>2. IPL-Style Playoffs (Top 2 get two chances)</span>
            </div>
            <div className="overflow-x-auto rounded-xl border border-white/10">
              <table className="w-full text-sm text-left">
                <thead className="bg-white/5 text-xs text-slate-400">
                  <tr>
                    <th className="py-2.5 px-3 font-medium">Match</th>
                    <th className="py-2.5 px-3 font-medium">Stage</th>
                    <th className="py-2.5 px-3 font-medium">Matchup</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {PLAYOFF_FIXTURES.map((p) => (
                    <tr
                      key={p.match}
                      className={
                        p.stage === 'FINAL'
                          ? 'bg-amber-500/10 text-amber-200'
                          : 'hover:bg-white/[0.02]'
                      }
                    >
                      <td className="py-2.5 px-3 font-mono-num text-xs font-semibold text-amber-400">
                        {p.match}
                      </td>
                      <td className="py-2.5 px-3 font-medium">{p.stage}</td>
                      <td className="py-2.5 px-3 text-slate-300">{p.fixture}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
