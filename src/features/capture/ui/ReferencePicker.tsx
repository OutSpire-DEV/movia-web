import type { RefCallback } from "react";

import { useLanguage } from "../../../i18n/language";
import type { ReferenceControls } from "../model/contracts";

export function ReferencePicker({
  reference,
  videoRef,
  audioRef,
  disabled = false,
  preview = false,
}: {
  reference: ReferenceControls;
  videoRef: RefCallback<HTMLVideoElement>;
  audioRef: RefCallback<HTMLAudioElement>;
  disabled?: boolean;
  preview?: boolean;
}) {
  const { t } = useLanguage();
  return (
    <fieldset className="reference-picker" disabled={disabled}>
      <legend>{t("가이드 영상과 음악")}</legend>
      {reference.videoLoading && <p role="status">{t("프레임 영상을 불러오는 중이에요.")}</p>}
      {reference.videoError && (
        <div role="alert">
          <p>{t(reference.videoError)}</p>
          <button type="button" onClick={reference.retryVideo}>
            {t("프레임 영상 다시 불러오기")}
          </button>
        </div>
      )}
      {reference.videoSource === "frame" && !reference.videoError && (
        <p>
          {reference.videoIsDemo
            ? t("스텝 데모 프레임이 자동으로 적용됐어요.")
            : t("선택한 프레임 영상이 자동으로 적용됐어요.")}
        </p>
      )}
      <details open={preview || reference.videoSource === "local"}>
        <summary>{t("가이드 영상·음악 변경")}</summary>
        <label>
          {t("가이드 영상 선택")}
          <input
            type="file"
            accept="video/*"
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              if (file) reference.selectVideo(file);
              event.currentTarget.value = "";
            }}
          />
        </label>
        {reference.videoSource === "local" && (
          <button type="button" onClick={reference.clearVideo}>
            {t("기본 프레임으로 되돌리기")}
          </button>
        )}
        <label>
          {t("음악 파일 선택")}
          <input
            type="file"
            accept="audio/*"
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              if (file) reference.selectAudio(file);
              event.currentTarget.value = "";
            }}
          />
        </label>
        {reference.audioUrl && (
          <button type="button" onClick={reference.clearAudio}>
            {t("음악 제거")}
          </button>
        )}
        {preview && reference.videoUrl && (
          <video
            ref={videoRef}
            src={reference.videoUrl}
            muted={reference.muted || Boolean(reference.audioUrl)}
            controls
            playsInline
            preload="metadata"
            onError={reference.reportVideoError}
          />
        )}
        {reference.audioUrl && (
          <audio
            ref={audioRef}
            src={reference.audioUrl}
            muted={reference.muted}
            controls={preview}
            preload="metadata"
          />
        )}
        {(reference.videoUrl || reference.audioUrl) && (
          <label>
            {t("합성 배경음량")} {Math.round(reference.volume * 100)}%
            <input
              type="range"
              aria-label={t("배경음량")}
              min="0"
              max="1"
              step="0.05"
              value={reference.volume}
              onChange={(event) => reference.setVolume(Number(event.target.value))}
            />
          </label>
        )}
        {(reference.videoUrl || reference.audioUrl) && (
          <label className="reference-audio-toggle">
            <input type="checkbox" checked={!reference.muted} onChange={reference.toggleMuted} />
            {t("합성본에 배경음 포함")}
          </label>
        )}
      </details>
    </fieldset>
  );
}
