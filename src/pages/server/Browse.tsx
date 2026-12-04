import { Bell, ChevronRight, Eye, Heart, MessageCircle } from "lucide-react";
import { useCallback, useState } from "react";

import { Avatar } from "../../components/Avatar";
import { FeedPost } from "../../components/FeedPost";
import { Header } from "../../components/Header";
import { IconButton } from "../../components/IconButton";
import { RequestState } from "../../components/RequestState";
import { useApiResource } from "../../hooks/useApiResource";
import { useLanguage } from "../../i18n/language";
import type { RequestOptions } from "../../types/api";
import type { CreatorSummary, Frame, HotPost, Post, TrendPeriod } from "../../types/catalog";
import type { CursorQuery } from "../../types/http";
import { PageList, useAction, useServer } from "./shared";

export type BrowseLinks = {
  post: (id: string) => void;
  frame: (id: string) => void;
  creator: (handle: string) => void;
  capture: (id: string) => void;
  user: (id: string) => void;
};

export function MediaRow({
  title,
  subtitle,
  avatar,
  image,
  video,
  chevron = false,
  onClick,
}: {
  title: string;
  subtitle?: string;
  avatar?: string | null;
  image?: string | null;
  /** Shown as a still when there is no thumbnail image (server composites have none yet). */
  video?: string | null;
  chevron?: boolean;
  onClick: () => void;
}) {
  return (
    <button type="button" className="creator-row" onClick={onClick}>
      {avatar !== undefined ? (
        <Avatar src={avatar} size={56} />
      ) : image ? (
        <img src={image} alt="" loading="lazy" />
      ) : video ? (
        <video className="row-thumb" src={`${video}#t=0.8`} muted playsInline preload="metadata" />
      ) : (
        <span className="row-thumb" aria-hidden="true" />
      )}
      <span className="creator-row-text">
        <strong>{title}</strong>
        {subtitle && <small>{subtitle}</small>}
      </span>
      {chevron && <ChevronRight size={18} aria-hidden="true" />}
    </button>
  );
}
export function PostRow({
  post,
  links,
  showPickLabel = true,
}: {
  post: Post;
  links: BrowseLinks;
  showPickLabel?: boolean;
}) {
  const { t } = useLanguage();
  return (
    <MediaRow
      title={post.title}
      subtitle={
        showPickLabel && post.pickedAt
          ? `★ ${t("크리에이터 픽")} · ${post.user.nickname}`
          : post.user.nickname
      }
      image={post.thumbnailUrl}
      video={post.videoUrl}
      onClick={() => links.post(post.id)}
    />
  );
}
export function FrameRow({ frame, links }: { frame: Frame; links: BrowseLinks }) {
  return (
    <MediaRow
      title={frame.title}
      subtitle={frame.creator.displayName}
      image={frame.thumbnailUrl}
      onClick={() => links.frame(frame.id)}
    />
  );
}
function CreatorItem({
  creator,
  links,
}: {
  creator: Omit<CreatorSummary, "userId">;
  links: BrowseLinks;
}) {
  return (
    <MediaRow
      title={creator.displayName}
      subtitle={`@${creator.handle}`}
      avatar={creator.avatarUrl ?? null}
      onClick={() => links.creator(creator.handle)}
    />
  );
}

/** Instagram-style row of creator circles. */
function CreatorStories({ links }: { links: BrowseLinks }) {
  const api = useServer();
  const creators = useApiResource(
    useCallback((signal: AbortSignal) => api.listHotCreators({ signal }), [api]),
  );
  if (!creators.data?.length) return null;
  return (
    <div className="stories" role="list">
      {creators.data.map((c) => (
        <button
          key={c.id}
          type="button"
          role="listitem"
          className="story"
          onClick={() => links.creator(c.handle)}
        >
          <Avatar src={c.avatarUrl} size={68} ring />
          <span>{c.displayName}</span>
        </button>
      ))}
    </div>
  );
}

