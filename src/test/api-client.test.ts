import { expect, it, vi } from "vitest";

import { createApiClient } from "../services/apiClient";
import type { Frame } from "../types/frame";
import type { Post } from "../types/post";

const baseUrl = "https://api.movia.test/api/v1/";
const creator = { id: "creator-1", handle: "miso", displayName: "MISO", avatarUrl: null };
const frame: Frame = {
  id: "frame-1",
  title: "Magnetic",
  description: null,
  status: "PUBLISHED",
  alphaVideoUrl: "https://media.movia.test/stacked.mp4",
  thumbnailUrl: null,
  durationMs: 30000,
  layout: { x: 0.7, y: 0.55, scale: 0.9 },
  tags: ["dance"],
  useCount: 10,
  version: 1,
  publishedAt: "2026-11-23T00:00:00Z",
  createdAt: "2026-11-23T00:00:00Z",
  creator,
  song: null,
};
const post: Post = {
  id: "post-1",
  title: "My dance",
  caption: null,
  videoUrl: "https://media.movia.test/post.webm",
  thumbnailUrl: null,
  durationMs: 8000,
  visibility: "PRIVATE",
  likeCount: 0,
  commentCount: 0,
  saveCount: 0,
  viewCount: 0,
  version: 1,
  createdAt: "2026-11-23T00:00:00Z",
  user: { id: "user-1", nickname: "Mover", avatarUrl: null },
  frame: { id: frame.id, title: frame.title, creator },
  likedByMe: false,
  savedByMe: false,
};
const json = (body: unknown, status = 200, headers?: HeadersInit) => {
  const resultHeaders = new Headers(headers);
  resultHeaders.set("Content-Type", "application/json");
  return new Response(JSON.stringify(body), { status, headers: resultHeaders });
};

it.each(["getMe", "loginGoogle"] as const)(
  "%s의 인증 정보는 HTTP 주소로 전송하지 않는다",
  async (method) => {
    const fetcher = vi.fn<typeof fetch>();
    const request = async () => {
      const client = createApiClient({
        baseUrl: "http://api.movia.test/api/v1/",
        fetch: fetcher,
        getAccessToken: () => (method === "getMe" ? "access-token" : null),
      });
      return method === "getMe" ? client.getMe() : client.loginGoogle("google-id-token");
    };
    await expect(request()).rejects.toMatchObject({ code: "VALIDATION" });
    expect(fetcher).not.toHaveBeenCalled();
  },
);

it("프레임 목록은 서버 커서를 유지하고 지원하는 검색 조건만 전송한다", async () => {
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValue(json({ data: [frame], meta: { nextCursor: "opaque:/cursor==" } }));
  const client = createApiClient({ baseUrl, fetch: fetcher });
  expect(fetcher).not.toHaveBeenCalled();
  const query = {
    creator: "miso",
    tag: "#dance",
    cursor: "opaque:/previous==",
    limit: 20,
    country: "KR",
    difficulty: "Hard",
    genre: "K-POP",
  };
  const result = await client.listFrames(query);
  const url = new URL(String(fetcher.mock.calls[0][0]));
  expect(url.pathname).toBe("/api/v1/frames");
  expect(Object.fromEntries(url.searchParams)).toEqual({
    creator: "miso",
    tag: "#dance",
    cursor: "opaque:/previous==",
    limit: "20",
  });
  expect(result).toEqual({ items: [frame], nextCursor: "opaque:/cursor==" });
  expect(result).not.toHaveProperty("total");
  expect(result.items[0].alphaVideoUrl).toBe(frame.alphaVideoUrl);
  expect(result.items[0]).not.toHaveProperty("videoUrl");
});

it("게시물과 프레임 ID를 구분하고 업로드 키·공개 범위·멱등 키를 그대로 보낸다", async () => {
  const fetcher = vi.fn<typeof fetch>().mockResolvedValue(json({ data: post }, 201));
  const client = createApiClient({
    baseUrl,
    fetch: fetcher,
    getAccessToken: () => "access-token",
  });
  const input = {
    frameId: "frame-1",
    videoKey: "post-video/user-1/video.webm",
    title: "My dance",
    visibility: "PRIVATE" as const,
    durationMs: 8000,
  };
  const controller = new AbortController();
  expect(
    await client.createPost(input, "draft:recording-1", { signal: controller.signal }),
  ).toEqual(post);
  const [url, init] = fetcher.mock.calls[0];
  expect(url).toBe("https://api.movia.test/api/v1/posts");
  expect(init?.method).toBe("POST");
  expect(init?.signal).toBe(controller.signal);
  expect(JSON.parse(String(init?.body))).toEqual(input);
  const headers = new Headers(init?.headers);
  expect(headers.get("Authorization")).toBe("Bearer access-token");
  expect(headers.get("Idempotency-Key")).toBe("draft:recording-1");
  expect(headers.get("Content-Type")).toBe("application/json");
});

