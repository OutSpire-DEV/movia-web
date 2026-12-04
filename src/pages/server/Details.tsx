import {
  ArrowUp,
  Bookmark,
  Camera,
  Check,
  ChevronRight,
  Download,
  Heart,
  Layers,
  Music2,
  Star,
  Trash2,
  UserPlus,
  UserRound,
} from "lucide-react";
import { useCallback, useRef, useState } from "react";

import { Avatar } from "../../components/Avatar";
import { Header } from "../../components/Header";
import { RequestState } from "../../components/RequestState";
import { useApiResource } from "../../hooks/useApiResource";
import { useLanguage } from "../../i18n/language";
import type { RequestOptions } from "../../types/api";
import type { CursorQuery } from "../../types/http";
import { type BrowseLinks, MediaRow, PostRow } from "./Browse";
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
      <div className="frame-detail-content">
        <RequestState {...resource} onRetry={resource.reload} />
        {f && (
          <>
            <section aria-labelledby="frame-detail-title">
              <div className="frame-detail-preview" aria-hidden="true">
                {f.thumbnailUrl && (
                  <img
                    key={f.thumbnailUrl}
                    src={f.thumbnailUrl}
                    alt=""
                    onError={(event) => {
                      event.currentTarget.hidden = true;
                    }}
                  />
                )}
                <Layers size={28} />
              </div>
              <h2 className="frame-detail-title" id="frame-detail-title">
                {f.title}
              </h2>
              <div className="frame-detail-creator">
                <MediaRow
                  title={f.creator.displayName}
                  subtitle={`@${f.creator.handle}`}
                  avatar={f.creator.avatarUrl ?? null}
                  chevron
                  onClick={() => links.creator(f.creator.handle)}
                />
              </div>
              <div className="frame-detail-actions">
                <button type="button" className="primary-cta" onClick={() => links.capture(f.id)}>
                  <Camera size={19} aria-hidden="true" />
                  <span>{t("공식 프레임으로 촬영")}</span>
                </button>
                <button
                  type="button"
                  className="frame-detail-save"
                  aria-pressed={Boolean(f.savedByMe)}
                  disabled={action.busy}
                  onClick={() =>
                    void action.run(async (o) => {
                      await (f.savedByMe ? api.unsaveFrame : api.saveFrame)(id, o);
                      await resource.reload();
                    })
                  }
                >
                  <Bookmark size={18} aria-hidden="true" />
                  {t(f.savedByMe ? "저장 해제" : "저장")}
                </button>
              </div>
              <RequestState error={action.error} />
              {f.description && <p className="frame-detail-description">{f.description}</p>}
              {f.song && (
                <p className="frame-detail-song">
                  <Music2 size={16} aria-hidden="true" />
                  <span>
                    {f.song.title} · {f.song.artist}
                  </span>
                </p>
              )}
            </section>
            <section className="frame-detail-picks" aria-labelledby="frame-detail-picks-title">
              <h2 id="frame-detail-picks-title">
                <Star size={18} aria-hidden="true" />
                {t("크리에이터 픽")}
              </h2>
              <p className="frame-detail-picks-description">
                {t("{0}이(가) 직접 고른 팬 영상이에요.", f.creator.displayName)}
              </p>
              <PageList load={picks}>
                {(post) => <PostRow post={post} links={links} showPickLabel={false} />}
              </PageList>
            </section>
          </>
        )}
      </div>
    </main>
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
                <Avatar src={p.user.avatarUrl} size={32} />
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
                      <Avatar src={c.user.avatarUrl} size={32} />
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

function ProfileFollowButton({
  following,
  busy,
  onClick,
}: {
  following: boolean;
  busy: boolean;
  onClick: () => void;
}) {
  const { t } = useLanguage();
  const Icon = following ? Check : UserPlus;
  return (
    <button
      type="button"
      className="profile-follow"
      disabled={busy}
      aria-pressed={following}
      onClick={onClick}
    >
      <Icon size={17} aria-hidden="true" />
      {t(following ? "팔로잉" : "팔로우")}
    </button>
  );
}

