import { asc, desc, eq, inArray, sql } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  adminUsers,
  auctionBids,
  auctionPlayers,
  auctionResults,
  auctionSettings,
  auditLogs,
  players,
  teamBudgets,
  teams,
  teamSquads,
} from '../db/schema.ts';
import { ensureInitialData } from '../db/seed.ts';
import type {
  AdminUserRecord,
  AuctionQueueItem,
  AuctionResultRecord,
  AuctionSettingsRecord,
  AuctionSnapshot,
  AuditLogRecord,
  BidHistoryItem,
  BiddingState,
  PlayerRecord,
  PlayerStatus,
  PlayingRole,
  TeamSquadMember,
  TeamWithBudget,
  UserRole,
} from '../shared/types.ts';
import type { AuthUserRecord } from '../middleware/auth.ts';

export class AuctionError extends Error {
  statusCode: number;

  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = 'AuctionError';
    this.statusCode = statusCode;
  }
}

const VALID_ROLES: PlayingRole[] = [
  'Batsman',
  'Bowler',
  'All-Rounder',
  'Wicket-Keeper',
];

export function validatePhotoUrl(url?: string | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/assets/') || trimmed.startsWith('/src/assets/')) {
    return trimmed;
  }
  if (/^data:image\/(png|jpeg|jpg|webp);base64,[a-zA-Z0-9+/=]+$/.test(trimmed)) {
    if (trimmed.length > 1_500_000) {
      throw new AuctionError('Uploaded photo must be smaller than 1 MB');
    }
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return trimmed;
    }
  } catch {
    throw new AuctionError('Photo URL must be a valid http(s) URL or image upload');
  }
  throw new AuctionError('Unsupported photo URL scheme');
}

function assertMcaFirstYear(course?: string, academicYear?: string) {
  const c = (course ?? 'MCA').trim().toUpperCase();
  const y = (academicYear ?? '1st Year').trim().toLowerCase();
  if (c !== 'MCA' || (y !== '1st year' && y !== 'first year' && y !== '1')) {
    throw new AuctionError(
      'Only MCA 1st Year students are eligible for the CIME Cricket League Player Auction.'
    );
  }
}

function assertPlayingRole(role: string): PlayingRole {
  if (!VALID_ROLES.includes(role as PlayingRole)) {
    throw new AuctionError(
      `Invalid playing role. Must be one of: ${VALID_ROLES.join(', ')}`
    );
  }
  return role as PlayingRole;
}

export async function getPublicSnapshot(): Promise<AuctionSnapshot> {
  try {
    await ensureInitialData();

    const [
      settingsRows,
      teamRows,
      budgetRows,
      playerRows,
      queueRows,
      bidRows,
      resultRows,
      squadRows,
    ] = await Promise.all([
      db.select().from(auctionSettings).limit(1),
      db.select().from(teams).orderBy(asc(teams.id)),
      db.select().from(teamBudgets),
      db.select().from(players).orderBy(asc(players.id)),
      db
        .select()
        .from(auctionPlayers)
        .orderBy(asc(auctionPlayers.queueOrder), asc(auctionPlayers.id)),
      db.select().from(auctionBids).orderBy(desc(auctionBids.id)).limit(100),
      db.select().from(auctionResults).orderBy(desc(auctionResults.finalizedAt)),
      db.select().from(teamSquads).orderBy(asc(teamSquads.id)),
    ]);

    const rawSettings = settingsRows[0];
    const teamMap = new Map(teamRows.map((t) => [t.id, t]));
    const budgetMap = new Map(budgetRows.map((b) => [b.teamId, b]));
    const playerMap = new Map(playerRows.map((p) => [p.id, p]));

    const teamsWithBudgets: TeamWithBudget[] = teamRows.map((t) => {
      const b = budgetMap.get(t.id);
      const initialPurse = b?.initialPurse ?? rawSettings.pursePerTeam;
      const spent = b?.spent ?? 0;
      const remaining = initialPurse - spent;
      const playersCount = b?.playersCount ?? 0;
      return {
        id: t.id,
        slug: t.slug,
        name: t.name,
        shortCode: t.shortCode,
        primaryColor: t.primaryColor,
        secondaryColor: t.secondaryColor,
        motto: t.motto,
        captainName: t.captainName,
        squadLimit: t.squadLimit,
        initialPurse,
        spent,
        remaining,
        playersCount,
        availableSlots: Math.max(0, t.squadLimit - playersCount),
      };
    });

    const mappedPlayers: PlayerRecord[] = playerRows.map((p) => ({
      id: p.id,
      playerCode: p.playerCode,
      studentName: p.studentName,
      course: p.course,
      academicYear: p.academicYear,
      playingRole: p.playingRole as PlayingRole,
      basePrice: p.basePrice,
      photoUrl: p.photoUrl,
      approved: p.approved,
      status: p.status as PlayerStatus,
      soldPrice: p.soldPrice,
      soldTeamId: p.soldTeamId,
      soldTeamName: p.soldTeamId ? teamMap.get(p.soldTeamId)?.name ?? null : null,
      createdAt: p.createdAt.toISOString(),
    }));
    const mappedPlayerMap = new Map(mappedPlayers.map((p) => [p.id, p]));

    const queue: AuctionQueueItem[] = queueRows
      .map((q) => {
        const player = mappedPlayerMap.get(q.playerId);
        if (!player) return null;
        return {
          id: q.id,
          playerId: q.playerId,
          queueOrder: q.queueOrder,
          round: q.round,
          startingPrice: q.startingPrice,
          currentBid: q.currentBid,
          leadingTeamId: q.leadingTeamId,
          leadingTeamName: q.leadingTeamId
            ? teamMap.get(q.leadingTeamId)?.name ?? null
            : null,
          biddingState: q.biddingState as BiddingState,
          startedAt: q.startedAt ? q.startedAt.toISOString() : null,
          closedAt: q.closedAt ? q.closedAt.toISOString() : null,
          player,
        };
      })
      .filter((item): item is AuctionQueueItem => item !== null);

    const currentAuctionPlayer =
      rawSettings.currentAuctionPlayerId != null
        ? queue.find((q) => q.id === rawSettings.currentAuctionPlayerId) ?? null
        : null;

    const mappedBids: BidHistoryItem[] = bidRows.map((b) => {
      const team = teamMap.get(b.teamId);
      return {
        id: b.id,
        auctionPlayerId: b.auctionPlayerId,
        playerId: b.playerId,
        teamId: b.teamId,
        teamName: team?.name ?? 'Unknown Team',
        teamShortCode: team?.shortCode ?? 'UNK',
        teamPrimaryColor: team?.primaryColor ?? '#F59E0B',
        round: b.round,
        bidAmount: b.bidAmount,
        bidSequence: b.bidSequence,
        createdAt: b.createdAt.toISOString(),
      };
    });

    const currentBids = currentAuctionPlayer
      ? mappedBids
          .filter(
            (b) =>
              b.auctionPlayerId === currentAuctionPlayer.id &&
              b.round === currentAuctionPlayer.round
          )
          .sort((a, b) => b.bidSequence - a.bidSequence)
      : [];

    const mappedResults: AuctionResultRecord[] = resultRows
      .map((r) => {
        const p = playerMap.get(r.playerId);
        if (!p) return null;
        return {
          id: r.id,
          playerId: r.playerId,
          playerCode: p.playerCode,
          studentName: p.studentName,
          playingRole: p.playingRole as PlayingRole,
          photoUrl: p.photoUrl,
          startingBid: r.startingBid,
          finalBid: r.finalBid,
          winningTeamId: r.winningTeamId,
          winningTeamName: r.winningTeamId
            ? teamMap.get(r.winningTeamId)?.name ?? null
            : null,
          status: r.status as 'SOLD' | 'UNSOLD',
          finalizedAt: r.finalizedAt.toISOString(),
        };
      })
      .filter((item): item is AuctionResultRecord => item !== null);

    const mappedSquads: TeamSquadMember[] = squadRows
      .map((s) => {
        const p = playerMap.get(s.playerId);
        if (!p) return null;
        return {
          id: s.id,
          teamId: s.teamId,
          playerId: s.playerId,
          playerCode: p.playerCode,
          studentName: p.studentName,
          playingRole: p.playingRole as PlayingRole,
          photoUrl: p.photoUrl,
          purchasePrice: s.purchasePrice,
          acquiredAt: s.acquiredAt.toISOString(),
        };
      })
      .filter((item): item is TeamSquadMember => item !== null);

    const settings: AuctionSettingsRecord = {
      id: rawSettings.id,
      pursePerTeam: rawSettings.pursePerTeam,
      numberOfTeams: rawSettings.numberOfTeams,
      startingBid: rawSettings.startingBid,
      bidIncrement: rawSettings.bidIncrement,
      maxPlayerBid: rawSettings.maxPlayerBid,
      squadLimitPerTeam: rawSettings.squadLimitPerTeam,
      countdownSeconds: rawSettings.countdownSeconds,
      rulesLocked: rawSettings.rulesLocked,
      auctionStatus: rawSettings.auctionStatus,
      currentAuctionPlayerId: rawSettings.currentAuctionPlayerId,
      timerEndsAt: rawSettings.timerEndsAt
        ? rawSettings.timerEndsAt.toISOString()
        : null,
      pausedRemainingSeconds: rawSettings.pausedRemainingSeconds,
      serverNow: new Date().toISOString(),
    };

    return {
      settings,
      teams: teamsWithBudgets,
      players: mappedPlayers,
      queue,
      currentAuctionPlayer,
      currentBids,
      recentBids: mappedBids.slice(0, 25),
      results: mappedResults,
      squads: mappedSquads,
    };
  } catch (error) {
    if (error instanceof AuctionError) throw error;
    console.error('getPublicSnapshot failed:', error);
    throw new Error('Failed to load auction state', { cause: error });
  }
}

