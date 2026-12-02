import {
  Move,
  Music2,
  Pause,
  Play,
  RefreshCw,
  SunMedium,
  UserRound,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { type PointerEvent as ReactPointerEvent, useRef } from "react";

import { IconButton } from "../../../components/IconButton";
import { useLanguage } from "../../../i18n/language";
import type { StudioMode } from "../../../types";
import { useLightCheck } from "../hooks/useLightCheck";
import { compositionLayout, previewRegion, videoFit } from "../media/compositionLayout";
import { formatTime } from "../media/formatTime";
import { canvasSize, clampFrameBox, type FrameBox, frameBoxRegion } from "../media/frameBox";
import { lightHintMessages } from "../media/lightCheck";
import { MAX_RECORDING_SECONDS } from "../media/recording";
import type { StudioStepProps } from "../model";
import { AlphaVideo } from "./AlphaVideo";
import { ReferencePicker } from "./ReferencePicker";

export function StudioStep({
  challenge,
  mode,
  onModeChange,
  countdown,
  onStartRecording,
  recording,
  elapsed,
  reference,
  referenceVideoRef,
  referenceAudioRef,
  cameraConnecting,
  videoRef,
  cancelCapture,
  stopRecording,
  switchCamera,
  feedback,
  orientation,
  frameBox,
  onFrameBoxChange,
}: StudioStepProps) {
  const { t } = useLanguage();
  const busy = recording || countdown !== null || cameraConnecting || reference.priming;
  const layout = compositionLayout[mode];
  const size = canvasSize(orientation);
  const camera = { x: 0, y: 0, ...size };
  const dancer = layout.dancer ? frameBoxRegion(frameBox, size) : null;
  const lightHint = useLightCheck(videoRef, !recording && countdown === null && !cameraConnecting);
  const composition = useRef<HTMLDivElement | null>(null);
  const gesture = useRef<{
    id: number;
    x: number;
    y: number;
    box: FrameBox;
    resize: boolean;
  } | null>(null);
  const startGesture = (event: ReactPointerEvent<HTMLElement>, resize: boolean) => {
    if (busy) return;
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    gesture.current = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      box: frameBox,
      resize,
    };
  };
  const moveGesture = (event: ReactPointerEvent<HTMLElement>) => {
    const current = gesture.current;
    const area = composition.current?.getBoundingClientRect();
    if (!current || current.id !== event.pointerId || !area?.width || !area.height) return;
    const dx = (event.clientX - current.x) / area.width;
    const dy = (event.clientY - current.y) / area.height;
    onFrameBoxChange(
      clampFrameBox(
        current.resize
          ? { ...current.box, height: current.box.height - dy }
          : { ...current.box, cx: current.box.cx + dx, bottom: current.box.bottom + dy },
      ),
    );
  };
  const endGesture = (event: ReactPointerEvent<HTMLElement>) => {
    if (gesture.current?.id === event.pointerId) gesture.current = null;
  };
  const frameReady =
    mode === "solo" ||
    (Boolean(reference.videoUrl) && !reference.videoLoading && !reference.videoError);
  return (
    <div className="studio-screen">
      <div
        ref={composition}
        className={`studio-composition ${orientation}`}
        style={{
          aspectRatio: `${size.width} / ${size.height}`,
          maxWidth: `${(size.width / size.height) * 100}dvh`,
        }}
      >
        <video
          ref={videoRef}
          className="camera-feed"
          style={{ ...previewRegion(camera, size), ...videoFit.style }}
          autoPlay
          muted
          playsInline
        />
        <div className="studio-vignette" />
        {reference.videoUrl && (
          <div
            className={`virtual-dancer frame-box ${mode}${reference.playing ? "" : " paused"}${busy ? "" : " editable"}`}
            hidden={!layout.dancer}
            style={dancer ? previewRegion(dancer, size) : undefined}
            onPointerDown={(event) => startGesture(event, false)}
            onPointerMove={moveGesture}
            onPointerUp={endGesture}
            onPointerCancel={endGesture}
          >
            {reference.stackedAlpha ? (
              <AlphaVideo
                src={reference.videoUrl}
                videoRef={referenceVideoRef}
                muted={reference.muted || Boolean(reference.audioUrl)}
                mirror={reference.layout?.mirror}
                onError={reference.reportVideoError}
              />
            ) : (
              <video
                ref={referenceVideoRef}
                style={videoFit.style}
                src={reference.videoUrl}
                muted={reference.muted || Boolean(reference.audioUrl)}
                playsInline
                loop
                preload="auto"
                onError={reference.reportVideoError}
              />
            )}
            <span>
              {challenge.artist} · {t("FRAME")}
            </span>
            {!busy && layout.dancer && (
              <button
                type="button"
                className="frame-box-handle"
                aria-label={t("프레임 크기 조절")}
                onPointerDown={(event) => startGesture(event, true)}
                onPointerMove={moveGesture}
                onPointerUp={endGesture}
                onPointerCancel={endGesture}
              >
                <Move size={14} />
              </button>
            )}
          </div>
        )}
      </div>
      <div className="studio-top">
        <IconButton label={t("닫기")} onClick={cancelCapture}>
          <X size={22} />
        </IconButton>
        <div className={`record-status ${recording ? "active" : ""}`}>
          <i />
          {recording ? `REC ${formatTime(elapsed)}` : t("READY")}
        </div>
        <button
          type="button"
          className="icon-button"
          aria-label={reference.muted ? t("음악 켜기") : t("음악 끄기")}
          disabled={busy || (!reference.videoUrl && !reference.audioUrl)}
          onClick={reference.toggleMuted}
        >
          {reference.muted ? <VolumeX size={21} /> : <Volume2 size={21} />}
        </button>
      </div>
      <div
        className={`studio-media-panel${
          reference.videoSource === "frame" && !reference.videoError && !reference.videoLoading
            ? " compact"
            : ""
        }`}
        hidden={busy}
      >
        <ReferencePicker
          reference={reference}
          videoRef={referenceVideoRef}
          audioRef={referenceAudioRef}
          disabled={busy}
        />
      </div>
      <div className="studio-guide">
        <Music2 size={14} />
        <div>
          <span>
            {reference.videoSource === "frame"
              ? t("{0} 프레임 · 촬영 시작에 맞춰 재생", t("선택한"))
              : reference.videoUrl || reference.audioUrl
                ? t("선택한 가이드·음악과 함께 촬영")
                : t("마이크 소리와 카메라 원본을 녹화해요")}
          </span>
        </div>
        <small>
          {MAX_RECORDING_SECONDS}
          {t("초 제한")}
        </small>
      </div>
      <div className="mode-switcher">
        {(["overlay", "solo"] as StudioMode[]).map((item) => (
          <button
            type="button"
            key={item}
            aria-pressed={mode === item}
            className={mode === item ? "active" : ""}
            disabled={
              busy ||
              (item !== "solo" &&
                (reference.overlayAvailable === false ||
                  !reference.videoUrl ||
                  reference.videoLoading ||
                  Boolean(reference.videoError)))
            }
            onClick={() => onModeChange(item)}
          >
            <UserRound size={15} />
            {item.toUpperCase()}
          </button>
        ))}
      </div>
      <div className="studio-controls">
        <button
          type="button"
          className="studio-side"
          onClick={reference.toggle}
          disabled={busy || (!reference.videoUrl && !reference.audioUrl)}
          aria-label={reference.playing ? t("가이드 일시정지") : t("가이드 재생")}
        >
          {reference.playing ? <Pause size={21} /> : <Play size={21} />}
          <small>{t("가이드")}</small>
        </button>
        <button
          type="button"
          className={`record-button ${recording ? "recording" : ""}`}
          aria-label={recording ? t("녹화 종료") : t("녹화 시작")}
          onClick={() => (recording ? stopRecording() : onStartRecording())}
          disabled={
            !recording &&
            (countdown !== null || cameraConnecting || reference.priming || !frameReady)
          }
        >
          <span />
        </button>
        <button type="button" className="studio-side" onClick={switchCamera} disabled={busy}>
          <RefreshCw size={22} />
          <small>{t("전환")}</small>
        </button>
      </div>
      {!recording && countdown === null && (
        <p className="studio-hint">
          {t("최대 60초 · 종료 후 자동 보관 · 저장 영상은 좌우 반전되지 않아요")}
        </p>
      )}
      {lightHint && !feedback && countdown === null && (
        <output className="studio-light-hint">
          <SunMedium size={14} aria-hidden="true" />
          {t(lightHintMessages[lightHint])}
        </output>
      )}
      {feedback && <output className="studio-feedback">{t(feedback)}</output>}
      {countdown !== null && (
        <div className="countdown-overlay">
          <div key={countdown}>{countdown === 0 ? "GO" : countdown}</div>
          <p>{t("촬영을 준비하세요")}</p>
        </div>
      )}
    </div>
  );
}
