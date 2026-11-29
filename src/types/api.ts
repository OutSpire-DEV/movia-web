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
/** Local display preferences; language is persisted only under movia.language.v1. */
export type Preferences = { country: string; language: string };
export const defaultPreferences: Preferences = { country: "인도", language: "English" };
export type ViewerProfile = { nickname: string; bio: string; avatarUrl?: string | null };
export type ViewerState = {
  profile?: ViewerProfile;
  followerCount?: number;
  likedChallengeIds: string[];
  savedChallengeIds: string[];
  followedCreatorNames: string[];
  preferences: Preferences;
};
/** API activity/profile data never contains the device's language preference. */
export type ViewerData = Omit<ViewerState, "preferences"> & { preferences: { country: string } };
export type ViewerSaveOptions = RequestOptions & { avatar?: Blob };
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
  readonly submissionTarget: "device" | "server";
  listChallenges(query?: ChallengeQuery, options?: RequestOptions): Promise<Page<Challenge>>;
  getChallenge(id: string, options?: RequestOptions): Promise<Challenge>;
  listCreators(options?: RequestOptions): Promise<Creator[]>;
  listFrames(options?: RequestOptions): Promise<StudioFrame[]>;
  getViewer(options?: RequestOptions): Promise<ViewerData>;
  updateViewer(viewer: ViewerData, options?: ViewerSaveOptions): Promise<ViewerData>;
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
