import { Check, ChevronRight, Eye, Sparkles, Trophy, X } from "lucide-react";

import { Header } from "../../../components/Header";
import { IconButton } from "../../../components/IconButton";
import type { CompleteStepProps } from "../model/contracts";

export function CompleteStep({
  challenge,
  selectedFrame,
  recordedUrl,
  onClose,
  onCompleteAction,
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
        <p className="eyebrow">POST SAVED</p>
        <h1>게시 기록을 저장했어요</h1>
        <p>
          {challenge.title}의 게시 기록을 이 기기에 저장했어요.
          <br />
          촬영 원본도 계속 보관됩니다. 서버 업로드는 연결 전이에요.
        </p>
      </section>
      {feedback && (
        <output className="mx-5 my-3 block text-sm text-[var(--text-secondary)]">{feedback}</output>
      )}
      <div className="reward-result">
        <div>
          <Check size={21} />
          <span>
            <small>게시 상태</small>
            <b>게시 완료</b>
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
                <small>{nextChallenge.artist}</small>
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