export async function registerPlayers(
  entries: Array<{
    studentName: string;
    course?: string;
    academicYear?: string;
    playingRole: string;
    basePrice?: number;
    photoUrl?: string | null;
    approved?: boolean;
    addToQueue?: boolean;
  }>,
  actor: AuthUserRecord
) {
  await ensureInitialData();
  if (!Array.isArray(entries) || entries.length === 0) {
    throw new AuctionError('Provide at least one MCA 1st Year student to register');
  }
  if (entries.length > 60) {
    throw new AuctionError('Maximum 60 players per registration batch');
  }

  return await db.transaction(async (tx) => {
    const [settings] = await tx.select().from(auctionSettings).limit(1);
    const defaultStart = settings?.startingBid ?? 2;

    const maxIdResult = await tx
      .select({ maxId: sql<number>`coalesce(max(${players.id}), 0)::int` })
      .from(players);
    let seq = (maxIdResult[0]?.maxId ?? 0) + 1;

    const maxQueueResult = await tx
      .select({ maxOrder: sql<number>`coalesce(max(${auctionPlayers.queueOrder}), 0)::int` })
      .from(auctionPlayers);
    let queueOrder = (maxQueueResult[0]?.maxOrder ?? 0) + 1;

    const created: Array<{ id: number; playerCode: string; studentName: string }> = [];

    for (const raw of entries) {
      const studentName = (raw.studentName || '').trim();
      if (studentName.length < 2 || studentName.length > 80) {
        throw new AuctionError(
          'Student name must be between 2 and 80 characters'
        );
      }
      assertMcaFirstYear(raw.course, raw.academicYear);
      const playingRole = assertPlayingRole(raw.playingRole);
      const photoUrl = validatePhotoUrl(raw.photoUrl);

      const basePrice =
        raw.basePrice != null && Number.isFinite(Number(raw.basePrice))
          ? Math.max(1, Math.min(settings?.maxPlayerBid ?? 70, Math.round(Number(raw.basePrice))))
          : defaultStart;

      const approved = raw.approved ?? true;
      const addToQueue = raw.addToQueue ?? approved;
      const playerCode = `CCL-MCA1-${String(seq).padStart(3, '0')}`;
      seq += 1;

      const [inserted] = await tx
        .insert(players)
        .values({
          playerCode,
          studentName,
          course: 'MCA',
          academicYear: '1st Year',
          playingRole,
          basePrice,
          photoUrl,
          approved,
          status: approved && addToQueue ? 'QUEUED' : 'AVAILABLE',
        })
        .returning();

      if (approved && addToQueue) {
        await tx.insert(auctionPlayers).values({
          playerId: inserted.id,
          queueOrder,
          round: 1,
          startingPrice: basePrice,
          currentBid: 0,
          biddingState: 'PENDING',
        });
        queueOrder += 1;
      }

      created.push({
        id: inserted.id,
        playerCode: inserted.playerCode,
        studentName: inserted.studentName,
      });
    }

    await tx.insert(auditLogs).values({
      actorUid: actor.uid,
      actorEmail: actor.email,
      action: created.length > 1 ? 'PLAYERS_BULK_REGISTERED' : 'PLAYER_REGISTERED',
      entityType: 'player',
      entityId: created.map((c) => c.playerCode).join(','),
      details: `Registered ${created.length} MCA 1st Year player(s): ${created
        .map((c) => `${c.studentName} (${c.playerCode})`)
        .join(', ')}`,
    });

    return created;
  });
}

