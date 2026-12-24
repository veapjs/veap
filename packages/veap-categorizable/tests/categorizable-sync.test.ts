import { getKnex, initDatabase, MorphMap, runMigrations } from "@veap/database";
import { translatableMigrations } from "@veap/translatable";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { categorizableMigrations } from "../src/migrations/index.js";
import { Category } from "../src/models/Category.js";
import { CategorizableModel } from "../src/traits/Categorizable.js";

interface GuideAttributes {
  id: string;
  title: string;
  createdAt?: Date;
  updatedAt?: Date;
}

class Guide extends CategorizableModel<GuideAttributes> {
  static override table = "guides";
  static override morphAlias = "guide";
}

describe("@veap/categorizable sync & deduplication", () => {
  beforeAll(async () => {
    const db = initDatabase({
      client: "better-sqlite3",
      connection: { filename: ":memory:" },
      useNullAsDefault: true,
    });

    await db.schema.createTable("guides", (table: any) => {
      table.string("id").primary();
      table.string("title").notNullable();
      table.timestamps(true, true);
    });

    await runMigrations("translatable", translatableMigrations);
    await runMigrations("categorizable", categorizableMigrations);
    MorphMap.register({ guide: Guide, category: Category });
  });

  afterAll(async () => {
    await getKnex().destroy();
  });

  it("syncs and detaches categories cleanly", async () => {
    const guide = new Guide();
    guide.id = "guide-1";
    guide.title = "Getting Started";
    await guide.save();

    const docs = await Category.findOrCreateByName("Docs", null, "en");
    const tutorials = await Category.findOrCreateByName(
      "Tutorials",
      docs.id,
      "en",
    );

    await guide.syncCategories([docs.id, tutorials.id]);
    let attached = await guide.categories().get();
    expect(attached.length).toBe(2);

    await guide.syncCategories([tutorials.id]);
    attached = await guide.categories().get();
    expect(attached.length).toBe(1);
    expect(attached[0].id).toBe(tutorials.id);

    await guide.detachCategories();
    attached = await guide.categories().get();
    expect(attached.length).toBe(0);
  });
});
