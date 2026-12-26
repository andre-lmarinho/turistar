import { beforeEach, describe, expect, it, vi } from "vitest";

import type { PhotoStorage } from "@/lib/storage/photoStorage";

import type { ProfileRepository } from "../repositories/ProfileRepository";
import { ProfileService } from "./ProfileService";

const repo = {
  fetchProfile: vi.fn(),
  existsBySlug: vi.fn(),
  fetchPhotoPath: vi.fn(),
  updatePhotoPath: vi.fn(),
};
const photos = { upload: vi.fn(), discard: vi.fn() };
const service = new ProfileService(repo as unknown as ProfileRepository, photos as unknown as PhotoStorage);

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

describe("the photo of a profile", () => {
  const jpeg = "/9j/";
  const newPath = "user-1/new.jpg";

  beforeEach(() => {
    repo.fetchPhotoPath.mockResolvedValue("user-1/old.jpg");
    photos.upload.mockResolvedValue(newPath);
  });

  it("replaces the old file only after the profile shows the new one", async () => {
    await service.setPhoto("user-1", jpeg);
    expect(photos.upload).toHaveBeenCalledWith("user-1", jpeg);
    expect(repo.updatePhotoPath).toHaveBeenCalledWith("user-1", newPath);
    expect(photos.discard).toHaveBeenCalledExactlyOnceWith(["user-1/old.jpg"]);
    expect(repo.updatePhotoPath.mock.invocationCallOrder[0]).toBeLessThan(
      photos.discard.mock.invocationCallOrder[0]
    );
  });

  it("keeps the old photo and deletes the new file when the profile does not change", async () => {
    repo.updatePhotoPath.mockRejectedValue(new Error("offline"));
    await expect(service.setPhoto("user-1", jpeg)).rejects.toThrow("offline");
    expect(photos.discard).toHaveBeenCalledExactlyOnceWith([newPath]);
  });

  it("removes the photo", async () => {
    await service.setPhoto("user-1", null);
    expect(photos.upload).not.toHaveBeenCalled();
    expect(repo.updatePhotoPath).toHaveBeenCalledWith("user-1", null);
    expect(photos.discard).toHaveBeenCalledExactlyOnceWith(["user-1/old.jpg"]);
  });
});
