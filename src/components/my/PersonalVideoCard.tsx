import { Eye, Film, Heart } from "lucide-react";
import { useState } from "react";

import type { VideoDraft } from "../../features/capture";
import { useObjectUrl } from "../../hooks/useObjectUrl";
import type { Submission } from "../../types/api";

const reviewLabels = { pending_review: "심사 중", approved: "승인 완료", rejected: "반려" };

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
  const title = submission?.title || draft?.title || "제목 없는 영상";
  const completed = Boolean(submission || draft?.submissionId);
  const url = useObjectUrl(draft?.outputVideo ?? draft?.video ?? null);
  const [failedUrl, setFailedUrl] = useState("");
  const views = submission?.viewCount?.toLocaleString("ko-KR") ?? "—";
  const likes = submission?.likeCount?.toLocaleString("ko-KR") ?? "—";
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
            aria-label={`${title} 썸네일`}
            onError={() => setFailedUrl(url)}
          />
        ) : cover ? (
          <img className="my-thumbnail" src={cover} alt="챌린지 표지" />
        ) : (
          <span className="my-thumbnail">
            <Film size={20} />
          </span>
        )}
        <div className="my-video-info">
          <h4>{title}</h4>
          {submission && <small>{reviewLabels[submission.status]}</small>}
          {completed && (
            <div className="my-video-stats">
              <span>
                <Eye size={13} aria-hidden="true" />
                <span className="sr-only">조회수 </span>
                {views}
              </span>
              <span>
                <Heart size={13} aria-hidden="true" />
                <span className="sr-only">좋아요 </span>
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
            {playing ? "시청 닫기" : "시청"}
          </button>
        ) : (
          draft && (
            <button className="my-video-action" type="button" onClick={() => onEdit(draft)}>
              이어서 편집
            </button>
          )
        )}
      </div>
      {completed && !draft && <p className="my-video-note">이 기기에 보관된 영상 파일이 없어요.</p>}
      {submission?.rejectionReason && (
        <p className="my-video-note">반려 사유 · {submission.rejectionReason}</p>
      )}
      {submission?.status === "approved" && (
        <p className="my-video-note">승인 리워드 {submission.reward} MOVE</p>
      )}
      {submission?.status === "rejected" && draft && (
        <button type="button" className="my-video-action" onClick={() => onEdit(draft)}>
          새 제출로 편집
        </button>
      )}
      {playing && url && <LocalPlayer key={url} url={url} title={title} />}
    </article>
  );
}

function LocalPlayer({ url, title }: { url: string; title: string }) {
  const [failed, setFailed] = useState(false);
  return failed ? (
    <p role="alert" className="my-video-note">
      이 기기에서 영상을 재생할 수 없어요.
    </p>
  ) : (
    // biome-ignore lint/a11y/useMediaCaption: Local recordings have no caption track available.
    <video
      className="my-video-player"
      aria-label={`${title} 재생`}
      src={url}
      controls
      autoPlay
      playsInline
      onError={() => setFailed(true)}
    />
  );
}
