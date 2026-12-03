import React, { useState } from 'react';
import { useAuction } from '../context/AuctionContext';
import { PlayerAvatar, TeamCrest } from './BrandVisuals';

export function SquadsView({
  initialTeamId,
}: {
  initialTeamId?: number | null;
}) {
  const { snapshot } = useAuction();
  const teams = snapshot?.teams ?? [];
  const squads = snapshot?.squads ?? [];

  const [selectedTeamId, setSelectedTeamId] = useState<number | 'ALL'>(
    initialTeamId ?? 'ALL'
  );

  const visibleTeams =
    selectedTeamId === 'ALL'
      ? teams
      : teams.filter((t) => t.id === selectedTeamId);

  return (
    <div className="space-y-8 pb-16">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
            Team Squads
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Official MCA 1st Year roster allocations and purchase prices per
            franchise
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-[#0D1426] border border-white/10">
          <button
            type="button"
            onClick={() => setSelectedTeamId('ALL')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              selectedTeamId === 'ALL'
                ? 'bg-amber-500 text-slate-950 font-semibold'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            All 4 Squads
          </button>
          {teams.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSelectedTeamId(t.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                selectedTeamId === t.id
                  ? 'bg-amber-500 text-slate-950 font-semibold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {t.name}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {visibleTeams.map((team) => {
          const members = squads.filter((m) => m.teamId === team.id);
          const roleCount = {
            Batsman: members.filter((m) => m.playingRole === 'Batsman').length,
            Bowler: members.filter((m) => m.playingRole === 'Bowler').length,
            'All-Rounder': members.filter((m) => m.playingRole === 'All-Rounder')
              .length,
            'Wicket-Keeper': members.filter(
              (m) => m.playingRole === 'Wicket-Keeper'
            ).length,
          };

          return (
            <div
              key={team.id}
              className="rounded-2xl border border-white/10 bg-[#0D1426] overflow-hidden flex flex-col"
            >
              <div className="p-6 border-b border-white/10 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <TeamCrest slug={team.slug} size={50} />
                  <div>
                    <h2 className="font-display text-2xl font-bold text-white">
                      {team.name}
                    </h2>
                    <div className="text-xs text-slate-400 mt-0.5 flex flex-wrap items-center gap-2">
                      <span>{team.captainName ? `Capt. ${team.captainName}` : team.shortCode}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-num">
                        {members.length}/{team.squadLimit} Players
                      </span>
                    </div>
                  </div>
                </div>

                <div className="text-right">
                  <div className="text-xs text-slate-400">Remaining Purse</div>
                  <div className="font-mono-num text-xl font-bold text-emerald-400">
                    {team.remaining} cr
                  </div>
                </div>
              </div>

              <div className="px-6 py-3 bg-white/[0.02] border-b border-white/5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
                <span>Batsmen: {roleCount.Batsman}</span>
                <span aria-hidden="true">·</span>
                <span>Bowlers: {roleCount.Bowler}</span>
                <span aria-hidden="true">·</span>
                <span>All-Rounders: {roleCount['All-Rounder']}</span>
                <span aria-hidden="true">·</span>
                <span>Wicket-Keepers: {roleCount['Wicket-Keeper']}</span>
              </div>

              {members.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-400">
                  No players acquired yet. Remaining budget: {team.remaining} credits.
                </div>
              ) : (
                <div className="divide-y divide-white/5">
                  {members.map((m, idx) => (
                    <div
                      key={m.id}
                      className="px-6 py-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="font-mono-num text-xs text-slate-500 w-5">
                          {idx + 1}.
                        </span>
                        <PlayerAvatar
                          name={m.studentName}
                          photoUrl={m.photoUrl}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-white truncate">
                            {m.studentName}
                          </div>
                          <div className="text-xs text-slate-400">
                            <span className="font-mono-num">{m.playerCode}</span>
                            {' · '}
                            {m.playingRole}
                          </div>
                        </div>
                      </div>

                      <div className="font-mono-num text-sm font-bold text-amber-400 shrink-0">
                        {m.purchasePrice} cr
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
