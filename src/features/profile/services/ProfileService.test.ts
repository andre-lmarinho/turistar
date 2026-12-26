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
const photos = { upload: vi.fn(), remove: vi.fn() };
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
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0]).toString("base64");
  const newPath = expect.stringMatching(/^user-1\/[0-9a-f-]{36}\.jpg$/);

  beforeEach(() => {
    repo.fetchPhotoPath.mockResolvedValue("user-1/old.jpg");
    photos.remove.mockResolvedValue(undefined);
  });

  it("replaces the old file only after the profile shows the new one", async () => {
    await service.setPhoto("user-1", jpeg);
    expect(photos.upload).toHaveBeenCalledWith(newPath, Buffer.from(jpeg, "base64"));
    expect(repo.updatePhotoPath).toHaveBeenCalledWith("user-1", newPath);
    expect(photos.remove).toHaveBeenCalledExactlyOnceWith("user-1/old.jpg");
    expect(repo.updatePhotoPath.mock.invocationCallOrder[0]).toBeLessThan(
      photos.remove.mock.invocationCallOrder[0]
    );
  });

  it("keeps the old photo and deletes the new file when the profile does not change", async () => {
    repo.updatePhotoPath.mockRejectedValue(new Error("offline"));
    await expect(service.setPhoto("user-1", jpeg)).rejects.toThrow("offline");
    expect(photos.remove).toHaveBeenCalledExactlyOnceWith(newPath);
  });

  it("removes the photo", async () => {
    await service.setPhoto("user-1", null);
    expect(photos.upload).not.toHaveBeenCalled();
    expect(repo.updatePhotoPath).toHaveBeenCalledWith("user-1", null);
    expect(photos.remove).toHaveBeenCalledExactlyOnceWith("user-1/old.jpg");
  });

  it("refuses a file that is not a JPEG", async () => {
    const html = Buffer.from("<script>").toString("base64");
    await expect(service.setPhoto("user-1", html)).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(photos.upload).not.toHaveBeenCalled();
  });
});