export async function updatePlayer(
  playerId: number,
  input: {
    studentName?: string;
    playingRole?: string;
    basePrice?: number;
    photoUrl?: string | null;
    approved?: boolean;
  },
  actor: AuthUserRecord
) {
  await ensureInitialData();
  return await db.transaction(async (tx) => {
    const existingRows = await tx
      .select()
      .from(players)
      .where(eq(players.id, playerId))
      .limit(1);

    if (existingRows.length === 0) {
      throw new AuctionError('Player not found', 404);
    }
    const existing = existingRows[0];
    const [settings] = await tx.select().from(auctionSettings).limit(1);

    const nextName =
      input.studentName !== undefined
        ? input.studentName.trim()
        : existing.studentName;
    if (nextName.length < 2 || nextName.length > 80) {
      throw new AuctionError('Student name must be 2 to 80 characters');
    }

    const nextRole =
      input.playingRole !== undefined
        ? assertPlayingRole(input.playingRole)
        : (existing.playingRole as PlayingRole);

    const nextPhoto =
      input.photoUrl !== undefined
        ? validatePhotoUrl(input.photoUrl)
        : existing.photoUrl;

    let nextBasePrice = existing.basePrice;
    if (input.basePrice !== undefined) {
      if (existing.status === 'SOLD' || existing.status === 'LIVE') {
        throw new AuctionError(
          'Cannot change base price while player is live or already sold'
        );
      }
      const parsedPrice = Math.round(Number(input.basePrice));
      if (!Number.isFinite(parsedPrice) || parsedPrice < 1 || parsedPrice > (settings?.maxPlayerBid ?? 70)) {
        throw new AuctionError(
          `Base price must be between 1 and ${settings?.maxPlayerBid ?? 70} credits`
        );
      }
      nextBasePrice = parsedPrice;
    }

    const nextApproved =
      input.approved !== undefined ? Boolean(input.approved) : existing.approved;

    const [updated] = await tx
      .update(players)
      .set({
        studentName: nextName,
        playingRole: nextRole,
        basePrice: nextBasePrice,
        photoUrl: nextPhoto,
        approved: nextApproved,
        updatedAt: new Date(),
      })
      .where(eq(players.id, playerId))
      .returning();

    if (existing.status !== 'SOLD' && existing.status !== 'LIVE') {
      if (nextApproved) {
        const existingQueue = await tx
          .select()
          .from(auctionPlayers)
          .where(eq(auctionPlayers.playerId, playerId))
          .limit(1);

        if (existingQueue.length === 0) {
          const maxQueueResult = await tx
            .select({ maxOrder: sql<number>`coalesce(max(${auctionPlayers.queueOrder}), 0)::int` })
            .from(auctionPlayers);
          await tx.insert(auctionPlayers).values({
            playerId,
            queueOrder: (maxQueueResult[0]?.maxOrder ?? 0) + 1,
            round: 1,
            startingPrice: nextBasePrice,
            currentBid: 0,
            biddingState: 'PENDING',
          });
          await tx
            .update(players)
            .set({ status: 'QUEUED' })
            .where(eq(players.id, playerId));
        } else {
          await tx
            .update(auctionPlayers)
            .set({ startingPrice: nextBasePrice, updatedAt: new Date() })
            .where(eq(auctionPlayers.playerId, playerId));
        }
      }
    }

    await tx.insert(auditLogs).values({
      actorUid: actor.uid,
      actorEmail: actor.email,
      action: 'PLAYER_UPDATED',
      entityType: 'player',
      entityId: existing.playerCode,
      details: `Updated ${nextName} (${existing.playerCode}) · Role: ${nextRole} · Base: ${nextBasePrice} cr · Approved: ${nextApproved}`,
    });

    return updated;
  });
}

export async function deletePlayer(playerId: number, actor: AuthUserRecord) {
  await ensureInitialData();
  return await db.transaction(async (tx) => {
    const existingRows = await tx
      .select()
      .from(players)
      .where(eq(players.id, playerId))
      .limit(1);

    if (existingRows.length === 0) {
      throw new AuctionError('Player not found', 404);
    }
    const existing = existingRows[0];
    if (existing.status === 'SOLD' || existing.status === 'LIVE') {
      throw new AuctionError(
        'Cannot remove a player who is currently live or already sold'
      );
    }

    await tx.delete(players).where(eq(players.id, playerId));

    await tx.insert(auditLogs).values({
      actorUid: actor.uid,
      actorEmail: actor.email,
      action: 'PLAYER_DELETED',
      entityType: 'player',
      entityId: existing.playerCode,
      details: `Removed player ${existing.studentName} (${existing.playerCode})`,
    });
  });
}

