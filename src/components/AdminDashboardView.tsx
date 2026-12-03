import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Download,
  Edit3,
  Lock,
  LogIn,
  LogOut,
  Plus,
  RotateCcw,
  Shield,
  Trash2,
  Upload,
} from 'lucide-react';
import { useAuction } from '../context/AuctionContext';
import { PlayerAvatar, TeamCrest } from './BrandVisuals';
import type {
  AdminUserRecord,
  AuditLogRecord,
  PlayerRecord,
  PlayingRole,
  UserRole,
} from '../shared/types';
import type { AppSection } from './HomeView';

type AdminTab = 'players' | 'rules' | 'reports' | 'governance';

const ROLES: PlayingRole[] = [
  'Batsman',
  'Bowler',
  'All-Rounder',
  'Wicket-Keeper',
];

async function compressPhotoFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxDim = 320;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = () => reject(new Error('Invalid image file'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

export function AdminDashboardView({
  onNavigate,
}: {
  onNavigate: (section: AppSection) => void;
}) {
  const {
    snapshot,
    authUser,
    authLoading,
    authError,
    signIn,
    signOut,
    apiRequest,
  } = useAuction();

  const [activeTab, setActiveTab] = useState<AdminTab>('players');
  const [feedback, setFeedback] = useState<{
    type: 'error' | 'success';
    text: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);

  // Registration state
  const [studentName, setStudentName] = useState('');
  const [playingRole, setPlayingRole] = useState<PlayingRole>('All-Rounder');
  const [basePrice, setBasePrice] = useState<string>('2');
  const [photoUrl, setPhotoUrl] = useState<string>('');
  const [approved, setApproved] = useState(true);
  const [bulkText, setBulkText] = useState('');
  const [showBulk, setShowBulk] = useState(false);

  // Edit player inline modal state
  const [editingPlayer, setEditingPlayer] = useState<PlayerRecord | null>(null);
  const [editName, setEditName] = useState('');
  const [editRole, setEditRole] = useState<PlayingRole>('Batsman');
  const [editBasePrice, setEditBasePrice] = useState('2');
  const [editApproved, setEditApproved] = useState(true);

  // Rules state
  const settings = snapshot?.settings;
  const [pursePerTeam, setPursePerTeam] = useState('100');
  const [startingBid, setStartingBid] = useState('2');
  const [bidIncrement, setBidIncrement] = useState('2');
  const [maxPlayerBid, setMaxPlayerBid] = useState('70');
  const [squadLimitPerTeam, setSquadLimitPerTeam] = useState('12');
  const [countdownSeconds, setCountdownSeconds] = useState('30');
  const [correctionReason, setCorrectionReason] = useState('');

  // Team captain edits
  const [captainEdits, setCaptainEdits] = useState<Record<number, string>>({});

  // Governance state
  const [users, setUsers] = useState<AdminUserRecord[]>([]);
  const [logs, setLogs] = useState<AuditLogRecord[]>([]);
  const [govLoading, setGovLoading] = useState(false);

  useEffect(() => {
    if (settings) {
      setPursePerTeam(String(settings.pursePerTeam));
      setStartingBid(String(settings.startingBid));
      setBidIncrement(String(settings.bidIncrement));
      setMaxPlayerBid(String(settings.maxPlayerBid));
      setSquadLimitPerTeam(String(settings.squadLimitPerTeam));
      setCountdownSeconds(String(settings.countdownSeconds));
      setBasePrice(String(settings.startingBid));
    }
  }, [
    settings?.pursePerTeam,
    settings?.startingBid,
    settings?.bidIncrement,
    settings?.maxPlayerBid,
    settings?.squadLimitPerTeam,
    settings?.countdownSeconds,
  ]);

  useEffect(() => {
    if (snapshot?.teams) {
      const next: Record<number, string> = {};
      for (const t of snapshot.teams) {
        next[t.id] = t.captainName ?? '';
      }
      setCaptainEdits(next);
    }
  }, [snapshot?.teams]);

  const loadGovernance = async () => {
    if (authUser?.role !== 'ADMIN') return;
    setGovLoading(true);
    try {
      const data = await apiRequest<{
        users: AdminUserRecord[];
        logs: AuditLogRecord[];
      }>('/api/admin/governance');
      setUsers(data.users);
      setLogs(data.logs);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to load audit logs',
      });
    } finally {
      setGovLoading(false);
    }
  };

  useEffect(() => {
    if (authUser?.role === 'ADMIN' && activeTab === 'governance') {
      loadGovernance();
    }
  }, [authUser?.role, activeTab]);

  if (authLoading) {
    return (
      <div className="rounded-2xl border border-white/10 bg-[#0D1426] p-10 text-center text-sm text-slate-300">
        Verifying administrator session...
      </div>
    );
  }

  if (!authUser) {
    return (
      <div className="max-w-lg mx-auto my-8 rounded-2xl border border-white/10 bg-[#0D1426] p-8 text-center space-y-5">
        <div className="w-12 h-12 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center mx-auto">
          <Shield className="w-6 h-6" />
        </div>
        <div>
          <h1 className="font-display text-3xl font-bold text-white">
            Admin &amp; Operator Sign-In
          </h1>
          <p className="text-sm text-slate-400 mt-2">
            Sign in with your authorized Google account to register MCA 1st Year
            players, configure purse rules, and operate the live auction.
          </p>
        </div>

        {authError && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-950/50 px-4 py-3 text-xs text-rose-200">
            {authError}
          </div>
        )}

        <button
          type="button"
          onClick={signIn}
          className="inline-flex items-center justify-center gap-2.5 w-full px-5 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer"
        >
          <LogIn className="w-4 h-4" />
          <span>Sign In with Google</span>
        </button>
      </div>
    );
  }

  if (authUser.role !== 'ADMIN') {
    return (
      <div className="max-w-xl mx-auto my-8 rounded-2xl border border-white/10 bg-[#0D1426] p-8 space-y-5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-white">
              Account Access: {authUser.role}
            </h1>
            <p className="text-sm text-slate-400 mt-1">{authUser.email}</p>
          </div>
          <button
            type="button"
            onClick={signOut}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-xs text-slate-200 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>

        <p className="text-sm text-slate-300 leading-relaxed">
          {authUser.role === 'OPERATOR'
            ? 'Your account has Auction Operator privileges. You can manage live bidding, start/pause rounds, and confirm SOLD or UNSOLD outcomes in the Live Auction Room.'
            : 'Your account currently has Viewer access. Ask the Head Administrator to grant you ADMIN or OPERATOR permissions from the Access & Audit Logs panel.'}
        </p>

        {authUser.role === 'OPERATOR' && (
          <button
            type="button"
            onClick={() => onNavigate('auction')}
            className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm cursor-pointer"
          >
            Go to Live Auction Room
          </button>
        )}
      </div>
    );
  }

  const players = snapshot?.players ?? [];
  const teams = snapshot?.teams ?? [];

  const handleRegisterSingle = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      await apiRequest('/api/players', {
        method: 'POST',
        body: JSON.stringify({
          studentName,
          course: 'MCA',
          academicYear: '1st Year',
          playingRole,
          basePrice: Number(basePrice),
          photoUrl: photoUrl || null,
          approved,
          addToQueue: approved,
        }),
      });
      setStudentName('');
      setPhotoUrl('');
      setFeedback({
        type: 'success',
        text: `Registered MCA 1st Year player "${studentName.trim()}".`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Registration failed',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleBulkImport = async () => {
    const lines = bulkText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) {
      setFeedback({
        type: 'error',
        text: 'Paste at least one line in "Student Name, Role" format.',
      });
      return;
    }

    const parsed: Array<{
      studentName: string;
      course: string;
      academicYear: string;
      playingRole: PlayingRole;
      basePrice: number;
      approved: boolean;
      addToQueue: boolean;
    }> = [];

    for (const line of lines) {
      const parts = line.split(',').map((s) => s.trim());
      const name = parts[0];
      const rawRole = (parts[1] || 'All-Rounder').toLowerCase();
      let role: PlayingRole = 'All-Rounder';
      if (rawRole.includes('bat')) role = 'Batsman';
      else if (rawRole.includes('bowl')) role = 'Bowler';
      else if (rawRole.includes('keep') || rawRole.includes('wk'))
        role = 'Wicket-Keeper';
      parsed.push({
        studentName: name,
        course: 'MCA',
        academicYear: '1st Year',
        playingRole: role,
        basePrice: Number(basePrice) || 2,
        approved: true,
        addToQueue: true,
      });
    }

    setBusy(true);
    setFeedback(null);
    try {
      await apiRequest('/api/players', {
        method: 'POST',
        body: JSON.stringify({ players: parsed }),
      });
      setBulkText('');
      setShowBulk(false);
      setFeedback({
        type: 'success',
        text: `Registered and queued ${parsed.length} MCA 1st Year students.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Bulk import failed',
      });
    } finally {
      setBusy(false);
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressPhotoFile(file);
      setPhotoUrl(dataUrl);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not process image',
      });
    }
  };

  const startEditPlayer = (p: PlayerRecord) => {
    setEditingPlayer(p);
    setEditName(p.studentName);
    setEditRole(p.playingRole);
    setEditBasePrice(String(p.basePrice));
    setEditApproved(p.approved);
  };

  const saveEditPlayer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPlayer) return;
    setBusy(true);
    setFeedback(null);
    try {
      await apiRequest(`/api/players/${editingPlayer.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          studentName: editName,
          playingRole: editRole,
          basePrice:
            editingPlayer.status === 'SOLD' || editingPlayer.status === 'LIVE'
              ? undefined
              : Number(editBasePrice),
          approved: editApproved,
        }),
      });
      setEditingPlayer(null);
      setFeedback({ type: 'success', text: 'Player profile updated.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Update failed',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSaveRules = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      await apiRequest('/api/settings', {
        method: 'PUT',
        body: JSON.stringify({
          pursePerTeam: Number(pursePerTeam),
          startingBid: Number(startingBid),
          bidIncrement: Number(bidIncrement),
          maxPlayerBid: Number(maxPlayerBid),
          squadLimitPerTeam: Number(squadLimitPerTeam),
          countdownSeconds: Number(countdownSeconds),
          correctionReason: correctionReason.trim() || undefined,
        }),
      });
      setCorrectionReason('');
      setFeedback({
        type: 'success',
        text: 'Auction rules and team purses saved.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to update rules',
      });
    } finally {
      setBusy(false);
    }
  };

  const exportFullReport = () => {
    const header = [
      'Player ID',
      'Student Name',
      'Course',
      'Year',
      'Playing Role',
      'Base Price',
      'Status',
      'Final Price',
      'Winning Team',
    ];
    const rows = players.map((p) => [
      p.playerCode,
      `"${p.studentName.replace(/"/g, '""')}"`,
      p.course,
      p.academicYear,
      p.playingRole,
      String(p.basePrice),
      p.status,
      p.soldPrice != null ? String(p.soldPrice) : '0',
      `"${(p.soldTeamName ?? 'None').replace(/"/g, '""')}"`,
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ccl-complete-auction-report.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8 pb-16">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
            Admin Control Center
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Signed in as <span className="text-slate-200">{authUser.email}</span> ·
            Administrator
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('auction')}
            className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs cursor-pointer whitespace-nowrap"
          >
            Open Live Auction Room
          </button>
          <button
            type="button"
            onClick={signOut}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-xs text-slate-200 cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Admin Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-[#0D1426] border border-white/10 w-fit">
        {(
          [
            { id: 'players', label: 'Players & Registration' },
            { id: 'rules', label: 'Auction Rules & Teams' },
            { id: 'reports', label: 'Squads & Reports' },
            { id: 'governance', label: 'Access & Audit Logs' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === tab.id
                ? 'bg-amber-500 text-slate-950 font-semibold'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {feedback && (
        <div
          role="alert"
          className={`rounded-xl border px-4 py-3 text-sm flex items-center gap-3 ${
            feedback.type === 'error'
              ? 'border-rose-500/40 bg-rose-950/50 text-rose-200'
              : 'border-emerald-500/40 bg-emerald-950/50 text-emerald-200'
          }`}
        >
          {feedback.type === 'error' ? (
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* TAB 1: PLAYERS & REGISTRATION */}
      {activeTab === 'players' && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Registration Form */}
            <form
              onSubmit={handleRegisterSingle}
              className="lg:col-span-5 rounded-2xl border border-white/10 bg-[#0D1426] p-6 space-y-4"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-xl font-bold text-white">
                  Register MCA 1st Year Student
                </h2>
                <button
                  type="button"
                  onClick={() => setShowBulk(!showBulk)}
                  className="text-xs text-amber-400 hover:text-amber-300 font-medium cursor-pointer"
                >
                  {showBulk ? 'Single Form' : 'Bulk Paste List'}
                </button>
              </div>

              {!showBulk ? (
                <>
                  <div>
                    <label
                      htmlFor="reg-name"
                      className="block text-xs text-slate-400 mb-1"
                    >
                      Student Name
                    </label>
                    <input
                      id="reg-name"
                      type="text"
                      required
                      value={studentName}
                      onChange={(e) => setStudentName(e.target.value)}
                      placeholder="Full name of MCA 1st Year student"
                      className="w-full rounded-xl bg-slate-950 border border-white/15 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <span className="block text-xs text-slate-400 mb-1">
                        Eligibility (Locked)
                      </span>
                      <div className="rounded-xl bg-slate-950/60 border border-white/10 px-3.5 py-2.5 text-sm text-slate-300">
                        MCA · 1st Year
                      </div>
                    </div>
                    <div>
                      <label
                        htmlFor="reg-role"
                        className="block text-xs text-slate-400 mb-1"
                      >
                        Playing Role
                      </label>
                      <select
                        id="reg-role"
                        value={playingRole}
                        onChange={(e) =>
                          setPlayingRole(e.target.value as PlayingRole)
                        }
                        className="w-full rounded-xl bg-slate-950 border border-white/15 px-3 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
                      >
                        {ROLES.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="reg-base"
                        className="block text-xs text-slate-400 mb-1"
                      >
                        Base Price (credits)
                      </label>
                      <input
                        id="reg-base"
                        type="number"
                        min={1}
                        max={settings?.maxPlayerBid ?? 70}
                        value={basePrice}
                        onChange={(e) => setBasePrice(e.target.value)}
                        className="w-full rounded-xl bg-slate-950 border border-white/15 px-3.5 py-2.5 font-mono-num text-sm text-white focus:outline-none focus:border-amber-500"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="reg-photo"
                        className="block text-xs text-slate-400 mb-1"
                      >
                        Photo URL (optional)
                      </label>
                      <input
                        id="reg-photo"
                        type="text"
                        value={photoUrl.startsWith('data:') ? '' : photoUrl}
                        onChange={(e) => setPhotoUrl(e.target.value)}
                        placeholder="https://... or upload"
                        className="w-full rounded-xl bg-slate-950 border border-white/15 px-3 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                      <Upload className="w-3.5 h-3.5 text-amber-400" />
                      <span>
                        {photoUrl.startsWith('data:')
                          ? 'Photo attached'
                          : 'Upload Photo (optional)'}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handlePhotoUpload}
                        className="hidden"
                      />
                    </label>

                    <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={approved}
                        onChange={(e) => setApproved(e.target.checked)}
                        className="accent-amber-500"
                      />
                      <span>Approve &amp; Queue Immediately</span>
                    </label>
                  </div>

                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-semibold text-sm transition-colors cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Register Player</span>
                  </button>
                </>
              ) : (
                <div className="space-y-4">
                  <p className="text-xs text-slate-400">
                    Enter one MCA 1st Year student per line:{' '}
                    <span className="font-mono-num text-slate-200">
                      Student Name, Playing Role
                    </span>
                  </p>
                  <textarea
                    rows={6}
                    value={bulkText}
                    onChange={(e) => setBulkText(e.target.value)}
                    placeholder={
                      'Aarav Panda, Batsman\nRohan Behera, Bowler\nSubham Das, All-Rounder\nNikhil Nayak, Wicket-Keeper'
                    }
                    className="w-full rounded-xl bg-slate-950 border border-white/15 p-3 text-sm text-white focus:outline-none focus:border-amber-500"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleBulkImport}
                    className="w-full px-5 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-semibold text-sm cursor-pointer"
                  >
                    Import &amp; Queue MCA 1st Year Batch
                  </button>
                </div>
              )}
            </form>

            {/* Roster Table */}
            <div className="lg:col-span-7 rounded-2xl border border-white/10 bg-[#0D1426] overflow-hidden">
              <div className="px-5 py-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-xl font-bold text-white">
                    MCA 1st Year Roster ({players.length})
                  </h2>
                  <p className="text-xs text-slate-400">
                    Approve, edit, queue, or re-queue unsold players
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busy || players.length === 0}
                  onClick={async () => {
                    setBusy(true);
                    setFeedback(null);
                    try {
                      await apiRequest('/api/players/queue', {
                        method: 'POST',
                        body: JSON.stringify({}),
                      });
                      setFeedback({
                        type: 'success',
                        text: 'All approved available players added to auction queue.',
                      });
                    } catch (err) {
                      setFeedback({
                        type: 'error',
                        text: err instanceof Error ? err.message : 'Queue error',
                      });
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="px-3.5 py-2 rounded-lg border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 disabled:opacity-40 text-xs font-semibold text-amber-300 cursor-pointer whitespace-nowrap"
                >
                  Queue All Approved
                </button>
              </div>

              {players.length === 0 ? (
                <div className="p-10 text-center text-sm text-slate-400">
                  No students registered yet. Use the form on the left to add MCA
                  1st Year players.
                </div>
              ) : (
                <div className="max-h-[540px] overflow-y-auto divide-y divide-white/5">
                  {players.map((p) => (
                    <div
                      key={p.id}
                      className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 hover:bg-white/[0.02]"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <PlayerAvatar
                          name={p.studentName}
                          photoUrl={p.photoUrl}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-white truncate">
                            {p.studentName}
                          </div>
                          <div className="text-xs text-slate-400">
                            <span className="font-mono-num text-amber-300/90">
                              {p.playerCode}
                            </span>
                            {' · '}
                            {p.playingRole}
                            {' · '}
                            <span className="font-mono-num">{p.basePrice} cr</span>
                            {' · '}
                            <span
                              className={
                                p.status === 'SOLD'
                                  ? 'text-emerald-400'
                                  : p.status === 'UNSOLD'
                                    ? 'text-rose-400'
                                    : 'text-slate-300'
                              }
                            >
                              {p.status}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {p.status === 'UNSOLD' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={async () => {
                              setBusy(true);
                              try {
                                await apiRequest(`/api/players/${p.id}/requeue`, {
                                  method: 'POST',
                                });
                                setFeedback({
                                  type: 'success',
                                  text: `Returned ${p.studentName} to auction queue.`,
                                });
                              } catch (err) {
                                setFeedback({
                                  type: 'error',
                                  text:
                                    err instanceof Error
                                      ? err.message
                                      : 'Failed to re-queue',
                                });
                              } finally {
                                setBusy(false);
                              }
                            }}
                            title="Return UNSOLD player to queue"
                            className="p-2 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 text-amber-300 cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => startEditPlayer(p)}
                          title="Edit player"
                          className="p-2 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 text-slate-200 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>

                        {p.status !== 'SOLD' && p.status !== 'LIVE' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={async () => {
                              setBusy(true);
                              try {
                                await apiRequest(`/api/players/${p.id}`, {
                                  method: 'DELETE',
                                });
                                setFeedback({
                                  type: 'success',
                                  text: `Removed ${p.studentName}.`,
                                });
                              } catch (err) {
                                setFeedback({
                                  type: 'error',
                                  text:
                                    err instanceof Error
                                      ? err.message
                                      : 'Delete failed',
                                });
                              } finally {
                                setBusy(false);
                              }
                            }}
                            title="Remove player"
                            className="p-2 rounded-lg border border-white/10 bg-white/5 hover:bg-rose-500/20 text-rose-300 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Inline Edit Drawer */}
          {editingPlayer && (
            <form
              onSubmit={saveEditPlayer}
              className="rounded-2xl border border-amber-500/40 bg-[#0D1426] p-6 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display text-xl font-bold text-white">
                  Edit Player: {editingPlayer.playerCode}
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingPlayer(null)}
                  className="text-xs text-slate-400 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="rounded-xl bg-slate-950 border border-white/15 px-3 py-2 text-sm text-white"
                />
                <select
                  value={editRole}
                  onChange={(e) => setEditRole(e.target.value as PlayingRole)}
                  className="rounded-xl bg-slate-950 border border-white/15 px-3 py-2 text-sm text-white"
                >
                  {ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={1}
                  max={settings?.maxPlayerBid ?? 70}
                  disabled={
                    editingPlayer.status === 'SOLD' ||
                    editingPlayer.status === 'LIVE'
                  }
                  value={editBasePrice}
                  onChange={(e) => setEditBasePrice(e.target.value)}
                  className="rounded-xl bg-slate-950 border border-white/15 px-3 py-2 font-mono-num text-sm text-white disabled:opacity-50"
                />
                <label className="inline-flex items-center gap-2 text-sm text-slate-200">
                  <input
                    type="checkbox"
                    checked={editApproved}
                    onChange={(e) => setEditApproved(e.target.checked)}
                    className="accent-amber-500"
                  />
                  <span>Approved</span>
                </label>
              </div>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Save Changes</span>
              </button>
            </form>
          )}
        </div>
      )}

      {/* TAB 2: AUCTION RULES & TEAMS */}
      {activeTab === 'rules' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSaveRules}
            className="lg:col-span-6 rounded-2xl border border-white/10 bg-[#0D1426] p-6 space-y-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl font-bold text-white">
                  Purse &amp; Bidding Rule Configuration
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  Default CCL settings: 100 cr purse, 2 cr start, +2 cr increment,
                  70 cr max player cap.
                </p>
              </div>
              {settings?.rulesLocked && (
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-400 shrink-0">
                  <Lock className="w-3.5 h-3.5" />
                  <span>Locked</span>
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  Purse Per Team (cr)
                </label>
                <input
                  type="number"
                  min={10}
                  value={pursePerTeam}
                  onChange={(e) => setPursePerTeam(e.target.value)}
                  className="w-full rounded-xl bg-slate-950 border border-white/15 px-3.5 py-2.5 font-mono-num text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  Starting Bid (cr)
                </label>
                <input
                  type="number"
                  min={1}
                  value={startingBid}
                  onChange={(e) => setStartingBid(e.target.value)}
                  className="w-full rounded-xl bg-slate-950 border border-white/15 px-3.5 py-2.5 font-mono-num text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  Minimum Increment (cr)
                </label>
                <input
                  type="number"
                  min={1}
                  value={bidIncrement}
                  onChange={(e) => setBidIncrement(e.target.value)}
                  className="w-full rounded-xl bg-slate-950 border border-white/15 px-3.5 py-2.5 font-mono-num text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  Max Bid Per Player (cr)
                </label>
                <input
                  type="number"
                  min={1}
                  value={maxPlayerBid}
                  onChange={(e) => setMaxPlayerBid(e.target.value)}
                  className="w-full rounded-xl bg-slate-950 border border-white/15 px-3.5 py-2.5 font-mono-num text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  Squad Limit Per Team
                </label>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={squadLimitPerTeam}
                  onChange={(e) => setSquadLimitPerTeam(e.target.value)}
                  className="w-full rounded-xl bg-slate-950 border border-white/15 px-3.5 py-2.5 font-mono-num text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  Countdown Timer (sec)
                </label>
                <input
                  type="number"
                  min={5}
                  max={300}
                  value={countdownSeconds}
                  onChange={(e) => setCountdownSeconds(e.target.value)}
                  className="w-full rounded-xl bg-slate-950 border border-white/15 px-3.5 py-2.5 font-mono-num text-sm text-white"
                />
              </div>
            </div>

            {settings?.rulesLocked && (
              <div>
                <label className="block text-xs text-amber-300 mb-1">
                  Authorized Correction Reason (Required because bidding has
                  started)
                </label>
                <input
                  type="text"
                  required
                  minLength={5}
                  value={correctionReason}
                  onChange={(e) => setCorrectionReason(e.target.value)}
                  placeholder="Describe why rule adjustment is authorized..."
                  className="w-full rounded-xl bg-slate-950 border border-amber-500/40 px-3.5 py-2.5 text-sm text-white"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="px-5 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-semibold text-sm cursor-pointer"
            >
              {settings?.rulesLocked
                ? 'Record Authorized Rule Correction'
                : 'Save Auction Rules'}
            </button>
          </form>

          {/* Team Captain Management */}
          <div className="lg:col-span-6 rounded-2xl border border-white/10 bg-[#0D1426] p-6 space-y-4">
            <h2 className="font-display text-2xl font-bold text-white">
              Franchise Captains
            </h2>
            <div className="space-y-3">
              {teams.map((t) => (
                <div
                  key={t.id}
                  className="rounded-xl border border-white/10 bg-slate-950/50 p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3">
                    <TeamCrest slug={t.slug} size={36} />
                    <div>
                      <div className="font-medium text-white text-sm">
                        {t.name}
                      </div>
                      <div className="text-xs font-mono-num text-slate-400">
                        Purse: {t.remaining}/{t.initialPurse} cr
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={captainEdits[t.id] ?? ''}
                      onChange={(e) =>
                        setCaptainEdits((prev) => ({
                          ...prev,
                          [t.id]: e.target.value,
                        }))
                      }
                      placeholder="Captain name"
                      className="w-40 rounded-lg bg-slate-950 border border-white/15 px-3 py-1.5 text-xs text-white"
                    />
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          await apiRequest(`/api/teams/${t.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({
                              captainName: captainEdits[t.id] ?? '',
                            }),
                          });
                          setFeedback({
                            type: 'success',
                            text: `Saved captain for ${t.name}.`,
                          });
                        } catch (err) {
                          setFeedback({
                            type: 'error',
                            text:
                              err instanceof Error ? err.message : 'Save failed',
                          });
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium text-white cursor-pointer"
                    >
                      Save
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: REPORTS & SQUADS */}
      {activeTab === 'reports' && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-white/10 bg-[#0D1426] p-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-bold text-white">
                Export Official CCL Auction Report
              </h2>
              <p className="text-sm text-slate-400 mt-1">
                Download complete MCA 1st Year roster allocations, winning teams,
                and final prices in CSV format.
              </p>
            </div>
            <button
              type="button"
              onClick={exportFullReport}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Export Complete Report (CSV)</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {teams.map((t) => {
              const members = (snapshot?.squads ?? []).filter(
                (s) => s.teamId === t.id
              );
              return (
                <div
                  key={t.id}
                  className="rounded-2xl border border-white/10 bg-[#0D1426] p-5 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <TeamCrest slug={t.slug} size={36} />
                      <h3 className="font-display text-xl font-bold text-white">
                        {t.name}
                      </h3>
                    </div>
                    <span className="font-mono-num text-sm text-emerald-400 font-bold">
                      {t.remaining} cr left
                    </span>
                  </div>
                  <div className="text-xs font-mono-num text-slate-400">
                    Spent: {t.spent} cr · Players: {t.playersCount}/{t.squadLimit}
                  </div>
                  {members.length === 0 ? (
                    <p className="text-xs text-slate-500 pt-2">No players bought</p>
                  ) : (
                    <div className="divide-y divide-white/5 pt-2">
                      {members.map((m) => (
                        <div
                          key={m.id}
                          className="py-2 flex justify-between text-xs"
                        >
                          <span className="text-slate-200">
                            {m.studentName} ({m.playingRole})
                          </span>
                          <span className="font-mono-num text-amber-400 font-semibold">
                            {m.purchasePrice} cr
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 4: GOVERNANCE & AUDIT LOGS */}
      {activeTab === 'governance' && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-white/10 bg-[#0D1426] overflow-hidden">
            <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
              <h2 className="font-display text-xl font-bold text-white">
                Authorized Users &amp; Operators
              </h2>
              <button
                type="button"
                onClick={loadGovernance}
                className="text-xs text-amber-400 hover:text-amber-300 cursor-pointer"
              >
                Refresh
              </button>
            </div>
            {govLoading ? (
              <div className="p-6 text-sm text-slate-400">Loading users...</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-white/5 text-xs text-slate-400">
                    <tr>
                      <th className="py-3 px-6 font-medium">User</th>
                      <th className="py-3 px-4 font-medium">Email</th>
                      <th className="py-3 px-6 font-medium text-right">Role</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {users.map((u) => (
                      <tr key={u.id}>
                        <td className="py-3 px-6 text-white">
                          {u.displayName || 'User'}
                        </td>
                        <td className="py-3 px-4 text-slate-300 font-mono-num text-xs">
                          {u.email}
                        </td>
                        <td className="py-3 px-6 text-right">
                          <select
                            value={u.role}
                            onChange={async (e) => {
                              const nextRole = e.target.value as UserRole;
                              try {
                                await apiRequest(
                                  `/api/admin/users/${u.id}/role`,
                                  {
                                    method: 'PATCH',
                                    body: JSON.stringify({ role: nextRole }),
                                  }
                                );
                                await loadGovernance();
                              } catch (err) {
                                setFeedback({
                                  type: 'error',
                                  text:
                                    err instanceof Error
                                      ? err.message
                                      : 'Role update failed',
                                });
                              }
                            }}
                            aria-label={`Role for ${u.email}`}
                            className="rounded-lg bg-slate-950 border border-white/15 px-2.5 py-1 text-xs text-white"
                          >
                            <option value="ADMIN">ADMIN</option>
                            <option value="OPERATOR">OPERATOR</option>
                            <option value="VIEWER">VIEWER</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#0D1426] overflow-hidden">
            <div className="px-6 py-4 border-b border-white/10">
              <h2 className="font-display text-xl font-bold text-white">
                Immutable Audit History
              </h2>
            </div>
            <div className="max-h-96 overflow-y-auto divide-y divide-white/5">
              {logs.length === 0 ? (
                <div className="p-6 text-sm text-slate-400">
                  No audit entries recorded yet.
                </div>
              ) : (
                logs.map((log) => (
                  <div
                    key={log.id}
                    className="px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <span className="font-mono-num font-semibold text-amber-400">
                        {log.action}
                      </span>
                      <span className="text-slate-500 mx-2">·</span>
                      <span className="text-slate-200">{log.details}</span>
                    </div>
                    <div className="text-slate-400 font-mono-num shrink-0">
                      {log.actorEmail} ·{' '}
                      {new Date(log.createdAt).toLocaleTimeString()}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
