import type { RefCallback } from "react";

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
  return (
    <fieldset className="reference-picker" disabled={disabled}>
      <legend>가이드 영상과 음악</legend>
      <label>
        가이드 영상 선택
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
      {reference.videoUrl && (
        <button type="button" onClick={reference.clearVideo}>
          가이드 제거
        </button>
      )}
      <label>
        음악 파일 선택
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
          음악 제거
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
          합성 배경음량 {Math.round(reference.volume * 100)}%
          <input
            type="range"
            aria-label="배경음량"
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
          합성본에 배경음 포함
        </label>
      )}
    </fieldset>
  );
}
