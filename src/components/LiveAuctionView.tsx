import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Gavel,
  Pause,
  Play,
  Square,
  XCircle,
} from 'lucide-react';
import { useAuction } from '../context/AuctionContext';
import { PlayerAvatar, TeamCrest } from './BrandVisuals';
import type { AppSection } from './HomeView';

export function LiveAuctionView({
  onNavigate,
}: {
  onNavigate: (section: AppSection) => void;
}) {
  const {
    snapshot,
    authUser,
    wsConnected,
    serverClockOffsetMs,
    signIn,
    apiRequest,
  } = useAuction();

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [customBidAmount, setCustomBidAmount] = useState<string>('');
  const [selectedQueuePlayerId, setSelectedQueuePlayerId] = useState<string>('');

  const canOperate = authUser?.role === 'ADMIN' || authUser?.role === 'OPERATOR';

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 250);
    return () => window.clearInterval(id);
  }, []);

  const settings = snapshot?.settings;
  const teams = snapshot?.teams ?? [];
  const currentAp = snapshot?.currentAuctionPlayer ?? null;
  const currentBids = snapshot?.currentBids ?? [];
  const queue = snapshot?.queue ?? [];

  const pendingQueue = useMemo(
    () =>
      queue.filter(
        (q) =>
          q.biddingState === 'PENDING' &&
          q.player.approved &&
          q.player.status !== 'SOLD'
      ),
    [queue]
  );

  useEffect(() => {
    if (
      pendingQueue.length > 0 &&
      (!selectedQueuePlayerId ||
        !pendingQueue.some((q) => String(q.playerId) === selectedQueuePlayerId))
    ) {
      setSelectedQueuePlayerId(String(pendingQueue[0].playerId));
    }
  }, [pendingQueue, selectedQueuePlayerId]);

  const countdownRemaining = useMemo(() => {
    if (!settings) return 0;
    if (settings.auctionStatus === 'PAUSED') {
      return settings.pausedRemainingSeconds ?? settings.countdownSeconds;
    }
    if (settings.auctionStatus === 'LIVE' && settings.timerEndsAt) {
      const syncedNow = nowMs + serverClockOffsetMs;
      const endMs = new Date(settings.timerEndsAt).getTime();
      return Math.max(0, Math.ceil((endMs - syncedNow) / 1000));
    }
    return 0;
  }, [settings, nowMs, serverClockOffsetMs]);

  const nextValidBid = useMemo(() => {
    if (!currentAp || !settings) return settings?.startingBid ?? 2;
    return currentAp.currentBid === 0
      ? currentAp.startingPrice
      : currentAp.currentBid + settings.bidIncrement;
  }, [currentAp, settings]);

  useEffect(() => {
    setCustomBidAmount(String(nextValidBid));
  }, [nextValidBid]);

  const runAction = async (
    label: string,
    path: string,
    body?: Record<string, unknown>,
    successMsg?: string
  ) => {
    setBusyAction(label);
    setActionError(null);
    setActionNotice(null);
    try {
      await apiRequest(path, {
        method: 'POST',
        body: body ? JSON.stringify(body) : undefined,
      });
      if (successMsg) setActionNotice(successMsg);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Action failed');
    } finally {
      setBusyAction(null);
    }
  };

  const leadingTeam = currentAp?.leadingTeamId
    ? teams.find((t) => t.id === currentAp.leadingTeamId) ?? null
    : null;

  const parsedCustomAmount = Number(customBidAmount);
  const effectiveBidAmount =
    Number.isFinite(parsedCustomAmount) && parsedCustomAmount >= nextValidBid
      ? Math.round(parsedCustomAmount)
      : nextValidBid;

  const auctionStatusLabel = !currentAp
    ? 'Awaiting Next Player'
    : currentAp.biddingState === 'LIVE'
      ? 'Live Bidding'
      : currentAp.biddingState === 'PAUSED'
        ? 'Bidding Paused'
        : currentAp.biddingState === 'CLOSED'
          ? 'Bidding Closed · Awaiting Decision'
          : currentAp.biddingState;

  return (
    <div className="space-y-8 pb-16">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
            Live Auction Room
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Real-time synchronized bidding floor ·{' '}
            {wsConnected ? 'Live stream connected' : 'Reconnecting live stream...'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs font-mono-num text-slate-300">
          <span>Start: {settings?.startingBid ?? 2} cr</span>
          <span aria-hidden="true">·</span>
          <span>Step: +{settings?.bidIncrement ?? 2} cr</span>
          <span aria-hidden="true">·</span>
          <span>Max Cap: {settings?.maxPlayerBid ?? 70} cr</span>
        </div>
      </div>

      {/* Operator Feedback Banners */}
      {actionError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/40 bg-rose-950/50 px-4 py-3 text-sm text-rose-200 flex items-center gap-3"
        >
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}
      {actionNotice && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/50 px-4 py-3 text-sm text-emerald-200 flex items-center gap-3">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{actionNotice}</span>
        </div>
      )}

      {/* Main Auditorium Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left 8 Cols: Active Player Spotlight + Team Bidding Buttons */}
        <div className="xl:col-span-8 space-y-6">
          {/* Active Player Card */}
          <div className="rounded-2xl border border-white/15 bg-[#0D1426] p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-5 border-b border-white/10">
              <div className="flex items-center gap-2.5 text-sm font-semibold">
                <Gavel className="w-4 h-4 text-amber-400" />
                <span
                  className={
                    currentAp?.biddingState === 'LIVE'
                      ? 'text-amber-400'
                      : currentAp?.biddingState === 'PAUSED'
                        ? 'text-sky-400'
                        : 'text-slate-300'
                  }
                >
                  {auctionStatusLabel}
                </span>
                {currentAp && currentAp.round > 1 && (
                  <span className="text-xs text-slate-400 font-normal">
                    · Re-Auction Round {currentAp.round}
                  </span>
                )}
              </div>

              {/* Countdown Timer */}
              <div className="flex items-center gap-2 font-mono-num">
                <Clock
                  className={`w-4 h-4 ${
                    countdownRemaining <= 5 && currentAp?.biddingState === 'LIVE'
                      ? 'text-rose-400'
                      : 'text-slate-400'
                  }`}
                />
                <span
                  className={`text-xl font-bold ${
                    countdownRemaining <= 5 && currentAp?.biddingState === 'LIVE'
                      ? 'text-rose-400'
                      : 'text-white'
                  }`}
                >
                  {currentAp ? `${String(countdownRemaining).padStart(2, '0')}s` : '--'}
                </span>
              </div>
            </div>

            {currentAp ? (
              <div className="mt-6 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
                <div className="md:col-span-7 flex items-center gap-5">
                  <PlayerAvatar
                    name={currentAp.player.studentName}
                    photoUrl={currentAp.player.photoUrl}
                    size="xl"
                  />
                  <div className="min-w-0">
                    <div className="font-mono-num text-xs text-amber-400 font-semibold">
                      {currentAp.player.playerCode}
                    </div>
                    <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-white mt-1 leading-tight">
                      {currentAp.player.studentName}
                    </h2>
                    <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-slate-300">
                      <span className="font-semibold text-white">
                        {currentAp.player.playingRole}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {currentAp.player.course} {currentAp.player.academicYear}
                      </span>
                    </div>
                    <div className="mt-4 text-xs text-slate-400">
                      Starting Price:{' '}
                      <span className="font-mono-num font-semibold text-slate-200">
                        {currentAp.startingPrice} credits
                      </span>
                    </div>
                  </div>
                </div>

                {/* Highest Bid & Leading Team */}
                <div className="md:col-span-5 rounded-xl border border-white/10 bg-[#070A12] p-5">
                  <div className="text-xs text-slate-400">
                    {currentAp.currentBid > 0
                      ? 'Current Highest Bid'
                      : 'Opening Bid Required'}
                  </div>
                  <div className="font-mono-num text-4xl sm:text-5xl font-bold text-amber-400 mt-1">
                    {currentAp.currentBid > 0
                      ? `${currentAp.currentBid} cr`
                      : `${currentAp.startingPrice} cr`}
                  </div>

                  <div className="mt-4 pt-4 border-t border-white/10">
                    <div className="text-xs text-slate-400 mb-1.5">
                      Leading Team
                    </div>
                    {leadingTeam ? (
                      <div className="flex items-center gap-3">
                        <TeamCrest slug={leadingTeam.slug} size={34} />
                        <div>
                          <div className="font-display text-lg font-bold text-white leading-tight">
                            {leadingTeam.name}
                          </div>
                          <div className="text-xs font-mono-num text-slate-400">
                            Remaining after bid:{' '}
                            {leadingTeam.remaining - currentAp.currentBid} cr
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="text-sm text-slate-400">
                        No bids placed yet
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="py-10 text-center space-y-4">
                <h2 className="font-display text-2xl font-bold text-white">
                  No Player Currently on the Podium
                </h2>
                <p className="text-sm text-slate-400 max-w-lg mx-auto">
                  {pendingQueue.length > 0
                    ? `${pendingQueue.length} approved MCA 1st Year player(s) are ready in the queue.`
                    : 'Register and approve MCA 1st Year students in the Admin Dashboard to begin live bidding.'}
                </p>
                {pendingQueue.length === 0 && (
                  <button
                    type="button"
                    onClick={() => onNavigate(canOperate ? 'admin' : 'players')}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer"
                  >
                    <span>
                      {canOperate ? 'Register Players in Admin' : 'View Player Pool'}
                    </span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* 4-Team Bidding Pad */}
          <div className="rounded-2xl border border-white/10 bg-[#0D1426] p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="font-display text-xl font-bold text-white">
                  Team Bidding Controls
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Next valid minimum bid:{' '}
                  <span className="font-mono-num font-bold text-amber-400">
                    {nextValidBid} credits
                  </span>
                  {settings && currentAp && nextValidBid > settings.maxPlayerBid
                    ? ` (Max player cap of ${settings.maxPlayerBid} credits reached)`
                    : ''}
                </p>
              </div>

              {canOperate && currentAp?.biddingState === 'LIVE' && (
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="custom-bid-input"
                    className="text-xs text-slate-400 whitespace-nowrap"
                  >
                    Custom Bid (cr):
                  </label>
                  <input
                    id="custom-bid-input"
                    type="number"
                    min={nextValidBid}
                    max={settings?.maxPlayerBid ?? 70}
                    step={1}
                    value={customBidAmount}
                    onChange={(e) => setCustomBidAmount(e.target.value)}
                    className="w-20 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-white/15 font-mono-num text-sm text-white focus:outline-none focus:border-amber-500"
                  />
                </div>
              )}
            </div>

            {!canOperate && (
              <div className="rounded-xl border border-white/10 bg-slate-950/60 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-300">
                <span>
                  {authUser
                    ? `Signed in as ${authUser.email} (Viewer). Only authorized Auction Operators or Admins can place bids.`
                    : 'Spectator Live View. Authorized Auction Operators must sign in to control bidding.'}
                </span>
                {!authUser && (
                  <button
                    type="button"
                    onClick={signIn}
                    className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Operator Sign In
                  </button>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {teams.map((team) => {
                const isLeading = currentAp?.leadingTeamId === team.id;
                const isLive =
                  currentAp?.biddingState === 'LIVE' &&
                  settings?.auctionStatus === 'LIVE';
                const maxCap = settings?.maxPlayerBid ?? 70;
                const exceedsCap = effectiveBidAmount > maxCap;
                const exceedsPurse = effectiveBidAmount > team.remaining;
                const squadFull = team.playersCount >= team.squadLimit;

                let disabledReason = '';
                if (!canOperate) disabledReason = 'Operator access required';
                else if (!currentAp) disabledReason = 'No active player';
                else if (!isLive) disabledReason = 'Bidding not live';
                else if (isLeading) disabledReason = 'Currently leading';
                else if (exceedsCap) disabledReason = `Exceeds ${maxCap} cr cap`;
                else if (squadFull) disabledReason = 'Squad full';
                else if (exceedsPurse) disabledReason = 'Insufficient purse';

                const isDisabled = Boolean(disabledReason) || busyAction !== null;

                return (
                  <button
                    key={team.id}
                    type="button"
                    disabled={isDisabled}
                    onClick={() =>
                      currentAp &&
                      runAction(
                        `bid-${team.id}`,
                        '/api/auction/bid',
                        {
                          auctionPlayerId: currentAp.id,
                          teamId: team.id,
                          amount: effectiveBidAmount,
                        },
                        `${team.name} bid ${effectiveBidAmount} cr`
                      )
                    }
                    className={`rounded-xl border p-4 text-left transition-all ${
                      isLeading
                        ? 'border-amber-400 bg-amber-500/10'
                        : isDisabled
                          ? 'border-white/5 bg-slate-950/60 opacity-60 cursor-not-allowed'
                          : 'border-white/15 bg-[#121C33] hover:border-amber-400/70 hover:bg-[#162340] cursor-pointer'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <TeamCrest slug={team.slug} size={40} />
                        <div className="min-w-0">
                          <div className="font-display text-lg font-bold text-white truncate">
                            {team.name}
                          </div>
                          <div className="text-xs font-mono-num text-slate-400">
                            Purse: {team.remaining} cr · Slots: {team.availableSlots}
                          </div>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        {isLeading ? (
                          <span className="font-mono-num text-xs font-bold text-amber-400">
                            LEADING
                          </span>
                        ) : (
                          <span className="font-mono-num text-base font-bold text-white">
                            Bid {effectiveBidAmount} cr
                          </span>
                        )}
                        {disabledReason && !isLeading && (
                          <div className="text-[11px] text-slate-400 mt-0.5">
                            {disabledReason}
                          </div>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Operator Session Controls */}
          {canOperate && (
            <div className="rounded-2xl border border-amber-500/30 bg-[#0D1426] p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="font-display text-xl font-bold text-white">
                  Auction Operator Controls
                </h3>
                <span className="text-xs text-slate-400">
                  Signed in as {authUser?.email} ({authUser?.role})
                </span>
              </div>

              {/* Start Next Player Row */}
              {!currentAp && (
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                  <select
                    value={selectedQueuePlayerId}
                    onChange={(e) => setSelectedQueuePlayerId(e.target.value)}
                    disabled={pendingQueue.length === 0}
                    aria-label="Select queued player to start bidding"
                    className="flex-1 rounded-xl bg-slate-950 border border-white/15 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
                  >
                    {pendingQueue.length === 0 ? (
                      <option value="">No queued players available</option>
                    ) : (
                      pendingQueue.map((q) => (
                        <option key={q.id} value={String(q.playerId)}>
                          {q.player.playerCode} — {q.player.studentName} (
                          {q.player.playingRole} · {q.startingPrice} cr
                          {q.round > 1 ? ` · Round ${q.round}` : ''})
                        </option>
                      ))
                    )}
                  </select>

                  <button
                    type="button"
                    disabled={!selectedQueuePlayerId || busyAction !== null}
                    onClick={() =>
                      runAction(
                        'start',
                        '/api/auction/start',
                        { playerId: Number(selectedQueuePlayerId) },
                        'Live bidding started'
                      )
                    }
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Play className="w-4 h-4" />
                    <span>Start Bidding</span>
                  </button>
                </div>
              )}

              {/* Active Player Controls */}
              {currentAp && (
                <div className="flex flex-wrap items-center gap-3">
                  {currentAp.biddingState === 'LIVE' && (
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() =>
                        runAction(
                          'pause',
                          '/api/auction/pause',
                          undefined,
                          'Bidding paused'
                        )
                      }
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-white text-sm font-medium cursor-pointer whitespace-nowrap"
                    >
                      <Pause className="w-4 h-4 text-sky-400" />
                      <span>Pause Bidding</span>
                    </button>
                  )}

                  {currentAp.biddingState === 'PAUSED' && (
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() =>
                        runAction(
                          'resume',
                          '/api/auction/resume',
                          undefined,
                          'Bidding resumed'
                        )
                      }
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-sm font-semibold cursor-pointer whitespace-nowrap"
                    >
                      <Play className="w-4 h-4" />
                      <span>Resume Bidding</span>
                    </button>
                  )}

                  {(currentAp.biddingState === 'LIVE' ||
                    currentAp.biddingState === 'PAUSED') && (
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() =>
                        runAction(
                          'close',
                          '/api/auction/close',
                          undefined,
                          'Bidding closed — confirm SOLD or UNSOLD'
                        )
                      }
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 text-sm font-semibold cursor-pointer whitespace-nowrap"
                    >
                      <Square className="w-4 h-4" />
                      <span>Close Bidding</span>
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={
                      busyAction !== null ||
                      currentAp.currentBid <= 0 ||
                      currentAp.leadingTeamId == null
                    }
                    onClick={() =>
                      runAction(
                        'sold',
                        '/api/auction/sold',
                        { auctionPlayerId: currentAp.id },
                        `Confirmed SOLD to ${leadingTeam?.name ?? 'Team'} for ${currentAp.currentBid} cr`
                      )
                    }
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 text-sm font-bold cursor-pointer whitespace-nowrap"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>
                      Confirm SOLD
                      {currentAp.currentBid > 0
                        ? ` (${currentAp.currentBid} cr)`
                        : ''}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() =>
                      runAction(
                        'unsold',
                        '/api/auction/unsold',
                        { auctionPlayerId: currentAp.id },
                        'Marked UNSOLD (no credits deducted)'
                      )
                    }
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 text-sm font-semibold cursor-pointer whitespace-nowrap"
                  >
                    <XCircle className="w-4 h-4" />
                    <span>Mark UNSOLD</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right 4 Cols: Live Bidding History + Upcoming Queue */}
        <div className="xl:col-span-4 space-y-6">
          {/* Bidding History for Current Player */}
          <div className="rounded-2xl border border-white/10 bg-[#0D1426] overflow-hidden">
            <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-white">
                Current Player Bid Log
              </h3>
              <span className="font-mono-num text-xs text-slate-400">
                {currentBids.length} bid{currentBids.length === 1 ? '' : 's'}
              </span>
            </div>

            {currentBids.length === 0 ? (
              <div className="p-6 text-center text-sm text-slate-400">
                {currentAp
                  ? `Waiting for opening bid at ${currentAp.startingPrice} credits.`
                  : 'Bids will stream here live once a player enters the podium.'}
              </div>
            ) : (
              <div className="max-h-72 overflow-y-auto divide-y divide-white/5">
                {currentBids.map((bid) => (
                  <div
                    key={bid.id}
                    className="px-5 py-3 flex items-center justify-between gap-3 text-sm"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="font-mono-num text-xs text-slate-500 w-6">
                        #{bid.bidSequence}
                      </span>
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: bid.teamPrimaryColor }}
                      />
                      <span className="font-medium text-white truncate">
                        {bid.teamName}
                      </span>
                    </div>
                    <span className="font-mono-num font-bold text-amber-400 shrink-0">
                      {bid.bidAmount} cr
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Upcoming Queue */}
          <div className="rounded-2xl border border-white/10 bg-[#0D1426] overflow-hidden">
            <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-white">
                Up Next in Queue
              </h3>
              <span className="font-mono-num text-xs text-slate-400">
                {pendingQueue.length} waiting
              </span>
            </div>

            {pendingQueue.length === 0 ? (
              <div className="p-6 text-center text-sm text-slate-400">
                No pending MCA 1st Year players in queue.
              </div>
            ) : (
              <div className="max-h-80 overflow-y-auto divide-y divide-white/5">
                {pendingQueue.slice(0, 12).map((q) => (
                  <div
                    key={q.id}
                    className="px-5 py-3 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <PlayerAvatar
                        name={q.player.studentName}
                        photoUrl={q.player.photoUrl}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-white truncate">
                          {q.player.studentName}
                        </div>
                        <div className="text-xs text-slate-400">
                          <span className="font-mono-num">{q.player.playerCode}</span>
                          {' · '}
                          {q.player.playingRole}
                        </div>
                      </div>
                    </div>

                    {canOperate && !currentAp ? (
                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={() =>
                          runAction(
                            `start-${q.playerId}`,
                            '/api/auction/start',
                            { playerId: q.playerId },
                            `Started bidding for ${q.player.studentName}`
                          )
                        }
                        className="px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500 text-amber-300 hover:text-slate-950 text-xs font-semibold transition-colors cursor-pointer shrink-0"
                      >
                        Start
                      </button>
                    ) : (
                      <span className="font-mono-num text-xs text-slate-400 shrink-0">
                        {q.startingPrice} cr
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
