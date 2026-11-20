import type { Submission } from "../../../types/api";
import type { RecordedVideo } from "./types";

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
