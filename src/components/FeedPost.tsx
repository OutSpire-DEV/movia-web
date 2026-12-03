import { Bookmark, Heart, MessageCircle, Send, Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { useLanguage } from "../i18n/language";
import { useServer } from "../pages/server/shared";
import type { Post } from "../types/catalog";

type Links = {
  post: (id: string) => void;
  user: (id: string) => void;
  frame: (id: string) => void;
};

/** Plays only while most of the video is on screen, so a long feed stays light on data. */
function useAutoplay(video: React.RefObject<HTMLVideoElement | null>) {
  useEffect(() => {
    const el = video.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) void el.play().catch(() => undefined);
        else el.pause();
      },
      { threshold: 0.6 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [video]);
}

export function Avatar({
  name,
  src,
  size = 36,
  ring = false,
}: {
  name: string;
  src: string | null;
  size?: number;
  ring?: boolean;
}) {
  return (
    <span
      className={ring ? "feed-avatar ring" : "feed-avatar"}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.42) }}
      aria-hidden="true"
    >
      <span>
        {Array.from(name.trim())[0]?.toLocaleUpperCase()}
        {src && (
          <img
            src={src}
            alt=""
            loading="lazy"
            onError={(e) => {
              e.currentTarget.hidden = true;
            }}
          />
        )}
      </span>
    </span>
  );
}

function ago(iso: string, locale: string) {
  const at = new Date(iso).getTime();
  if (!Number.isFinite(at)) return "";
  const s = Math.max(1, (Date.now() - at) / 1000);
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto", style: "short" });
  const steps: [number, Intl.RelativeTimeFormatUnit][] = [
    [60, "second"],
    [60, "minute"],
    [24, "hour"],
    [7, "day"],
    [4.35, "week"],
    [12, "month"],
  ];
  let v = s;
  for (const [n, unit] of steps) {
    if (v < n) return rtf.format(-Math.round(v), unit);
    v /= n;
  }
  return rtf.format(-Math.round(v), "year");
}

export function FeedPost({ post, links, rank }: { post: Post; links: Links; rank?: number }) {
  const api = useServer();
  const { t, locale } = useLanguage();
  const video = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState({
    liked: post.likedByMe,
    likes: post.likeCount,
    saved: post.savedByMe,
  });
  const [muted, setMuted] = useState(true);
  const [burst, setBurst] = useState(0);
  const [ratio, setRatio] = useState(4 / 5);
  const lastTap = useRef(0);
  const busy = useRef(false);
  useAutoplay(video);

  const like = async (value: boolean) => {
    if (busy.current || value === state.liked) return;
    busy.current = true;
    const before = state;
    setState((s) => ({ ...s, liked: value, likes: s.likes + (value ? 1 : -1) }));
    try {
      const r = await api.setPostLike(post.id, value);
      setState((s) => ({ ...s, liked: r.likedByMe, likes: r.likeCount }));
    } catch {
      setState(before);
    } finally {
      busy.current = false;
    }
  };
  const save = async () => {
    const value = !state.saved;
    setState((s) => ({ ...s, saved: value }));
    try {
      await api.setPostSave(post.id, value);
    } catch {
      setState((s) => ({ ...s, saved: !value }));
    }
  };
  const share = async () => {
    const url = location.origin;
    try {
      if (navigator.share) await navigator.share({ title: post.title, text: post.title, url });
      else await navigator.clipboard?.writeText(url);
    } catch {
      /* user closed the share sheet */
    }
  };
  const onMediaTap = () => {
    const now = Date.now();
    if (now - lastTap.current < 300) {
      lastTap.current = 0;
      setBurst((b) => b + 1);
      void like(true);
      return;
    }
    lastTap.current = now;
    setTimeout(() => {
      if (lastTap.current === now) setMuted((m) => !m);
    }, 300);
  };

  const creator = post.frame.creator;
  return (
    <article className="feed-post">
      <header className="feed-post-head">
        <button type="button" className="feed-post-user" onClick={() => links.user(post.user.id)}>
          <Avatar name={post.user.nickname} src={post.user.avatarUrl} size={40} ring />
          <span>
            <strong>{post.user.nickname}</strong>
            <small>
              {t("{0}와 함께", creator.displayName)} · {post.frame.title}
            </small>
          </span>
        </button>
        {rank !== undefined && (
          <span className={`feed-rank r${Math.min(rank, 4)}`} aria-label={t("{0}위", rank)}>
            #{rank}
          </span>
        )}
      </header>
      <div className="feed-media" style={{ aspectRatio: ratio }} onClick={onMediaTap}>
        <video
          ref={video}
          src={`${post.videoUrl}#t=0.1`}
          poster={post.thumbnailUrl ?? undefined}
          muted={muted}
          loop
          playsInline
          preload="metadata"
          onLoadedMetadata={(e) => {
            const { videoWidth: w, videoHeight: h } = e.currentTarget;
            if (w && h) setRatio(Math.min(16 / 9, Math.max(4 / 5, w / h)));
          }}
        />
        {post.pickedAt && <span className="feed-pick">★ {t("크리에이터 픽")}</span>}
        <span className="feed-mute" aria-hidden="true">
          {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
        </span>
        {burst > 0 && (
          <span key={burst} className="feed-burst" aria-hidden="true">
            <Heart size={96} />
          </span>
        )}
      </div>
      <div className="feed-actions">
        <button
          type="button"
          className="feed-action like"
          aria-label={`${t("좋아요")} ${state.likes.toLocaleString(locale)}`}
          aria-pressed={state.liked}
          onClick={() => void like(!state.liked)}
        >
          <Heart size={27} />
        </button>
        <button
          type="button"
          className="feed-action"
          aria-label={`${t("댓글")} ${post.commentCount.toLocaleString(locale)}`}
          onClick={() => links.post(post.id)}
        >
          <MessageCircle size={26} />
        </button>
        <button type="button" className="feed-action" aria-label={t("공유")} onClick={share}>
          <Send size={25} />
        </button>
        <button
          type="button"
          className="feed-action save"
          aria-label={t(state.saved ? "저장 해제" : "저장")}
          aria-pressed={state.saved}
          onClick={() => void save()}
        >
          <Bookmark size={26} />
        </button>
      </div>
      <div className="feed-body">
        <p className="feed-likes">{t("좋아요 {0}개", state.likes.toLocaleString(locale))}</p>
        <button type="button" className="feed-caption" onClick={() => links.post(post.id)}>
          <strong>{post.user.nickname}</strong> {post.title}
          {post.caption ? ` — ${post.caption}` : ""}
        </button>
        {post.commentCount > 0 && (
          <button type="button" className="feed-more" onClick={() => links.post(post.id)}>
            {post.commentCount === 1
              ? t("댓글 1개 보기")
              : t("댓글 {0}개 모두 보기", post.commentCount.toLocaleString(locale))}
          </button>
        )}
        <div className="feed-foot">
          <time dateTime={post.createdAt}>{ago(post.createdAt, locale)}</time>
          <button type="button" className="feed-join" onClick={() => links.frame(post.frame.id)}>
            {t("나도 같이 추기")}
          </button>
        </div>
      </div>
    </article>
  );
}