export async function queueAvailablePlayers(
  playerIds: number[] | null,
  actor: AuthUserRecord
) {
  await ensureInitialData();
  return await db.transaction(async (tx) => {
    const targetPlayers = playerIds && playerIds.length > 0
      ? await tx.select().from(players).where(inArray(players.id, playerIds))
      : await tx.select().from(players);

    const maxQueueResult = await tx
      .select({ maxOrder: sql<number>`coalesce(max(${auctionPlayers.queueOrder}), 0)::int` })
      .from(auctionPlayers);
    let nextOrder = (maxQueueResult[0]?.maxOrder ?? 0) + 1;

    let queuedCount = 0;
    for (const p of targetPlayers) {
      if (!p.approved || p.status === 'SOLD' || p.status === 'LIVE') continue;

      const existingQueue = await tx
        .select()
        .from(auctionPlayers)
        .where(eq(auctionPlayers.playerId, p.id))
        .limit(1);

      if (existingQueue.length === 0) {
        await tx.insert(auctionPlayers).values({
          playerId: p.id,
          queueOrder: nextOrder++,
          round: 1,
          startingPrice: p.basePrice,
          currentBid: 0,
          biddingState: 'PENDING',
        });
        await tx
          .update(players)
          .set({ status: 'QUEUED', updatedAt: new Date() })
          .where(eq(players.id, p.id));
        queuedCount += 1;
      } else if (p.status === 'AVAILABLE') {
        await tx
          .update(players)
          .set({ status: 'QUEUED', updatedAt: new Date() })
          .where(eq(players.id, p.id));
        queuedCount += 1;
      }
    }

    await tx.insert(auditLogs).values({
      actorUid: actor.uid,
      actorEmail: actor.email,
      action: 'PLAYERS_QUEUED',
      entityType: 'auction_queue',
      entityId: null,
      details: `Added ${queuedCount} approved MCA 1st Year player(s) to auction queue`,
    });

    return { queuedCount };
  });
}

export async function updateAuctionRules(
  input: {
    pursePerTeam: number;
    startingBid: number;
    bidIncrement: number;
    maxPlayerBid: number;
    squadLimitPerTeam: number;
    countdownSeconds: number;
    correctionReason?: string;
  },
  actor: AuthUserRecord
) {
  await ensureInitialData();
  return await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT id FROM auction_settings FOR UPDATE`);
    const [settings] = await tx.select().from(auctionSettings).limit(1);
    if (!settings) {
      throw new AuctionError('Auction settings missing', 500);
    }

    const reason = (input.correctionReason || '').trim();
    if (settings.rulesLocked && reason.length < 5) {
      throw new AuctionError(
        'Auction rules are locked because bidding has already begun. Provide an authorized correction reason (min 5 characters) to apply a rule correction.',
        403
      );
    }

    const pursePerTeam = Math.round(Number(input.pursePerTeam));
    const startingBid = Math.round(Number(input.startingBid));
    const bidIncrement = Math.round(Number(input.bidIncrement));
    const maxPlayerBid = Math.round(Number(input.maxPlayerBid));
    const squadLimitPerTeam = Math.round(Number(input.squadLimitPerTeam));
    const countdownSeconds = Math.round(Number(input.countdownSeconds));

    if (
      !Number.isFinite(pursePerTeam) ||
      pursePerTeam < 10 ||
      pursePerTeam > 10000
    ) {
      throw new AuctionError('Purse per team must be between 10 and 10,000 credits');
    }
    if (!Number.isFinite(startingBid) || startingBid < 1 || startingBid > pursePerTeam) {
      throw new AuctionError('Starting bid must be at least 1 and no more than team purse');
    }
    if (!Number.isFinite(bidIncrement) || bidIncrement < 1 || bidIncrement > pursePerTeam) {
      throw new AuctionError('Minimum bid increment must be at least 1 credit');
    }
    if (
      !Number.isFinite(maxPlayerBid) ||
      maxPlayerBid < startingBid ||
      maxPlayerBid > pursePerTeam
    ) {
      throw new AuctionError(
        'Maximum player bid must be between starting bid and team purse'
      );
    }
    if (!Number.isFinite(squadLimitPerTeam) || squadLimitPerTeam < 1 || squadLimitPerTeam > 30) {
      throw new AuctionError('Squad limit per team must be between 1 and 30');
    }
    if (!Number.isFinite(countdownSeconds) || countdownSeconds < 5 || countdownSeconds > 300) {
      throw new AuctionError('Countdown timer must be between 5 and 300 seconds');
    }

    const budgets = await tx.select().from(teamBudgets);
    for (const b of budgets) {
      if (pursePerTeam - b.spent < 0) {
        throw new AuctionError(
          `Cannot reduce team purse to ${pursePerTeam}: a team has already spent ${b.spent} credits.`
        );
      }
      if (b.playersCount > squadLimitPerTeam) {
        throw new AuctionError(
          `Cannot set squad limit to ${squadLimitPerTeam}: a team already has ${b.playersCount} players.`
        );
      }
    }

    await tx
      .update(auctionSettings)
      .set({
        pursePerTeam,
        startingBid,
        bidIncrement,
        maxPlayerBid,
        squadLimitPerTeam,
        countdownSeconds,
        updatedAt: new Date(),
      })
      .where(eq(auctionSettings.id, settings.id));

    for (const b of budgets) {
      await tx
        .update(teamBudgets)
        .set({
          initialPurse: pursePerTeam,
          remaining: pursePerTeam - b.spent,
          updatedAt: new Date(),
        })
        .where(eq(teamBudgets.id, b.id));
    }

    await tx.update(teams).set({ squadLimit: squadLimitPerTeam });

    if (!settings.rulesLocked) {
      // Sync default base price on un-started pending players if they matched the prior default
      await tx
        .update(players)
        .set({ basePrice: startingBid, updatedAt: new Date() })
        .where(eq(players.basePrice, settings.startingBid));
      await tx
        .update(auctionPlayers)
        .set({ startingPrice: startingBid, updatedAt: new Date() })
        .where(eq(auctionPlayers.biddingState, 'PENDING'));
    }

    await tx.insert(auditLogs).values({
      actorUid: actor.uid,
      actorEmail: actor.email,
      action: settings.rulesLocked ? 'RULES_AUTHORIZED_CORRECTION' : 'RULES_UPDATED',
      entityType: 'auction_settings',
      entityId: String(settings.id),
      details: `Purse=${pursePerTeam}, Start=${startingBid}, Increment=${bidIncrement}, MaxBid=${maxPlayerBid}, SquadLimit=${squadLimitPerTeam}, Timer=${countdownSeconds}s${
        reason ? ` | Correction reason: ${reason}` : ''
      }`,
    });
  });
}

export async function startBidding(playerId: number, actor: AuthUserRecord) {
  await ensureInitialData();
  return await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT id FROM auction_settings FOR UPDATE`);
    const [settings] = await tx.select().from(auctionSettings).limit(1);
    if (!settings) throw new AuctionError('Settings missing', 500);

    if (settings.currentAuctionPlayerId != null) {
      const [currentAp] = await tx
        .select()
        .from(auctionPlayers)
        .where(eq(auctionPlayers.id, settings.currentAuctionPlayerId))
        .limit(1);
      if (
        currentAp &&
        (currentAp.biddingState === 'LIVE' ||
          currentAp.biddingState === 'PAUSED' ||
          currentAp.biddingState === 'CLOSED')
      ) {
        throw new AuctionError(
          'Another player is currently active in the auction room. Confirm SOLD or mark UNSOLD before starting the next player.'
        );
      }
    }

    const [player] = await tx
      .select()
      .from(players)
      .where(eq(players.id, playerId))
      .limit(1);
    if (!player) throw new AuctionError('Player not found', 404);
    if (!player.approved) {
      throw new AuctionError('Player must be approved before entering bidding');
    }
    assertMcaFirstYear(player.course, player.academicYear);
    if (player.status === 'SOLD') {
      throw new AuctionError('This player has already been sold');
    }

    let [ap] = await tx
      .select()
      .from(auctionPlayers)
      .where(eq(auctionPlayers.playerId, playerId))
      .limit(1);

    const startingPrice = player.basePrice || settings.startingBid;
    const now = new Date();
    const timerEndsAt = new Date(now.getTime() + settings.countdownSeconds * 1000);

    if (!ap) {
      const maxQueueResult = await tx
        .select({ maxOrder: sql<number>`coalesce(max(${auctionPlayers.queueOrder}), 0)::int` })
        .from(auctionPlayers);
      [ap] = await tx
        .insert(auctionPlayers)
        .values({
          playerId,
          queueOrder: (maxQueueResult[0]?.maxOrder ?? 0) + 1,
          round: 1,
          startingPrice,
          currentBid: 0,
          leadingTeamId: null,
          biddingState: 'LIVE',
          startedAt: now,
        })
        .returning();
    } else {
      [ap] = await tx
        .update(auctionPlayers)
        .set({
          startingPrice,
          currentBid: 0,
          leadingTeamId: null,
          biddingState: 'LIVE',
          startedAt: now,
          closedAt: null,
          updatedAt: now,
        })
        .where(eq(auctionPlayers.id, ap.id))
        .returning();
    }

    await tx
      .update(players)
      .set({ status: 'LIVE', updatedAt: now })
      .where(eq(players.id, playerId));

    await tx
      .update(auctionSettings)
      .set({
        rulesLocked: true,
        auctionStatus: 'LIVE',
        currentAuctionPlayerId: ap.id,
        timerEndsAt,
        pausedRemainingSeconds: null,
        updatedAt: now,
      })
      .where(eq(auctionSettings.id, settings.id));

    await tx.insert(auditLogs).values({
      actorUid: actor.uid,
      actorEmail: actor.email,
      action: 'BIDDING_STARTED',
      entityType: 'auction_player',
      entityId: player.playerCode,
      details: `Started live bidding for ${player.studentName} (${player.playerCode}) · Round ${ap.round} · Starting price ${startingPrice} cr`,
    });

    return ap;
  });
}

