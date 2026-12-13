import Dexie, { type Table } from 'dexie';
import {
  backupSchema,
  type Opportunity,
  type Story,
  type Interview,
} from './domain';
export const guest =
  import.meta.env.PROD && document.documentElement.dataset.owner !== 'true';
class StudioDB extends Dexie {
  opportunities!: Table<Opportunity>;
  stories!: Table<Story>;
  sessions!: Table<Interview>;
  constructor() {
    super(guest ? 'interview-guest-v1' : 'next-journey-interview-studio');
    this.version(1).stores({
      opportunities: 'id,created',
      stories: 'id,updated',
      sessions: 'id,created,opportunityId',
    });
  }
}
export const db = new StudioDB();
export async function exportData() {
  return {
    version: 1,
    opportunities: await db.opportunities.toArray(),
    stories: await db.stories.toArray(),
    sessions: await db.sessions.toArray(),
  };
}
export async function importData(raw: unknown) {
  const data = backupSchema.parse(raw);
  await db.transaction(
    'rw',
    db.opportunities,
    db.stories,
    db.sessions,
    async () => {
      await db.opportunities.bulkPut(data.opportunities);
      await db.stories.bulkPut(data.stories);
      await db.sessions.bulkPut(data.sessions);
    },
  );
}
export async function deleteData() {
  await db.transaction(
    'rw',
    db.opportunities,
    db.stories,
    db.sessions,
    async () => {
      await db.opportunities.clear();
      await db.stories.clear();
      await db.sessions.clear();
    },
  );
  sessionStorage.clear();
}