export function ServerHome({
  links,
  onNotifications,
}: {
  links: BrowseLinks;
  onNotifications: () => void;
}) {
  const api = useServer();
  const { t } = useLanguage();
  const home = useApiResource(useCallback((signal: AbortSignal) => api.getHome({ signal }), [api]));
  const [allFollowing, setAllFollowing] = useState(false);
  const data = home.data;
  return (
    <main className="app-page home-page feed-page">
      <Header
        right={
          <IconButton className="icon-button-plain" label={t("알림")} onClick={onNotifications}>
            <Bell />
            {Boolean(data?.unreadNotifications) && <i className="notif-dot" />}
          </IconButton>
        }
      />
      <CreatorStories links={links} />
      <RequestState {...home} onRetry={home.reload} />
      {data && (
        <>
          <section className="feed-section">
            <h1 className="feed-label">{t("추천 챌린지")}</h1>
            <PageList
              load={api.listRecommended}
              initial={{ items: data.recommended, nextCursor: data.recommendedNextCursor }}
            >
              {(post) => <FeedPost post={post} links={links} />}
            </PageList>
          </section>
          <section className="feed-section">
            <h2 className="feed-label">{t("구독한 크리에이터의 최신 영상")}</h2>
            {allFollowing ? (
              <PageList load={api.listFollowing}>
                {(post) => <FeedPost post={post} links={links} />}
              </PageList>
            ) : (
              <>
                {data.following.map((post) => (
                  <FeedPost key={post.id} post={post} links={links} />
                ))}
                {!data.following.length && (
                  <p className="collection-empty">{t("아직 올라온 영상이 없어요")}</p>
                )}
                {data.following.length >= 10 && (
                  <button
                    type="button"
                    className="home-load-more"
                    onClick={() => setAllFollowing(true)}
                  >
                    {t("더 보기")}
                  </button>
                )}
              </>
            )}
          </section>
        </>
      )}
    </main>
  );
}

function RankTile({ post, rank, links }: { post: HotPost; rank: number; links: BrowseLinks }) {
  const { t, locale } = useLanguage();
  return (
    <button
      type="button"
      className={`rank-tile${rank === 1 ? " first" : ""}`}
      onClick={() => links.post(post.id)}
    >
      <span className="rank-media">
        {post.thumbnailUrl ? (
          <img src={post.thumbnailUrl} alt="" loading="lazy" />
        ) : (
          <video src={`${post.videoUrl}#t=0.8`} muted playsInline preload="metadata" />
        )}
        <span className={`rank-badge r${Math.min(rank, 4)}`} aria-hidden="true">
          {rank}
        </span>
        <span className="rank-stats" aria-hidden="true">
          <Heart size={14} /> {post.likeCount.toLocaleString(locale)}
          <MessageCircle size={14} /> {post.commentCount.toLocaleString(locale)}
          <Eye size={14} /> {post.viewCount.toLocaleString(locale)}
        </span>
      </span>
      <span className="rank-text">
        <span className="sr-only">{t("{0}위", rank)}</span>
        {post.pickedAt && <span className="rank-pick">★ {t("크리에이터 픽")}</span>}
        <strong>{post.title}</strong>
        <small>
          <Avatar src={post.user.avatarUrl} size={20} />
          {post.user.nickname}
        </small>
      </span>
    </button>
  );
}

export function HotBoard({ links }: { links: BrowseLinks }) {
  const api = useServer();
  const { t } = useLanguage();
  const [period, setPeriod] = useState<TrendPeriod>("7d");
  const load = useCallback(
    (q: CursorQuery, o: RequestOptions) => api.listHot({ ...q, period }, o),
    [api, period],
  );
  return (
    <main className="app-page board-page">
      <Header title={t("챌린지")} />
      <section className="board-hero">
        <h2>{t("챌린지 리더보드")}</h2>
        <p>{t("좋아요·댓글·조회수로 매긴 순위예요. 새 영상도 반응이 빠르면 바로 올라가요.")}</p>
        <div className="board-periods" role="group" aria-label={t("기간")}>
          {(["24h", "7d", "30d"] as const).map((p) => (
            <button type="button" aria-pressed={period === p} key={p} onClick={() => setPeriod(p)}>
              {p}
            </button>
          ))}
        </div>
      </section>
      <section className="feed-section">
        <h2 className="feed-label">{t("주목받는 크리에이터")}</h2>
        <CreatorStories links={links} />
      </section>
      <section className="rank-grid">
        <PageList key={period} load={load}>
          {(post, index) => <RankTile post={post} rank={index + 1} links={links} />}
        </PageList>
      </section>
    </main>
  );
}

