import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const teams = pgTable('teams', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  shortCode: text('short_code').notNull(),
  primaryColor: text('primary_color').notNull(),
  secondaryColor: text('secondary_color').notNull(),
  motto: text('motto').notNull(),
  captainName: text('captain_name'),
  squadLimit: integer('squad_limit').notNull().default(12),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const teamBudgets = pgTable('team_budgets', {
  id: serial('id').primaryKey(),
  teamId: integer('team_id')
    .references(() => teams.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  initialPurse: integer('initial_purse').notNull().default(100),
  spent: integer('spent').notNull().default(0),
  remaining: integer('remaining').notNull().default(100),
  playersCount: integer('players_count').notNull().default(0),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const players = pgTable('players', {
  id: serial('id').primaryKey(),
  playerCode: text('player_code').notNull().unique(),
  studentName: text('student_name').notNull(),
  course: text('course').notNull().default('MCA'),
  academicYear: text('academic_year').notNull().default('1st Year'),
  playingRole: text('playing_role').notNull(),
  basePrice: integer('base_price').notNull().default(2),
  photoUrl: text('photo_url'),
  approved: boolean('approved').notNull().default(true),
  status: text('status').notNull().default('AVAILABLE'),
  soldPrice: integer('sold_price'),
  soldTeamId: integer('sold_team_id').references(() => teams.id, {
    onDelete: 'set null',
  }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const auctionSettings = pgTable('auction_settings', {
  id: serial('id').primaryKey(),
  pursePerTeam: integer('purse_per_team').notNull().default(100),
  numberOfTeams: integer('number_of_teams').notNull().default(4),
  startingBid: integer('starting_bid').notNull().default(2),
  bidIncrement: integer('bid_increment').notNull().default(2),
  maxPlayerBid: integer('max_player_bid').notNull().default(70),
  squadLimitPerTeam: integer('squad_limit_per_team').notNull().default(12),
  countdownSeconds: integer('countdown_seconds').notNull().default(30),
  rulesLocked: boolean('rules_locked').notNull().default(false),
  auctionStatus: text('auction_status').notNull().default('NOT_STARTED'),
  currentAuctionPlayerId: integer('current_auction_player_id'),
  timerEndsAt: timestamp('timer_ends_at'),
  pausedRemainingSeconds: integer('paused_remaining_seconds'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const auctionPlayers = pgTable('auction_players', {
  id: serial('id').primaryKey(),
  playerId: integer('player_id')
    .references(() => players.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  queueOrder: integer('queue_order').notNull().default(0),
  round: integer('round').notNull().default(1),
  startingPrice: integer('starting_price').notNull().default(2),
  currentBid: integer('current_bid').notNull().default(0),
  leadingTeamId: integer('leading_team_id').references(() => teams.id, {
    onDelete: 'set null',
  }),
  biddingState: text('bidding_state').notNull().default('PENDING'),
  startedAt: timestamp('started_at'),
  closedAt: timestamp('closed_at'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const auctionBids = pgTable(
  'auction_bids',
  {
    id: serial('id').primaryKey(),
    auctionPlayerId: integer('auction_player_id')
      .references(() => auctionPlayers.id, { onDelete: 'cascade' })
      .notNull(),
    playerId: integer('player_id')
      .references(() => players.id, { onDelete: 'cascade' })
      .notNull(),
    teamId: integer('team_id')
      .references(() => teams.id, { onDelete: 'cascade' })
      .notNull(),
    round: integer('round').notNull().default(1),
    bidAmount: integer('bid_amount').notNull(),
    bidSequence: integer('bid_sequence').notNull(),
    placedByUid: text('placed_by_uid').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('auction_bids_player_round_amount_idx').on(
      table.auctionPlayerId,
      table.round,
      table.bidAmount
    ),
  ]
);

export const auctionResults = pgTable('auction_results', {
  id: serial('id').primaryKey(),
  playerId: integer('player_id')
    .references(() => players.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  startingBid: integer('starting_bid').notNull(),
  finalBid: integer('final_bid').notNull().default(0),
  winningTeamId: integer('winning_team_id').references(() => teams.id, {
    onDelete: 'set null',
  }),
  status: text('status').notNull(),
  finalizedByUid: text('finalized_by_uid').notNull(),
  finalizedAt: timestamp('finalized_at').defaultNow().notNull(),
});

export const teamSquads = pgTable('team_squads', {
  id: serial('id').primaryKey(),
  teamId: integer('team_id')
    .references(() => teams.id, { onDelete: 'cascade' })
    .notNull(),
  playerId: integer('player_id')
    .references(() => players.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  purchasePrice: integer('purchase_price').notNull(),
  acquiredAt: timestamp('acquired_at').defaultNow().notNull(),
});

export const adminUsers = pgTable('admin_users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name'),
  role: text('role').notNull().default('VIEWER'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const auditLogs = pgTable('audit_logs', {
  id: serial('id').primaryKey(),
  actorUid: text('actor_uid').notNull(),
  actorEmail: text('actor_email').notNull(),
  action: text('action').notNull(),
  entityType: text('entity_type').notNull(),
  entityId: text('entity_id'),
  details: text('details').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const teamsRelations = relations(teams, ({ one, many }) => ({
  budget: one(teamBudgets, {
    fields: [teams.id],
    references: [teamBudgets.teamId],
  }),
  squads: many(teamSquads),
  bids: many(auctionBids),
}));

export const teamBudgetsRelations = relations(teamBudgets, ({ one }) => ({
  team: one(teams, {
    fields: [teamBudgets.teamId],
    references: [teams.id],
  }),
}));

export const playersRelations = relations(players, ({ one, many }) => ({
  soldTeam: one(teams, {
    fields: [players.soldTeamId],
    references: [teams.id],
  }),
  auctionEntry: one(auctionPlayers, {
    fields: [players.id],
    references: [auctionPlayers.playerId],
  }),
  result: one(auctionResults, {
    fields: [players.id],
    references: [auctionResults.playerId],
  }),
  squadEntry: one(teamSquads, {
    fields: [players.id],
    references: [teamSquads.playerId],
  }),
  bids: many(auctionBids),
}));

export const auctionPlayersRelations = relations(
  auctionPlayers,
  ({ one, many }) => ({
    player: one(players, {
      fields: [auctionPlayers.playerId],
      references: [players.id],
    }),
    leadingTeam: one(teams, {
      fields: [auctionPlayers.leadingTeamId],
      references: [teams.id],
    }),
    bids: many(auctionBids),
  })
);

export const auctionBidsRelations = relations(auctionBids, ({ one }) => ({
  auctionPlayer: one(auctionPlayers, {
    fields: [auctionBids.auctionPlayerId],
    references: [auctionPlayers.id],
  }),
  player: one(players, {
    fields: [auctionBids.playerId],
    references: [players.id],
  }),
  team: one(teams, {
    fields: [auctionBids.teamId],
    references: [teams.id],
  }),
}));

export const auctionResultsRelations = relations(auctionResults, ({ one }) => ({
  player: one(players, {
    fields: [auctionResults.playerId],
    references: [players.id],
  }),
  winningTeam: one(teams, {
    fields: [auctionResults.winningTeamId],
    references: [teams.id],
  }),
}));

export const teamSquadsRelations = relations(teamSquads, ({ one }) => ({
  team: one(teams, {
    fields: [teamSquads.teamId],
    references: [teams.id],
  }),
  player: one(players, {
    fields: [teamSquads.playerId],
    references: [players.id],
  }),
}));
