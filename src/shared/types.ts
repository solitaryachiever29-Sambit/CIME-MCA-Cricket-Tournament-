export type PlayingRole =
  | 'Batsman'
  | 'Bowler'
  | 'All-Rounder'
  | 'Wicket-Keeper';

export type PlayerStatus = 'AVAILABLE' | 'QUEUED' | 'LIVE' | 'SOLD' | 'UNSOLD';

export type BiddingState =
  | 'PENDING'
  | 'LIVE'
  | 'PAUSED'
  | 'CLOSED'
  | 'SOLD'
  | 'UNSOLD';

export type UserRole = 'ADMIN' | 'OPERATOR' | 'VIEWER';

export interface TeamWithBudget {
  id: number;
  slug: string;
  name: string;
  shortCode: string;
  primaryColor: string;
  secondaryColor: string;
  motto: string;
  captainName: string | null;
  squadLimit: number;
  initialPurse: number;
  spent: number;
  remaining: number;
  playersCount: number;
  availableSlots: number;
}

export interface PlayerRecord {
  id: number;
  playerCode: string;
  studentName: string;
  course: string;
  academicYear: string;
  playingRole: PlayingRole;
  basePrice: number;
  photoUrl: string | null;
  approved: boolean;
  status: PlayerStatus;
  soldPrice: number | null;
  soldTeamId: number | null;
  soldTeamName: string | null;
  createdAt: string;
}

export interface AuctionSettingsRecord {
  id: number;
  pursePerTeam: number;
  numberOfTeams: number;
  startingBid: number;
  bidIncrement: number;
  maxPlayerBid: number;
  squadLimitPerTeam: number;
  countdownSeconds: number;
  rulesLocked: boolean;
  auctionStatus: string;
  currentAuctionPlayerId: number | null;
  timerEndsAt: string | null;
  pausedRemainingSeconds: number | null;
  serverNow: string;
}

export interface AuctionQueueItem {
  id: number;
  playerId: number;
  queueOrder: number;
  round: number;
  startingPrice: number;
  currentBid: number;
  leadingTeamId: number | null;
  leadingTeamName: string | null;
  biddingState: BiddingState;
  startedAt: string | null;
  closedAt: string | null;
  player: PlayerRecord;
}

export interface BidHistoryItem {
  id: number;
  auctionPlayerId: number;
  playerId: number;
  teamId: number;
  teamName: string;
  teamShortCode: string;
  teamPrimaryColor: string;
  round: number;
  bidAmount: number;
  bidSequence: number;
  createdAt: string;
}

export interface AuctionResultRecord {
  id: number;
  playerId: number;
  playerCode: string;
  studentName: string;
  playingRole: PlayingRole;
  photoUrl: string | null;
  startingBid: number;
  finalBid: number;
  winningTeamId: number | null;
  winningTeamName: string | null;
  status: 'SOLD' | 'UNSOLD';
  finalizedAt: string;
}

export interface TeamSquadMember {
  id: number;
  teamId: number;
  playerId: number;
  playerCode: string;
  studentName: string;
  playingRole: PlayingRole;
  photoUrl: string | null;
  purchasePrice: number;
  acquiredAt: string;
}

export interface AuctionSnapshot {
  settings: AuctionSettingsRecord;
  teams: TeamWithBudget[];
  players: PlayerRecord[];
  queue: AuctionQueueItem[];
  currentAuctionPlayer: AuctionQueueItem | null;
  currentBids: BidHistoryItem[];
  recentBids: BidHistoryItem[];
  results: AuctionResultRecord[];
  squads: TeamSquadMember[];
}

export interface AdminUserRecord {
  id: number;
  uid: string;
  email: string;
  displayName: string | null;
  role: UserRole;
  createdAt: string;
}

export interface AuditLogRecord {
  id: number;
  actorUid: string;
  actorEmail: string;
  action: string;
  entityType: string;
  entityId: string | null;
  details: string;
  createdAt: string;
}