export function Channel({ id, links, back, myId }: Props & { myId: string }) {
  const api = useServer();
  const { t, locale } = useLanguage();
  const action = useAction();
  const channel = useApiResource(
    useCallback((signal: AbortSignal) => api.getCreator(id, { signal }), [api, id]),
  );
  const c = channel.data;
  return (
    <main className="app-page">
      <Header title={t("크리에이터")} back={back} />
      <div className="profile-content">
        <RequestState {...channel} onRetry={channel.reload} />
        {c && (
          <>
            <section className="profile-hero" aria-labelledby="creator-name">
              <div className="profile-identity">
                <Avatar src={c.avatarUrl} size={64} />
                <div>
                  <h2 id="creator-name">{c.displayName}</h2>
                  <p>@{c.handle}</p>
                  <p className="profile-follower-count">
                    {t("팔로워 {0}명", (c.followerCount ?? 0).toLocaleString(locale))}
                  </p>
                </div>
              </div>
              {c.bio && <p className="profile-bio">{c.bio}</p>}
              <div className="profile-actions">
                <button type="button" onClick={() => links.user(c.userId)}>
                  <UserRound size={17} aria-hidden="true" />
                  {t("프로필")}
                </button>
                {c.userId !== myId && (
                  <ProfileFollowButton
                    busy={action.busy}
                    following={c.isFollowing}
                    onClick={() =>
                      void action.run(async (o) => {
                        await (c.isFollowing ? api.unfollowUser : api.followUser)(c.userId, o);
                        await channel.reload();
                      })
                    }
                  />
                )}
              </div>
              <RequestState error={action.error} />
            </section>
            <section className="profile-frames" aria-labelledby="creator-frames">
              <h2 id="creator-frames">{t("공식 프레임")}</h2>
              {c.frames.length ? (
                <ul>
                  {c.frames.map((frame) => (
                    <li key={frame.id}>
                      <button
                        type="button"
                        className="profile-frame"
                        onClick={() => links.frame(frame.id)}
                      >
                        <span className="profile-frame-thumbnail" aria-hidden="true">
                          {frame.thumbnailUrl && (
                            <img
                              src={frame.thumbnailUrl}
                              loading="lazy"
                              alt=""
                              onError={(event) => {
                                event.currentTarget.hidden = true;
                              }}
                            />
                          )}
                          <Layers size={24} />
                        </span>
                        <strong>{frame.title}</strong>
                        <ChevronRight size={18} aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="collection-empty">{t("아직 항목이 없어요.")}</p>
              )}
            </section>
          </>
        )}
      </div>
    </main>
  );
}

export function UserProfile({ id, links, back, myId }: Props & { myId: string }) {
  const api = useServer();
  const { t, locale } = useLanguage();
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
  const creator = p?.creator;
  const canFollow = myId !== id;
  return (
    <main className="app-page">
      <Header title={t("프로필")} back={back} />
      <div className="profile-content">
        <RequestState {...profile} onRetry={profile.reload} />
        {p && (
          <>
            <section className="profile-hero" aria-labelledby="user-profile-name">
              <div className="profile-identity">
                <Avatar src={p.avatarUrl} size={64} />
                <div>
                  <h2 id="user-profile-name">{p.nickname}</h2>
                  {creator && (
                    <p>
                      {creator.displayName !== p.nickname && `${creator.displayName} · `}@
                      {creator.handle}
                    </p>
                  )}
                </div>
              </div>
              {p.bio && <p className="profile-bio">{p.bio}</p>}
              {(canFollow || creator) && (
                <div className="profile-actions">
                  {canFollow && (
                    <ProfileFollowButton
                      busy={action.busy}
                      following={p.isFollowing}
                      onClick={() =>
                        void action.run(async (o) => {
                          await (p.isFollowing ? api.unfollowUser : api.followUser)(id, o);
                          await profile.reload();
                        })
                      }
                    />
                  )}
                  {creator && (
                    <button type="button" onClick={() => links.creator(creator.handle)}>
                      {t("크리에이터 채널")}
                      <ChevronRight size={17} aria-hidden="true" />
                    </button>
                  )}
                </div>
              )}
              <RequestState error={action.error} />
            </section>
            <div className="profile-activity-tabs" role="group" aria-label={t("프로필 활동")}>
              {(
                [
                  ["posts", "영상", p.postCount],
                  ["following", "팔로잉", p.followingCount],
                  ["followers", "팔로워", p.followerCount],
                ] as const
              ).map(([key, label, count]) => (
                <button
                  type="button"
                  aria-pressed={tab === key}
                  aria-controls="user-profile-activity"
                  key={key}
                  onClick={() => setTab(key)}
                >
                  <span>{t(label)}</span>
                  <strong>{count?.toLocaleString(locale) ?? "—"}</strong>
                </button>
              ))}
            </div>
            <div className="profile-activity" id="user-profile-activity">
              {tab === "posts" ? (
                <PageList load={posts} emptyMessage={t("아직 올라온 영상이 없어요")}>
                  {(post) => <PostRow post={post} links={links} />}
                </PageList>
              ) : (
                <PageList
                  key={tab}
                  load={connections}
                  emptyMessage={t(
                    tab === "following"
                      ? "아직 팔로우하는 사람이 없어요."
                      : "아직 팔로워가 없어요.",
                  )}
                >
                  {(u) => (
                    <MediaRow
                      title={u.nickname}
                      avatar={u.avatarUrl ?? null}
                      chevron
                      onClick={() => links.user(u.id)}
                    />
                  )}
                </PageList>
              )}
            </div>
          </>
        )}
      </div>
    </main>
  );
}