export async function pauseBidding(actor: AuthUserRecord) {
  await ensureInitialData();
  return await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT id FROM auction_settings FOR UPDATE`);
    const [settings] = await tx.select().from(auctionSettings).limit(1);
    if (!settings || settings.currentAuctionPlayerId == null) {
      throw new AuctionError('No active player in the auction room');
    }
    if (settings.auctionStatus !== 'LIVE') {
      throw new AuctionError('Bidding is not currently live');
    }

    const now = new Date();
    const remainingSecs = settings.timerEndsAt
      ? Math.max(0, Math.ceil((settings.timerEndsAt.getTime() - now.getTime()) / 1000))
      : settings.countdownSeconds;

    await tx
      .update(auctionPlayers)
      .set({ biddingState: 'PAUSED', updatedAt: now })
      .where(eq(auctionPlayers.id, settings.currentAuctionPlayerId));

    await tx
      .update(auctionSettings)
      .set({
        auctionStatus: 'PAUSED',
        timerEndsAt: null,
        pausedRemainingSeconds: remainingSecs,
        updatedAt: now,
      })
      .where(eq(auctionSettings.id, settings.id));

    await tx.insert(auditLogs).values({
      actorUid: actor.uid,
      actorEmail: actor.email,
      action: 'BIDDING_PAUSED',
      entityType: 'auction_settings',
      entityId: String(settings.currentAuctionPlayerId),
      details: `Paused bidding with ${remainingSecs}s remaining`,
    });
  });
}

export async function resumeBidding(actor: AuthUserRecord) {
  await ensureInitialData();
  return await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT id FROM auction_settings FOR UPDATE`);
    const [settings] = await tx.select().from(auctionSettings).limit(1);
    if (!settings || settings.currentAuctionPlayerId == null) {
      throw new AuctionError('No paused player in the auction room');
    }
    if (settings.auctionStatus !== 'PAUSED') {
      throw new AuctionError('Bidding is not currently paused');
    }

    const now = new Date();
    const secs =
      settings.pausedRemainingSeconds != null && settings.pausedRemainingSeconds > 0
        ? settings.pausedRemainingSeconds
        : settings.countdownSeconds;
    const timerEndsAt = new Date(now.getTime() + secs * 1000);

    await tx
      .update(auctionPlayers)
      .set({ biddingState: 'LIVE', updatedAt: now })
      .where(eq(auctionPlayers.id, settings.currentAuctionPlayerId));

    await tx
      .update(auctionSettings)
      .set({
        auctionStatus: 'LIVE',
        timerEndsAt,
        pausedRemainingSeconds: null,
        updatedAt: now,
      })
      .where(eq(auctionSettings.id, settings.id));

    await tx.insert(auditLogs).values({
      actorUid: actor.uid,
      actorEmail: actor.email,
      action: 'BIDDING_RESUMED',
      entityType: 'auction_settings',
      entityId: String(settings.currentAuctionPlayerId),
      details: `Resumed bidding with ${secs}s timer`,
    });
  });
}

