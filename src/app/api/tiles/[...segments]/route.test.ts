import type { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { GET } from "./route";

const { mockGetViewer, mockGetInvite } = vi.hoisted(() => ({
  mockGetViewer: vi.fn(),
  mockGetInvite: vi.fn(),
}));

vi.mock("@/features/auth/lib/session", () => ({ getViewer: mockGetViewer }));
vi.mock("@/supabase/server", () => ({ createSupabaseServerClient: () => ({}) }));
vi.mock("@/features/members/services/MembersService", () => ({
  createMembersService: () => ({ getInvite: mockGetInvite }),
}));

function createRequest(segments: string[]): NextRequest {
  return { url: `https://example.com/api/tiles/${segments.join("/")}.png` } as unknown as NextRequest;
}

describe("GET /api/tiles/[...segments]", () => {
  beforeEach(() => {
    mockGetViewer.mockReset();
    mockGetViewer.mockResolvedValue({ id: "viewer-1" });
  });

  afterEach(() => {
    delete process.env.CARTO_KEY;
    vi.restoreAllMocks();
  });

  it("rejects unauthenticated requests before contacting CARTO", async () => {
    mockGetViewer.mockResolvedValue(null);
    process.env.CARTO_KEY = "server-key";
    const fetchMock = vi.spyOn(globalThis, "fetch");
    const segments = ["voyager", "3", "1", "2.png"];

    const res = await GET(createRequest(segments), { params: Promise.resolve({ segments }) });

    expect(res.status).toBe(401);
    await expect(res.json()).resolves.toEqual({ error: "Authentication required." });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    ["a working invite", { title: "Rome" }, 200],
    ["an invite that was turned off", null, 401],
  ])("answers a visitor with %s", async (_name, invite, status) => {
    mockGetViewer.mockResolvedValue(null);
    mockGetInvite.mockResolvedValue(invite);
    process.env.CARTO_KEY = "server-key";
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("tile"));
    const segments = ["voyager", "3", "1", "2.png"];

    const request = new Request("https://example.com/api/tiles/voyager/3/1/2.png?invite=token-1");
    const res = await GET(request, { params: Promise.resolve({ segments }) });

    expect(res.status).toBe(status);
    expect(mockGetInvite).toHaveBeenCalledWith("token-1");
  });

  it("returns 400 when the segment count is wrong", async () => {
    const res = await GET(createRequest(["voyager", "3", "1"]), {
      params: Promise.resolve({ segments: ["voyager", "3", "1"] }),
    });
    expect(res.status).toBe(400);
  });

  it("returns 400 for a disallowed style", async () => {
    const res = await GET(createRequest(["evil", "3", "1", "2"]), {
      params: Promise.resolve({ segments: ["evil", "3", "1", "2"] }),
    });
    expect(res.status).toBe(400);
  });

  it("returns 400 for out-of-range x/y/z", async () => {
    const bad = [
      ["voyager", "-1", "0", "0"],
      ["voyager", "0", "1", "0"],
      ["voyager", "21", "1", "2"],
      ["voyager", "3", "8", "1"],
      ["voyager", "3", "abc", "2"],
    ];
    for (const segments of bad) {
      const res = await GET(createRequest(segments), { params: Promise.resolve({ segments }) });
      expect(res.status).toBe(400);
    }
  });

  it("returns 500 when CARTO is not configured", async () => {
    const segments = ["voyager", "3", "1", "2"];
    const res = await GET(createRequest(segments), { params: Promise.resolve({ segments }) });
    expect(res.status).toBe(500);
  });

  it("proxies a valid CARTO tile without leaking the key", async () => {
    process.env.CARTO_KEY = "server-key";
    const fakeBody = new ReadableStream({
      start: (controller) => controller.enqueue(new Uint8Array([1, 2, 3])),
    });

    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response(fakeBody, { status: 200 }));

    const segments = ["voyager", "3", "1", "2.png"];
    const res = await GET(createRequest(segments), { params: Promise.resolve({ segments }) });

    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/png");

    const upstreamUrl = fetchMock.mock.calls[0][0] as string;
    expect(upstreamUrl).toBe("https://basemaps.cartocdn.com/rastertiles/voyager/3/1/2.png?key=server-key");
    expect(JSON.stringify([...res.headers])).not.toContain("server-key");
  });
});
