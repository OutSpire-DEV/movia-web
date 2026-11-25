import { useState } from "react";

import { useLanguage } from "../../i18n/language";

export function ChallengeDemoPlayer({ title, src }: { title: string; src: string }) {
  const { t } = useLanguage();
  const [videoFailed, setVideoFailed] = useState(false);
  return (
    <figure className="board-preview">
      <figcaption>
        {title} {t("스텝 데모")}
      </figcaption>
      {videoFailed ? (
        <p role="alert">
          {t("영상을 불러오지 못했어요.")}{" "}
          <button type="button" onClick={() => setVideoFailed(false)}>
            {t("다시 시도")}
          </button>
        </p>
      ) : (
        <video
          src={src}
          aria-label={t("{0} 스텝 데모", title)}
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
