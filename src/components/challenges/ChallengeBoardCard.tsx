import { Eye, Heart, Play } from "lucide-react";

import { useViewer } from "../../state/ViewerProvider";
import type { Challenge } from "../../types";
import { ChallengeDemoPlayer } from "./ChallengeDemoPlayer";

export function ChallengeBoardCard({
  challenge,
  watching,
  onToggleWatch,
  onJoin,
}: {
  challenge: Challenge;
  watching: boolean;
  onToggleWatch: () => void;
  onJoin: () => void;
}) {
  const { likedChallengeIds, toggleLike } = useViewer();
  const liked = likedChallengeIds.includes(challenge.id);
  const likes = (challenge.likeCount + Number(liked)).toLocaleString("ko-KR");
  return (
    <article className="board-card" aria-label={challenge.title}>
      <div className="board-card-summary">
        <img src={challenge.image} alt={`${challenge.title} 썸네일`} />
        <div>
          <p>{challenge.artist}</p>
          <h3>{challenge.title}</h3>
          <div className="board-stats">
            <span>
              <Eye size={14} aria-hidden="true" />
              <span className="sr-only">조회수 </span>
              {challenge.views}
            </span>
            <button
              type="button"
              aria-label={`좋아요 ${likes}개`}
              aria-pressed={liked}
              onClick={() => void toggleLike(challenge.id)}
            >
              <Heart size={14} fill={liked ? "currentColor" : "none"} /> {likes}
            </button>
          </div>
        </div>
      </div>
      <div className="board-actions">
        <button
          type="button"
          aria-expanded={watching}
          disabled={!challenge.demoVideoUrl}
          onClick={onToggleWatch}
        >
          <Play size={14} aria-hidden="true" />
          {watching ? "시청 닫기" : challenge.demoVideoUrl ? "시청" : "영상 준비 중"}
        </button>
        <button type="button" className="board-join" onClick={onJoin}>
          챌린지 하기
        </button>
      </div>
      {watching && challenge.demoVideoUrl && (
        <ChallengeDemoPlayer title={challenge.title} src={challenge.demoVideoUrl} />
      )}
    </article>
  );
}
