import type { Page } from "@playwright/test";

// Serve the account's HTTP responses inside Playwright so browser tests can run offline.
export async function serveAccount(page: Page, overlay = false) {
  const profile = {
    id: "e2e-fan",
    role: "FAN",
    provider: "GUEST",
    nickname: "Fan",
    country: null as string | null,
    bio: "",
    avatarUrl: "",
    followerCount: 0,
    followingCount: 0,
  };
  const frame = {
    id: "frame-1",
    title: "Studio frame",
    creator: { id: "creator", userId: "creator-user", displayName: "Artist", handle: "artist" },
    tags: [],
    createdAt: "2026-11-30",
    thumbnailUrl: null,
    useCount: 0,
    layout: { x: 0.5, y: 0.5, scale: 0.6 },
    alphaVideoUrl: overlay ? "/test-frame.webm" : null,
  };
  const posts: Record<string, unknown>[] = [];
  let creatorApplication: { handle: string; status: string } | null = null;
  let uploaded: Buffer | null = null;
  let mediaType = "video/webm";
  await page.route("https://storage.example.test/upload", async (route) => {
    uploaded = route.request().postDataBuffer();
    return route.fulfill({ status: 200, body: "" });
  });
  await page.route("**/test-media", (route) =>
    route.fulfill({ contentType: mediaType, body: uploaded ?? Buffer.alloc(0) }),
  );
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.split("/api/v1/")[1];
    const send = (data: unknown, list = false) =>
      route.fulfill({ json: { data, ...(list ? { meta: { nextCursor: null } } : {}) } });
    switch (path) {
      case "auth/guest":
        return send({ accessToken: "test-session", tokenType: "Bearer", user: profile });
      case "me":
        if (request.method() === "PATCH") {
          const { nickname, bio, country, avatarKey } = request.postDataJSON();
          Object.assign(
            profile,
            { nickname, bio },
            country === undefined ? {} : { country },
            avatarKey ? { avatarUrl: "/test-media" } : {},
          );
        }
        return send({ ...profile, creatorApplication });
      case "creators/apply":
        creatorApplication = { handle: request.postDataJSON().handle, status: "PENDING" };
        return send({ id: "application-1", ...creatorApplication, note: "" });
      case "feeds/home":
        return send({
          recommended: [],
          following: [],
          recommendedNextCursor: null,
          unreadNotifications: 0,
        });
      case "frames":
      case "feeds/trending-frames":
        return send([frame], true);
      case "frames/frame-1":
        return send(frame);
      case "uploads/presign":
        mediaType = request.postDataJSON().contentType;
        return send({
          uploadId: "upload",
          url: "https://storage.example.test/upload",
          headers: {},
        });
      case "uploads/upload/complete":
        return send({ key: "files/e2e-fan/bytes" });
      case "composites":
        return send({ id: "job" });
      case "composites/job":
        return send({
          id: "job",
          status: "DONE",
          progress: 100,
          videoKey: "post-video/e2e-fan/result",
        });
      case "posts": {
        const { title, visibility } = request.postDataJSON();
        const post = {
          id: "post-1",
          title,
          visibility,
          user: profile,
          frame,
          videoUrl: "/test-media",
          createdAt: "2026-11-30",
          likeCount: 0,
          viewCount: 0,
          commentCount: 0,
        };
        posts.push(post);
        return send(post);
      }
      case "posts/post-1":
        return send(posts[0]);
      case "posts/post-1/view":
        return send({ viewCount: 1 });
      case "me/posts":
        return send(posts, true);
      case "posts/post-1/comments":
      case "me/saves":
      case "me/frame-saves":
        return send([], true);
      default:
        return route.fulfill({
          status: 404,
          json: { error: { code: "NOT_FOUND", message: path } },
        });
    }
  });
}
