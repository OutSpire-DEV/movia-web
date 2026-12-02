import type { Challenge, StudioFrame } from "../types";
import type { ApiClient, RequestOptions, Submission, ViewerData } from "../types/api";
import type { Frame, Post, PostVisibility } from "../types/catalog";
import type { CursorPage, CursorQuery } from "../types/http";
import type { CameraSubmissionCheckpoint } from "../types/media";
import type { MyProfile } from "../types/user";
import type { BackendClient } from "./apiClient";
import { ApiError } from "./error";

const countryCodes: Record<string, string> = {
  인도: "IN",
  대한민국: "KR",
  미국: "US",
  일본: "JP",
  프랑스: "FR",
};
const placeholder = `${import.meta.env.BASE_URL}icons/icon-192.png`;

export function frameChallenge(frame: Frame): Challenge {
  return {
    captureFrame: captureFrame(frame),
    id: frame.id,
    title: frame.title,
    artist: frame.creator.displayName,
    image: frame.thumbnailUrl || placeholder,
  };
}
export function captureFrame(frame: Frame): StudioFrame {
  return {
    id: frame.id,
    name: frame.title,
    creator: frame.creator.displayName,
    mode: frame.alphaVideoUrl ? "OVERLAY" : "SOLO",
    image: frame.thumbnailUrl || placeholder,
    videoUrl: frame.alphaVideoUrl ?? undefined,
    stackedAlpha: Boolean(frame.alphaVideoUrl),
    layout: frame.layout,
    note: frame.description ?? "",
    premium: false,
  };
}
function viewer(profile: MyProfile): ViewerData {
  return {
    profile: { nickname: profile.nickname, bio: profile.bio ?? "", avatarUrl: profile.avatarUrl },
    preferences: {
      country:
        Object.keys(countryCodes).find((key) => countryCodes[key] === profile.country) ??
        profile.country,
    },
    followerCount: profile.followerCount,
    followingCount: profile.followingCount,
  };
}
function submission(post: Post): Submission {
  return {
    id: post.id,
    challengeId: post.frame.id,
    title: post.title,
    videoUrl: post.videoUrl,
    privacy: ({ PUBLIC: "public", PRIVATE: "private", FOLLOWERS: "followers" } as const)[
      post.visibility
    ],
    status: "published",
    createdAt: post.createdAt,
    likeCount: post.likeCount,
    viewCount: post.viewCount,
  };
}

export async function collectPages<T>(
  load: (query: CursorQuery, options?: RequestOptions) => Promise<CursorPage<T>>,
  options?: RequestOptions,
) {
  const items: T[] = [];
  let cursor: string | undefined;
  const seen = new Set<string>();
  do {
    const page = await load({ limit: 50, cursor }, options);
    items.push(...page.items);
    cursor = page.nextCursor ?? undefined;
    if (cursor && seen.has(cursor))
      throw new ApiError("NETWORK", "목록 응답 형식을 확인하지 못했어요.");
    if (cursor) seen.add(cursor);
  } while (cursor);
  return items;
}

// Shared capture and MY components consume these screen models. Post interactions use Post IDs directly.
export function createServerRuntime(server: BackendClient, scope: string): ApiClient {
  const checkpoints = new Map<string, CameraSubmissionCheckpoint>();
  return {
    draftScope: scope,
    async getChallenge(id, options) {
      return frameChallenge(await server.getFrame(id, options));
    },
    async listChallenges(options) {
      const page = await server.listFrames({ limit: 20 }, options);
      return page.items.map(frameChallenge);
    },
    async listFrames(options) {
      return (await collectPages(server.listFrames, options)).map(captureFrame);
    },
    async getViewer(options) {
      return viewer(await server.getMe(options));
    },
    async updateViewer(data, options) {
      const { country } = data.preferences;
      return viewer(
        await server.updateMyProfile(
          {
            nickname: data.profile?.nickname,
            bio: data.profile?.bio,
            country: country === null ? undefined : (countryCodes[country] ?? country),
          },
          options?.avatar,
          options,
        ),
      );
    },
    async sendFeedback(input, options) {
      return server.sendFeedback(input, options);
    },
    async listSubmissions(options) {
      return (await collectPages(server.listMyPosts, options)).map(submission);
    },
    async submitVideo(input, options) {
      // A draft keeps its identity after edits. An edited publication needs its own server key.
      const fields = [
        input.idempotencyKey,
        input.frameId,
        input.mode,
        input.title,
        input.privacy,
        input.durationMs,
      ];
      const digest = await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(JSON.stringify(fields)),
      );
      const idempotencyKey = Array.from(new Uint8Array(digest), (byte) =>
        byte.toString(16).padStart(2, "0"),
      ).join("");
      const key = `movia.camera.v1:${scope}:${idempotencyKey}`;
      let checkpoint = checkpoints.get(key);
      if (!checkpoint) {
        try {
          checkpoint = JSON.parse(localStorage.getItem(key) ?? "null");
        } catch {
          /* use memory */
        }
        checkpoint ??= {};
        checkpoints.set(key, checkpoint);
      }
      const result = await server.submitCameraVideo(
        { ...input, idempotencyKey, visibility: input.privacy.toUpperCase() as PostVisibility },
        {
          ...options,
          checkpoint,
          onCheckpoint: (value) => {
            try {
              localStorage.setItem(key, JSON.stringify(value));
            } catch {
              /* retained in memory */
            }
          },
        },
      );
      return submission(result);
    },
  };
}
