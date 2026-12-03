import { count } from 'drizzle-orm';
import { db } from './index.ts';
import { auctionSettings, teamBudgets, teams } from './schema.ts';

const DEFAULT_TEAMS = [
  {
    slug: 'brotherhood',
    name: 'Team Brotherhood',
    shortCode: 'BRO',
    primaryColor: '#38BDF8',
    secondaryColor: '#0C4A6E',
    motto: 'United by Spirit, Driven by Victory',
    squadLimit: 12,
  },
  {
    slug: 'boundary-mafia',
    name: 'Team Boundary Mafia',
    shortCode: 'BMF',
    primaryColor: '#EF4444',
    secondaryColor: '#7F1D1D',
    motto: 'Every Ball to the Rope',
    squadLimit: 12,
  },
  {
    slug: 'fearless-warriors',
    name: 'Fearless Warriors',
    shortCode: 'WAR',
    primaryColor: '#F59E0B',
    secondaryColor: '#78350F',
    motto: 'Strike Hard, Fear Nothing',
    squadLimit: 12,
  },
  {
    slug: 'black-venom',
    name: 'Team Black Venom',
    shortCode: 'VEN',
    primaryColor: '#A855F7',
    secondaryColor: '#4C1D95',
    motto: 'Silent Strike, Lethal Finish',
    squadLimit: 12,
  },
];

let initPromise: Promise<void> | null = null;

export async function ensureInitialData(): Promise<void> {
  if (initPromise) {
    return initPromise;
  }

  initPromise = (async () => {
    try {
      const existingTeams = await db.select().from(teams);
      if (existingTeams.length === 0) {
        for (const teamDef of DEFAULT_TEAMS) {
          const [inserted] = await db
            .insert(teams)
            .values(teamDef)
            .onConflictDoNothing({ target: teams.slug })
            .returning();

          if (inserted) {
            await db
              .insert(teamBudgets)
              .values({
                teamId: inserted.id,
                initialPurse: 100,
                spent: 0,
                remaining: 100,
                playersCount: 0,
              })
              .onConflictDoNothing({ target: teamBudgets.teamId });
          }
        }
      } else {
        for (const team of existingTeams) {
          await db
            .insert(teamBudgets)
            .values({
              teamId: team.id,
              initialPurse: 100,
              spent: 0,
              remaining: 100,
              playersCount: 0,
            })
            .onConflictDoNothing({ target: teamBudgets.teamId });
        }
      }

      const [{ value: settingsCount }] = await db
        .select({ value: count() })
        .from(auctionSettings);

      if (settingsCount === 0) {
        await db.insert(auctionSettings).values({
          pursePerTeam: 100,
          numberOfTeams: 4,
          startingBid: 2,
          bidIncrement: 2,
          maxPlayerBid: 70,
          squadLimitPerTeam: 12,
          countdownSeconds: 30,
          rulesLocked: false,
          auctionStatus: 'NOT_STARTED',
        });
      }
    } catch (error) {
      initPromise = null;
      throw error;
    }
  })();

  return initPromise;
}
