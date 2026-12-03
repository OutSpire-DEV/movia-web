import {
  ArrowUp,
  Bookmark,
  Camera,
  Check,
  ChevronRight,
  Download,
  Heart,
  Layers,
  Star,
  Trash2,
} from "lucide-react";
import { useCallback, useRef, useState } from "react";

import { Header } from "../../components/Header";
import { RequestState } from "../../components/RequestState";
import { useApiResource } from "../../hooks/useApiResource";
import { useLanguage } from "../../i18n/language";
import type { RequestOptions } from "../../types/api";
import type { CursorQuery } from "../../types/http";
import { type BrowseLinks, FrameRow, MediaRow, PostRow } from "./Browse";
import { PageList, useAction, useServer } from "./shared";

type Props = { id: string; links: BrowseLinks; back: () => void };

export function FrameDetails({ id, links, back }: Props) {
  const api = useServer();
  const { t } = useLanguage();
  const action = useAction();
  const resource = useApiResource(
    useCallback((signal: AbortSignal) => api.getFrame(id, { signal }), [api, id]),
  );
  const picks = useCallback(
    (q: CursorQuery, o: RequestOptions) => api.listFramePicks(id, q, o),
    [api, id],
  );
  const f = resource.data;
  return (
    <main className="app-page">
      <Header title={t("공식 프레임")} back={back} />
      <section className="home-section">
        <RequestState {...resource} onRetry={resource.reload} />
        {f && (
          <>
            {f.thumbnailUrl && <img className="rounded-xl" src={f.thumbnailUrl} alt="" />}
            <h1>{f.title}</h1>
            <MediaRow
              title={f.creator.displayName}
              subtitle={`@${f.creator.handle}`}
              onClick={() => links.creator(f.creator.handle)}
            />
            <p>{f.description}</p>
            {f.song && (
              <p>
                {f.song.title} · {f.song.artist}
              </p>
            )}
            <button
              type="button"
              className="my-video-action"
              aria-pressed={Boolean(f.savedByMe)}
              disabled={action.busy}
              onClick={() =>
                void action.run(async (o) => {
                  await (f.savedByMe ? api.unsaveFrame : api.saveFrame)(id, o);
                  await resource.reload();
                })
              }
            >
              {t(f.savedByMe ? "저장 해제" : "저장")}
            </button>
            <button type="button" className="primary-cta" onClick={() => links.capture(f.id)}>
              {t("공식 프레임으로 촬영")}
            </button>
            <h2>★ {t("크리에이터 픽")}</h2>
            <p className="leaderboard-note">
              {t("{0}이(가) 직접 고른 팬 영상이에요.", f.creator.displayName)}
            </p>
            <PageList load={picks}>{(post) => <PostRow post={post} links={links} />}</PageList>
          </>
        )}
        <RequestState error={action.error} />
      </section>
    </main>
  );
}

function PostAvatar({ nickname, avatarUrl }: { nickname: string; avatarUrl: string | null }) {
  return (
    <span className="post-avatar" aria-hidden="true">
      {Array.from(nickname.trim())[0]?.toLocaleUpperCase()}
      {avatarUrl && (
        <img
          key={avatarUrl}
          src={avatarUrl}
          alt=""
          onError={(event) => {
            event.currentTarget.hidden = true;
          }}
        />
      )}
    </span>
  );
}

