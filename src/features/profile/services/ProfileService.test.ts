import { beforeEach, describe, expect, it, vi } from "vitest";

import type { ProfileRepository } from "../repositories/ProfileRepository";
import { ProfileService } from "./ProfileService";

const repo = { fetchProfile: vi.fn(), existsBySlug: vi.fn() };
const service = new ProfileService(repo as unknown as ProfileRepository);

beforeEach(() => vi.resetAllMocks());

describe("ProfileService", () => {
  it("rejects invalid usernames without a database read", async () => {
    await expect(service.isUsernameAvailable("Not Valid!")).resolves.toBe(false);
    expect(repo.existsBySlug).not.toHaveBeenCalled();
  });

  it.each([true, false])("reports availability when the name is taken: %s", async (taken) => {
    repo.existsBySlug.mockResolvedValue(taken);
    await expect(service.isUsernameAvailable("alice")).resolves.toBe(!taken);
  });

  it("reports a user without a profile instead of creating one", async () => {
    repo.fetchProfile.mockResolvedValue(null);
    await expect(service.getProfile("user-1")).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});
