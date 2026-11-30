import { Eye, Film, Heart } from "lucide-react";
import { useState } from "react";

import type { VideoDraft } from "../../features/capture";
import { useChallengesByIds, useSubmissions } from "../../hooks/useCatalogQueries";
import { useLocalDrafts } from "../../hooks/useLocalDrafts";
import { useObjectUrl } from "../../hooks/useObjectUrl";
import { useLanguage } from "../../i18n/language";
import type { Submission } from "../../types/api";
import { RequestState } from "../RequestState";

export function PersonalVideos({
  onEdit,
  onOpenPost,
}: {
  onEdit: (draft: VideoDraft) => void;
  onOpenPost?: (id: string) => void;
}) {
  const { t } = useLanguage();
  const drafts = useLocalDrafts();
  const submissions = useSubmissions();
  const [playingId, setPlayingId] = useState<string | null>(null);
  const local = drafts.data ?? [];
  const records = submissions.data ?? [];
  const files = new Map(local.map((draft) => [draft.submissionId, draft]));
  const submittedIds = new Set(records.map((submission) => submission.id));
  const covers = useChallengesByIds(records.map((submission) => submission.challengeId));
  const images = new Map(covers.data?.map((challenge) => [challenge.id, challenge.image]));
  const pending = local.filter((draft) => !draft.submissionId);
  const localOnly = local.filter(
    (draft) => draft.submissionId && !submittedIds.has(draft.submissionId),
  );
  const completed = [
    ...records.map((submission) => ({
      id: submission.id,
      submission,
      challengeId: submission.challengeId,
      draft: files.get(submission.id),
    })),
    ...localOnly.map((draft) => ({
      id: draft.submissionId ?? draft.id,
      submission: undefined,
      challengeId: draft.challengeId,
      draft,
    })),
  ];
  return (
    <div className="my-collection-content">
      <RequestState loading={drafts.loading} error={drafts.error} onRetry={drafts.reload} />
      <section aria-label={t("완료한 영상")}>
        <h3>{t("완료한 영상")}</h3>
        <RequestState
          loading={submissions.loading}
          error={submissions.error}
          onRetry={submissions.reload}
        />
        {completed.map(({ id, submission, draft, challengeId }) => (
          <PersonalVideoCard
            key={id}
            submission={submission}
            draft={draft}
            cover={images.get(challengeId)}
            playing={playingId === id}
            onTogglePlay={() =>
              submission && onOpenPost
                ? onOpenPost(submission.id)
                : setPlayingId(playingId === id ? null : id)
            }
            onEdit={onEdit}
          />
        ))}
        {!drafts.loading &&
          !submissions.loading &&
          !drafts.error &&
          !submissions.error &&
          !completed.length && (
            <p className="collection-empty">{t("아직 제출한 영상이 없어요.")}</p>
          )}
      </section>
      <section aria-label={t("임시저장")}>
        <h3>{t("임시저장")}</h3>
        {pending.map((draft) => (
          <PersonalVideoCard key={draft.id} draft={draft} onEdit={onEdit} />
        ))}
        {!drafts.loading && !drafts.error && !pending.length && (
          <p className="collection-empty">{t("편집 중인 영상이 여기에 보관돼요.")}</p>
        )}
      </section>
    </div>
  );
}

function PersonalVideoCard({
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
  const localUrl = useObjectUrl(draft?.outputVideo ?? draft?.video ?? null);
  const url = submission?.videoUrl ?? localUrl;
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
      {completed && !draft && !submission?.videoUrl && (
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
