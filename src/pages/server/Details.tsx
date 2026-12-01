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

export function PostDetails({ id, links, back, myId }: Props & { myId: string }) {
  const api = useServer();
  const { t } = useLanguage();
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
      <section className="home-section">
        <RequestState {...resource} onRetry={resource.reload} />
        {p && (
          <>
            <video
              src={p.videoUrl}
              poster={p.thumbnailUrl ?? undefined}
              playsInline
              controls
              onPlaying={registerView}
            />
            <RequestState error={viewError} onRetry={registerView} />
            <h1>{p.title}</h1>
            {p.pickedAt && (
              <p className="creator-pick-badge">
                ★ {t("{0}의 크리에이터 픽", p.frame.creator.displayName)}
              </p>
            )}
            <MediaRow
              title={p.user.nickname}
              image={p.user.avatarUrl}
              onClick={() => links.user(p.user.id)}
            />
            <p>{p.caption}</p>
            <div className="board-actions">
              <button
                type="button"
                disabled={action.busy}
                aria-pressed={p.likedByMe}
                onClick={() =>
                  void action.run(async (o) => {
                    await api.setPostLike(id, !p.likedByMe, o);
                    await resource.reload();
                  })
                }
              >
                {t("좋아요")} {p.likeCount}
              </button>
              <button
                type="button"
                disabled={action.busy}
                aria-pressed={p.savedByMe}
                onClick={() =>
                  void action.run(async (o) => {
                    await api.setPostSave(id, !p.savedByMe, o);
                    await resource.reload();
                  })
                }
              >
                {t(p.savedByMe ? "저장 해제" : "저장")}
              </button>
              {myId === p.frame.creator.userId && p.visibility === "PUBLIC" && (
                <button
                  type="button"
                  disabled={action.busy}
                  aria-pressed={Boolean(p.pickedAt)}
                  onClick={() =>
                    void action.run(async (o) => {
                      await api.setPostPick(id, !p.pickedAt, o);
                      await resource.reload();
                    })
                  }
                >
                  {t(p.pickedAt ? "픽 취소" : "크리에이터 픽으로 선정")}
                </button>
              )}
              {myId === p.user.id && (
                <button
                  type="button"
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
                  {t("영상 파일 저장")}
                </button>
              )}
            </div>
            <button type="button" className="primary-cta" onClick={() => links.capture(p.frame.id)}>
              {t("챌린지 하기")}
            </button>
            <MediaRow
              title={p.frame.title}
              subtitle={p.frame.creator.displayName}
              onClick={() => links.frame(p.frame.id)}
            />
            <h2>
              {t("댓글")} {p.commentCount}
            </h2>
            <form
              className="my-settings"
              onSubmit={(e) => {
                e.preventDefault();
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
                className="settings-select"
                value={body}
                maxLength={500}
                disabled={action.busy}
                onChange={(e) => {
                  setBody(e.target.value);
                  commentKey.current = "";
                }}
              />
              <button type="submit" disabled={!body.trim() || action.busy}>
                {t("댓글 등록")}
              </button>
            </form>
            <PageList key={revision} load={comments}>
              {(c) => (
                <article className="my-video-card">
                  <b>{c.user.nickname}</b>
                  <p>{c.body}</p>
                  {(c.mine || p.user.id === myId) && (
                    <button
                      type="button"
                      className="my-video-action"
                      disabled={action.busy}
                      onClick={() =>
                        void action.run(async (o) => {
                          await api.deleteComment(c.id, o);
                          setRevision((x) => x + 1);
                          await resource.reload();
                        })
                      }
                    >
                      {t("댓글 삭제")}
                    </button>
                  )}
                </article>
              )}
            </PageList>
            {reported ? (
              <output>{t("신고가 접수됐어요.")}</output>
            ) : (
              <button type="button" onClick={() => setReporting(!reporting)}>
                {t("신고")}
              </button>
            )}
            {reporting && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void action.run(async (o) => {
                    await api.report("POST", id, reason.trim(), o);
                    setReporting(false);
                    setReported(true);
                  });
                }}
              >
                <input
                  className="settings-select"
                  aria-label={t("신고 사유")}
                  value={reason}
                  maxLength={300}
                  onChange={(e) => setReason(e.target.value)}
                />
                <button type="submit" disabled={!reason.trim() || action.busy}>
                  {t("신고 보내기")}
                </button>
              </form>
            )}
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