export function PostDetails({ id, links, back, myId }: Props & { myId: string }) {
  const api = useServer();
  const { t, locale } = useLanguage();
  const action = useAction();
  const resource = useApiResource(
    useCallback((signal: AbortSignal) => api.getPost(id, { signal }), [api, id]),
  );
  const comments = useCallback(
    (q: CursorQuery, o: RequestOptions) => api.listComments(id, q, o),
    [api, id],
  );
  const [revision, setRevision] = useState(0);
  const [body, setBody] = useState("");
  const commentKey = useRef("");
  const [reporting, setReporting] = useState(false);
  const [reason, setReason] = useState("");
  const [reported, setReported] = useState(false);
  const viewed = useRef(false);
  const [viewError, setViewError] = useState("");
  const registerView = () => {
    if (viewed.current) return;
    viewed.current = true;
    void api
      .viewPost(id)
      .then(() => setViewError(""))
      .catch((e: Error) => {
        viewed.current = false;
        setViewError(e.message);
      });
  };
  const p = resource.data;
  return (
    <main className="app-page">
      <Header title={t("영상")} back={back} />
      <section className="px-5 pt-2">
        <RequestState {...resource} onRetry={resource.reload} />
        {p && (
          <>
            <video
              className="-mx-5 block max-h-[75dvh] w-[calc(100%+40px)] max-w-none bg-black object-contain"
              src={p.videoUrl}
              poster={p.thumbnailUrl ?? undefined}
              playsInline
              controls
              onPlaying={registerView}
            />
            <RequestState error={viewError} onRetry={registerView} />
            <div className="mt-4 flex items-start justify-between gap-3">
              <h2 className="min-w-0 self-center text-[23px] leading-tight font-bold tracking-tight">
                {p.title}
              </h2>
              {!reported && (
                <button
                  type="button"
                  className="min-h-11 min-w-11 shrink-0 rounded-xl px-2 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--card-2)]"
                  aria-expanded={reporting}
                  aria-controls="post-report"
                  onClick={() => setReporting(!reporting)}
                >
                  {t("신고")}
                </button>
              )}
            </div>
            {reported && (
              <output className="mt-2 flex items-center gap-2 text-sm text-[var(--success)]">
                <Check size={16} aria-hidden="true" />
                {t("신고가 접수됐어요.")}
              </output>
            )}
            {reporting && (
              <form
                id="post-report"
                className="post-report-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!reason.trim()) return;
                  void action.run(async (o) => {
                    await api.report("POST", id, reason.trim(), o);
                    setReporting(false);
                    setReported(true);
                  });
                }}
              >
                <label htmlFor="post-report-reason" className="text-sm font-semibold">
                  {t("신고 사유")}
                </label>
                <textarea
                  id="post-report-reason"
                  className="settings-select text-sm"
                  rows={2}
                  value={reason}
                  disabled={action.busy}
                  maxLength={300}
                  onChange={(e) => setReason(e.target.value)}
                />
                <button
                  type="submit"
                  className="post-report-submit"
                  disabled={!reason.trim() || action.busy}
                >
                  {t("신고 보내기")}
                </button>
              </form>
            )}
            {p.pickedAt && (
              <p className="creator-pick-badge">
                ★ {t("{0}의 크리에이터 픽", p.frame.creator.displayName)}
              </p>
            )}
            {p.caption && (
              <p className="mt-1 text-sm leading-relaxed whitespace-pre-wrap text-[var(--text-secondary)]">
                {p.caption}
              </p>
            )}
            <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <button type="button" className="post-author" onClick={() => links.user(p.user.id)}>
                <PostAvatar {...p.user} />
                <span>{p.user.nickname}</span>
              </button>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  className="post-icon-action post-like"
                  aria-label={`${t("좋아요")} ${p.likeCount.toLocaleString(locale)}`}
                  title={t("좋아요")}
                  disabled={action.busy}
                  aria-pressed={p.likedByMe}
                  onClick={() =>
                    void action.run(async (o) => {
                      await api.setPostLike(id, !p.likedByMe, o);
                      await resource.reload();
                    })
                  }
                >
                  <Heart size={19} aria-hidden="true" />
                  <span>{p.likeCount.toLocaleString(locale)}</span>
                </button>
                <button
                  type="button"
                  className="post-icon-action"
                  aria-label={t(p.savedByMe ? "저장 해제" : "저장")}
                  title={t(p.savedByMe ? "저장 해제" : "저장")}
                  disabled={action.busy}
                  aria-pressed={p.savedByMe}
                  onClick={() =>
                    void action.run(async (o) => {
                      await api.setPostSave(id, !p.savedByMe, o);
                      await resource.reload();
                    })
                  }
                >
                  <Bookmark size={19} aria-hidden="true" />
                </button>
                {myId === p.frame.creator.userId && p.visibility === "PUBLIC" && (
                  <button
                    type="button"
                    className="post-icon-action"
                    aria-label={t(p.pickedAt ? "픽 취소" : "크리에이터 픽으로 선정")}
                    title={t(p.pickedAt ? "픽 취소" : "크리에이터 픽으로 선정")}
                    disabled={action.busy}
                    aria-pressed={Boolean(p.pickedAt)}
                    onClick={() =>
                      void action.run(async (o) => {
                        await api.setPostPick(id, !p.pickedAt, o);
                        await resource.reload();
                      })
                    }
                  >
                    <Star size={18} aria-hidden="true" />
                  </button>
                )}
                {myId === p.user.id && (
                  <button
                    type="button"
                    className="post-icon-action"
                    aria-label={t("영상 파일 저장")}
                    title={t("영상 파일 저장")}
                    disabled={action.busy}
                    onClick={() =>
                      void action.run(async (o) => {
                        const { url } = await api.getPostDownload(id, o);
                        const a = document.createElement("a");
                        a.href = url;
                        a.download = "";
                        a.click();
                      })
                    }
                  >
                    <Download size={18} aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
            <div className="post-challenge">
              <button
                type="button"
                className="flex min-h-11 min-w-0 items-center gap-2.5 text-left"
                onClick={() => links.frame(p.frame.id)}
              >
                <span className="post-frame-icon">
                  <Layers size={19} aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <strong className="flex items-center gap-1 text-sm">
                    <span className="truncate">{p.frame.title}</span>
                    <ChevronRight size={14} className="shrink-0" aria-hidden="true" />
                  </strong>
                  <span className="block truncate text-xs text-[var(--text-secondary)]">
                    {p.frame.creator.displayName}
                  </span>
                </span>
              </button>
              <button
                type="button"
                className="post-challenge-cta"
                onClick={() => links.capture(p.frame.id)}
              >
                <Camera size={17} aria-hidden="true" />
                {t("챌린지 하기")}
              </button>
            </div>
            <section
              className="mt-6 border-t border-[var(--line)] pt-5"
              aria-labelledby="post-comments-heading"
            >
              <h2
                id="post-comments-heading"
                className="flex items-baseline gap-2 text-lg font-bold"
              >
                {t("댓글")}{" "}
                <span className="text-sm font-semibold text-[var(--muted)]">
                  {p.commentCount.toLocaleString(locale)}
                </span>
              </h2>
              <form
                className="post-comment-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!body.trim()) return;
                  void action.run(async (o) => {
                    commentKey.current ||= crypto.randomUUID();
                    await api.addComment(id, body.trim(), commentKey.current, o);
                    commentKey.current = "";
                    setBody("");
                    setRevision((x) => x + 1);
                    await resource.reload();
                  });
                }}
              >
                <input
                  aria-label={t("댓글")}
                  placeholder={t("댓글 남기기…")}
                  className="min-w-0 flex-1 bg-transparent px-2 text-base"
                  value={body}
                  maxLength={500}
                  disabled={action.busy}
                  onChange={(e) => {
                    setBody(e.target.value);
                    commentKey.current = "";
                  }}
                />
                <button
                  type="submit"
                  className="post-comment-send"
                  aria-label={t("댓글 등록")}
                  title={t("댓글 등록")}
                  disabled={!body.trim() || action.busy}
                >
                  <ArrowUp size={19} aria-hidden="true" />
                </button>
              </form>
              <div className="post-comments">
                <PageList key={revision} load={comments} emptyMessage={t("아직 댓글이 없어요.")}>
                  {(c) => (
                    <article className="flex items-start gap-2.5 py-3">
                      <PostAvatar {...c.user} />
                      <div className="min-w-0 flex-1">
                        <b className="block text-[13px] font-semibold">{c.user.nickname}</b>
                        <p className="mt-0.5 text-sm leading-relaxed whitespace-pre-wrap">
                          {c.body}
                        </p>
                      </div>
                      {(c.mine || p.user.id === myId) && (
                        <button
                          type="button"
                          className="post-icon-action shrink-0"
                          aria-label={t("댓글 삭제")}
                          title={t("댓글 삭제")}
                          disabled={action.busy}
                          onClick={() =>
                            void action.run(async (o) => {
                              await api.deleteComment(c.id, o);
                              setRevision((x) => x + 1);
                              await resource.reload();
                            })
                          }
                        >
                          <Trash2 size={15} aria-hidden="true" />
                        </button>
                      )}
                    </article>
                  )}
                </PageList>
              </div>
            </section>
          </>
        )}
        <RequestState error={action.error} />
      </section>
    </main>
  );
}

