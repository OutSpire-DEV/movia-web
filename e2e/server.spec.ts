import { expect, test } from "@playwright/test";

import { serveAccount } from "./accountFixture";

test("크리에이터 신청 양식에서 핸들을 검증하고 접수 상태를 표시한다", async ({ page }) => {
  await serveAccount(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Skip" }).click();
  await page.getByRole("button", { name: "Continue as guest" }).click();
  await page.getByRole("button", { name: "MY", exact: true }).click();
  await page.getByRole("button", { name: /creator studio/i }).click();
  const handle = page.getByRole("textbox", { name: "Channel handle" });
  const submit = page.getByRole("button", { name: "Submit application" });
  await expect(submit).toBeDisabled();
  await page.getByRole("textbox", { name: "Channel name" }).fill("  Groove Studio  ");
  await handle.fill("Bad handle");
  await submit.click();
  await expect(handle).toBeFocused();
  expect(await handle.evaluate((input: HTMLInputElement) => input.validity.patternMismatch)).toBe(
    true,
  );
  await handle.fill("groove.studio");
  const [request] = await Promise.all([
    page.waitForRequest((request) => request.url().endsWith("/creators/apply")),
    submit.click(),
  ]);
  expect(request.postDataJSON()).toEqual({ handle: "groove.studio", displayName: "Groove Studio" });
  await expect(page.getByRole("heading", { name: "Application status" })).toBeVisible();
  await expect(page.getByRole("status")).toContainText("Your application is under review.");
  await expect(page.getByText("@groove.studio", { exact: true })).toBeVisible();
});

test("게스트 세션으로 게시물, 프레임, 크리에이터와 MY를 실제 API 경로로 연결한다", async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem("movia.language.v1", "한국어");
    localStorage.setItem("movia.onboarding.v1", "done");
  });
  const creator = {
    id: "creator-id",
    userId: "creator-user-id",
    handle: "nina",
    displayName: "Nina",
    avatarUrl: null,
  };
  const profile = {
    id: "fan-id",
    role: "FAN",
    nickname: "Server guest",
    bio: "",
    country: "IN",
    avatarUrl: null,
    provider: "GUEST",
    followerCount: 0,
    followingCount: 0,
  };
  const frame = {
    id: "frame-id",
    title: "Nina frame",
    creator,
    status: "PUBLISHED",
    thumbnailUrl: null,
    alphaVideoUrl: null,
    layout: null,
    tags: [],
    createdAt: "2026-11-01",
    useCount: 5,
  };
  const post = {
    id: "post-id",
    title: "Server move",
    user: profile,
    frame,
    visibility: "PRIVATE",
    videoUrl: "/recording.mp4",
    likeCount: 0,
    viewCount: 0,
    saveCount: 0,
    commentCount: 0,
    likedByMe: false,
    savedByMe: false,
  };
  const calls: string[] = [];
  const tokens: (string | undefined)[] = [];
  let expire = false;
  let saved = false;
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.split("/api/v1/")[1];
    const method = request.method();
    calls.push(method + " " + path);
    if (path !== "auth/guest") tokens.push(request.headers().authorization);
    const send = (data: unknown, list = false) =>
      route.fulfill({ json: { data, ...(list ? { meta: { nextCursor: null } } : {}) } });
    if (path === "auth/guest" && method === "POST")
      return send({ accessToken: "fixture-bearer", tokenType: "Bearer", user: profile });
    if (expire)
      return route.fulfill({
        status: 401,
        json: { error: { code: "UNAUTHORIZED", message: "expired" } },
      });
    if (path === "me") return send(profile);
    if (path === "me/posts") return send([post], true);
    if (path === "feeds/home")
      return send({
        recommended: [post],
        following: [],
        recommendedNextCursor: null,
        unreadNotifications: 0,
      });
    if (path === "posts/post-id") return send(post);
    if (path === "posts/post-id/like") {
      post.likedByMe = method === "POST";
      post.likeCount = Number(post.likedByMe);
      return send({ postId: post.id, likedByMe: post.likedByMe, likeCount: post.likeCount });
    }
    if (path === "posts/post-id/comments") return send([], true);
    if (path === "frames" || path === "feeds/trending-frames") return send([frame], true);
    if (path === "frames/frame-id") return send({ ...frame, savedByMe: saved });
    if (path === "frames/frame-id/save") {
      saved = method === "POST";
      return send({ frameId: frame.id, savedByMe: saved });
    }
    if (path === "creators/nina")
      return send({
        ...creator,
        isFollowing: calls.includes("POST users/creator-user-id/follow"),
        frames: [frame],
      });
    if (path === "users/creator-user-id/follow") return send({ following: true });
    if (path === "me/frame-saves") return send(saved ? [frame] : [], true);
    if (path === "me/saves") return send([], true);
    return route.fulfill({ status: 404, json: { error: { code: "NOT_FOUND", message: path } } });
  });
  await page.goto("/");
  expect(calls).toEqual([]);
  await page.getByRole("button", { name: "게스트로 시작" }).click();
  await page.getByRole("button", { name: /Server move/ }).click();
  await page.getByRole("button", { name: "좋아요 0" }).click();
  await expect(page.getByRole("button", { name: "좋아요 1" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.getByRole("button", { name: /Nina frame/ }).click();
  await page.getByRole("button", { name: "저장", exact: true }).click();
  await expect(page.getByRole("button", { name: "저장 해제" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.getByRole("button", { name: "공식 프레임으로 촬영" }).click();
  await expect(page.getByRole("heading", { name: "프레임 선택" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Nina frame/ }).first()).toBeVisible();
  await page.getByRole("button", { name: "뒤로" }).click();
  await page.getByRole("button", { name: /Nina @nina/ }).click();
  await page.getByRole("button", { name: "팔로우", exact: true }).click();
  await expect(page.getByRole("button", { name: "팔로잉", exact: true })).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "MY", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Server guest" })).toBeVisible();
  const library = page.getByRole("button", { name: "영상·프레임 보관함" });
  const studio = page.getByRole("button", { name: /크리에이터 스튜디오로 전환/ });
  const collectionTabs = page.getByRole("group", { name: "내 활동" }).getByRole("button");
  await expect(library.or(studio).or(collectionTabs)).toHaveText([
    "영상·프레임 보관함",
    /크리에이터 스튜디오로 전환/,
    "내 챌린지",
    "저장",
  ]);
  await page.getByRole("button", { name: "저장", exact: true }).click();
  await expect(page.getByRole("button", { name: /Nina frame/ })).toBeVisible();
  expire = true;
  await page.getByRole("button", { name: "홈", exact: true }).click();
  await expect(page.getByRole("button", { name: "게스트로 시작" })).toBeVisible();
  expect(calls.filter((c) => c === "POST auth/guest")).toHaveLength(1);
  expect(calls).toContain("POST posts/post-id/like");
  expect(calls).toContain("POST frames/frame-id/save");
  expect(calls).toContain("POST users/creator-user-id/follow");
  expect(tokens.every((token) => token === "Bearer fixture-bearer")).toBe(true);
});

test("보관함에서 편집 버전과 렌더 결과 키를 유지하여 비공개 게시한다", async ({ page }) => {
  const profile = {
    id: "fan",
    nickname: "Fan",
    bio: "",
    country: "IN",
    role: "FAN",
    followerCount: 0,
    followingCount: 0,
  };
  const creator = { id: "creator", userId: "owner", handle: "dancer", displayName: "Dancer" };
  const frame = {
    id: "publish-frame",
    title: "Studio frame",
    creator,
    tags: [],
    alphaVideoUrl: null,
  };
  const edl = {
    version: 1,
    canvas: { aspect: "9:16" },
    export: { resolution: 720, fps: 30 },
    assets: { source: { kind: "video", src: "edit-asset/fan/source", duration: 5 } },
    main: [{ id: "clip", type: "clip", asset: "source", in: 0, out: 5 }],
  };
  let version = 1;
  let updated: unknown;
  let published: unknown;
  await page.addInitScript(() => {
    localStorage.setItem("movia.language.v1", "한국어");
    localStorage.setItem("movia.onboarding.v1", "done");
  });
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.split("/api/v1/")[1];
    const send = (data: unknown, list = false) =>
      route.fulfill({ json: { data, ...(list ? { meta: { nextCursor: null } } : {}) } });
    switch (path) {
      case "auth/guest":
        return send({ accessToken: "editor-test", tokenType: "Bearer", user: profile });
      case "me":
        return send(profile);
      case "feeds/home":
        return send({
          recommended: [],
          following: [],
          recommendedNextCursor: null,
          unreadNotifications: 0,
        });
      case "me/posts":
        return send([], true);
      case "edits":
        return send([{ id: "edit", title: "First edit", version }]);
      case "edits/edit":
        if (request.method() === "PUT") {
          updated = request.postDataJSON();
          version++;
          return send({ id: "edit", version });
        }
        return send({
          id: "edit",
          userId: "fan",
          title: "First edit",
          version,
          edl: updated ? { ...edl, main: [{ ...edl.main[0], out: 3 }] } : edl,
        });
      case "edits/edit/renders":
        return send({ id: "job", status: "QUEUED" });
      case "renders/job":
        return send({
          id: "job",
          editId: "edit",
          status: "DONE",
          progress: 100,
          videoKey: "post-video/fan/render-job.mp4",
          url: null,
        });
      case "frames":
        return send([frame], true);
      case "posts":
        published = request.postDataJSON();
        return send({ id: "published" });
      case "posts/published":
        return send({
          id: "published",
          title: "First edit",
          user: profile,
          frame,
          videoUrl: "/render.mp4",
          likeCount: 0,
          commentCount: 0,
          savedByMe: false,
          likedByMe: false,
        });
      case "posts/published/comments":
        return send([], true);
      default:
        return route.fulfill({
          status: 404,
          json: { error: { code: "NOT_FOUND", message: path } },
        });
    }
  });
  await page.goto("/");
  await page.getByRole("button", { name: "게스트로 시작" }).click();
  await page.getByRole("button", { name: "MY", exact: true }).click();
  await page.getByRole("button", { name: "영상·프레임 보관함" }).click();
  await page.getByRole("button", { name: "편집 프로젝트" }).click();
  await page.getByRole("button", { name: "First edit" }).click();
  await page.getByLabel("종료 (초)").fill("3");
  await page.getByRole("button", { name: "저장", exact: true }).click();
  await page.getByRole("button", { name: "렌더 시작" }).click();
  await page.getByRole("combobox", { name: "프레임 선택" }).selectOption("publish-frame");
  await page.getByRole("button", { name: "나만 보기로 게시" }).click();
  await expect(page.getByRole("heading", { name: "First edit" })).toBeVisible();
  expect(updated).toMatchObject({
    version: 1,
    edl: { main: [{ asset: "source", in: 0, out: 3 }] },
  });
  expect(published).toMatchObject({
    visibility: "PRIVATE",
    frameId: "publish-frame",
    videoKey: "post-video/fan/render-job.mp4",
  });
});
