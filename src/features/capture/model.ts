import type { RefCallback, RefObject } from "react";

import type { Challenge, StudioFrame, StudioMode } from "../../types";
import type { Submission } from "../../types/api";
import type { FrameLayout } from "../../types/catalog";
import type { FrameBox, Orientation } from "./media/frameBox";

export type VideoPrivacy = "public" | "followers" | "private";
export type RecordedVideo = { video: Blob; duration: number };

export type VideoDraft = RecordedVideo & {
  id: string;
  challengeId: string;
  frameId: string;
  mode: StudioMode;
  title: string;
  privacy: VideoPrivacy;
  createdAt: string;
  updatedAt: string;
  submissionId?: string;
  referenceVideo?: Blob;
  referenceSource?: "frame" | "local";
  referenceAudio?: Blob;
  referenceMuted?: boolean;
  referenceVolume?: number;
  outputVideo?: Blob;
  /** Frame box placed on the capture screen, reused for the preview export and server composition. */
  frameBox?: FrameBox;
  orientation?: Orientation;
};

export type DraftInput = Omit<VideoDraft, "createdAt" | "updatedAt"> & { createdAt?: string };
export type DraftContent = Omit<DraftInput, "id" | "createdAt">;

const modes: Record<StudioFrame["mode"], StudioMode> = {
  OVERLAY: "overlay",
  SOLO: "solo",
};
export const frameMode = (frame: StudioFrame): StudioMode => modes[frame.mode];

// Older IndexedDB drafts may still contain the removed DUO layout.
export const normalizeStudioMode = (mode: unknown): StudioMode =>
  mode === "solo" ? "solo" : "overlay";

export type CaptureState =
  | { step: "frames" | "permission" | "studio" }
  | { step: "denied"; error: string }
  | { step: "edit"; recording: RecordedVideo; error: string }
  | { step: "submitting"; recording: RecordedVideo }
  | { step: "complete"; recording: RecordedVideo; submission: Submission };

type CaptureEvent =
  | { type: "prepare" }
  | { type: "cameraReady" }
  | { type: "cameraFailed"; message: string }
  | { type: "cancelCapture" }
  | { type: "recorded"; recording: RecordedVideo }
  | { type: "retake" }
  | { type: "submit" }
  | { type: "submissionFailed"; message: string }
  | { type: "cancelSubmission" }
  | { type: "submitted"; submission: Submission };

export function initialCaptureState(recording?: RecordedVideo): CaptureState {
  return recording
    ? {
        step: "edit",
        recording: { video: recording.video, duration: recording.duration },
        error: "",
      }
    : { step: "frames" };
}

export function captureReducer(state: CaptureState, event: CaptureEvent): CaptureState {
  switch (event.type) {
    case "prepare":
      return state.step === "frames" ? { step: "permission" } : state;
    case "cameraReady":
      return state.step === "permission" || state.step === "denied" ? { step: "studio" } : state;
    case "cameraFailed":
      return ["permission", "denied", "studio"].includes(state.step)
        ? { step: "denied", error: event.message }
        : state;
    case "cancelCapture":
      return ["permission", "denied", "studio"].includes(state.step) ? { step: "frames" } : state;
    case "recorded":
      return state.step === "studio"
        ? { step: "edit", recording: event.recording, error: "" }
        : state;
    case "retake":
      return state.step === "edit" ? { step: "studio" } : state;
    case "submit":
      return state.step === "edit" ? { step: "submitting", recording: state.recording } : state;
    case "submissionFailed":
      return state.step === "submitting" || state.step === "edit"
        ? { step: "edit", recording: state.recording, error: event.message }
        : state;
    case "cancelSubmission":
      return state.step === "submitting"
        ? { step: "edit", recording: state.recording, error: "" }
        : state;
    case "submitted":
      return state.step === "submitting"
        ? { step: "complete", recording: state.recording, submission: event.submission }
        : state;
  }
}

export type CaptureCompleteAction =
  | { type: "viewMySubmissions" }
  | { type: "goHome" }
  | { type: "startChallenge"; challengeId: string };

