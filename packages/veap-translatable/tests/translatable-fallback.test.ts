import { getKnex, initDatabase, runMigrations } from "@veap/database";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  getFallbackLocale,
  setFallbackLocale,
  setLocale,
} from "../src/locale/manager.js";
import { translatableMigrations } from "../src/migrations/index.js";
import { TranslatableModel } from "../src/traits/Translatable.js";

interface NoteAttributes {
  id: string;
  code: string;
  createdAt?: Date;
  updatedAt?: Date;
}

class Note extends TranslatableModel<NoteAttributes> {
  static override table = "notes";
  static override morphAlias = "note";
  static override translatable = ["title", "body"];
}

describe("@veap/translatable fallback & update behavior", () => {
  beforeAll(async () => {
    const db = initDatabase({
      client: "better-sqlite3",
      connection: { filename: ":memory:" },
      useNullAsDefault: true,
    });

    await db.schema.createTable("notes", (table: any) => {
      table.string("id").primary();
      table.string("code").notNullable();
      table.timestamps(true, true);
    });

    await runMigrations("translatable", translatableMigrations);
  });

  beforeEach(() => {
    setLocale("en");
    setFallbackLocale("en");
  });

  afterAll(async () => {
    await getKnex().destroy();
  });

  it("falls back to fallbackLocale when active locale translation is missing", async () => {
    const note = new Note();
    note.id = "note-1";
    note.code = "n1";
    note.setTranslation("title", "en", "English Title");
    await note.save();

    setLocale("de");
    expect(getFallbackLocale()).toBe("en");
    expect(note.getTranslation("title", "de")).toBe("English Title");
    expect(note.getTranslation("body", "de")).toBeNull();
  });

  it("updates existing translations without creating duplicate rows", async () => {
    const note = (await Note.find("note-1"))!;
    note.setTranslation("title", "en", "Updated English Title");
    await note.save();

    const reloaded = (await Note.find("note-1"))!;
    expect(reloaded.getTranslation("title", "en")).toBe(
      "Updated English Title",
    );
  });
});