export async function placeBid(
  input: { auctionPlayerId: number; teamId: number; amount?: number },
  actor: AuthUserRecord
) {
  await ensureInitialData();
  return await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT id FROM auction_settings FOR UPDATE`);
    const [settings] = await tx.select().from(auctionSettings).limit(1);
    if (!settings) throw new AuctionError('Auction settings missing', 500);

    if (
      settings.auctionStatus !== 'LIVE' ||
      settings.currentAuctionPlayerId !== input.auctionPlayerId
    ) {
      throw new AuctionError('Bidding is not currently open for this player');
    }

    await tx.execute(
      sql`SELECT id FROM auction_players WHERE id = ${input.auctionPlayerId} FOR UPDATE`
    );
    const [ap] = await tx
      .select()
      .from(auctionPlayers)
      .where(eq(auctionPlayers.id, input.auctionPlayerId))
      .limit(1);

    if (!ap || ap.biddingState !== 'LIVE') {
      throw new AuctionError('Bidding for this player is not live');
    }

    const [player] = await tx
      .select()
      .from(players)
      .where(eq(players.id, ap.playerId))
      .limit(1);
    if (!player || player.status === 'SOLD') {
      throw new AuctionError('Player is already sold');
    }

    if (ap.leadingTeamId === input.teamId) {
      throw new AuctionError('This team already holds the current highest bid');
    }

    await tx.execute(
      sql`SELECT id FROM team_budgets WHERE team_id = ${input.teamId} FOR UPDATE`
    );
    const [team] = await tx
      .select()
      .from(teams)
      .where(eq(teams.id, input.teamId))
      .limit(1);
    const [budget] = await tx
      .select()
      .from(teamBudgets)
      .where(eq(teamBudgets.teamId, input.teamId))
      .limit(1);

    if (!team || !budget) {
      throw new AuctionError('Team not found', 404);
    }

    if (budget.playersCount >= team.squadLimit) {
      throw new AuctionError(
        `${team.name} has reached its squad limit (${team.squadLimit} players)`
      );
    }

    const expectedNextBid =
      ap.currentBid === 0
        ? ap.startingPrice
        : ap.currentBid + settings.bidIncrement;

    const bidAmount =
      input.amount != null ? Math.round(Number(input.amount)) : expectedNextBid;

    if (!Number.isFinite(bidAmount)) {
      throw new AuctionError('Invalid bid amount');
    }

    if (bidAmount < expectedNextBid) {
      throw new AuctionError(
        `Bid must be at least ${expectedNextBid} credits (minimum increment: ${settings.bidIncrement})`
      );
    }

    if (bidAmount > settings.maxPlayerBid) {
      throw new AuctionError(
        `Maximum bid for one player is capped at ${settings.maxPlayerBid} credits`
      );
    }

    const trueRemaining = budget.initialPurse - budget.spent;
    if (bidAmount > trueRemaining || trueRemaining - bidAmount < 0) {
      throw new AuctionError(
        `${team.name} has only ${trueRemaining} credits remaining`
      );
    }

    const seqRes = await tx
      .select({
        maxSeq: sql<number>`coalesce(max(${auctionBids.bidSequence}), 0)::int`,
      })
      .from(auctionBids)
      .where(eq(auctionBids.auctionPlayerId, ap.id));
    const nextSequence = (seqRes[0]?.maxSeq ?? 0) + 1;

    const [createdBid] = await tx
      .insert(auctionBids)
      .values({
        auctionPlayerId: ap.id,
        playerId: ap.playerId,
        teamId: team.id,
        round: ap.round,
        bidAmount,
        bidSequence: nextSequence,
        placedByUid: actor.uid,
      })
      .returning();

    const now = new Date();
    const timerEndsAt = new Date(now.getTime() + settings.countdownSeconds * 1000);

    await tx
      .update(auctionPlayers)
      .set({
        currentBid: bidAmount,
        leadingTeamId: team.id,
        updatedAt: now,
      })
      .where(eq(auctionPlayers.id, ap.id));

    await tx
      .update(auctionSettings)
      .set({
        timerEndsAt,
        updatedAt: now,
      })
      .where(eq(auctionSettings.id, settings.id));

    await tx.insert(auditLogs).values({
      actorUid: actor.uid,
      actorEmail: actor.email,
      action: 'BID_PLACED',
      entityType: 'auction_bid',
      entityId: String(createdBid.id),
      details: `${team.name} bid ${bidAmount} credits for ${player.studentName} (${player.playerCode})`,
    });

    return createdBid;
  });
}

export async function closeBidding(actor: AuthUserRecord) {
  await ensureInitialData();
  return await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT id FROM auction_settings FOR UPDATE`);
    const [settings] = await tx.select().from(auctionSettings).limit(1);
    if (!settings || settings.currentAuctionPlayerId == null) {
      throw new AuctionError('No active player in the auction room');
    }

    const now = new Date();
    await tx
      .update(auctionPlayers)
      .set({
        biddingState: 'CLOSED',
        closedAt: now,
        updatedAt: now,
      })
      .where(eq(auctionPlayers.id, settings.currentAuctionPlayerId));

    await tx
      .update(auctionSettings)
      .set({
        auctionStatus: 'CLOSED',
        timerEndsAt: null,
        pausedRemainingSeconds: null,
        updatedAt: now,
      })
      .where(eq(auctionSettings.id, settings.id));

    await tx.insert(auditLogs).values({
      actorUid: actor.uid,
      actorEmail: actor.email,
      action: 'BIDDING_CLOSED',
      entityType: 'auction_player',
      entityId: String(settings.currentAuctionPlayerId),
      details: 'Closed live bidding window; awaiting final SOLD/UNSOLD confirmation',
    });
  });
}

