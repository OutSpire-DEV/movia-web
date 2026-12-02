import type { Challenge, StudioFrame, StudioMode } from "./index";
import type { CameraSubmissionInput, CameraSubmissionProgress } from "./media";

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
/** Local display preferences; language is persisted only under movia.language.v1. */
export type Preferences = { country: string | null; language: string };
export const defaultPreferences: Preferences = { country: null, language: "English" };
export type ViewerProfile = { nickname: string; bio: string; avatarUrl?: string | null };
export type ViewerState = {
  profile?: ViewerProfile;
  followerCount?: number;
  followingCount?: number;
  preferences: Preferences;
};
/** API activity/profile data never contains the device's language preference. */
export type ViewerData = Omit<ViewerState, "preferences"> & {
  preferences: Pick<Preferences, "country">;
};
export type ViewerSaveOptions = RequestOptions & { avatar?: Blob };
type SubmissionStatus = "published";
export type Submission = {
  videoUrl?: string;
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
  /** Server composition options, such as the frame box placed on the capture screen. */
  composite?: CameraSubmissionInput["composite"];
};
export interface ApiClient {
  readonly draftScope?: string;
  listChallenges(options?: RequestOptions): Promise<Challenge[]>;
  getChallenge(id: string, options?: RequestOptions): Promise<Challenge>;
  listFrames(options?: RequestOptions): Promise<StudioFrame[]>;
  getViewer(options?: RequestOptions): Promise<ViewerData>;
  updateViewer(viewer: ViewerData, options?: ViewerSaveOptions): Promise<ViewerData>;
  submitVideo(
    input: SubmitVideoInput,
    options?: RequestOptions & { onProgress?: (value: CameraSubmissionProgress) => void },
  ): Promise<Submission>;
  listSubmissions(options?: RequestOptions): Promise<Submission[]>;
}
