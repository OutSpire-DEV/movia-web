import { describe, expect, it } from "vitest";

import {
  captureReducer,
  type CaptureState,
  initialCaptureState,
} from "../features/capture/model/state";
import type { Submission } from "../types/api";

const recording = { video: new Blob(["video"], { type: "video/webm" }), duration: 8 };
const submission: Submission = {
  id: "submission-1",
  challengeId: "magnetic",
  title: "영상",
  privacy: "private",
  status: "pending_review",
  createdAt: "2026-11-17T00:00:00Z",
  reward: 500,
};

describe("촬영 단계 전이", () => {
  it("새 촬영은 프레임 선택에서 시작하고 복원한 영상은 편집에서 시작한다", () => {
    expect(initialCaptureState()).toEqual({ step: "frames" });
    expect(initialCaptureState(recording)).toEqual({ step: "edit", recording, error: "" });
  });

  it("권한 실패 후 재시도하여 스튜디오로 이동한다", () => {
    let state = captureReducer(initialCaptureState(), { type: "prepare" });
    expect(state.step).toBe("permission");
    state = captureReducer(state, { type: "cameraFailed", message: "권한 거절" });
    expect(state).toEqual({ step: "denied", error: "권한 거절" });
    expect(captureReducer(state, { type: "cameraReady" })).toEqual({ step: "studio" });
  });

  it("취소 후 도착한 카메라·녹화 이벤트는 화면을 바꾸지 않는다", () => {
    const cancelled = captureReducer({ step: "studio" }, { type: "cancelCapture" });
    expect(captureReducer(cancelled, { type: "cameraReady" })).toBe(cancelled);
    expect(captureReducer(cancelled, { type: "recorded", recording })).toBe(cancelled);
    expect(captureReducer(cancelled, { type: "cameraFailed", message: "늦은 오류" })).toBe(
      cancelled,
    );
  });

  it("녹화 완료 후에만 편집과 제출로 이동한다", () => {
    const edit = captureReducer({ step: "studio" }, { type: "recorded", recording });
    expect(edit).toEqual({ step: "edit", recording, error: "" });
    expect(captureReducer(edit, { type: "submit" })).toEqual({ step: "submitting", recording });
    expect(captureReducer(initialCaptureState(), { type: "submit" }).step).toBe("frames");
  });

  it("제출 실패·취소는 같은 영상으로 편집을 재개한다", () => {
    const pending: CaptureState = { step: "submitting", recording };
    expect(captureReducer(pending, { type: "submissionFailed", message: "연결 실패" })).toEqual({
      step: "edit",
      recording,
      error: "연결 실패",
    });
    expect(captureReducer(pending, { type: "cancelSubmission" })).toEqual({
      step: "edit",
      recording,
      error: "",
    });
  });

  it("취소 후 늦은 제출 응답을 무시하고 현재 편집을 유지한다", () => {
    const edit = initialCaptureState(recording);
    expect(captureReducer(edit, { type: "submitted", submission })).toBe(edit);
  });

  it("접수 결과가 있는 제출만 완료 화면으로 이동한다", () => {
    expect(
      captureReducer({ step: "submitting", recording }, { type: "submitted", submission }),
    ).toEqual({ step: "complete", recording, submission });
  });

  it("재촬영은 이전 녹화 데이터를 단계 상태에서 제거한다", () => {
    expect(captureReducer(initialCaptureState(recording), { type: "retake" })).toEqual({
      step: "studio",
    });
  });
});