export async function confirmSold(auctionPlayerId: number, actor: AuthUserRecord) {
  await ensureInitialData();
  return await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT id FROM auction_settings FOR UPDATE`);
    const [settings] = await tx.select().from(auctionSettings).limit(1);
    if (!settings) throw new AuctionError('Settings missing', 500);

    await tx.execute(
      sql`SELECT id FROM auction_players WHERE id = ${auctionPlayerId} FOR UPDATE`
    );
    const [ap] = await tx
      .select()
      .from(auctionPlayers)
      .where(eq(auctionPlayers.id, auctionPlayerId))
      .limit(1);

    if (!ap) throw new AuctionError('Auction player record not found', 404);
    if (ap.biddingState === 'SOLD') {
      throw new AuctionError('Player sale has already been confirmed', 409);
    }
    if (ap.currentBid <= 0 || ap.leadingTeamId == null) {
      throw new AuctionError(
        'Cannot confirm SOLD with zero bids. Place a valid bid or mark UNSOLD.'
      );
    }

    const [player] = await tx
      .select()
      .from(players)
      .where(eq(players.id, ap.playerId))
      .limit(1);
    if (!player) throw new AuctionError('Player not found', 404);
    if (player.status === 'SOLD') {
      throw new AuctionError('Player is already sold to a team', 409);
    }

    const existingSquad = await tx
      .select()
      .from(teamSquads)
      .where(eq(teamSquads.playerId, ap.playerId))
      .limit(1);
    if (existingSquad.length > 0) {
      throw new AuctionError('Player is already assigned to a team squad', 409);
    }

    const winningTeamId = ap.leadingTeamId;
    const finalBid = ap.currentBid;

    if (finalBid > settings.maxPlayerBid) {
      throw new AuctionError(
        `Final price (${finalBid}) exceeds maximum allowed bid (${settings.maxPlayerBid})`
      );
    }

    await tx.execute(
      sql`SELECT id FROM team_budgets WHERE team_id = ${winningTeamId} FOR UPDATE`
    );
    const [team] = await tx
      .select()
      .from(teams)
      .where(eq(teams.id, winningTeamId))
      .limit(1);
    const [budget] = await tx
      .select()
      .from(teamBudgets)
      .where(eq(teamBudgets.teamId, winningTeamId))
      .limit(1);

    if (!team || !budget) throw new AuctionError('Winning team not found', 404);

    if (budget.playersCount >= team.squadLimit) {
      throw new AuctionError(
        `${team.name} has already reached its squad limit (${team.squadLimit})`
      );
    }

    const newSpent = budget.spent + finalBid;
    const newRemaining = budget.initialPurse - newSpent;
    if (newRemaining < 0 || newSpent > budget.initialPurse) {
      throw new AuctionError(
        `${team.name} does not have enough remaining purse (${budget.remaining} cr available)`
      );
    }

    const now = new Date();

    await tx.insert(teamSquads).values({
      teamId: team.id,
      playerId: player.id,
      purchasePrice: finalBid,
      acquiredAt: now,
    });

    await tx
      .insert(auctionResults)
      .values({
        playerId: player.id,
        startingBid: ap.startingPrice,
        finalBid,
        winningTeamId: team.id,
        status: 'SOLD',
        finalizedByUid: actor.uid,
        finalizedAt: now,
      })
      .onConflictDoUpdate({
        target: auctionResults.playerId,
        set: {
          startingBid: ap.startingPrice,
          finalBid,
          winningTeamId: team.id,
          status: 'SOLD',
          finalizedByUid: actor.uid,
          finalizedAt: now,
        },
      });

    await tx
      .update(teamBudgets)
      .set({
        spent: newSpent,
        remaining: newRemaining,
        playersCount: budget.playersCount + 1,
        updatedAt: now,
      })
      .where(eq(teamBudgets.id, budget.id));

    await tx
      .update(players)
      .set({
        status: 'SOLD',
        soldPrice: finalBid,
        soldTeamId: team.id,
        updatedAt: now,
      })
      .where(eq(players.id, player.id));

    await tx
      .update(auctionPlayers)
      .set({
        biddingState: 'SOLD',
        closedAt: ap.closedAt ?? now,
        updatedAt: now,
      })
      .where(eq(auctionPlayers.id, ap.id));

    await tx
      .update(auctionSettings)
      .set({
        currentAuctionPlayerId: null,
        auctionStatus: 'READY',
        timerEndsAt: null,
        pausedRemainingSeconds: null,
        updatedAt: now,
      })
      .where(eq(auctionSettings.id, settings.id));

    await tx.insert(auditLogs).values({
      actorUid: actor.uid,
      actorEmail: actor.email,
      action: 'PLAYER_SOLD',
      entityType: 'player',
      entityId: player.playerCode,
      details: `SOLD ${player.studentName} (${player.playerCode}) to ${team.name} for ${finalBid} credits. Remaining purse: ${newRemaining} cr.`,
    });

    return { playerId: player.id, teamName: team.name, finalBid };
  });
}

export async function markUnsold(auctionPlayerId: number, actor: AuthUserRecord) {
  await ensureInitialData();
  return await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT id FROM auction_settings FOR UPDATE`);
    const [settings] = await tx.select().from(auctionSettings).limit(1);
    if (!settings) throw new AuctionError('Settings missing', 500);

    await tx.execute(
      sql`SELECT id FROM auction_players WHERE id = ${auctionPlayerId} FOR UPDATE`
    );
    const [ap] = await tx
      .select()
      .from(auctionPlayers)
      .where(eq(auctionPlayers.id, auctionPlayerId))
      .limit(1);

    if (!ap) throw new AuctionError('Auction player record not found', 404);

    const [player] = await tx
      .select()
      .from(players)
      .where(eq(players.id, ap.playerId))
      .limit(1);
    if (!player) throw new AuctionError('Player not found', 404);
    if (player.status === 'SOLD') {
      throw new AuctionError('Cannot mark an already SOLD player as UNSOLD', 409);
    }

    const now = new Date();

    await tx
      .update(players)
      .set({
        status: 'UNSOLD',
        soldPrice: null,
        soldTeamId: null,
        updatedAt: now,
      })
      .where(eq(players.id, player.id));

    await tx
      .update(auctionPlayers)
      .set({
        biddingState: 'UNSOLD',
        closedAt: ap.closedAt ?? now,
        updatedAt: now,
      })
      .where(eq(auctionPlayers.id, ap.id));

    await tx
      .insert(auctionResults)
      .values({
        playerId: player.id,
        startingBid: ap.startingPrice,
        finalBid: 0,
        winningTeamId: null,
        status: 'UNSOLD',
        finalizedByUid: actor.uid,
        finalizedAt: now,
      })
      .onConflictDoUpdate({
        target: auctionResults.playerId,
        set: {
          startingBid: ap.startingPrice,
          finalBid: 0,
          winningTeamId: null,
          status: 'UNSOLD',
          finalizedByUid: actor.uid,
          finalizedAt: now,
        },
      });

    await tx
      .update(auctionSettings)
      .set({
        currentAuctionPlayerId: null,
        auctionStatus: 'READY',
        timerEndsAt: null,
        pausedRemainingSeconds: null,
        updatedAt: now,
      })
      .where(eq(auctionSettings.id, settings.id));

    await tx.insert(auditLogs).values({
      actorUid: actor.uid,
      actorEmail: actor.email,
      action: 'PLAYER_UNSOLD',
      entityType: 'player',
      entityId: player.playerCode,
      details: `Marked ${player.studentName} (${player.playerCode}) as UNSOLD (bidding history preserved, 0 credits deducted).`,
    });

    return { playerId: player.id };
  });
}

