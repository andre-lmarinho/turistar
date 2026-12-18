import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AppBar } from "./AppBar";

const { mockGetViewer, mockFetchProfileByUserId } = vi.hoisted(() => ({
  mockGetViewer: vi.fn(),
  mockFetchProfileByUserId: vi.fn(),
}));

vi.mock("@/features/auth/lib/session", () => ({
  getViewer: mockGetViewer,
}));

vi.mock("@/supabase/server", () => ({
  createSupabaseServerClient: () => ({}),
}));

vi.mock("@/features/profile/repositories/ProfileRepository", () => ({
  ProfileRepository: class {
    fetchProfileByUserId = mockFetchProfileByUserId;
  },
}));

vi.mock("./AvatarMenu", () => ({
  AvatarMenu: ({ displayName }: { displayName: string | null }) => <div>{displayName}</div>,
}));

describe("AppBar", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("renders nothing when there is no viewer", async () => {
    mockGetViewer.mockResolvedValue(null);

    expect(await AppBar()).toBeNull();
    expect(mockFetchProfileByUserId).not.toHaveBeenCalled();
  });

  it("renders the avatar menu for an authenticated viewer", async () => {
    mockGetViewer.mockResolvedValue({
      id: "user-1",
      email: "user@example.test",
    });

    mockFetchProfileByUserId.mockResolvedValue({
      userId: "user-1",
      slug: "user-1",
      displayName: "André",
      avatarUrl: null,
    });

    render(await AppBar());

    expect(screen.getByText("André")).toBeInTheDocument();
    expect(screen.getByRole("link")).toHaveAttribute("href", "/u/user-1");
    expect(mockFetchProfileByUserId).toHaveBeenCalledWith("user-1");
  });

  it("propagates profile load failures", async () => {
    mockGetViewer.mockResolvedValue({
      id: "user-1",
      email: "user@example.test",
    });

    const error = new Error("profile lookup failed");
    mockFetchProfileByUserId.mockRejectedValue(error);

    await expect(AppBar()).rejects.toBe(error);
  });
});
