import {
  ArrowLeft,
  Camera,
  ChevronRight,
  Gift,
  Heart,
  Music2,
  Pause,
  Play,
  Share2,
  Star,
} from "lucide-react";
import { useState } from "react";

import { IconButton } from "../components/IconButton";
import { RequestState } from "../components/RequestState";
import { flags } from "../data/assets";
import { useCreators, useFrames } from "../hooks/useCatalogQueries";
import { useViewer } from "../state/ViewerProvider";
import type { Challenge, Creator } from "../types";

export function ChallengeDetail({
  challenge,
  onBack,
  onProfile,
  onCapture,
}: {
  challenge: Challenge;
  onBack: () => void;
  onProfile: (creator: Creator) => void;
  onCapture: () => void;
}) {
  const { likedChallengeIds, savedChallengeIds, toggleLike, toggleSaved } = useViewer();
  const liked = likedChallengeIds.includes(challenge.id);
  const saved = savedChallengeIds.includes(challenge.id);
  const creatorResource = useCreators();
  const frameResource = useFrames();
  const { creators } = creatorResource;
  const { frames } = frameResource;
  const [videoPlaying, setVideoPlaying] = useState(false);
  const creator = creators.find((item) => item.name === challenge.artist);
  return (
    <main className="detail-page">
      <div className="detail-video">
        <img src={challenge.image} alt={`${challenge.artist} ${challenge.title} 공식 영상`} />
        <div className="detail-shade" />
        <div className="detail-header">
          <IconButton label="뒤로" onClick={onBack}>
            <ArrowLeft size={23} />
          </IconButton>
          <div>
            <IconButton label="공유">
              <Share2 size={21} />
            </IconButton>
            <button
              type="button"
              aria-label="좋아요"
              aria-pressed={liked}
              onClick={() => void toggleLike(challenge.id)}
              className={`icon-button ${liked ? "liked" : ""}`}
            >
              <Heart size={21} fill={liked ? "currentColor" : "none"} />
            </button>
          </div>
        </div>
        <button
          type="button"
          className="detail-play"
          aria-label={videoPlaying ? "영상 일시정지" : "영상 재생"}
          onClick={() => setVideoPlaying(!videoPlaying)}
        >
          {videoPlaying ? <Pause size={26} /> : <Play size={26} fill="white" />}
        </button>
        <div className="music-pill">
          <Music2 size={15} />
          <span>
            {challenge.music} — {challenge.artist}
          </span>
          <i />
        </div>
      </div>
      <section className="detail-sheet">
        <div className="grabber" />
        <div className="detail-labels">
          <span>{challenge.tag}</span>
          <span>
            {flags[challenge.country]} {challenge.country}
          </span>
          <span className="hot">HOT</span>
        </div>
        <h1>{challenge.title}</h1>
        <RequestState
          loading={creatorResource.loading}
          error={creatorResource.error}
          onRetry={creatorResource.reload}
        />
        {creator ? (
          <button type="button" className="profile-inline" onClick={() => onProfile(creator)}>
            <img src={creator.image} alt="" />
            <span>
              <b>
                {creator.name} <i className="verified">✓</i>
              </b>
              <small>{creator.handle}</small>
            </span>
            <ChevronRight size={18} />
          </button>
        ) : (
          <p className="my-4 text-sm text-[var(--text-secondary)]">{challenge.artist}</p>
        )}
        <div className="detail-numbers">
          <span>
            <b>{challenge.views}</b>
            <small>재생</small>
          </span>
          <span>
            <b>284K</b>
            <small>참여</small>
          </span>
          <span>
            <b>96%</b>
            <small>좋아요</small>
          </span>
        </div>
        <div className="detail-section">
          <h2>안무 포인트</h2>
          <p>
            {challenge.title}의 리듬에 맞춰 기본 스텝부터 연습해 보세요.
            {challenge.artist}의 가이드를 참고하고 마지막 포즈에서 시선을 카메라에 고정하세요.
          </p>
          <div className="step-chips">
            <span>
              <b>01</b> Bounce
            </span>
            <span>
              <b>02</b> Turn
            </span>
            <span>
              <b>03</b> Pose
            </span>
          </div>
        </div>
        {frameResource.error && (
          <RequestState error={frameResource.error} onRetry={frameResource.reload} />
        )}
        <div className="reward-card">
          <div className="reward-icon">
            <Gift size={22} />
          </div>
          <span>
            <small>참여 리워드</small>
            <b>심사 승인 시 {challenge.reward ?? 500} MOVE + 한정 배지</b>
          </span>
          <ChevronRight size={18} />
        </div>
        <div className="participant-row">
          <div>
            <h2>참여 중인 MOVEr</h2>
            <p>지금 1,248명이 도전 중이에요</p>
          </div>
          <div className="avatars">
            {creators.slice(1).map((c) => (
              <img key={c.name} src={c.image} alt="" />
            ))}
            <span>+1K</span>
          </div>
        </div>
        <div className="detail-spacer" />
      </section>
      <div className="detail-cta">
        <button
          type="button"
          className={`save-button ${saved ? "saved" : ""}`}
          onClick={() => void toggleSaved(challenge.id)}
          aria-label="저장"
          aria-pressed={saved}
        >
          <Star size={22} fill={saved ? "currentColor" : "none"} />
        </button>
        <button type="button" className="primary-cta" onClick={onCapture} disabled={!frames.length}>
          <Camera size={21} /> {frames.length ? "공식 프레임으로 촬영" : "촬영 프레임 준비 중"}
        </button>
      </div>
    </main>
  );
}
