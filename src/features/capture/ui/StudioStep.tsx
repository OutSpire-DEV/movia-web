import { Music2, Pause, Play, RefreshCw, UserRound, Volume2, VolumeX, X } from "lucide-react";

import { IconButton } from "../../../components/IconButton";
import { useLanguage } from "../../../i18n/language";
import type { StudioMode } from "../../../types";
import {
  compositionLayout,
  compositionSize,
  previewRegion,
  videoFit,
} from "../media/compositionLayout";
import { formatTime } from "../media/formatTime";
import { MAX_RECORDING_SECONDS } from "../media/recording";
import { alphaRegion } from "../media/stackedAlpha";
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
}: StudioStepProps) {
  const { t } = useLanguage();
  const busy = recording || countdown !== null || cameraConnecting || reference.priming;
  const layout = compositionLayout[mode];
  const dancer =
    reference.stackedAlpha && layout.dancer ? alphaRegion(reference.layout) : layout.dancer;
  const frameReady =
    mode === "solo" ||
    (Boolean(reference.videoUrl) && !reference.videoLoading && !reference.videoError);
  return (
    <div className="studio-screen">
      <div
        className="studio-composition"
        style={{
          aspectRatio: `${compositionSize.width} / ${compositionSize.height}`,
          maxWidth: `${(compositionSize.width / compositionSize.height) * 100}dvh`,
        }}
      >
        <video
          ref={videoRef}
          className="camera-feed"
          style={{ ...previewRegion(layout.camera), ...videoFit.style }}
          autoPlay
          muted
          playsInline
        />
        <div className="studio-vignette" />
        {reference.videoUrl && (
          <div
            className={`virtual-dancer ${mode}${reference.playing ? "" : " paused"}`}
            hidden={!layout.dancer}
            style={dancer ? previewRegion(dancer) : undefined}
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
      <div className="studio-media-panel" hidden={busy}>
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
