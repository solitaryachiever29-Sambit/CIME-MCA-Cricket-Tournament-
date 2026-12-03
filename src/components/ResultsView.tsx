import React, { useMemo, useState } from 'react';
import { Download, RotateCcw } from 'lucide-react';
import { useAuction } from '../context/AuctionContext';
import type { PlayingRole } from '../shared/types';

export function ResultsView() {
  const { snapshot, authUser, apiRequest } = useAuction();
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'SOLD' | 'UNSOLD'>('ALL');
  const [teamFilter, setTeamFilter] = useState<string>('ALL');
  const [roleFilter, setRoleFilter] = useState<'ALL' | PlayingRole>('ALL');
  const [requeueError, setRequeueError] = useState<string | null>(null);
  const [requeueBusyId, setRequeueBusyId] = useState<number | null>(null);

  const results = snapshot?.results ?? [];
  const teams = snapshot?.teams ?? [];
  const isAdmin = authUser?.role === 'ADMIN';

  const soldResults = useMemo(
    () => results.filter((r) => r.status === 'SOLD'),
    [results]
  );
  const unsoldResults = useMemo(
    () => results.filter((r) => r.status === 'UNSOLD'),
    [results]
  );

  const highestSold = useMemo(() => {
    if (soldResults.length === 0) return null;
    return soldResults.reduce((top, curr) =>
      curr.finalBid > top.finalBid ? curr : top
    );
  }, [soldResults]);

  const totalSpending = soldResults.reduce((sum, r) => sum + r.finalBid, 0);
  const averagePurchase =
    soldResults.length > 0
      ? Math.round((totalSpending / soldResults.length) * 10) / 10
      : 0;

  const filtered = useMemo(() => {
    return results.filter((r) => {
      if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
      if (teamFilter !== 'ALL' && String(r.winningTeamId ?? '') !== teamFilter) {
        return false;
      }
      if (roleFilter !== 'ALL' && r.playingRole !== roleFilter) return false;
      return true;
    });
  }, [results, statusFilter, teamFilter, roleFilter]);

  const handleExportCsv = () => {
    const header = [
      'Player ID',
      'Student Name',
      'Playing Role',
      'Starting Bid',
      'Final Bid',
      'Winning Team',
      'Status',
      'Finalized At',
    ];
    const rows = filtered.map((r) => [
      r.playerCode,
      `"${r.studentName.replace(/"/g, '""')}"`,
      r.playingRole,
      String(r.startingBid),
      String(r.finalBid),
      `"${(r.winningTeamName ?? 'None').replace(/"/g, '""')}"`,
      r.status,
      r.finalizedAt,
    ]);
    const csv = [header.join(','), ...rows.map((row) => row.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'ccl-auction-results.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleRequeue = async (playerId: number) => {
    setRequeueBusyId(playerId);
    setRequeueError(null);
    try {
      await apiRequest(`/api/players/${playerId}/requeue`, {
        method: 'POST',
      });
    } catch (err) {
      setRequeueError(err instanceof Error ? err.message : 'Failed to re-queue');
    } finally {
      setRequeueBusyId(null);
    }
  };

  return (
    <div className="space-y-8 pb-16">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
            Auction Results &amp; Analytics
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Official finalized outcomes, spending metrics, and team-wise filterable
            ledger
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          disabled={filtered.length === 0}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 disabled:opacity-40 text-sm font-medium text-white transition-colors cursor-pointer whitespace-nowrap"
        >
          <Download className="w-4 h-4 text-amber-400" />
          <span>Export CSV</span>
        </button>
      </div>

      {/* Analytics Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="rounded-xl border border-white/10 bg-[#0D1426] p-5 col-span-2 lg:col-span-1">
          <div className="text-xs text-slate-400">Highest-Priced Player</div>
          <div className="font-display text-xl font-bold text-amber-400 mt-1 truncate">
            {highestSold ? highestSold.studentName : 'No Sales Yet'}
          </div>
          <div className="font-mono-num text-xs text-slate-300 mt-1">
            {highestSold
              ? `${highestSold.finalBid} cr · ${highestSold.winningTeamName}`
              : '—'}
          </div>
        </div>

        <div className="rounded-xl border border-white/10 bg-[#0D1426] p-5">
          <div className="text-xs text-slate-400">Players Sold</div>
          <div className="font-mono-num text-3xl font-bold text-emerald-400 mt-1">
            {soldResults.length}
          </div>
          <div className="text-xs text-slate-500 mt-1">Assigned to squads</div>
        </div>

        <div className="rounded-xl border border-white/10 bg-[#0D1426] p-5">
          <div className="text-xs text-slate-400">Players Unsold</div>
          <div className="font-mono-num text-3xl font-bold text-rose-400 mt-1">
            {unsoldResults.length}
          </div>
          <div className="text-xs text-slate-500 mt-1">Eligible for re-queue</div>
        </div>

        <div className="rounded-xl border border-white/10 bg-[#0D1426] p-5">
          <div className="text-xs text-slate-400">Total Spending</div>
          <div className="font-mono-num text-3xl font-bold text-white mt-1">
            {totalSpending} cr
          </div>
          <div className="text-xs text-slate-500 mt-1">Across all 4 teams</div>
        </div>

        <div className="rounded-xl border border-white/10 bg-[#0D1426] p-5">
          <div className="text-xs text-slate-400">Average Purchase</div>
          <div className="font-mono-num text-3xl font-bold text-amber-400 mt-1">
            {averagePurchase} cr
          </div>
          <div className="text-xs text-slate-500 mt-1">Per sold player</div>
        </div>
      </div>

      {/* Remaining Purse Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {teams.map((t) => (
          <div
            key={t.id}
            className="rounded-xl border border-white/10 bg-[#0B1120] px-4 py-3 flex items-center justify-between gap-3"
          >
            <span className="text-sm font-medium text-slate-200 truncate">
              {t.name}
            </span>
            <span className="font-mono-num text-sm font-bold text-emerald-400 shrink-0">
              {t.remaining} cr left
            </span>
          </div>
        ))}
      </div>

      {/* Filter Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 rounded-2xl border border-white/10 bg-[#0D1426] p-4">
        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-950/70 border border-white/10 w-fit">
          {(['ALL', 'SOLD', 'UNSOLD'] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                statusFilter === status
                  ? 'bg-amber-500 text-slate-950 font-semibold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {status === 'ALL'
                ? 'All Players'
                : status === 'SOLD'
                  ? 'Sold Players'
                  : 'Unsold Players'}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={teamFilter}
            onChange={(e) => setTeamFilter(e.target.value)}
            aria-label="Filter results by team"
            className="rounded-lg bg-slate-950 border border-white/10 px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
          >
            <option value="ALL">All Teams</option>
            {teams.map((t) => (
              <option key={t.id} value={String(t.id)}>
                {t.name}
              </option>
            ))}
          </select>

          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as 'ALL' | PlayingRole)}
            aria-label="Filter results by playing role"
            className="rounded-lg bg-slate-950 border border-white/10 px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
          >
            <option value="ALL">All Roles</option>
            <option value="Batsman">Batsman</option>
            <option value="Bowler">Bowler</option>
            <option value="All-Rounder">All-Rounder</option>
            <option value="Wicket-Keeper">Wicket-Keeper</option>
          </select>
        </div>
      </div>

      {requeueError && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-950/50 px-4 py-3 text-sm text-rose-200">
          {requeueError}
        </div>
      )}

      {/* Results Table */}
      <div className="rounded-2xl border border-white/10 bg-[#0D1426] overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-400">
            No auction results match your active filter. Results appear
            automatically as players are confirmed SOLD or marked UNSOLD in the
            Live Auction Room.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-white/5 text-xs text-slate-400">
                <tr>
                  <th className="py-3.5 px-5 font-medium">Student Name</th>
                  <th className="py-3.5 px-4 font-medium">Playing Role</th>
                  <th className="py-3.5 px-4 font-medium text-right">Starting Bid</th>
                  <th className="py-3.5 px-4 font-medium text-right">Final Bid</th>
                  <th className="py-3.5 px-4 font-medium">Winning Team</th>
                  <th className="py-3.5 px-5 font-medium text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filtered.map((r) => (
                  <tr key={r.id} className="hover:bg-white/[0.02]">
                    <td className="py-3.5 px-5">
                      <div className="font-medium text-white">{r.studentName}</div>
                      <div className="font-mono-num text-xs text-slate-400">
                        {r.playerCode}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-slate-300">{r.playingRole}</td>
                    <td className="py-3.5 px-4 text-right font-mono-num text-slate-300">
                      {r.startingBid} cr
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-num font-bold text-amber-400">
                      {r.status === 'SOLD' ? `${r.finalBid} cr` : '—'}
                    </td>
                    <td className="py-3.5 px-4 text-slate-200">
                      {r.winningTeamName ?? '—'}
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <div className="inline-flex items-center gap-3 justify-end">
                        <span
                          className={`font-mono-num text-xs font-bold ${
                            r.status === 'SOLD' ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {r.status}
                        </span>
                        {isAdmin && r.status === 'UNSOLD' && (
                          <button
                            type="button"
                            disabled={requeueBusyId === r.playerId}
                            onClick={() => handleRequeue(r.playerId)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-xs text-slate-200 cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>Re-Queue</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