export type CaptureFlowProps = {
  challenge: Challenge;
  draft?: VideoDraft;
  onClose: () => void;
  onCompleteAction: (action: CaptureCompleteAction) => void;
};

export type FrameSelectionProps = {
  challenge: Challenge;
  captureFrames: readonly StudioFrame[];
  selectedFrame: StudioFrame;
  onSelectFrame: (frame: StudioFrame) => void;
  onPrepare: () => void;
  onClose: () => void;
};

export type PermissionStepProps = {
  step: "permission" | "denied";
  errorMessage: string;
  cameraConnecting: boolean;
  cancelCapture: () => void;
  requestPermission: () => void;
  onClose: () => void;
};

export type ReferenceControls = {
  overlayAvailable?: boolean;
  stackedAlpha?: boolean;
  layout?: FrameLayout | null;
  videoUrl: string;
  audioUrl: string;
  videoLoading: boolean;
  videoError: string;
  videoSource: "frame" | "local" | null;
  priming: boolean;
  reportVideoError: () => void;
  retryVideo: () => void;
  playing: boolean;
  muted: boolean;
  volume: number;
  setVolume: (value: number) => void;
  toggle: () => void;
  toggleMuted: () => void;
  selectVideo: (file: File) => void;
  selectAudio: (file: File) => void;
  clearVideo: () => void;
  clearAudio: () => void;
};

export type StudioStepProps = {
  challenge: Challenge;
  mode: StudioMode;
  onModeChange: (mode: StudioMode) => void;
  countdown: number | null;
  onStartRecording: () => void;
  recording: boolean;
  elapsed: number;
  reference: ReferenceControls;
  referenceVideoRef: RefCallback<HTMLVideoElement>;
  referenceAudioRef: RefCallback<HTMLAudioElement>;
  cameraConnecting: boolean;
  videoRef: RefObject<HTMLVideoElement | null>;
  cancelCapture: () => void;
  stopRecording: () => void;
  switchCamera: () => void;
  feedback: string;
  /** Portrait or landscape, following how the device is held. */
  orientation: Orientation;
  /** The creator frame box: drag to move, drag the corner handle to resize. */
  frameBox: FrameBox;
  onFrameBoxChange: (box: FrameBox) => void;
};

export type EditStepProps = {
  /** Landscape recordings preview at 16:9. */
  orientation?: Orientation;
  uploadConsent: boolean;
  onUploadConsentChange: (checked: boolean) => void;
  challenge: Challenge;
  captureFrames: readonly StudioFrame[];
  selectedFrame: StudioFrame;
  onSelectFrame: (frame: StudioFrame) => void;
  mode: StudioMode;
  recordedUrl: string;
  title: string;
  onTitleChange: (title: string) => void;
  privacy: VideoPrivacy;
  onPrivacyChange: (privacy: VideoPrivacy) => void;
  previewPlaying: boolean;
  feedback: string;
  editVideoRef: RefObject<HTMLVideoElement | null>;
  retry: () => void;
  submit: () => void;
  togglePreview: () => void;
  saveVideo: () => void;
  shareVideo: () => void;
  saveCurrentDraft: () => void;
  savingDraft: boolean;
  submissionError: string;
  leave: () => void;
  draftError: string;
  reference: ReferenceControls;
  referenceVideoRef: RefCallback<HTMLVideoElement>;
  referenceAudioRef: RefCallback<HTMLAudioElement>;
  onPreviewPlayback: (playing: boolean) => void;
  onPreviewError: () => void;
  previewFailed: boolean;
  exportBusy: boolean;
  exportProgress: number;
  exportError: string;
  hasOutput: boolean;
  generateOutput: () => void;
  cancelExport: () => void;
  saveOriginal: () => void;
};

export type CompleteStepProps = Pick<CaptureFlowProps, "onClose" | "onCompleteAction"> & {
  selectedFrame: StudioFrame;
  recordedUrl: string;
  submission: Submission;
  feedback: string;
  nextChallenges: readonly Challenge[];
};
