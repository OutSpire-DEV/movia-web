import { Heart, Play } from "lucide-react";

import { flags } from "../data/assets";
import { useViewer } from "../state/ViewerProvider";
import type { Challenge } from "../types";

export function VideoCard({ item, onClick }: { item: Challenge; onClick: () => void }) {
  const { likedChallengeIds, toggleLike } = useViewer();
  const liked = likedChallengeIds.includes(item.id);
  return (
    <article className="video-card">
      <button
        type="button"
        className="video-card-open"
        aria-label={`${item.title} 챌린지 보기`}
        onClick={onClick}
      >
        <span className="video-play">
          <Play size={20} fill="white" aria-hidden="true" />
        </span>
      </button>
      <img src={item.image} alt={`${item.title} 댄스 챌린지`} />
      <div className="video-shade" />
      <div className="video-top">
        <span className="country-chip">
          {flags[item.country]} {item.country}
        </span>
        <button
          type="button"
          aria-label="좋아요"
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
          {item.artist} · {item.views} plays
        </p>
      </div>
    </article>
  );
}
