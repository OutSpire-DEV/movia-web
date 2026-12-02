import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from "react";

import { useCatalogActions } from "../../../hooks/useCatalogQueries";
import { useObjectUrl } from "../../../hooks/useObjectUrl";
import { useLanguage } from "../../../i18n/language";
import type { Challenge, StudioFrame, StudioMode } from "../../../types";
import {
  defaultFrameBox,
  type FrameBox,
  type Orientation,
  placementFromFrameBox,
  useOrientation,
} from "../media/frameBox";
import { downloadVideo, shareVideoFile } from "../media/videoFiles";
import {
  captureReducer,
  type DraftContent,
  frameMode,
  initialCaptureState,
  normalizeStudioMode,
  type RecordedVideo,
  type VideoDraft,
  type VideoPrivacy,
} from "../model";
import { useCameraStream } from "./useCameraStream";
import { useCaptureFeedback } from "./useCaptureFeedback";
import { useRecorder } from "./useRecorder";
import { useReferenceMedia } from "./useReferenceMedia";
import { useVideoDraft } from "./useVideoDraft";
import { useVideoExport } from "./useVideoExport";
import { useVideoPreview } from "./useVideoPreview";
import { useVideoSubmission } from "./useVideoSubmission";

export function useCaptureFlow(
  challenge: Challenge,
  initialFrame: StudioFrame,
  draft?: VideoDraft,
) {
  const { t } = useLanguage();
  const [state, dispatch] = useReducer(captureReducer, draft, initialCaptureState);
  const [selectedFrame, setSelectedFrame] = useState(initialFrame);
  const [requestedMode, setMode] = useState<StudioMode>(
    challenge.captureFrame?.mode === "SOLO"
      ? "solo"
      : draft
        ? normalizeStudioMode(draft.mode)
        : frameMode(initialFrame),
  );
  const [title, setTitle] = useState(
    draft?.title ?? `${challenge.title} with ${challenge.artist}`.slice(0, 60),
  );
  const [privacy, setPrivacy] = useState<VideoPrivacy>(draft?.privacy ?? "private");
  const [consentedVideo, setConsentedVideo] = useState<Blob | null>(null);
  const deviceOrientation = useOrientation();
  // A recording keeps the orientation it was shot in; the studio follows the device.
  const [recordedOrientation, setRecordedOrientation] = useState<Orientation | null>(
    draft?.orientation ?? null,
  );
  const orientation = recordedOrientation ?? deviceOrientation;
  const [frameBox, setFrameBox] = useState<FrameBox>(
    () => draft?.frameBox ?? defaultFrameBox(initialFrame.layout),
  );
  const [compositionEdited, setCompositionEdited] = useState(false);
  const editComposition = useCallback(() => setCompositionEdited(true), []);
  const operation = useRef<object | null>(null);
  const feedback = useCaptureFeedback();
  const { notify } = feedback;
  const { client, invalidateSubmissions } = useCatalogActions();
  const drafts = useVideoDraft(draft, client.draftScope);
  const { save: persistDraft } = drafts;
  const reference = useReferenceMedia(
    draft,
    notify,
    {
      frameId: selectedFrame.id,
      videoUrl: selectedFrame.mode === "SOLO" ? undefined : selectedFrame.videoUrl,
      enabled: !["frames", "permission", "denied"].includes(state.step),
      required: selectedFrame.mode !== "SOLO",
    },
    editComposition,
  );
  const overlayAvailable = Boolean(challenge.captureFrame.videoUrl);
  const stackedAlpha = Boolean(selectedFrame.stackedAlpha && reference.videoSource === "frame");
  const { pause: pauseReference, play: playReference } = reference;
  const mode = requestedMode;
  const includeReferenceVideo = mode !== "solo" || !reference.videoError;
  const frameReady =
    mode === "solo" ||
    (Boolean(reference.video) && !reference.videoLoading && !reference.videoError);
  const submission = useVideoSubmission(client);
  const metadata = useMemo(
    () => ({
      challengeId: challenge.id,
      frameId: selectedFrame.id,
      mode,
      title,
      privacy,
      referenceVideo: reference.video ?? undefined,
      referenceSource: reference.videoSource ?? undefined,
      referenceAudio: reference.audio ?? undefined,
      referenceMuted: reference.muted,
      referenceVolume: reference.volume,
      frameBox,
      orientation,
    }),
    [
      frameBox,
      orientation,
      challenge.id,
      selectedFrame.id,
      mode,
      title,
      privacy,
      reference.video,
      reference.videoSource,
      reference.audio,
      reference.muted,
      reference.volume,
    ],
  );
  const metadataRef = useRef(metadata);
  useLayoutEffect(() => {
    metadataRef.current = metadata;
  }, [metadata]);

  const cameraFailed = useCallback(
    (message: string) => dispatch({ type: "cameraFailed", message }),
    [],
  );
  const camera = useCameraStream(cameraFailed, orientation);
  const {
    stop: stopCamera,
    start: startCamera,
    streamRef: cameraStreamRef,
    attachPreview: attachCameraPreview,
  } = camera;
  const recorded = useCallback(
    (recording: RecordedVideo, notice?: string) => {
      pauseReference();
      stopCamera();
      dispatch({ type: "recorded", recording });
      // Start the write immediately, including when the visibility change stopped recording.
      void persistDraft({ ...recording, ...metadataRef.current }).then((result) => {
        notify(result.ok ? notice || "촬영 원본을 보관함에 자동 저장했어요." : result.message);
      });
    },
    [pauseReference, stopCamera, persistDraft, notify],
  );
  const recordingFailed = useCallback(
    (message: string) => {
      pauseReference();
      stopCamera();
      setRecordedOrientation(null);
      dispatch({ type: "cameraFailed", message });
    },
    [pauseReference, stopCamera],
  );
  const onRecordingStarted = useCallback(() => {
    void playReference(true, includeReferenceVideo);
  }, [includeReferenceVideo, playReference]);
  const recorder = useRecorder(camera.streamRef, recorded, recordingFailed, {
    onStarted: onRecordingStarted,
  });
  const recording = "recording" in state ? state.recording : null;
  const exportInput = useMemo(
    () =>
      recording
        ? {
            ...recording,
            stackedAlpha,
            layout: selectedFrame.layout,
            referenceVideo: includeReferenceVideo ? reference.video : null,
            referenceAudio: reference.audio,
            referenceMuted: reference.muted,
            referenceVolume: reference.volume,
            mode,
            artist: challenge.artist,
            title: challenge.title,
            frameName: selectedFrame.name,
            orientation,
            frameBox,
          }
        : null,
    [
      orientation,
      frameBox,
      recording,
      stackedAlpha,
      selectedFrame.layout,
      includeReferenceVideo,
      reference.video,
      reference.audio,
      reference.muted,
      reference.volume,
      mode,
      challenge.artist,
      challenge.title,
      selectedFrame.name,
    ],
  );
  const rendered = useVideoExport(exportInput, compositionEdited ? undefined : draft?.outputVideo);
  const output = rendered.output ?? recording?.video ?? null;
  const preview = useVideoPreview(output, notify);
  const originalUrl = useObjectUrl(rendered.output ? (recording?.video ?? null) : null);
  const content = useMemo<DraftContent | null>(
    () =>
      recording
        ? {
            ...recording,
            ...metadata,
            outputVideo: rendered.output,
          }
        : null,
    [recording, metadata, rendered.output],
  );
  const lastSaved = useRef<DraftContent | null>(null);

  useEffect(() => {
    if (state.step !== "edit" || !content) return;
    const timer = window.setTimeout(() => {
      if (operation.current) return;
      void persistDraft(content).then((result) => {
        if (result.ok) lastSaved.current = content;
      });
    }, 500);
    return () => window.clearTimeout(timer);
  }, [content, state.step, persistDraft]);
  useEffect(() => {
    const protect = (event: BeforeUnloadEvent) => {
      if (
        content &&
        (state.step === "edit" || state.step === "submitting") &&
        lastSaved.current !== content
      ) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", protect);
    return () => window.removeEventListener("beforeunload", protect);
  }, [content, state.step]);
  useEffect(() => {
    if (state.step === "studio") attachCameraPreview();
  }, [state.step, attachCameraPreview]);
  // Turning the device restarts the camera in the new orientation (never during a recording).
  const lastOrientation = useRef(orientation);
  useEffect(() => {
    if (lastOrientation.current === orientation) return;
    lastOrientation.current = orientation;
    if (
      state.step === "studio" &&
      !recorder.recording &&
      recorder.countdown === null &&
      cameraStreamRef.current
    )
      void startCamera();
  }, [
    orientation,
    state.step,
    recorder.recording,
    recorder.countdown,
    cameraStreamRef,
    startCamera,
  ]);
  useEffect(() => {
    if (state.step !== "studio") return;
    const hidden = () => {
      if (document.visibilityState === "hidden" && !recorder.recording) {
        stopCamera();
        pauseReference();
      } else if (
        document.visibilityState === "visible" &&
        !cameraStreamRef.current &&
        !recorder.recording
      ) {
        void startCamera();
      }
    };
    document.addEventListener("visibilitychange", hidden);
    return () => document.removeEventListener("visibilitychange", hidden);
  }, [state.step, recorder.recording, stopCamera, pauseReference, cameraStreamRef, startCamera]);
  useEffect(
    () => () => {
      operation.current = null;
    },
    [],
  );

  const saveCurrentDraft = async () => {
    if (operation.current || state.step !== "edit" || !content) return false;
    const current = {};
    operation.current = current;
    try {
      const result = await persistDraft(content);
      if (result.ok) lastSaved.current = content;
      notify(result.ok ? "이 브라우저의 보관함에 초안을 저장했어요." : result.message);
      return result.ok;
    } finally {
      if (operation.current === current) operation.current = null;
    }
  };
  const cancelCapture = () => {
    if (recorder.recording) {
      recorder.stop("촬영을 마치고 원본을 자동 보관했어요.");
      return;
    }
    recorder.discard();
    pauseReference();
    camera.stop();
    dispatch({ type: "cancelCapture" });
  };
  const requestPermission = async () => {
    if (camera.connecting || (state.step !== "permission" && state.step !== "denied")) return;
    if (await camera.start()) dispatch({ type: "cameraReady" });
  };
  const retake = async () => {
    if (rendered.busy || operation.current || state.step !== "edit") return;
    const saved = await saveCurrentDraft();
    if (
      !saved &&
      !window.confirm(
        t(
          "자동 보관에 실패했어요. 원본을 파일로 저장하지 않았다면 잃을 수 있습니다. 그래도 재촬영할까요?",
        ),
      )
    )
      return;
    editComposition();
    drafts.startNew();
    recorder.discard();
    setRecordedOrientation(null);
    notify("");
    dispatch({ type: "retake" });
    void camera.start();
  };
  const submit = async () => {
    if (
      operation.current ||
      rendered.busy ||
      (preview.failed && !rendered.output) ||
      state.step !== "edit" ||
      !content ||
      !output
    )
      return;
    if (!content.video.size || !title.trim()) {
      dispatch({ type: "submissionFailed", message: "촬영한 영상과 제목을 확인해 주세요." });
      return;
    }
    if (consentedVideo !== content.video) {
      dispatch({ type: "submissionFailed", message: "원본 영상의 서버 전송에 동의해 주세요." });
      return;
    }
    const current = {};
    operation.current = current;
    dispatch({ type: "submit" });
    notify("");
    try {
      // Keep the original available if publishing fails.
      const saved = await persistDraft(content);
      if (operation.current !== current) return;
      if (!saved.ok) {
        // The draft error is shown when editing resumes.
        dispatch({ type: "cancelSubmission" });
        return;
      }
      lastSaved.current = content;
      const result = await submission.submit({
        challengeId: content.challengeId,
        frameId: content.frameId,
        mode: content.mode,
        durationMs: Math.round(content.duration * 1000),
        title: content.title.trim(),
        privacy: content.privacy,
        // The server composes OVERLAY from the original camera recording.
        video: content.video,
        idempotencyKey: drafts.idempotencyKey(),
        // Place the creator where the frame box was on the capture screen.
        composite:
          content.mode === "overlay"
            ? { placement: placementFromFrameBox(frameBox, selectedFrame.layout?.mirror) }
            : undefined,
      });
      if (operation.current !== current || result.status === "cancelled") return;
      if (result.status === "error") {
        dispatch({ type: "submissionFailed", message: result.message });
        return;
      }
      dispatch({ type: "submitted", submission: result.submission });
      invalidateSubmissions();
      const retained = await persistDraft({ ...content, submissionId: result.submission.id });
      notify(
        retained.ok
          ? "제출 원본은 이 기기의 보관함에 계속 보관됩니다."
          : "접수는 완료됐으며 원본은 초안으로 보관되어 있어요. 제출 정보 연결을 저장하지 못했어요.",
      );
    } finally {
      if (operation.current === current) operation.current = null;
    }
  };
  return {
    state,
    selectedFrame,
    mode,
    title,
    privacy,
    submissionProgress: submission.progress,
    uploadConsent: Boolean(recording && consentedVideo === recording.video),
    camera,
    recorder,
    preview,
    reference: { ...reference, overlayAvailable, stackedAlpha, layout: selectedFrame.layout },
    orientation,
    frameBox,
    rendered,
    savingDraft: drafts.saving,
    draftError: drafts.error,
    feedback: feedback.message,
    actions: {
      previewError: preview.reportError,
      prepare: () => dispatch({ type: "prepare" }),
      selectFrame: (frame: StudioFrame) => {
        if (frame.id !== selectedFrame.id || frameMode(frame) !== mode) editComposition();
        if (frame.id !== selectedFrame.id) {
          reference.clearVideo();
          setFrameBox(defaultFrameBox(frame.layout));
        }
        setSelectedFrame(frame);
        setMode(frameMode(frame));
      },
      changeMode: (value: StudioMode) => {
        if ((overlayAvailable && reference.video) || value === "solo") {
          if (value !== mode) editComposition();
          setMode(value);
        }
      },
      changeTitle: setTitle,
      changeFrameBox: (box: FrameBox) => {
        if (
          box.cx !== frameBox.cx ||
          box.bottom !== frameBox.bottom ||
          box.height !== frameBox.height
        )
          editComposition();
        setFrameBox(box);
      },
      changePrivacy: setPrivacy,
      changeUploadConsent: (checked: boolean) =>
        setConsentedVideo(checked ? (recording?.video ?? null) : null),
      requestPermission,
      cancelCapture,
      retake,
      submit,
      saveCurrentDraft,
      leaveEdit: async (onClose: () => void) => {
        if (rendered.busy || operation.current) return;
        const saved = await saveCurrentDraft();
        if (
          saved ||
          window.confirm(
            t(
              "초안을 보관하지 못했어요. 원본을 파일로 저장하지 않았다면 잃을 수 있습니다. 편집 화면을 닫을까요?",
            ),
          )
        )
          onClose();
      },
      cancelSubmission: () => {
        submission.cancel();
        operation.current = null;
        dispatch({ type: "cancelSubmission" });
      },
      startRecording: async () => {
        if (state.step === "studio" && !camera.connecting && !reference.priming && frameReady) {
          if (await reference.prime(includeReferenceVideo)) {
            setRecordedOrientation(deviceOrientation);
            recorder.startCountdown();
          }
        }
      },
      switchCamera: () => {
        if (!recorder.recording && recorder.countdown === null) void camera.switchCamera();
      },
      saveVideo: () => {
        if (output && preview.url) {
          downloadVideo(challenge.id, output, preview.url);
          notify("영상 저장을 시작했어요.", 1800);
        }
      },
      saveOriginal: () => {
        if (recording) downloadVideo(challenge.id, recording.video, originalUrl || preview.url);
      },
      shareVideo: async () => {
        if (!output) return;
        const message = await shareVideoFile(challenge.id, title, output);
        if (message) notify(message, 1800);
      },
    },
  };
}