export function Channel({ id, links, back, myId }: Props & { myId: string }) {
  const api = useServer();
  const { t } = useLanguage();
  const action = useAction();
  const channel = useApiResource(
    useCallback((signal: AbortSignal) => api.getCreator(id, { signal }), [api, id]),
  );
  const c = channel.data;
  return (
    <main className="app-page">
      <Header title={t("크리에이터")} back={back} />
      <section className="home-section">
        <RequestState {...channel} onRetry={channel.reload} />
        {c && (
          <>
            <h1>{c.displayName}</h1>
            <p>@{c.handle}</p>
            <p>{c.bio}</p>
            <MediaRow
              title={t("프로필")}
              subtitle={t("팔로워 {0}명", c.followerCount ?? 0)}
              onClick={() => links.user(c.userId)}
            />
            {c.userId !== myId && (
              <button
                type="button"
                className="my-video-action"
                disabled={action.busy}
                aria-pressed={c.isFollowing}
                onClick={() =>
                  void action.run(async (o) => {
                    await (c.isFollowing ? api.unfollowUser : api.followUser)(c.userId, o);
                    await channel.reload();
                  })
                }
              >
                {t(c.isFollowing ? "팔로잉" : "팔로우")}
              </button>
            )}
            <h2>{t("공식 프레임")}</h2>
            {c.frames.map((f) => (
              <FrameRow key={f.id} frame={f} links={links} />
            ))}
          </>
        )}
        <RequestState error={action.error} />
      </section>
    </main>
  );
}

