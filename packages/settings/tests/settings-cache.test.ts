import { MemoryCacheProvider } from "@veap/kernel";
import { describe, expect, it, vi } from "vitest";
import type { ISettingsRepository } from "../src/contracts/settings.repository.js";
import { SettingsService } from "../src/services/settings.service.js";

describe("SettingsService cache & repository integration", () => {
  it("serves cached values without hitting repository.get", async () => {
    const cache = new MemoryCacheProvider();
    await cache.set("settings:theme", "dark");

    const repo: ISettingsRepository = {
      get: vi.fn(async () => "light" as any),
      set: vi.fn(async () => {}),
      delete: vi.fn(async () => {}),
      clear: vi.fn(async () => {}),
      all: vi.fn(async () => ({})),
    };

    const service = new SettingsService(cache, repo);
    const value = await service.get<string>("theme");

    expect(value).toBe("dark");
    expect(repo.get).not.toHaveBeenCalled();
  });

  it("populates cache on repository hit and returns defaultValue on miss", async () => {
    const cache = new MemoryCacheProvider();
    const repo: ISettingsRepository = {
      get: vi.fn(async (key: string) =>
        key === "locale" ? ("pl" as any) : null,
      ),
      set: vi.fn(async () => {}),
      delete: vi.fn(async () => {}),
      clear: vi.fn(async () => {}),
    };

    const service = new SettingsService(cache, repo);

    expect(await service.get("locale")).toBe("pl");
    expect(await cache.get("settings:locale")).toBe("pl");
    expect(await service.get("missing", "en")).toBe("en");
    expect(await service.all()).toEqual({});
  });

  it("clears both repository and cache on clear()", async () => {
    const cache = new MemoryCacheProvider();
    await cache.set("settings:a", 1);

    const repo: ISettingsRepository = {
      get: vi.fn(async () => null),
      set: vi.fn(async () => {}),
      delete: vi.fn(async () => {}),
      clear: vi.fn(async () => {}),
    };

    const service = new SettingsService(cache, repo);
    await service.clear();

    expect(repo.clear).toHaveBeenCalledTimes(1);
    expect(await cache.get("settings:a")).toBeNull();
  });
});
