import { Bell, Check } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Header } from "../components/Header";
import { HomeChallengeCard } from "../components/home/HomeChallengeCard";
import { SubscribedVideos } from "../components/home/SubscribedVideos";
import { IconButton } from "../components/IconButton";
import { RequestState } from "../components/RequestState";
import { useChallenges } from "../hooks/useCatalogQueries";
import { useViewer } from "../state/ViewerProvider";
import type { Challenge } from "../types";

export function Home({
  onFindCreators,
  onOpenDetail,
}: {
  onFindCreators: () => void;
  onOpenDetail: (challenge: Challenge) => void;
}) {
  const recommendations = useChallenges({ sort: "popular", limit: 1 });
  const [featuredChallenge] = recommendations.items;
  const { followedCreatorNames, initialized, error: viewerError } = useViewer();
  const [notice, setNotice] = useState("");
  const noticeTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(noticeTimer.current), []);
  const notify = () => {
    window.clearTimeout(noticeTimer.current);
    setNotice("새 알림 3개를 모두 확인했어요.");
    noticeTimer.current = window.setTimeout(() => setNotice(""), 1500);
  };
  return (
    <main className="app-page home-page">
      <Header
        right={
          <IconButton label="알림" onClick={notify}>
            <Bell size={21} />
            <i className="notif-dot" />
          </IconButton>
        }
      />
      <section className="home-section" aria-label="추천 챌린지">
        <div className="home-section-heading">
          <p className="eyebrow">FOR YOU</p>
          <h1>추천 챌린지</h1>
        </div>
        <RequestState
          loading={recommendations.loading}
          error={recommendations.error}
          onRetry={recommendations.reload}
        />
        {featuredChallenge && (
          <HomeChallengeCard challenge={featuredChallenge} onOpenDetail={onOpenDetail} featured />
        )}
        {!recommendations.loading && !recommendations.error && !featuredChallenge && (
          <div className="home-empty">
            <h2>등록된 챌린지가 없어요</h2>
            <p>새로운 챌린지가 등록되면 여기에서 볼 수 있어요.</p>
            <button type="button" onClick={recommendations.reload}>
              새로고침
            </button>
          </div>
        )}
      </section>
      <section
        className="home-section home-subscriptions"
        aria-label="구독한 크리에이터의 최신 영상"
      >
        <div className="home-section-heading">
          <p className="eyebrow">FOLLOWING</p>
          <h2>구독한 크리에이터의 최신 영상</h2>
        </div>
        {followedCreatorNames.length ? (
          <SubscribedVideos artistNames={followedCreatorNames} onOpenDetail={onOpenDetail} />
        ) : !initialized ? (
          <RequestState loading />
        ) : viewerError ? (
          <p className="home-empty">
            구독 정보를 불러오지 못했어요. 내 활동 동기화 후 다시 확인해 주세요.
          </p>
        ) : (
          <div className="home-empty">
            <h3>아직 구독한 크리에이터가 없어요</h3>
            <p>좋아하는 크리에이터를 팔로우하면 최신 영상을 여기에서 볼 수 있어요.</p>
            <button type="button" onClick={onFindCreators}>
              크리에이터 찾아보기
            </button>
          </div>
        )}
      </section>
      {notice && (
        <output className="studio-toast">
          <Check size={15} aria-hidden="true" />
          {notice}
        </output>
      )}
    </main>
  );
}
