import { Heart, Play } from "lucide-react";

import { useLanguage } from "../i18n/language";
import { useViewer } from "../state/ViewerProvider";
import type { Challenge } from "../types";

export function VideoCard({ item, onClick }: { item: Challenge; onClick: () => void }) {
  const { t } = useLanguage();
  const { likedChallengeIds, toggleLike } = useViewer();
  const liked = likedChallengeIds.includes(item.id);
  return (
    <article className="video-card">
      <button
        type="button"
        className="video-card-open"
        aria-label={t("{0} 챌린지 보기", item.title)}
        onClick={onClick}
      >
        <span className="video-play">
          <Play size={20} fill="white" aria-hidden="true" />
        </span>
      </button>
      <img src={item.image} alt={t("{0} 댄스 챌린지", item.title)} />
      <div className="video-shade" />
      <div className="video-top">
        <button
          type="button"
          aria-label={t("좋아요")}
          aria-pressed={liked}
          className={liked ? "liked" : ""}
          onClick={() => void toggleLike(item.id)}
        >
          <Heart size={18} fill={liked ? "currentColor" : "none"} />
        </button>
      </div>
      <div className="video-meta">
        <span>{item.tag}</span>
        <h3>{item.title}</h3>
        <p>
          {item.artist} · {item.views} {t("plays")}
        </p>
      </div>
    </article>
  );
}
