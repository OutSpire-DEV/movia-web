import type { PostVisibility } from "./catalog";
import type { StudioMode } from "./index";

export type JobStatus = "QUEUED" | "RUNNING" | "DONE" | "FAILED";

export type UploadKind =
  | "FRAME_SOURCE"
  | "POST_VIDEO"
  | "THUMBNAIL"
  | "AVATAR"
  | "EDIT_ASSET"
  | "CAMERA_RAW";
export type PresignUploadInput = { kind: UploadKind; contentType: string; size: number };
export type PresignedUpload = {
  uploadId: string;
  key: string;
  method: "PUT";
  url: string;
  headers: Record<string, string>;
  expiresIn: number;
};
export type MultipartUploadInput = PresignUploadInput & { partSize?: number };
export type MultipartUpload = {
  uploadId: string;
  key: string;
  partSize: number;
  partCount: number;
};
export type UploadPart = { partNumber: number; etag: string };
export type UploadPartUrls = { urls: { partNumber: number; url: string }[] };
export type CompletedUpload = {
  uploadId: string;
  key: string;
  status: "COMPLETED";
  alreadyCompleted?: boolean;
};
export type AbortedUpload = { uploadId: string; status: "ABORTED"; alreadyAborted?: boolean };

export type CompositePlacement = {
  /** Foot center, relative to the camera frame. Distinct from FrameLayout's center. */
  x: number;
  y: number;
  scale?: number;
  mirror?: boolean;
  /** x = box center, y = box bottom, scale = box height: the frame box as drawn on the capture screen. */
  box?: boolean;
};
export type CreateCompositeInput = {
  frameId: string;
  /** Completed CAMERA_RAW upload key, not a Blob URL or a public media URL. */
  camKey: string;
  placement?: CompositePlacement;
  side?: "auto" | "left" | "right";
  heightRatio?: number;
  scene?: boolean;
  look?: "warm_film" | "cool_night" | "mono_soft" | "punch";
  frameOffsetMs?: number;
};
export type CreatedComposite = {
  id: string;
  status: JobStatus;
  progress: number;
  createdAt: string;
};
export type Composite = CreatedComposite & {
  frameId: string;
  /** Available after DONE; pass unchanged to createPost. */
  videoKey: string | null;
  url: string | null;
  report: Record<string, unknown> | null;
  error: string | null;
  finishedAt: string | null;
};

export type CreateEditInput = {
  title?: string;
  /** Server EDL JSON, validated against movia-server/packages/edl/schema/edl.schema.json. */
  edl: Record<string, unknown>;
};
export type UpdateEditInput = CreateEditInput & { version: number };
export type CreatedEdit = { id: string; version: number; createdAt: string };
export type EditSummary = { id: string; title: string; version: number; updatedAt: string };
export type Edit = EditSummary & {
  userId: string;
  edl: Record<string, unknown>;
  createdAt: string;
};
export type CreatedRender = { id: string; status: JobStatus; createdAt: string };
export type Render = CreatedRender & {
  editId: string;
  progress: number;
  outputKey: string | null;
  /** Available after DONE; pass unchanged to createPost. */
  videoKey: string | null;
  url: string | null;
  lastError: string | null;
  finishedAt: string | null;
};

export type CameraSubmissionInput = {
  frameId: string;
  mode: StudioMode;
  /** The original camera Blob, never a browser composition or preview. */
  video: Blob;
  title: string;
  /** New camera submissions stay private unless the caller explicitly chooses another scope. */
  visibility?: PostVisibility;
  durationMs?: number;
  idempotencyKey: string;
  composite?: Omit<CreateCompositeInput, "frameId" | "camKey">;
};

/** Keep one checkpoint per unchanged recording/request to resume after cancellation or a network error. */
export type CameraSubmissionCheckpoint = {
  requestKey?: string;
  uploadKey?: string;
  compositeId?: string;
  videoKey?: string;
};
export type CameraSubmissionProgress =
  | { stage: "uploading" }
  | { stage: "compositing"; progress: number }
  | { stage: "publishing" };
