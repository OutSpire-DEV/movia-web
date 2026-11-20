import { useState } from "react";

export function ChallengeDemoPlayer({ title, src }: { title: string; src: string }) {
  const [videoFailed, setVideoFailed] = useState(false);
  return (
    <figure className="board-preview">
      <figcaption>{title} 스텝 데모</figcaption>
      {videoFailed ? (
        <p role="alert">
          영상을 불러오지 못했어요.{" "}
          <button type="button" onClick={() => setVideoFailed(false)}>
            다시 시도
          </button>
        </p>
      ) : (
        <video
          src={src}
          aria-label={`${title} 스텝 데모`}
          controls
          playsInline
          muted
          autoPlay
          onError={() => setVideoFailed(true)}
        />
      )}
    </figure>
  );
}
