import { useState } from "react";

import { useChallengesByIds } from "../../hooks/useCatalogQueries";
import { useViewer } from "../../state/ViewerProvider";
import type { Challenge } from "../../types";
import { ChallengeDemoPlayer } from "../challenges/ChallengeDemoPlayer";
import { RequestState } from "../RequestState";

export function SavedChallenges({
  onOpenDetail,
}: {
  onOpenDetail: (challenge: Challenge) => void;
}) {
  const { savedChallengeIds, toggleSaved, initialized, error } = useViewer();
  const records = useChallengesByIds(savedChallengeIds);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const byId = new Map(records.data?.map((item) => [item.id, item]));
  const saved = [...savedChallengeIds].reverse().flatMap((id) => byId.get(id) ?? []);
  return (
    <section aria-label="저장한 챌린지" className="my-collection-content">
      <RequestState
        loading={records.loading || !initialized}
        error={records.error}
        onRetry={records.reload}
      />
      {saved.map((challenge) => (
        <article key={challenge.id} aria-label={challenge.title} className="my-video-card">
          <div className="my-video-row">
            <img className="my-thumbnail" src={challenge.image} alt="" />
            <div className="my-video-info">
              <small>{challenge.artist}</small>
              <h3>
                <button type="button" onClick={() => onOpenDetail(challenge)}>
                  {challenge.title}
                </button>
              </h3>
            </div>
            <button
              className="my-video-action"
              type="button"
              onClick={() => void toggleSaved(challenge.id)}
            >
              저장 해제
            </button>
          </div>
          <button
            className="my-video-action"
            type="button"
            disabled={!challenge.demoVideoUrl}
            aria-expanded={playingId === challenge.id}
            onClick={() => setPlayingId(playingId === challenge.id ? null : challenge.id)}
          >
            {playingId === challenge.id
              ? "재생 닫기"
              : challenge.demoVideoUrl
                ? "다시 보기"
                : "영상 준비 중"}
          </button>
          {playingId === challenge.id && challenge.demoVideoUrl && (
            <ChallengeDemoPlayer title={challenge.title} src={challenge.demoVideoUrl} />
          )}
        </article>
      ))}
      {initialized && !records.loading && !records.error && !error && !saved.length && (
        <div className="collection-empty">
          <h3>아직 저장한 챌린지가 없어요</h3>
          <p>챌린지 상세에서 별을 눌러 여기에 보관하세요.</p>
        </div>
      )}
    </section>
  );
}
