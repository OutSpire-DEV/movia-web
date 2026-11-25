import { Camera, Check, MessageCircle, Play, Share2, Sparkles, Trophy, Zap } from "lucide-react";
import { useState } from "react";

import { Header } from "../components/Header";
import { IconButton } from "../components/IconButton";
import { RequestState } from "../components/RequestState";
import { useChallengeFeed } from "../hooks/useCatalogQueries";
import { useLanguage } from "../i18n/language";
import { useViewer } from "../state/ViewerProvider";
import type { Challenge, Creator } from "../types";

export function CreatorProfile({
  creator,
  onBack,
  onOpenDetail,
}: {
  creator: Creator;
  onBack: () => void;
  onOpenDetail: (challenge: Challenge) => void;
}) {
  const { t } = useLanguage();
  const { followedCreatorNames, toggleFollow } = useViewer();
  const following = followedCreatorNames.includes(creator.name);
  const resource = useChallengeFeed({ artist: creator.name });
  const [tab, setTab] = useState("공식 프레임");
  const creatorChallenges = resource.items;
  const featured = creatorChallenges[0];
  return (
    <main className="app-page profile-page">
      <Header
        back={onBack}
        right={
          <IconButton label={t("공유")}>
            <Share2 size={21} />
          </IconButton>
        }
      />
      <section className="profile-hero">
        <div className="profile-orbit">
          <div className="profile-avatar">
            <img src={creator.image} alt={creator.name} />
          </div>
          <span className="orbit-badge">
            <Zap size={14} fill="currentColor" />
          </span>
        </div>
        <h1>
          {creator.name} <i className="verified">✓</i>
        </h1>
        <p>{creator.handle}</p>
        <p className="profile-bio">
          {t("Choreographer · Dancer")}
          <br />
          {t("{0}와 함께 움직여보세요.", creator.name)}
        </p>
        <div className="profile-stats">
          <span>
            <b>{creator.followers}</b>
            <small>{t("팔로워")}</small>
          </span>
          <span>
            <b>{creatorChallenges.length}</b>
            <small>{t("챌린지")}</small>
          </span>
          <span>
            <b>{featured?.views ?? "0"}</b>
            <small>{t("챌린지 재생")}</small>
          </span>
        </div>
        <div className="profile-actions">
          <button
            type="button"
            className={following ? "following" : ""}
            aria-pressed={following}
            onClick={() => void toggleFollow(creator.name)}
          >
            {following ? (
              <>
                <Check size={17} /> {t("팔로잉")}
              </>
            ) : (
              t("팔로우")
            )}
          </button>
          <IconButton label={t("메시지")}>
            <MessageCircle size={20} />
          </IconButton>
        </div>
      </section>
      <div className="profile-tabs">
        <button
          type="button"
          className={tab === "공식 프레임" ? "active" : ""}
          onClick={() => setTab("공식 프레임")}
        >
          <Sparkles size={17} /> {t("공식 프레임")}
        </button>
        <button
          type="button"
          className={tab === "챌린지" ? "active" : ""}
          onClick={() => setTab("챌린지")}
        >
          <Trophy size={17} /> {t("챌린지")}
        </button>
      </div>
      <RequestState loading={resource.loading} error={resource.error} onRetry={resource.reload} />
      {!resource.loading && !resource.error && !featured && (
        <div className="request-state">
          <p>{t("아직 등록한 챌린지가 없어요.")}</p>
        </div>
      )}
      {tab === "공식 프레임" && featured && (
        <section className="official-feature">
          <img src={featured.image} alt={t("{0} 공식 프레임", creator.name)} />
          <div className="official-overlay" />
          <span className="official-badge">
            <Sparkles size={13} /> {t("OFFICIAL")}
          </span>
          <div className="official-description">
            <h2>
              {featured.title} {t("Duo Frame")}
            </h2>
            <p>{t("나란히 서서 {0}와 함께 춤춰요", creator.name)}</p>
          </div>
          <button type="button" className="official-action" onClick={() => onOpenDetail(featured)}>
            <span>
              <Camera size={16} aria-hidden="true" /> {t("프레임 사용")}
            </span>
          </button>
        </section>
      )}
      {tab === "챌린지" && (
        <div className="mini-grid">
          {creatorChallenges.map((c) => (
            <button type="button" key={c.id} onClick={() => onOpenDetail(c)}>
              <img src={c.image} alt={c.title} />
              <span>
                <Play size={12} fill="white" /> {c.views}
              </span>
            </button>
          ))}
        </div>
      )}
      {resource.hasMore && (
        <button
          type="button"
          className="primary-cta mx-5"
          disabled={resource.loading}
          onClick={resource.loadMore}
        >
          {t("챌린지 더 보기")}
        </button>
      )}
    </main>
  );
}
