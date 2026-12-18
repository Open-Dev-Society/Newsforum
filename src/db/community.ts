import {
  CamelCasePlugin,
  Kysely,
  PostgresDialect,
  SqliteDialect,
  type Generated,
  type Selectable,
} from "kysely";
import { getDb } from "./index";
import { neonPool, onNeon } from "./pg/neon";
import type * as schema from "./schema";

type Tables = Pick<
  typeof schema,
  | "stories"
  | "comments"
  | "polls"
  | "pollVotes"
  | "marketSnapshots"
  | "watchlists"
  | "storyReactions"
  | "bookmarks"
  | "syncRuns"
>;
type StorageRow<T> = {
  [K in keyof T]: K extends "id" ? Generated<number> : T[K] extends boolean ? number : T[K];
};
type Community = {
  [K in keyof Tables]: StorageRow<Tables[K]["$inferSelect"]>;
} & {
  commentVotes: { memberId: string; commentId: number };
  agentKeys: {
    id: string;
    owner: string;
    name: string;
    digest: string;
    suffix: string;
    createdAt: string;
    lastUsed: string | null;
    window: Generated<number>;
    requests: Generated<number>;
  };
};
export type StoryRow = Selectable<Community["stories"]>;
const clients = new WeakMap<object, Kysely<Community>>();
export function community() {
  const pool = onNeon() ? neonPool() : null;
  const connection = pool ?? getDb().sqlite;
  const cached = clients.get(connection);
  if (cached) return cached;
  const dialect = pool
    ? new PostgresDialect({ pool })
    : new SqliteDialect({ database: getDb().sqlite });
  const db = new Kysely<Community>({ dialect, plugins: [new CamelCasePlugin()] });
  const client = pool ? db.withSchema("community") : db;
  clients.set(connection, client);
  return client;
}
