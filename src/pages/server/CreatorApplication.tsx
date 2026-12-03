import { ArrowRight, BadgeCheck, CircleX, Clapperboard, Clock3 } from "lucide-react";
import { useState } from "react";

import { RequestState } from "../../components/RequestState";
import { useLanguage } from "../../i18n/language";
import type { MyProfile } from "../../types/user";
import { useAction, useServer } from "./shared";

const reviewStates = {
  PENDING: { icon: Clock3, label: "신청을 검토하고 있어요." },
  APPROVED: { icon: BadgeCheck, label: "신청이 승인됐어요." },
  REJECTED: { icon: CircleX, label: "신청이 반려됐어요." },
};

export function CreatorApplication({
  application,
  onApplied,
}: {
  application: MyProfile["creatorApplication"];
  onApplied: () => Promise<void>;
}) {
  const { t } = useLanguage();
  const api = useServer();
  const action = useAction();
  const [name, setName] = useState("");
  const [handle, setHandle] = useState("");
  if (application) {
    const { icon: StatusIcon, label } = reviewStates[application.status];
    return (
      <section className="creator-application overflow-hidden" aria-labelledby="review-heading">
        <header className="creator-application-header">
          <StatusIcon size={26} aria-hidden="true" />
          <h2 id="review-heading">{t("신청 상태")}</h2>
        </header>
        <div className="grid gap-1 p-5" role="status">
          <p className="font-semibold">{t(label)}</p>
          <p className="text-sm text-[var(--text-secondary)]">@{application.handle}</p>
        </div>
      </section>
    );
  }
  return (
    <section className="creator-application overflow-hidden" aria-labelledby="apply-heading">
      <header className="creator-application-header">
        <Clapperboard size={26} aria-hidden="true" />
        <h2 id="apply-heading">{t("크리에이터 신청")}</h2>
        <p>{t("내 프레임을 공개할 채널의 이름과 핸들을 입력해 주세요.")}</p>
      </header>
      <form
        className="grid gap-5 p-5"
        onSubmit={(event) => {
          event.preventDefault();
          void action.run(async (options) => {
            await api.applyCreator({ handle, displayName: name.trim() }, options);
            await onApplied();
          });
        }}
      >
        <label className="creator-application-field">
          {t("채널 이름")}
          <input
            className="creator-application-input"
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
            maxLength={40}
          />
        </label>
        <div className="grid gap-1.5">
          <label className="creator-application-field">
            {t("채널 핸들")}
            <span className="creator-application-input flex items-center gap-2">
              <span aria-hidden="true" className="text-[var(--primary-text)]">
                @
              </span>
              <input
                value={handle}
                onChange={(event) => setHandle(event.target.value)}
                className="min-w-0 flex-1"
                dir="ltr"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                required
                pattern="[a-z0-9_.]{3,30}"
                maxLength={30}
                aria-describedby="handle-format"
              />
            </span>
          </label>
          <p id="handle-format" className="text-xs leading-relaxed text-[var(--text-secondary)]">
            {t("영문 소문자, 숫자, 마침표(.), 밑줄(_)로 3~30자를 입력해 주세요.")}
          </p>
        </div>
        <RequestState error={action.error} />
        <button
          type="submit"
          className="creator-application-submit"
          disabled={action.busy || !name.trim() || !handle}
        >
          {action.busy ? t("신청 중…") : t("신청하기")}
          {!action.busy && <ArrowRight size={17} aria-hidden="true" />}
        </button>
      </form>
    </section>
  );
}
