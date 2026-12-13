import Dexie, { type Table } from 'dexie';
import {
  backupSchema,
  opportunitySchema,
  storySchema,
  sessionSchema,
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
  return db.transaction(
    'r',
    db.opportunities,
    db.stories,
    db.sessions,
    async () => ({
      version: 1,
      opportunities: await db.opportunities.toArray(),
      stories: await db.stories.toArray(),
      sessions: await db.sessions.toArray(),
    }),
  );
}
export class BackupConflict extends Error {}
export async function importData(raw: unknown) {
  const data = backupSchema.parse(raw);
  return db.transaction(
    'rw',
    db.opportunities,
    db.stories,
    db.sessions,
    async () => {
      let added = 0,
        unchanged = 0;
      async function merge<T extends { id: string }>(
        table: Table<T>,
        rows: T[],
        parse: (row: T) => T,
      ) {
        const ids = rows.map((row) => row.id);
        if (ids.some((id) => !id.trim()) || new Set(ids).size !== ids.length)
          throw new BackupConflict();
        const existing = await table.bulkGet(ids);
        const insert: T[] = [];
        rows.forEach((row, n) => {
          const prior = existing[n];
          if (!prior) insert.push(row);
          else if (JSON.stringify(parse(prior)) === JSON.stringify(row))
            unchanged++;
          else throw new BackupConflict();
        });
        if (insert.length) await table.bulkAdd(insert);
        added += insert.length;
      }
      await merge(db.opportunities, data.opportunities, (o) =>
        opportunitySchema.parse(o),
      );
      await merge(db.stories, data.stories, (s) => storySchema.parse(s));
      await merge(db.sessions, data.sessions, (i) => sessionSchema.parse(i));
      return { added, unchanged };
    },
  );
}
export async function deleteData() {
  const ids = await db.transaction(
    'rw',
    db.opportunities,
    db.stories,
    db.sessions,
    async () => {
      const keys = await db.sessions.toCollection().primaryKeys();
      await db.opportunities.clear();
      await db.stories.clear();
      await db.sessions.clear();
      return keys;
    },
  );
  if (!guest)
    for (const id of ids) {
      sessionStorage.removeItem('resume-v2:' + id);
      sessionStorage.removeItem('resume:' + id);
    }
}
