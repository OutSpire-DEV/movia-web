import type { Challenge, Creator, StudioFrame, StudioMode } from "./index";

export type ApiErrorCode =
  | "NETWORK"
  | "UNAUTHORIZED"
  | "VALIDATION"
  | "NOT_FOUND"
  | "CONFLICT"
  | "FORBIDDEN"
  | "PAYLOAD_TOO_LARGE"
  | "RATE_LIMITED"
  | "ABORTED";
export type RequestOptions = { signal?: AbortSignal };
export type Page<T> = { items: T[]; nextCursor: string | null; total: number };
export type ChallengeQuery = {
  query?: string;
  artist?: string;
  artists?: string[];
  sort?: "popular" | "latest";
  cursor?: string;
  limit?: number;
};
export type Preferences = { country: string; language: string };
export type ViewerState = {
  followerCount?: number;
  likedChallengeIds: string[];
  savedChallengeIds: string[];
  followedCreatorNames: string[];
  preferences: Preferences;
};
type SubmissionStatus = "published";
export type Submission = {
  viewCount?: number;
  likeCount?: number;
  id: string;
  challengeId: string;
  title: string;
  privacy: "public" | "followers" | "private";
  status: SubmissionStatus;
  createdAt: string;
};
export type SubmitVideoInput = {
  challengeId: string;
  frameId: string;
  mode: StudioMode;
  durationMs?: number;
  title: string;
  privacy: Submission["privacy"];
  /** Unmodified camera recording. Browser preview exports must never be uploaded here. */
  video: Blob;
  idempotencyKey: string;
};
export type Wallet = {
  balance: number;
  transactions: { id: string; title: string; amount: number; createdAt: string }[];
};
export type CreateChallengeInput = { title: string; reward: number };
type UpdateChallengeInput = CreateChallengeInput;

export interface ApiClient {
  listChallenges(query?: ChallengeQuery, options?: RequestOptions): Promise<Page<Challenge>>;
  getChallenge(id: string, options?: RequestOptions): Promise<Challenge>;
  listCreators(options?: RequestOptions): Promise<Creator[]>;
  listFrames(options?: RequestOptions): Promise<StudioFrame[]>;
  getViewer(options?: RequestOptions): Promise<ViewerState>;
  updateViewer(viewer: ViewerState, options?: RequestOptions): Promise<ViewerState>;
  submitVideo(input: SubmitVideoInput, options?: RequestOptions): Promise<Submission>;
  listSubmissions(options?: RequestOptions): Promise<Submission[]>;
  getWallet(options?: RequestOptions): Promise<Wallet>;
  createChallenge(input: CreateChallengeInput, options?: RequestOptions): Promise<Challenge>;
  updateChallenge(
    id: string,
    input: UpdateChallengeInput,
    options?: RequestOptions,
  ): Promise<Challenge>;
}
