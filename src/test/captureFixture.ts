import { ApiError } from "../services/error";
import type { Challenge, StudioFrame } from "../types";
import type { ApiClient, Submission } from "../types/api";

export const frame: StudioFrame = {
  id: "frame-one",
  name: "Frame one",
  creator: "Creator",
  mode: "OVERLAY",
  image: "/cover.png",
  videoUrl: "/frames/frame-one.webm",
  premium: false,
  note: "",
};
export const challenge: Challenge = {
  id: frame.id,
  title: frame.name,
  captureFrame: frame,
  artist: frame.creator,
  image: frame.image,
};

export function captureClient(): ApiClient {
  const posts: Submission[] = [];
  return {
    listChallenges: async () => [challenge],
    getChallenge: async (id) => {
      if (id !== challenge.id) throw new ApiError("NOT_FOUND", "Missing frame");
      return challenge;
    },
    listFrames: async () => [frame],
    getViewer: async () => ({
      profile: { nickname: "Fan", bio: "" },
      preferences: { country: "인도" },
    }),
    updateViewer: async (data) => data,
    listSubmissions: async () => [...posts],
    submitVideo: async (input) => {
      const post: Submission = {
        id: input.idempotencyKey,
        challengeId: input.frameId,
        title: input.title,
        privacy: input.privacy,
        status: "published",
        createdAt: new Date().toISOString(),
        videoUrl: "/post.webm",
      };
      posts.push(post);
      return post;
    },
  };
}
