import { Bell } from "lucide-react";
import { useCallback, useState } from "react";

import { Header } from "../../components/Header";
import { IconButton } from "../../components/IconButton";
import { RequestState } from "../../components/RequestState";
import { useApiResource } from "../../hooks/useApiResource";
import { useLanguage } from "../../i18n/language";
import type { RequestOptions } from "../../types/api";
import type { CreatorSummary, Frame, Post, TrendPeriod } from "../../types/catalog";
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
  image,
  video,
  onClick,
}: {
  title: string;
  subtitle?: string;
  image?: string | null;
  /** Shown as a still when there is no thumbnail image (server composites have none yet). */
  video?: string | null;
  onClick: () => void;
}) {
  return (
    <button type="button" className="creator-row" onClick={onClick}>
      {image ? (
        <img src={image} alt="" loading="lazy" />
      ) : video ? (
        <video className="row-thumb" src={`${video}#t=0.8`} muted playsInline preload="metadata" />
      ) : (
        <span className="row-thumb" aria-hidden="true" />
      )}
      <span>
        <strong>{title}</strong>
        {subtitle && <small>{subtitle}</small>}
      </span>
    </button>
  );
}
export function PostRow({ post, links }: { post: Post; links: BrowseLinks }) {
  const { t } = useLanguage();
  return (
    <MediaRow
      title={post.title}
      subtitle={
        post.pickedAt ? `★ ${t("크리에이터 픽")} · ${post.user.nickname}` : post.user.nickname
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
      image={creator.avatarUrl}
      onClick={() => links.creator(creator.handle)}
    />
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
    <main className="app-page home-page">
      <Header
        right={
          <IconButton label={t("알림")} onClick={onNotifications}>
            <Bell />
            {Boolean(data?.unreadNotifications) && <i className="notif-dot" />}
          </IconButton>
        }
      />
      <RequestState {...home} onRetry={home.reload} />
      {data && (
        <>
          <section className="home-section">
            <h1>{t("추천 챌린지")}</h1>
            <PageList
              load={api.listRecommended}
              initial={{ items: data.recommended, nextCursor: data.recommendedNextCursor }}
            >
              {(post) => <PostRow post={post} links={links} />}
            </PageList>
          </section>
          <section className="home-section">
            <h2>{t("구독한 크리에이터의 최신 영상")}</h2>
            {allFollowing ? (
              <PageList load={api.listFollowing}>
                {(post) => <PostRow post={post} links={links} />}
              </PageList>
            ) : (
              <>
                {data.following.map((post) => (
                  <PostRow key={post.id} post={post} links={links} />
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

export function HotBoard({ links }: { links: BrowseLinks }) {
  const api = useServer();
  const { t } = useLanguage();
  const [period, setPeriod] = useState<TrendPeriod>("7d");
  const load = useCallback(
    (q: CursorQuery, o: RequestOptions) => api.listHot({ ...q, period }, o),
    [api, period],
  );
  const creators = useApiResource(
    useCallback((signal: AbortSignal) => api.listHotCreators({ signal }), [api]),
  );
  return (
    <main className="app-page">
      <Header title={t("챌린지")} />
      <section className="home-section">
        <h2>{t("챌린지 리더보드")}</h2>
        <p className="leaderboard-note">
          {t("좋아요·댓글·조회수로 매긴 순위예요. 새 영상도 반응이 빠르면 바로 올라가요.")}
        </p>
        <div className="library-tabs leaderboard-periods">
          {(["24h", "7d", "30d"] as const).map((p) => (
            <button type="button" aria-pressed={period === p} key={p} onClick={() => setPeriod(p)}>
              {p}
            </button>
          ))}
        </div>
        <PageList key={period} load={load}>
          {(post, index) => (
            <div className="leaderboard-row">
              <span
                className={index < 3 ? "leaderboard-rank top" : "leaderboard-rank"}
                aria-hidden="true"
              >
                {index + 1}
              </span>
              <span className="sr-only">{t("{0}위", index + 1)}</span>
              <PostRow post={post} links={links} />
            </div>
          )}
        </PageList>
      </section>
      <section className="home-section">
        <h2>{t("주목받는 크리에이터")}</h2>
        <RequestState {...creators} onRetry={creators.reload} />
        {creators.data?.map((creator) => (
          <CreatorItem key={creator.id} creator={creator} links={links} />
        ))}
      </section>
    </main>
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
    <main className="app-page">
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
          <PageList key="frames" load={picker ? api.listFrames : api.listTrendingFrames}>
            {frame}
          </PageList>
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
