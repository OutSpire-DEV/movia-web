import { Eye, Film, Heart } from "lucide-react";
import { useState } from "react";

import type { VideoDraft } from "../../features/capture";
import { useObjectUrl } from "../../hooks/useObjectUrl";
import { useLanguage } from "../../i18n/language";
import type { Submission } from "../../types/api";

export function PersonalVideoCard({
  draft,
  submission,
  cover,
  playing,
  onTogglePlay,
  onEdit,
}: {
  draft?: VideoDraft;
  submission?: Submission;
  cover?: string;
  playing?: boolean;
  onTogglePlay?: () => void;
  onEdit: (draft: VideoDraft) => void;
}) {
  const { locale, t } = useLanguage();
  const title = submission?.title || draft?.title || t("제목 없는 영상");
  const completed = Boolean(submission || draft?.submissionId);
  const url = useObjectUrl(draft?.outputVideo ?? draft?.video ?? null);
  const [failedUrl, setFailedUrl] = useState("");
  const views = submission?.viewCount?.toLocaleString(locale) ?? "—";
  const likes = submission?.likeCount?.toLocaleString(locale) ?? "—";
  return (
    <article aria-label={title} className="my-video-card">
      <div className="my-video-row">
        {url && failedUrl !== url ? (
          <video
            className="my-thumbnail"
            src={`${url}#t=0.001`}
            preload="metadata"
            muted
            playsInline
            aria-label={t("{0} 썸네일", title)}
            onError={() => setFailedUrl(url)}
          />
        ) : cover ? (
          <img className="my-thumbnail" src={cover} alt={t("챌린지 표지")} />
        ) : (
          <span className="my-thumbnail">
            <Film size={20} />
          </span>
        )}
        <div className="my-video-info">
          <h4>{title}</h4>
          {submission && <small>{t("게시 완료")}</small>}
          {completed && (
            <div className="my-video-stats">
              <span>
                <Eye size={13} aria-hidden="true" />
                <span className="sr-only">{t("조회수")} </span>
                {views}
              </span>
              <span>
                <Heart size={13} aria-hidden="true" />
                <span className="sr-only">{t("좋아요")} </span>
                {likes}
              </span>
            </div>
          )}
        </div>
        {completed ? (
          <button
            className="my-video-action"
            type="button"
            disabled={!url}
            aria-expanded={playing}
            onClick={onTogglePlay}
          >
            {playing ? t("시청 닫기") : t("시청")}
          </button>
        ) : (
          draft && (
            <button className="my-video-action" type="button" onClick={() => onEdit(draft)}>
              {t("이어서 편집")}
            </button>
          )
        )}
      </div>
      {completed && !draft && (
        <p className="my-video-note">{t("이 기기에 보관된 영상 파일이 없어요.")}</p>
      )}
      {playing && url && <LocalPlayer key={url} url={url} title={title} />}
    </article>
  );
}

function LocalPlayer({ url, title }: { url: string; title: string }) {
  const { t } = useLanguage();
  const [failed, setFailed] = useState(false);
  return failed ? (
    <p role="alert" className="my-video-note">
      {t("이 기기에서 영상을 재생할 수 없어요.")}
    </p>
  ) : (
    // biome-ignore lint/a11y/useMediaCaption: Local recordings have no caption track available.
    <video
      className="my-video-player"
      aria-label={t("{0} 재생", title)}
      src={url}
      controls
      autoPlay
      playsInline
      onError={() => setFailed(true)}
    />
  );
}
