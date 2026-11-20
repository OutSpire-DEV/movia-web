import { Eye, Heart, Play } from "lucide-react";

import { useViewer } from "../../state/ViewerProvider";
import type { Challenge } from "../../types";

export function HomeChallengeCard({
  challenge,
  onOpenDetail,
  featured = false,
  showPublishedAt = false,
}: {
  challenge: Challenge;
  onOpenDetail: (challenge: Challenge) => void;
  featured?: boolean;
  showPublishedAt?: boolean;
}) {
  const { likedChallengeIds, toggleLike } = useViewer();
  const liked = likedChallengeIds.includes(challenge.id);
  const likes = (challenge.likeCount + Number(liked)).toLocaleString("ko-KR");
  return (
    <article
      className={featured ? "home-challenge-card hero-card" : "home-challenge-card"}
      aria-label={`${challenge.title} 챌린지`}
    >
      <button
        type="button"
        className="home-card-link"
        aria-label={`${challenge.title} 챌린지 보기`}
        onClick={() => onOpenDetail(challenge)}
      >
        <span className="home-card-thumbnail">
          <img
            src={challenge.image}
            alt={`${challenge.title} 챌린지`}
            loading={featured ? "eager" : "lazy"}
          />
          <span className="home-card-play">
            <Play size={18} fill="currentColor" aria-hidden="true" />
          </span>
        </span>
        <span className="home-card-creator">{challenge.artist}</span>
        <h3>{challenge.title}</h3>
      </button>
      <div className="home-card-stats">
        <span>
          <Eye size={13} aria-hidden="true" />
          <span className="sr-only">조회수 </span>
          {challenge.views}
        </span>
        <button
          type="button"
          aria-label={`${challenge.title} 좋아요 ${likes}개`}
          aria-pressed={liked}
          onClick={() => void toggleLike(challenge.id)}
        >
          <Heart size={13} fill={liked ? "currentColor" : "none"} aria-hidden="true" />
          {likes}
        </button>
      </div>
      {showPublishedAt && (
        <time dateTime={challenge.publishedAt}>
          {new Date(challenge.publishedAt).toLocaleDateString("ko-KR", { timeZone: "Asia/Seoul" })}
        </time>
      )}
    </article>
  );
}