it("로그인 응답을 저장하거나 게스트 계정을 자동 생성하지 않고 주입한 토큰만 사용한다", async () => {
  let token: string | null = null;
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(
      json({ data: { accessToken: "issued-token", tokenType: "Bearer", user: { id: "user-1" } } }),
    )
    .mockResolvedValueOnce(json({ data: { id: "user-1" } }))
    .mockResolvedValueOnce(json({ data: { id: "user-1" } }));
  const client = createApiClient({ baseUrl, fetch: fetcher, getAccessToken: () => token });
  await expect(client.getMe()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  expect(fetcher).not.toHaveBeenCalled();
  const auth = await client.loginGoogle("google-id-token");
  expect(JSON.parse(String(fetcher.mock.calls[0][1]?.body))).toEqual({
    idToken: "google-id-token",
  });
  await expect(client.getMe()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  token = auth.accessToken;
  await client.getMe();
  token = "replacement-token";
  await client.getMe();
  expect(new Headers(fetcher.mock.calls[1][1]?.headers).get("Authorization")).toBe(
    "Bearer issued-token",
  );
  expect(new Headers(fetcher.mock.calls[2][1]?.headers).get("Authorization")).toBe(
    "Bearer replacement-token",
  );
  expect(localStorage.length).toBe(0);
});

it.each([
  [400, "USE_MULTIPART", "VALIDATION"],
  [401, "UNAUTHORIZED", "UNAUTHORIZED"],
  [403, "FORBIDDEN", "FORBIDDEN"],
  [404, "NOT_FOUND", "NOT_FOUND"],
  [409, "VERSION_CONFLICT", "CONFLICT"],
  [413, "PAYLOAD_TOO_LARGE", "PAYLOAD_TOO_LARGE"],
  [422, "IDEMPOTENCY_KEY_REUSED", "VALIDATION"],
  [429, "TOO_MANY_REQUESTS", "RATE_LIMITED"],
  [500, "INTERNAL", "NETWORK"],
] as const)(
  "HTTP %s 오류의 원래 서버 코드를 보존하고 자동 재시도하지 않는다",
  async (status, serverCode, code) => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValue(
        json({ error: { code: serverCode, message: "서버 안내" } }, status, { "Retry-After": "3" }),
      );
    const client = createApiClient({ baseUrl, fetch: fetcher });
    await expect(client.getFrame("frame-1")).rejects.toMatchObject({
      code,
      message: "서버 안내",
      details: { status, serverCode, retryAfter: "3" },
    });
    expect(fetcher).toHaveBeenCalledTimes(1);
  },
);

it("요청 취소는 네트워크 실패와 구분하고 늦게 도착한 응답도 반환하지 않는다", async () => {
  const controller = new AbortController();
  const fetcher = vi.fn<typeof fetch>().mockImplementation(async (_url, init) => {
    expect(init?.signal).toBe(controller.signal);
    controller.abort();
    return json({ data: frame });
  });
  const client = createApiClient({ baseUrl, fetch: fetcher });
  await expect(client.getFrame("frame-1", { signal: controller.signal })).rejects.toMatchObject({
    code: "ABORTED",
  });
  fetcher.mockClear();
  await expect(client.getFrame("frame-1", { signal: controller.signal })).rejects.toMatchObject({
    code: "ABORTED",
  });
  expect(fetcher).not.toHaveBeenCalled();
});

it.each([{ data: [] }, { data: [], meta: { nextCursor: 42 } }, { items: [] }])(
  "잘못된 목록 응답을 정상 페이지로 위장하지 않는다: %j",
  async (body) => {
    const client = createApiClient({
      baseUrl,
      fetch: vi.fn<typeof fetch>().mockResolvedValue(json(body)),
    });
    await expect(client.listFrames()).rejects.toMatchObject({ code: "NETWORK" });
  },
);

it("조회 ID를 URL 인코딩하고 성공 응답을 그대로 반환한다", async () => {
  const fetcher = vi.fn<typeof fetch>().mockResolvedValue(json({ data: post }));
  const client = createApiClient({ baseUrl, fetch: fetcher });
  expect(await client.getPost("post/with?#id")).toEqual(post);
  expect(fetcher.mock.calls[0][0]).toBe("https://api.movia.test/api/v1/posts/post%2Fwith%3F%23id");
});

it.each([0, 51, 1.5])("서버 범위를 벗어난 limit=%s는 전송하지 않는다", async (limit) => {
  const fetcher = vi.fn<typeof fetch>();
  const client = createApiClient({ baseUrl, fetch: fetcher });
  await expect(client.listFrames({ limit })).rejects.toMatchObject({ code: "VALIDATION" });
  expect(fetcher).not.toHaveBeenCalled();
});

it("네트워크 실패와 JSON이 아닌 성공 응답을 안내한다", async () => {
  const fetcher = vi
    .fn<typeof fetch>()
    .mockRejectedValueOnce(new TypeError("offline"))
    .mockResolvedValueOnce(new Response("<html />"));
  const client = createApiClient({ baseUrl, fetch: fetcher });
  await expect(client.getFrame("frame-1")).rejects.toMatchObject({ code: "NETWORK" });
  await expect(client.getFrame("frame-1")).rejects.toMatchObject({ code: "NETWORK" });
});
