import { expect, it, vi } from "vitest";

import { createApiClient } from "../services/apiClient";
import type { Frame, Post } from "../types/catalog";
import type { CreateCompositeInput } from "../types/media";

const baseUrl = "https://api.movia.test/api/v1/";
const creator = {
  id: "creator-1",
  userId: "user-creator-1",
  handle: "miso",
  displayName: "MISO",
  avatarUrl: null,
};
const frame: Frame = {
  id: "frame-1",
  title: "Magnetic",
  description: null,
  status: "PUBLISHED",
  alphaVideoUrl: "https://media.movia.test/stacked.mp4",
  thumbnailUrl: null,
  durationMs: 30000,
  difficulty: 1,
  bpm: 120,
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

it("내 정보 수정은 ISO 국가 코드를 PATCH로 보내고 탈퇴 요청은 인증을 요구한다", async () => {
  const profile = { id: "user-1", nickname: "Ananya", bio: "Dance", country: "IN" };
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(json({ data: profile }))
    .mockResolvedValueOnce(json({ data: { deleted: true } }));
  const client = createApiClient({ baseUrl, fetch: fetcher, getAccessToken: () => "access-token" });
  const input = { nickname: "Ananya", bio: "Dance", country: "IN", language: "日本語" };
  expect(await client.updateMyProfile(input)).toEqual(profile);
  const [, update] = fetcher.mock.calls[0];
  expect(update?.method).toBe("PATCH");
  expect(JSON.parse(String(update?.body))).toEqual({
    nickname: "Ananya",
    bio: "Dance",
    country: "IN",
  });
  expect(new Headers(update?.headers).get("Authorization")).toBe("Bearer access-token");
  expect(await client.deleteMe()).toEqual({ deleted: true });
  expect(fetcher.mock.calls[1][1]?.method).toBe("DELETE");
  const unauthenticated = createApiClient({ baseUrl, fetch: fetcher });
  await expect(unauthenticated.updateMe({ country: "IN" })).rejects.toMatchObject({
    code: "UNAUTHORIZED",
  });
  await expect(unauthenticated.deleteMe()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  expect(fetcher).toHaveBeenCalledTimes(2);
});

it("프로필 사진은 AVATAR 업로드 완료 후 받은 키로만 내 정보를 수정한다", async () => {
  const photo = new Blob(["photo"], { type: "image/png" });
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(
      json({
        data: {
          uploadId: "avatar-1",
          key: "avatar/user-1/pending.png",
          url: "https://storage.movia.test/avatar",
          headers: { "Content-Type": "image/png" },
          method: "PUT",
        },
      }),
    )
    .mockResolvedValueOnce(new Response(null))
    .mockResolvedValueOnce(
      json({
        data: { uploadId: "avatar-1", key: "avatar/user-1/completed.png", status: "COMPLETED" },
      }),
    )
    .mockResolvedValueOnce(
      json({
        data: {
          id: "user-1",
          nickname: "Ananya",
          avatarUrl: "https://media.movia.test/avatar.png",
        },
      }),
    );
  const client = createApiClient({ baseUrl, fetch: fetcher, getAccessToken: () => "access-token" });
  await client.updateMyProfile({ nickname: "Ananya", country: "IN" }, photo);
  expect(JSON.parse(String(fetcher.mock.calls[0][1]?.body))).toEqual({
    kind: "AVATAR",
    contentType: "image/png",
    size: photo.size,
  });
  expect(fetcher.mock.calls[1][1]?.body).toBe(photo);
  expect(String(fetcher.mock.calls[2][0])).toBe(baseUrl + "uploads/avatar-1/complete");
  expect(fetcher.mock.calls[3][1]?.method).toBe("PATCH");
  expect(JSON.parse(String(fetcher.mock.calls[3][1]?.body))).toEqual({
    nickname: "Ananya",
    country: "IN",
    avatarKey: "avatar/user-1/completed.png",
  });
});

it("프로필 사진 업로드가 실패하면 프로필 PATCH를 호출하지 않는다", async () => {
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(
      json({
        data: { uploadId: "avatar-1", url: "https://storage.movia.test/avatar", headers: {} },
      }),
    )
    .mockResolvedValueOnce(new Response(null, { status: 503 }));
  const client = createApiClient({ baseUrl, fetch: fetcher, getAccessToken: () => "access-token" });
  await expect(
    client.updateMyProfile({ nickname: "Ananya" }, new Blob(["photo"], { type: "image/png" })),
  ).rejects.toMatchObject({ code: "NETWORK" });
  expect(fetcher).toHaveBeenCalledTimes(2);
});

it.each([
  new Blob(["gif"], { type: "image/gif" }),
  new Blob([], { type: "image/png" }),
  new Blob([new Uint8Array(5 * 1024 * 1024 + 1)], { type: "image/png" }),
])("잘못된 프로필 사진은 요청 전에 거절한다: %#", async (photo) => {
  const fetcher = vi.fn<typeof fetch>();
  const client = createApiClient({ baseUrl, fetch: fetcher, getAccessToken: () => "access-token" });
  await expect(client.updateMyProfile({ nickname: "Ananya" }, photo)).rejects.toMatchObject({
    code: "VALIDATION",
  });
  expect(fetcher).not.toHaveBeenCalled();
});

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

it("게스트 연결 토큰을 Google 로그인 본문에만 보내고 연결 결과를 보존한다", async () => {
  const session = {
    accessToken: "google-session",
    tokenType: "Bearer",
    user: { id: "user-1", nickname: "Mover", avatarUrl: null, role: "FAN" },
    linkedGuest: true,
  };
  const fetcher = vi.fn<typeof fetch>().mockResolvedValue(json({ data: session }));
  const client = createApiClient({ baseUrl, fetch: fetcher });
  const input = { idToken: "google-id-token", guestToken: "guest-session" };
  const controller = new AbortController();
  expect(await client.loginGoogle(input, { signal: controller.signal })).toEqual(session);
  const [url, init] = fetcher.mock.calls[0];
  expect(url).toBe(`${baseUrl}auth/google`);
  expect(JSON.parse(String(init?.body))).toEqual(input);
  expect(init?.signal).toBe(controller.signal);
  expect(new Headers(init?.headers).has("Authorization")).toBe(false);
  expect(localStorage.length).toBe(0);
});

it("프레임 북마크는 Post 저장과 구분하고 creator.userId로 팔로우한다", async () => {
  const savedFrame = { ...frame, savedByMe: true };
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(json({ data: savedFrame }))
    .mockResolvedValueOnce(json({ data: { frameId: frame.id, savedByMe: true } }))
    .mockResolvedValueOnce(json({ data: [savedFrame], meta: { nextCursor: "next-frame" } }))
    .mockResolvedValueOnce(json({ data: { following: true } }))
    .mockResolvedValueOnce(json({ data: { frameId: frame.id, savedByMe: false } }))
    .mockResolvedValueOnce(json({ data: { following: false } }));
  const client = createApiClient({ baseUrl, fetch: fetcher, getAccessToken: () => "session" });
  const detail = await client.getFrame(frame.id);
  expect(detail.savedByMe).toBe(true);
  await client.saveFrame(detail.id);
  expect(await client.listSavedFrames({ cursor: "previous-frame", limit: 10 })).toEqual({
    items: [savedFrame],
    nextCursor: "next-frame",
  });
  await client.followUser(detail.creator.userId);
  await client.unsaveFrame(detail.id);
  await client.unfollowUser(detail.creator.userId);
  expect(
    fetcher.mock.calls.map(([url, init]) => [new URL(String(url)).pathname, init?.method]),
  ).toEqual([
    ["/api/v1/frames/frame-1", "GET"],
    ["/api/v1/frames/frame-1/save", "POST"],
    ["/api/v1/me/frame-saves", "GET"],
    ["/api/v1/users/user-creator-1/follow", "POST"],
    ["/api/v1/frames/frame-1/save", "DELETE"],
    ["/api/v1/users/user-creator-1/follow", "DELETE"],
  ]);
  expect(new URL(String(fetcher.mock.calls[2][0])).searchParams.get("cursor")).toBe(
    "previous-frame",
  );
});

it("크리에이터 픽은 게시물 ID로 고르고 취소하며 프레임별 픽 목록은 커서를 유지한다", async () => {
  const picked = { ...post, pickedAt: "2026-12-01T00:00:00.000Z" };
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(json({ data: picked }))
    .mockResolvedValueOnce(json({ data: [picked], meta: { nextCursor: "next-pick" } }))
    .mockResolvedValueOnce(json({ data: { ...post, pickedAt: null } }));
  const client = createApiClient({ baseUrl, fetch: fetcher, getAccessToken: () => "session" });
  expect((await client.setPostPick(post.id, true)).pickedAt).toBe(picked.pickedAt);
  expect(await client.listFramePicks(frame.id, { cursor: "prev-pick" })).toEqual({
    items: [picked],
    nextCursor: "next-pick",
  });
  expect((await client.setPostPick(post.id, false)).pickedAt).toBeNull();
  expect(
    fetcher.mock.calls.map(([url, init]) => [new URL(String(url)).pathname, init?.method]),
  ).toEqual([
    [`/api/v1/posts/${post.id}/pick`, "POST"],
    [`/api/v1/frames/${frame.id}/picks`, "GET"],
    [`/api/v1/posts/${post.id}/pick`, "DELETE"],
  ]);
  expect(new Headers(fetcher.mock.calls[0][1]?.headers).get("Authorization")).toBe(
    "Bearer session",
  );
  expect(new URL(String(fetcher.mock.calls[1][0])).searchParams.get("cursor")).toBe("prev-pick");
});

it("새 프레임 검색 조건과 스튜디오 처리 진행률을 보존한다", async () => {
  const studioFrame = {
    ...frame,
    status: "PROCESSING",
    postCount: 0,
    job: { status: "RUNNING", progress: 42, lastError: null },
  };
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(json({ data: [frame], meta: { nextCursor: null } }))
    .mockResolvedValueOnce(json({ data: [studioFrame] }));
  const client = createApiClient({ baseUrl, fetch: fetcher, getAccessToken: () => "session" });
  const result = await client.listFrames({ maxDifficulty: 2, maxDurationMs: 30000 });
  expect(result.items[0]).toMatchObject({ difficulty: 1, bpm: 120 });
  expect(Object.fromEntries(new URL(String(fetcher.mock.calls[0][0])).searchParams)).toEqual({
    maxDifficulty: "2",
    maxDurationMs: "30000",
  });
  expect(await client.listStudioFrames()).toEqual([studioFrame]);
  expect(fetcher.mock.calls[1][0]).toBe(`${baseUrl}frames/studio`);
});

it("원본 업로드 → 서버 합성 → 게시에서 키·배치·시작 시점을 그대로 전달한다", async () => {
  const key = "camera-raw/user-1/camera.webm";
  const upload = {
    uploadId: "upload-1",
    key,
    method: "PUT",
    url: "https://storage.movia.test/camera?signature=abc",
    headers: { "Content-Type": "video/webm" },
    expiresIn: 900,
  };
  const created = { id: "composite-1", status: "QUEUED", progress: 0, createdAt: post.createdAt };
  const running = {
    ...created,
    status: "RUNNING",
    progress: 50,
    frameId: frame.id,
    videoKey: null,
    url: null,
    report: null,
    error: null,
    finishedAt: null,
  };
  const done = {
    ...running,
    status: "DONE",
    progress: 100,
    videoKey: "post-video/user-1/composite-composite-1.mp4",
    url: "https://storage.movia.test/preview?signature=def",
    finishedAt: post.createdAt,
  };
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(json({ data: upload }))
    .mockResolvedValueOnce(new Response(null, { headers: { ETag: '"original-etag"' } }))
    .mockResolvedValueOnce(json({ data: { uploadId: upload.uploadId, key, status: "COMPLETED" } }))
    .mockResolvedValueOnce(json({ data: created }, 202))
    .mockResolvedValueOnce(json({ data: running }))
    .mockResolvedValueOnce(json({ data: done }))
    .mockResolvedValueOnce(json({ data: post }, 201));
  const client = createApiClient({ baseUrl, fetch: fetcher, getAccessToken: () => "session" });
  const video = new Blob(["camera"], { type: "video/webm" });
  const signed = await client.presignUpload({
    kind: "CAMERA_RAW",
    contentType: video.type,
    size: video.size,
  });
  expect(await client.putUpload(signed.url, video, { headers: signed.headers })).toEqual({
    etag: '"original-etag"',
  });
  const [, put] = fetcher.mock.calls[1];
  expect(put).toMatchObject({ method: "PUT", body: video, credentials: "omit", redirect: "error" });
  expect(new Headers(put?.headers).has("Authorization")).toBe(false);
  expect(new Headers(put?.headers).get("Content-Type")).toBe(video.type);
  await client.completeUpload(signed.uploadId);
  const input: CreateCompositeInput = {
    frameId: frame.id,
    camKey: signed.key,
    placement: { x: 0.72, y: 0.9, mirror: true },
    side: "right",
    heightRatio: 0.95,
    scene: true,
    look: "warm_film",
    frameOffsetMs: 1250,
  };
  await client.createComposite(input);
  expect(JSON.parse(String(fetcher.mock.calls[3][1]?.body))).toEqual(input);
  expect(await client.getComposite(created.id)).toMatchObject({
    status: "RUNNING",
    videoKey: null,
  });
  const result = await client.getComposite(created.id);
  expect(result.videoKey).toBe(done.videoKey);
  expect(result.videoKey).not.toBe(result.url);
  expect(
    await client.createPost(
      { frameId: result.frameId, title: "My dance", videoKey: result.videoKey! },
      "composite:publish-1",
    ),
  ).toEqual(post);
  expect(JSON.parse(String(fetcher.mock.calls[6][1]?.body)).videoKey).toBe(done.videoKey);
  expect(fetcher.mock.calls.map(([url]) => String(url))).toEqual([
    `${baseUrl}uploads/presign`,
    upload.url,
    `${baseUrl}uploads/upload-1/complete`,
    `${baseUrl}composites`,
    `${baseUrl}composites/composite-1`,
    `${baseUrl}composites/composite-1`,
    `${baseUrl}posts`,
  ]);
});

it("멀티파트는 조각 ETag를 보존하고 완료 전 게시 요청을 자동 생성하지 않는다", async () => {
  const upload = {
    uploadId: "multipart/1",
    key: "edit-asset/user-1/image.png",
    partSize: 8388608,
    partCount: 1,
  };
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(json({ data: upload }))
    .mockResolvedValueOnce(
      json({
        data: { urls: [{ partNumber: 1, url: "https://storage.movia.test/part?signature=123" }] },
      }),
    )
    .mockResolvedValueOnce(new Response(null, { headers: { ETag: '"part-etag"' } }))
    .mockResolvedValueOnce(
      json({ data: { uploadId: upload.uploadId, key: upload.key, status: "COMPLETED" } }),
    )
    .mockResolvedValueOnce(json({ data: { uploadId: "cancel-1", status: "ABORTED" } }));
  const client = createApiClient({ baseUrl, fetch: fetcher, getAccessToken: () => "session" });
  const file = new Blob(["image"], { type: "image/png" });
  await client.createMultipartUpload({
    kind: "EDIT_ASSET",
    contentType: file.type,
    size: file.size,
  });
  const { urls } = await client.getUploadPartUrls(upload.uploadId, [1]);
  const { etag } = await client.putUpload(urls[0].url, file);
  expect(etag).toBe('"part-etag"');
  await client.completeMultipartUpload(upload.uploadId, [{ partNumber: 1, etag: etag! }]);
  expect(fetcher.mock.calls[1][0]).toBe(`${baseUrl}uploads/multipart/multipart%2F1/part-urls`);
  expect(JSON.parse(String(fetcher.mock.calls[3][1]?.body))).toEqual({
    parts: [{ partNumber: 1, etag: '"part-etag"' }],
  });
  await client.abortMultipartUpload("cancel-1");
  expect(fetcher.mock.calls[4][1]?.method).toBe("DELETE");
  expect(fetcher).toHaveBeenCalledTimes(5);
});

it("편집은 버전을 PUT으로 저장하고 렌더 결과 videoKey로 바로 게시할 수 있다", async () => {
  const edl = {
    version: 1,
    canvas: { aspect: "9:16" },
    export: { resolution: 720, fps: 30 },
    assets: { cam: { kind: "video", src: "edit-asset/user-1/camera.webm" } },
    main: [{ id: "clip-1", type: "clip", asset: "cam", in: 0, out: 5 }],
  };
  const render = {
    id: "render-1",
    editId: "edit/1",
    status: "DONE",
    progress: 100,
    outputKey: "post-video/user-1/render-render-1.mp4",
    videoKey: "post-video/user-1/render-render-1.mp4",
    url: "https://storage.movia.test/render?signature=123",
    lastError: null,
    createdAt: post.createdAt,
    finishedAt: post.createdAt,
  };
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(json({ data: { id: "edit/1", version: 1, createdAt: post.createdAt } }))
    .mockResolvedValueOnce(json({ data: { id: "edit/1", version: 2 } }))
    .mockResolvedValueOnce(
      json({ data: { id: render.id, status: "QUEUED", createdAt: post.createdAt } }, 202),
    )
    .mockResolvedValueOnce(json({ data: render }))
    .mockResolvedValueOnce(json({ data: post }, 201));
  const client = createApiClient({ baseUrl, fetch: fetcher, getAccessToken: () => "session" });
  const edit = await client.createEdit({ title: "Draft", edl });
  await client.updateEdit(edit.id, { title: "Draft 2", edl, version: edit.version });
  expect(fetcher.mock.calls[1][0]).toBe(`${baseUrl}edits/edit%2F1`);
  expect(fetcher.mock.calls[1][1]?.method).toBe("PUT");
  expect(JSON.parse(String(fetcher.mock.calls[1][1]?.body))).toEqual({
    title: "Draft 2",
    edl,
    version: 1,
  });
  const job = await client.createRender(edit.id);
  const result = await client.getRender(job.id);
  expect(result.videoKey).toBe(render.outputKey);
  await client.createPost(
    { frameId: frame.id, title: "Rendered", videoKey: result.videoKey! },
    "render:publish-1",
  );
  expect(JSON.parse(String(fetcher.mock.calls[4][1]?.body)).videoKey).toBe(render.outputKey);
});

it.each(["COMPOSITE_BUSY", "RENDER_BUSY", "VERSION_CONFLICT"])(
  "%s 응답을 보존하고 합성·렌더·편집 요청을 자동 반복하지 않는다",
  async (code) => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValue(json({ error: { code, message: "서버 안내" } }, 409));
    const client = createApiClient({ baseUrl, fetch: fetcher, getAccessToken: () => "session" });
    const operation =
      code === "COMPOSITE_BUSY"
        ? client.createComposite({ frameId: frame.id, camKey: "camera-raw/user-1/a.webm" })
        : code === "RENDER_BUSY"
          ? client.createRender("edit-1")
          : client.updateEdit("edit-1", { edl: { version: 1 }, version: 1 });
    await expect(operation).rejects.toMatchObject({
      code: "CONFLICT",
      details: { serverCode: code },
    });
    expect(fetcher).toHaveBeenCalledTimes(1);
  },
);

it("스토리지 PUT 취소와 잘못된 주소는 API 완료 호출로 이어지지 않는다", async () => {
  const controller = new AbortController();
  const fetcher = vi.fn<typeof fetch>().mockImplementation(async () => {
    controller.abort();
    return new Response(null);
  });
  const client = createApiClient({ baseUrl, fetch: fetcher, getAccessToken: () => "session" });
  const blob = new Blob(["camera"]);
  await expect(client.putUpload("http://storage.movia.test/file", blob)).rejects.toMatchObject({
    code: "VALIDATION",
  });
  expect(fetcher).not.toHaveBeenCalled();
  await expect(
    client.putUpload("https://storage.movia.test/file", blob, { signal: controller.signal }),
  ).rejects.toMatchObject({ code: "ABORTED" });
  await expect(
    client.putUpload("https://storage.movia.test/file", blob, { signal: controller.signal }),
  ).rejects.toMatchObject({ code: "ABORTED" });
  expect(fetcher).toHaveBeenCalledTimes(1);
});

it("서버 합성 완료 알림과 내 영상의 서명 다운로드 URL을 구분해 반환한다", async () => {
  const notification = {
    id: "notification-1",
    recipientId: "user-1",
    actorId: null,
    actor: null,
    type: "COMPOSITE_DONE",
    frameId: frame.id,
    postId: null,
    commentId: null,
    readAt: null,
    createdAt: post.createdAt,
  };
  const download = { url: "https://storage.movia.test/post?signature=download", expiresIn: 900 };
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(
      json({ data: [notification], meta: { nextCursor: "next-notification" } }),
    )
    .mockResolvedValueOnce(json({ data: { count: 1 } }))
    .mockResolvedValueOnce(json({ data: { updated: 1 } }))
    .mockResolvedValueOnce(json({ data: download }));
  const client = createApiClient({ baseUrl, fetch: fetcher, getAccessToken: () => "session" });
  expect(await client.listNotifications({ cursor: "previous-notification", limit: 10 })).toEqual({
    items: [notification],
    nextCursor: "next-notification",
  });
  expect(await client.getUnreadNotificationCount()).toEqual({ count: 1 });
  expect(await client.readAllNotifications()).toEqual({ updated: 1 });
  expect(await client.getPostDownload(post.id)).toEqual(download);
  expect(fetcher.mock.calls[2][1]?.method).toBe("POST");
  expect(fetcher.mock.calls[3][0]).toBe(`${baseUrl}posts/post-1/download`);
  expect(new Headers(fetcher.mock.calls[3][1]?.headers).get("Authorization")).toBe(
    "Bearer session",
  );
});

it("인증 없이 새 사용자 전용 API를 호출하면 요청 전에 중단한다", async () => {
  const fetcher = vi.fn<typeof fetch>();
  const client = createApiClient({ baseUrl, fetch: fetcher });
  for (const operation of [
    () => client.saveFrame(frame.id),
    () => client.listSavedFrames(),
    () => client.listStudioFrames(),
    () => client.createFrame({ title: "Frame" }),
    () => client.followUser(creator.userId),
    () => client.presignUpload({ kind: "CAMERA_RAW", contentType: "video/webm", size: 1 }),
    () => client.createMultipartUpload({ kind: "EDIT_ASSET", contentType: "image/png", size: 1 }),
    () => client.createComposite({ frameId: frame.id, camKey: "camera-raw/user-1/raw.webm" }),
    () => client.getComposite("composite-1"),
    () => client.createEdit({ edl: { version: 1 } }),
    () => client.createRender("edit-1"),
    () => client.getRender("render-1"),
    () => client.getPostDownload(post.id),
    () => client.listNotifications(),
  ]) {
    await expect(operation()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  }
  expect(fetcher).not.toHaveBeenCalled();
});
