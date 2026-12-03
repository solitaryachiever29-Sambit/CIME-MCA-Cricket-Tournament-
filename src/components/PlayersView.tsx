import React, { useMemo, useState } from 'react';
import { Search, ShieldCheck } from 'lucide-react';
import { useAuction } from '../context/AuctionContext';
import { PlayerAvatar } from './BrandVisuals';
import type { PlayingRole, PlayerStatus } from '../shared/types';
import type { AppSection } from './HomeView';

const ROLES: Array<'ALL' | PlayingRole> = [
  'ALL',
  'Batsman',
  'Bowler',
  'All-Rounder',
  'Wicket-Keeper',
];

const STATUS_FILTERS: Array<{ value: 'ALL' | PlayerStatus; label: string }> = [
  { value: 'ALL', label: 'All' },
  { value: 'QUEUED', label: 'Queued' },
  { value: 'LIVE', label: 'Live' },
  { value: 'SOLD', label: 'Sold' },
  { value: 'UNSOLD', label: 'Unsold' },
];

export function PlayersView({
  onNavigate,
}: {
  onNavigate: (section: AppSection) => void;
}) {
  const { snapshot, loading, authUser } = useAuction();
  const [roleFilter, setRoleFilter] = useState<'ALL' | PlayingRole>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | PlayerStatus>('ALL');
  const [query, setQuery] = useState('');

  const players = snapshot?.players ?? [];

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return players.filter((p) => {
      if (roleFilter !== 'ALL' && p.playingRole !== roleFilter) return false;
      if (statusFilter !== 'ALL' && p.status !== statusFilter) return false;
      if (
        q &&
        !p.studentName.toLowerCase().includes(q) &&
        !p.playerCode.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [players, roleFilter, statusFilter, query]);

  return (
    <div className="space-y-8 pb-16">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
            Registered Players — MCA 1st Year
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Strictly exclusive to CIME MCA 1st Year students · Auto-generated
            Player IDs
          </p>
        </div>

        <div className="flex items-center gap-3 text-xs font-mono-num text-slate-300">
          <span>{players.length} Eligible Students</span>
          <span aria-hidden="true">·</span>
          <span className="text-emerald-400">
            {players.filter((p) => p.status === 'SOLD').length} Sold
          </span>
          <span aria-hidden="true">·</span>
          <span className="text-amber-400">
            {players.filter((p) => p.status === 'QUEUED').length} In Queue
          </span>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 rounded-2xl border border-white/10 bg-[#0D1426] p-4">
        <div className="flex flex-wrap items-center gap-2">
          {ROLES.map((role) => (
            <button
              key={role}
              type="button"
              onClick={() => setRoleFilter(role)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                roleFilter === role
                  ? 'bg-amber-500 text-slate-950 font-semibold'
                  : 'bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              {role === 'ALL' ? 'All Roles' : role}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-950/70 border border-white/10">
            {STATUS_FILTERS.map((s) => (
              <button
                key={s.value}
                type="button"
                onClick={() => setStatusFilter(s.value)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  statusFilter === s.value
                    ? 'bg-white/15 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          <div className="relative min-w-[220px] flex-1 sm:flex-initial">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name or ID..."
              aria-label="Search players by name or ID"
              className="w-full pl-9 pr-3 py-2 rounded-lg bg-slate-950/80 border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-500"
            />
          </div>
        </div>
      </div>

      {/* Players Grid */}
      {loading && !snapshot ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-32 rounded-xl bg-white/5 animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-[#0D1426] p-10 text-center space-y-4">
          <p className="text-base font-medium text-slate-200">
            {players.length === 0
              ? 'No MCA 1st Year players have been registered yet.'
              : 'No players match your current search or role filter.'}
          </p>
          <p className="text-sm text-slate-400 max-w-md mx-auto">
            {players.length === 0
              ? 'Authorized administrators can register individual MCA 1st Year students or bulk-import the batch roster from the Admin Dashboard.'
              : 'Try clearing the search query or switching to All Roles.'}
          </p>
          {players.length === 0 && (
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>
                {authUser?.role === 'ADMIN'
                  ? 'Register Players in Admin'
                  : 'Open Admin Dashboard'}
              </span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((p) => {
            const statusColor =
              p.status === 'SOLD'
                ? 'text-emerald-400'
                : p.status === 'LIVE'
                  ? 'text-amber-400'
                  : p.status === 'UNSOLD'
                    ? 'text-rose-400'
                    : 'text-slate-300';

            return (
              <div
                key={p.id}
                className="rounded-xl border border-white/10 bg-[#0D1426] p-5 flex items-start gap-4"
              >
                <PlayerAvatar name={p.studentName} photoUrl={p.photoUrl} size="lg" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="font-display text-xl font-bold text-white truncate">
                      {p.studentName}
                    </h2>
                    <span className={`font-mono-num text-xs font-semibold shrink-0 ${statusColor}`}>
                      {p.status}
                    </span>
                  </div>

                  <div className="text-xs text-slate-400 mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="font-mono-num text-amber-300/90">
                      {p.playerCode}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{p.playingRole}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {p.course} {p.academicYear}
                    </span>
                  </div>

                  <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between text-xs">
                    <div>
                      <span className="text-slate-400">Base: </span>
                      <span className="font-mono-num font-semibold text-slate-200">
                        {p.basePrice} cr
                      </span>
                    </div>
                    {p.status === 'SOLD' && p.soldTeamName ? (
                      <div className="text-right truncate max-w-[170px]">
                        <span className="font-mono-num font-bold text-emerald-400">
                          {p.soldPrice} cr
                        </span>
                        <span className="text-slate-400"> · {p.soldTeamName}</span>
                      </div>
                    ) : (
                      <span className="text-slate-500">
                        {p.approved ? 'Approved' : 'Pending Approval'}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