function FrameTile({ frame, onClick }: { frame: Frame; onClick: () => void }) {
  return (
    <button type="button" className="frame-tile" onClick={onClick}>
      <span className="frame-tile-media">
        {frame.thumbnailUrl && <img src={frame.thumbnailUrl} alt="" loading="lazy" />}
      </span>
      <span className="frame-tile-text">
        <strong>{frame.title}</strong>
        <small>{frame.creator.displayName}</small>
      </span>
    </button>
  );
}

export function Discover({
  links,
  picker = false,
  back,
}: {
  links: BrowseLinks;
  picker?: boolean;
  back?: () => void;
}) {
  const api = useServer();
  const { t } = useLanguage();
  const [creators, setCreators] = useState(false);
  const [query, setQuery] = useState("");
  const term = query.trim();
  const search = useApiResource(
    useCallback(
      (signal: AbortSignal) =>
        term
          ? api.search(term, creators ? "creators" : "frames", { signal })
          : Promise.resolve(null),
      [api, term, creators],
    ),
  );
  const frame = (f: Frame) =>
    picker ? (
      <MediaRow
        title={f.title}
        subtitle={f.creator.displayName}
        image={f.thumbnailUrl}
        onClick={() => links.capture(f.id)}
      />
    ) : (
      <FrameRow frame={f} links={links} />
    );
  return (
    <main className="app-page explore-page">
      <Header title={t(picker ? "프레임 선택" : "탐색")} back={back} />
      <div className="search-box">
        <input
          aria-label={t("검색")}
          placeholder={t("검색")}
          maxLength={50}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      {!picker && (
        <div className="explore-modes">
          <button type="button" aria-pressed={!creators} onClick={() => setCreators(false)}>
            {t("실시간 트렌드")}
          </button>
          <button type="button" aria-pressed={creators} onClick={() => setCreators(true)}>
            {t("크리에이터")}
          </button>
        </div>
      )}
      <section className="creator-list">
        {term ? (
          <>
            <RequestState {...search} onRetry={search.reload} />
            {search.data?.creators.map((c) => (
              <CreatorItem key={c.id} creator={c} links={links} />
            ))}
            {search.data?.frames.map((f) => (
              <div key={f.id}>{frame(f)}</div>
            ))}
            {search.data && !search.data.frames.length && !search.data.creators.length && (
              <p>{t("검색 결과가 없어요")}</p>
            )}
          </>
        ) : creators ? (
          <PageList key="creators" load={api.listCreators}>
            {(c) => <CreatorItem creator={c} links={links} />}
          </PageList>
        ) : (
          <div className="frame-grid">
            <PageList key="frames" load={picker ? api.listFrames : api.listTrendingFrames}>
              {(f) => (
                <FrameTile
                  frame={f}
                  onClick={() => (picker ? links.capture(f.id) : links.frame(f.id))}
                />
              )}
            </PageList>
          </div>
        )}
      </section>
    </main>
  );
}

export function Notifications({ back }: { back: () => void }) {
  const { t } = useLanguage();
  const api = useServer();
  const action = useAction();
  const [version, setVersion] = useState(0);
  const count = useApiResource(
    useCallback((signal: AbortSignal) => api.getUnreadNotificationCount({ signal }), [api]),
  );
  return (
    <main className="app-page">
      <Header title={t("알림")} back={back} />
      <section className="home-section">
        <RequestState {...count} onRetry={count.reload} />
        <button
          type="button"
          className="my-video-action"
          disabled={action.busy || count.data?.count === 0}
          onClick={() =>
            void action.run(async (o) => {
              await api.readAllNotifications(o);
              await count.reload();
              setVersion((v) => v + 1);
            })
          }
        >
          {t("모두 읽음")} ({count.data?.count ?? "…"})
        </button>
        <RequestState error={action.error} />
        <PageList key={version} load={api.listNotifications}>
          {(n) => (
            <p className="my-video-card">
              {n.actor?.nickname} ·{" "}
              {t(
                {
                  LIKE: "좋아요",
                  COMMENT: "댓글",
                  FOLLOW: "팔로우",
                  FRAME_READY: "프레임 준비 완료",
                  COMPOSITE_DONE: "합성 완료",
                  CREATOR_PICK: "크리에이터 픽에 선정됐어요",
                }[n.type],
              )}{" "}
              {!n.readAt && "●"}
            </p>
          )}
        </PageList>
      </section>
    </main>
  );
}
