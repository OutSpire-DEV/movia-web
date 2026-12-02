import { Check } from "lucide-react";
import { useState } from "react";

import { useCatalogActions } from "../../../hooks/useCatalogQueries";
import { useLanguage } from "../../../i18n/language";
import { type FeedbackInput, feedbackPriceAnswers, feedbackUseAnswers } from "../../../types/api";

export const fanSurveyKey = "movia.fan-survey.v1";

const useLabels: Record<FeedbackInput["wouldUse"], string> = {
  weekly: "매주",
  monthly: "한 달에 한 번",
  try_once: "한 번만",
  not_sure: "잘 모르겠어요",
};
const priceLabels: Record<FeedbackInput["priceAnswer"], string> = {
  free_only: "무료만",
  inr_49: "월 ₹49",
  inr_99: "월 ₹99",
  inr_149: "월 ₹149",
};

function alreadyAnswered() {
  try {
    return localStorage.getItem(fanSurveyKey) === "done";
  } catch {
    return false;
  }
}

/** A two-question, one-tap survey shown after a post. Optional: errors are ignored. */
export function FanSurvey() {
  const { t } = useLanguage();
  const { client } = useCatalogActions();
  const [hidden] = useState(alreadyAnswered);
  const [wouldUse, setWouldUse] = useState<FeedbackInput["wouldUse"] | null>(null);
  const [priceAnswer, setPriceAnswer] = useState<FeedbackInput["priceAnswer"] | null>(null);
  const [sent, setSent] = useState(false);
  if (hidden || !client.sendFeedback) return null;

  const choose = (
    nextUse: FeedbackInput["wouldUse"] | null,
    nextPrice: FeedbackInput["priceAnswer"] | null,
  ) => {
    setWouldUse(nextUse);
    setPriceAnswer(nextPrice);
    if (!nextUse || !nextPrice || sent) return;
    setSent(true);
    try {
      localStorage.setItem(fanSurveyKey, "done");
    } catch {
      // Storage is optional.
    }
    client.sendFeedback?.({ wouldUse: nextUse, priceAnswer: nextPrice }).catch(() => {});
  };

  if (sent)
    return (
      <section className="fan-survey done" aria-live="polite">
        <Check size={17} aria-hidden="true" />
        <b>{t("고마워요!")}</b>
      </section>
    );

  return (
    <section className="fan-survey" aria-label={t("MOVIA의 다음 결정을 도와주세요")}>
      <p className="eyebrow">{t("MOVIA의 다음 결정을 도와주세요")}</p>
      <fieldset>
        <legend>{t("이렇게 크리에이터와 함께 춤추고 싶나요?")}</legend>
        <div>
          {feedbackUseAnswers.map((answer) => (
            <button
              type="button"
              key={answer}
              aria-pressed={wouldUse === answer}
              onClick={() => choose(answer, priceAnswer)}
            >
              {t(useLabels[answer])}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend>{t("크리에이터 독점 프레임에 돈을 낼 건가요?")}</legend>
        <div>
          {feedbackPriceAnswers.map((answer) => (
            <button
              type="button"
              key={answer}
              aria-pressed={priceAnswer === answer}
              onClick={() => choose(wouldUse, answer)}
            >
              {t(priceLabels[answer])}
            </button>
          ))}
        </div>
      </fieldset>
    </section>
  );
}