export function UserProfile({ id, links, back, myId }: Props & { myId: string }) {
  const api = useServer();
  const { t } = useLanguage();
  const action = useAction();
  const profile = useApiResource(
    useCallback((signal: AbortSignal) => api.getUser(id, { signal }), [api, id]),
  );
  const [tab, setTab] = useState<"posts" | "following" | "followers">("posts");
  const posts = useCallback(
    (q: CursorQuery, o: RequestOptions) => api.listUserPosts(id, q, o),
    [api, id],
  );
  const connections = useCallback(
    (q: CursorQuery, o: RequestOptions) =>
      api.listConnections(id, tab === "followers" ? "followers" : "following", q, o),
    [api, id, tab],
  );
  const p = profile.data;
  return (
    <main className="app-page">
      <Header title={t("프로필")} back={back} />
      <section className="home-section">
        <RequestState {...profile} onRetry={profile.reload} />
        {p && (
          <>
            <h1>{p.nickname}</h1>
            <p>{p.bio}</p>
            {p.creator && (
              <MediaRow
                title={p.creator.displayName}
                onClick={() => links.creator(p.creator!.handle)}
              />
            )}
            {myId !== id && (
              <button
                type="button"
                className="my-video-action"
                disabled={action.busy}
                aria-pressed={p.isFollowing}
                onClick={() =>
                  void action.run(async (o) => {
                    await (p.isFollowing ? api.unfollowUser : api.followUser)(id, o);
                    await profile.reload();
                  })
                }
              >
                {t(p.isFollowing ? "팔로잉" : "팔로우")}
              </button>
            )}
            <div className="library-tabs">
              {(["posts", "following", "followers"] as const).map((k) => (
                <button type="button" aria-pressed={tab === k} key={k} onClick={() => setTab(k)}>
                  {t({ posts: "영상", following: "팔로잉", followers: "팔로워" }[k])}{" "}
                  {
                    { posts: p.postCount, following: p.followingCount, followers: p.followerCount }[
                      k
                    ]
                  }
                </button>
              ))}
            </div>
            {tab === "posts" ? (
              <PageList load={posts}>{(post) => <PostRow post={post} links={links} />}</PageList>
            ) : (
              <PageList key={tab} load={connections}>
                {(u) => (
                  <MediaRow
                    title={u.nickname}
                    image={u.avatarUrl}
                    onClick={() => links.user(u.id)}
                  />
                )}
              </PageList>
            )}
          </>
        )}
        <RequestState error={action.error} />
      </section>
    </main>
  );
}
