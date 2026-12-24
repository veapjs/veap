import { getKnex, initDatabase, MorphMap, runMigrations } from "@veap/database";
import { translatableMigrations } from "@veap/translatable";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { taggableMigrations } from "../src/migrations/index.js";
import { Tag } from "../src/models/Tag.js";
import { TaggableModel } from "../src/traits/Taggable.js";

interface SnippetAttributes {
  id: string;
  title: string;
  createdAt?: Date;
  updatedAt?: Date;
}

class Snippet extends TaggableModel<SnippetAttributes> {
  static override table = "snippets";
  static override morphAlias = "snippet";
}

describe("@veap/taggable deduplication & re-sync", () => {
  beforeAll(async () => {
    const db = initDatabase({
      client: "better-sqlite3",
      connection: { filename: ":memory:" },
      useNullAsDefault: true,
    });

    await db.schema.createTable("snippets", (table: any) => {
      table.string("id").primary();
      table.string("title").notNullable();
      table.timestamps(true, true);
    });

    await runMigrations("translatable", translatableMigrations);
    await runMigrations("taggable", taggableMigrations);
    MorphMap.register({ snippet: Snippet, tag: Tag });
  });

  afterAll(async () => {
    await getKnex().destroy();
  });

  it("reuses existing Tag records on repeated findOrCreateByName", async () => {
    const first = await Tag.findOrCreateByName("SQLite", "en");
    const second = await Tag.findOrCreateByName("SQLite", "en");
    expect(second.id).toBe(first.id);
  });

  it("syncs tags idempotently without duplicating pivot rows", async () => {
    const snippet = new Snippet();
    snippet.id = "snip-1";
    snippet.title = "Hello";
    await snippet.save();

    await snippet.syncTags(["SQLite", "Bun"], "en");
    await snippet.syncTags(["SQLite"], "en");

    const tags = await snippet.tags().get();
    expect(tags.length).toBe(1);
    expect(tags[0].getTranslation("name", "en")).toBe("SQLite");
  });
});
