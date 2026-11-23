import type { RefCallback, RefObject } from "react";

import type { Challenge, StudioFrame, StudioMode } from "../../../types";
import type { Submission } from "../../../types/api";
import type { VideoDraft, VideoPrivacy } from "./types";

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
  videoUrl: string;
  audioUrl: string;
  videoLoading: boolean;
  videoError: string;
  videoSource: "frame" | "local" | null;
  videoIsDemo: boolean;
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
};

export type EditStepProps = {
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
  challenge: Challenge;
  selectedFrame: StudioFrame;
  recordedUrl: string;
  submission: Submission;
  feedback: string;
  nextChallenges: readonly Challenge[];
};