export async function requeueUnsoldPlayer(playerId: number, actor: AuthUserRecord) {
  await ensureInitialData();
  return await db.transaction(async (tx) => {
    const [player] = await tx
      .select()
      .from(players)
      .where(eq(players.id, playerId))
      .limit(1);
    if (!player) throw new AuctionError('Player not found', 404);
    if (player.status !== 'UNSOLD') {
      throw new AuctionError('Only UNSOLD players can be returned to the queue');
    }

    const [ap] = await tx
      .select()
      .from(auctionPlayers)
      .where(eq(auctionPlayers.playerId, playerId))
      .limit(1);

    const maxQueueResult = await tx
      .select({ maxOrder: sql<number>`coalesce(max(${auctionPlayers.queueOrder}), 0)::int` })
      .from(auctionPlayers);
    const nextOrder = (maxQueueResult[0]?.maxOrder ?? 0) + 1;
    const now = new Date();

    if (ap) {
      await tx
        .update(auctionPlayers)
        .set({
          queueOrder: nextOrder,
          round: ap.round + 1,
          currentBid: 0,
          leadingTeamId: null,
          biddingState: 'PENDING',
          startedAt: null,
          closedAt: null,
          updatedAt: now,
        })
        .where(eq(auctionPlayers.id, ap.id));
    } else {
      await tx.insert(auctionPlayers).values({
        playerId,
        queueOrder: nextOrder,
        round: 1,
        startingPrice: player.basePrice,
        currentBid: 0,
        biddingState: 'PENDING',
      });
    }

    await tx
      .update(players)
      .set({ status: 'QUEUED', updatedAt: now })
      .where(eq(players.id, playerId));

    await tx.delete(auctionResults).where(eq(auctionResults.playerId, playerId));

    await tx.insert(auditLogs).values({
      actorUid: actor.uid,
      actorEmail: actor.email,
      action: 'PLAYER_REQUEUED',
      entityType: 'player',
      entityId: player.playerCode,
      details: `Returned UNSOLD player ${player.studentName} (${player.playerCode}) back into auction queue`,
    });
  });
}

export async function updateTeamDetails(
  teamId: number,
  input: { captainName?: string | null; motto?: string },
  actor: AuthUserRecord
) {
  await ensureInitialData();
  const [team] = await db.select().from(teams).where(eq(teams.id, teamId)).limit(1);
  if (!team) throw new AuctionError('Team not found', 404);

  const nextCaptain =
    input.captainName !== undefined
      ? (input.captainName || '').trim() || null
      : team.captainName;
  const nextMotto =
    input.motto !== undefined && input.motto.trim().length > 0
      ? input.motto.trim()
      : team.motto;

  const [updated] = await db
    .update(teams)
    .set({ captainName: nextCaptain, motto: nextMotto })
    .where(eq(teams.id, teamId))
    .returning();

  await db.insert(auditLogs).values({
    actorUid: actor.uid,
    actorEmail: actor.email,
    action: 'TEAM_UPDATED',
    entityType: 'team',
    entityId: team.slug,
    details: `Updated ${team.name} (Captain: ${nextCaptain ?? 'TBD'})`,
  });

  return updated;
}

export async function getAdminUsersAndLogs(): Promise<{
  users: AdminUserRecord[];
  logs: AuditLogRecord[];
}> {
  await ensureInitialData();
  const [userRows, logRows] = await Promise.all([
    db.select().from(adminUsers).orderBy(asc(adminUsers.id)),
    db.select().from(auditLogs).orderBy(desc(auditLogs.id)).limit(150),
  ]);

  return {
    users: userRows.map((u) => ({
      id: u.id,
      uid: u.uid,
      email: u.email,
      displayName: u.displayName,
      role: u.role as UserRole,
      createdAt: u.createdAt.toISOString(),
    })),
    logs: logRows.map((l) => ({
      id: l.id,
      actorUid: l.actorUid,
      actorEmail: l.actorEmail,
      action: l.action,
      entityType: l.entityType,
      entityId: l.entityId,
      details: l.details,
      createdAt: l.createdAt.toISOString(),
    })),
  };
}

export async function updateUserRole(
  targetUserId: number,
  role: UserRole,
  actor: AuthUserRecord
) {
  if (!['ADMIN', 'OPERATOR', 'VIEWER'].includes(role)) {
    throw new AuctionError('Invalid role');
  }
  const [target] = await db
    .select()
    .from(adminUsers)
    .where(eq(adminUsers.id, targetUserId))
    .limit(1);
  if (!target) throw new AuctionError('User not found', 404);

  if (target.email.toLowerCase() === 'solitaryachiever29@gmail.com' && role !== 'ADMIN') {
    throw new AuctionError('Primary owner account must remain ADMIN');
  }

  const [updated] = await db
    .update(adminUsers)
    .set({ role })
    .where(eq(adminUsers.id, targetUserId))
    .returning();

  await db.insert(auditLogs).values({
    actorUid: actor.uid,
    actorEmail: actor.email,
    action: 'USER_ROLE_UPDATED',
    entityType: 'admin_user',
    entityId: target.email,
    details: `Changed role for ${target.email} from ${target.role} to ${role}`,
  });

  return updated;
}
