import { Check, ChevronRight, Eye, Sparkles, Trophy, X } from "lucide-react";

import { Header } from "../../../components/Header";
import { IconButton } from "../../../components/IconButton";
import { useLanguage } from "../../../i18n/language";
import type { CompleteStepProps } from "../model";
import { FanSurvey } from "./FanSurvey";

export function CompleteStep({
  selectedFrame,
  recordedUrl,
  submission,
  onClose,
  onCompleteAction,
  feedback,
  nextChallenges,
}: CompleteStepProps) {
  const { t } = useLanguage();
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
          <IconButton label={t("닫기")} onClick={onClose}>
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
        <p className="eyebrow">{t("POST SAVED")}</p>
        <h1>{t("게시 기록을 저장했어요")}</h1>
        <p>
          {t("{0} 영상을 게시했어요.", submission.title)}
          <br />
          {t("촬영 원본은 이 기기에 보관됩니다.")}
        </p>
      </section>
      {feedback && (
        <output className="mx-5 my-3 block text-sm text-[var(--text-secondary)]">
          {t(feedback)}
        </output>
      )}
      <div className="reward-result">
        <div>
          <Check size={21} />
          <span>
            <small>{t("게시 상태")}</small>
            <b>{t("게시 완료")}</b>
          </span>
        </div>
      </div>
      <FanSurvey />
      <section className="complete-video">
        {submission.videoUrl || recordedUrl ? (
          <video
            src={submission.videoUrl ?? recordedUrl}
            muted
            loop
            autoPlay
            playsInline
            controls
          />
        ) : (
          <img src={selectedFrame.image} alt="" />
        )}
        <div>
          <span>{t("내 챌린지 보기")}</span>
          <Eye size={17} />
        </div>
      </section>
      <section className="next-challenges">
        <div>
          <p className="eyebrow">{t("KEEP MOVING")}</p>
          <h2>{t("다음 챌린지도 도전해보세요")}</h2>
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
          {t("MY에서 제출 확인")} <ChevronRight size={18} />
        </button>
        <button type="button" onClick={() => onCompleteAction({ type: "goHome" })}>
          {t("홈으로 돌아가기")}
        </button>
      </div>
    </div>
  );
}
