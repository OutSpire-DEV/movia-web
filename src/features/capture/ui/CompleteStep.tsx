import { ChevronRight, Eye, Sparkles, Star, Trophy, X, Zap } from "lucide-react";

import { Header } from "../../../components/Header";
import { IconButton } from "../../../components/IconButton";
import type { CompleteStepProps } from "../model/contracts";

export function CompleteStep({
  challenge,
  selectedFrame,
  recordedUrl,
  onClose,
  onCompleteAction,
  submission,
  feedback,
  nextChallenges,
}: CompleteStepProps) {
  return (
    <div className="capture-flow complete-screen">
      <div className="confetti" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
        <i />
        <i />
        <i />
        <i />
        <i />
        <i />
        <i />
        <i />
      </div>
      <Header
        right={
          <IconButton label="닫기" onClick={onClose}>
            <X size={21} />
          </IconButton>
        }
      />
      <section className="complete-hero">
        <div className="badge-burst">
          <div>
            <Trophy size={45} />
          </div>
          <span>
            <Sparkles size={15} />
          </span>
        </div>
        <p className="eyebrow">SUBMISSION RECEIVED</p>
        <h1>제출이 접수됐어요</h1>
        <p>
          {challenge.title} 영상을 심사하고 있어요.
          <br />
          승인되면 리워드가 지급됩니다.
        </p>
      </section>
      {feedback && (
        <output className="mx-5 my-3 block text-sm text-[var(--text-secondary)]">{feedback}</output>
      )}
      <div className="reward-result">
        <div>
          <Zap size={21} fill="currentColor" />
          <span>
            <small>승인 후 지급 예정</small>
            <b>{submission.reward} MOVE</b>
          </span>
        </div>
        <div>
          <Star size={21} fill="currentColor" />
          <span>
            <small>제출 상태</small>
            <b>심사 중</b>
          </span>
        </div>
      </div>
      <section className="complete-video">
        {recordedUrl ? (
          <video src={recordedUrl} muted loop autoPlay playsInline controls />
        ) : (
          <img src={selectedFrame.image} alt="" />
        )}
        <div>
          <span>내 챌린지 보기</span>
          <Eye size={17} />
        </div>
      </section>
      <section className="next-challenges">
        <div>
          <p className="eyebrow">KEEP MOVING</p>
          <h2>다음 챌린지도 도전해보세요</h2>
        </div>
        <div>
          {nextChallenges.map((nextChallenge) => (
            <button
              type="button"
              key={nextChallenge.id}
              onClick={() =>
                onCompleteAction({ type: "startChallenge", challengeId: nextChallenge.id })
              }
            >
              <img src={nextChallenge.image} alt="" />
              <span>
                <b>{nextChallenge.title}</b>
                <small>
                  {nextChallenge.artist} · {nextChallenge.level}
                </small>
              </span>
              <ChevronRight size={17} />
            </button>
          ))}
        </div>
      </section>
      <div className="complete-actions">
        <button
          type="button"
          className="primary-cta"
          onClick={() => onCompleteAction({ type: "viewMySubmissions" })}
        >
          MY에서 제출 확인 <ChevronRight size={18} />
        </button>
        <button type="button" onClick={() => onCompleteAction({ type: "goHome" })}>
          홈으로 돌아가기
        </button>
      </div>
    </div>
  );
}
