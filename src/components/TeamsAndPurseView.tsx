import React from 'react';
import { ArrowRight } from 'lucide-react';
import { useAuction } from '../context/AuctionContext';
import { TeamCrest } from './BrandVisuals';
import type { AppSection } from './HomeView';

export function TeamsAndPurseView({
  onSelectTeam,
}: {
  onSelectTeam?: (teamId: number, section: AppSection) => void;
}) {
  const { snapshot, loading } = useAuction();
  const teams = snapshot?.teams ?? [];
  const settings = snapshot?.settings;

  const totalInitial = teams.reduce((sum, t) => sum + t.initialPurse, 0);
  const totalSpent = teams.reduce((sum, t) => sum + t.spent, 0);
  const totalRemaining = teams.reduce((sum, t) => sum + t.remaining, 0);
  const totalPlayers = teams.reduce((sum, t) => sum + t.playersCount, 0);

  if (loading && !snapshot) {
    return (
      <div className="space-y-4">
        <div className="h-28 rounded-xl bg-white/5 animate-pulse" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-44 rounded-xl bg-white/5 animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-10 pb-16">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
            Team Purse Dashboard
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Live budget tracking · Formula: Remaining Purse = Initial Purse (
            {settings?.pursePerTeam ?? 100}) − Total Sold Player Prices
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-6 text-sm">
          <div>
            <span className="text-slate-400 mr-2">Combined Purse:</span>
            <span className="font-mono-num font-bold text-white">
              {totalInitial} cr
            </span>
          </div>
          <div>
            <span className="text-slate-400 mr-2">Total Spent:</span>
            <span className="font-mono-num font-bold text-amber-400">
              {totalSpent} cr
            </span>
          </div>
          <div>
            <span className="text-slate-400 mr-2">Remaining Pool:</span>
            <span className="font-mono-num font-bold text-emerald-400">
              {totalRemaining} cr
            </span>
          </div>
        </div>
      </div>

      {/* Live Purse Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {teams.map((team) => {
          const utilization =
            team.initialPurse > 0
              ? Math.min(100, Math.round((team.spent / team.initialPurse) * 100))
              : 0;
          const maxBidPossible = Math.min(
            settings?.maxPlayerBid ?? 70,
            team.remaining
          );

          return (
            <div
              key={team.id}
              className="rounded-2xl border border-white/10 bg-[#0D1426] p-6 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <TeamCrest slug={team.slug} size={56} />
                    <div>
                      <h2 className="font-display text-2xl font-bold text-white">
                        {team.name}
                      </h2>
                      <p className="text-xs text-slate-400 mt-0.5">
                        {team.motto}
                        {team.captainName ? ` · Captain: ${team.captainName}` : ''}
                      </p>
                    </div>
                  </div>
                  <span
                    className="font-mono-num text-xs font-semibold px-2.5 py-1 rounded-md border border-white/10 bg-white/5"
                    style={{ color: team.primaryColor }}
                  >
                    {team.shortCode}
                  </span>
                </div>

                <div className="grid grid-cols-4 gap-3 mt-6 pt-5 border-t border-white/10">
                  <div>
                    <div className="text-xs text-slate-400">Initial</div>
                    <div className="font-mono-num text-lg font-bold text-slate-200 mt-0.5">
                      {team.initialPurse} cr
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-400">Spent</div>
                    <div className="font-mono-num text-lg font-bold text-amber-400 mt-0.5">
                      {team.spent} cr
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-400">Remaining</div>
                    <div className="font-mono-num text-lg font-bold text-emerald-400 mt-0.5">
                      {team.remaining} cr
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-400">Squad Slots</div>
                    <div className="font-mono-num text-lg font-bold text-white mt-0.5">
                      {team.playersCount}/{team.squadLimit}
                    </div>
                  </div>
                </div>

                {/* Budget Utilization Bar */}
                <div className="mt-5">
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="text-slate-400">Budget Utilization</span>
                    <span className="font-mono-num text-slate-300">
                      {utilization}% used · {team.availableSlots} slots open · Max
                      next bid: {maxBidPossible} cr
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-900 overflow-hidden border border-white/5">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${utilization}%`,
                        backgroundColor: team.primaryColor,
                      }}
                    />
                  </div>
                </div>
              </div>

              {onSelectTeam && (
                <div className="mt-5 pt-4 border-t border-white/5 flex justify-end">
                  <button
                    type="button"
                    onClick={() => onSelectTeam(team.id, 'squads')}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-400 hover:text-amber-300 cursor-pointer"
                  >
                    <span>Inspect {team.name} Squad</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Summary Ledger Table */}
      <div className="rounded-2xl border border-white/10 bg-[#0D1426] overflow-hidden">
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
          <h3 className="font-display text-xl font-bold text-white">
            League Budget Comparison Ledger
          </h3>
          <span className="text-xs font-mono-num text-slate-400">
            {totalPlayers} Players Acquired Across 4 Teams
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-white/5 text-xs text-slate-400">
              <tr>
                <th className="py-3 px-6 font-medium">Team</th>
                <th className="py-3 px-4 font-medium text-right">Initial Purse</th>
                <th className="py-3 px-4 font-medium text-right">Spent</th>
                <th className="py-3 px-4 font-medium text-right">Remaining</th>
                <th className="py-3 px-4 font-medium text-right">Players Bought</th>
                <th className="py-3 px-6 font-medium text-right">Available Slots</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {teams.map((t) => (
                <tr key={t.id} className="hover:bg-white/[0.02]">
                  <td className="py-3.5 px-6 font-medium text-white flex items-center gap-3">
                    <TeamCrest slug={t.slug} size={28} />
                    <span>{t.name}</span>
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono-num text-slate-300">
                    {t.initialPurse} cr
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono-num text-amber-400">
                    {t.spent} cr
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono-num font-semibold text-emerald-400">
                    {t.remaining} cr
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono-num text-slate-200">
                    {t.playersCount}
                  </td>
                  <td className="py-3.5 px-6 text-right font-mono-num text-slate-400">
                    {t.availableSlots}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
