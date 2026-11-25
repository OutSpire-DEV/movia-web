import { Check, ChevronRight, RefreshCw, Send, Upload } from "lucide-react";

import { photos } from "../../data/assets";
import type { CreatorDashboardController } from "../../hooks/useCreatorDashboard";
import { useLanguage } from "../../i18n/language";
import { Header } from "../Header";

type ChallengeWizardController = Pick<
  CreatorDashboardController,
  | "wizardStep"
  | "mode"
  | "saved"
  | "saving"
  | "title"
  | "setTitle"
  | "backInWizard"
  | "closeWizard"
  | "nextInWizard"
  | "notify"
  | "notice"
>;

export function ChallengeWizard({ controller }: { controller: ChallengeWizardController }) {
  const { t } = useLanguage();
  const {
    wizardStep,
    mode,
    saved,
    saving,
    title,
    setTitle,
    backInWizard,
    closeWizard,
    nextInWizard,
    notify,
    notice,
  } = controller;
  return (
    <main className="creator-wizard">
      <Header
        title={
          saved
            ? mode.kind === "edit"
              ? t("수정 완료")
              : t("생성 완료")
            : mode.kind === "edit"
              ? t("챌린지 수정")
              : t("챌린지 만들기")
        }
        back={backInWizard}
        right={!saved && <span className="flow-step">{wizardStep} / 3</span>}
      />
      {saved ? (
        <div className="wizard-success">
          <div>
            <Check size={34} />
          </div>
          <p className="eyebrow">{t("PUBLISHED")}</p>
          <h1>{mode.kind === "edit" ? t("챌린지를 수정했어요") : t("챌린지가 공개됐어요")}</h1>
          <p>
            {t("이제 전 세계 팬들이 공식 프레임으로")}
            <br />
            {t("챌린지에 참여할 수 있어요.")}
          </p>
          <button type="button" className="primary-cta" onClick={closeWizard}>
            {t("챌린지 관리하기")}
          </button>
        </div>
      ) : (
        <>
          <div className="wizard-progress">
            <i style={{ width: `${wizardStep * 33.33}%` }} />
          </div>
          <section className="wizard-copy">
            <p className="eyebrow">
              {wizardStep === 1
                ? "BASIC INFO"
                : wizardStep === 2
                  ? "FRAME SETTINGS"
                  : "FINAL CHECK"}
            </p>
            <h1>
              {wizardStep === 1 ? (
                <>
                  {mode.kind === "edit"
                    ? t("챌린지 변경 사항을 소개해 주세요")
                    : t("새 챌린지를 소개해 주세요")}
                </>
              ) : wizardStep === 2 ? (
                <>
                  {t("팬들을 위한")}
                  <br />
                  {t("무대를 꾸며주세요")}
                </>
              ) : (
                <>
                  {t("공개 전 마지막으로")}
                  <br />
                  {t("확인해 주세요")}
                </>
              )}
            </h1>
          </section>
          <section className="wizard-form">
            {wizardStep === 1 && (
              <>
                <label>
                  <span>{t("챌린지 제목")}</span>
                  <input value={title} maxLength={40} onChange={(e) => setTitle(e.target.value)} />
                </label>
                <label>
                  <span>{t("공식 영상")}</span>
                  <button
                    type="button"
                    className="upload-field"
                    onClick={() => notify("영상 파일 선택기를 준비했어요.")}
                  >
                    <Upload size={22} />
                    <b>{t("세로형 영상 업로드")}</b>
                    <small>{t("MP4 · 최대 500MB · 9:16 권장")}</small>
                  </button>
                </label>
              </>
            )}
            {wizardStep === 2 && (
              <>
                <label>
                  <span>{t("공식 프레임")}</span>
                  <div className="frame-upload-preview">
                    <img src={photos.group} alt="" />
                    <button type="button" onClick={() => notify("새 공식 프레임을 선택했어요.")}>
                      <Upload size={17} /> {t("프레임 교체")}
                    </button>
                  </div>
                </label>
              </>
            )}
            {wizardStep === 3 && (
              <div className="publish-preview">
                <div>
                  <img src={photos.group} alt="" />
                  <span>{t("PREVIEW")}</span>
                </div>
                <h2>{title}</h2>
                <p>{t("MISO · 공식 프레임")}</p>
                <dl>
                  <div>
                    <dt>{t("프레임")}</dt>
                    <dd>Magnetic Duo</dd>
                  </div>
                </dl>
              </div>
            )}
          </section>
          <div className="wizard-actions">
            <button type="button" className="primary-cta" disabled={saving} onClick={nextInWizard}>
              {saving ? (
                <>
                  <RefreshCw size={18} className="spin" />{" "}
                  {mode.kind === "edit" ? t("저장 중") : t("게시 중")}
                </>
              ) : wizardStep < 3 ? (
                <>
                  {t("다음 단계")} <ChevronRight size={18} />
                </>
              ) : (
                <>
                  {mode.kind === "edit" ? t("변경 사항 저장") : t("챌린지 공개")} <Send size={18} />
                </>
              )}
            </button>
            {wizardStep === 3 && (
              <button type="button" onClick={() => notify("임시 저장했어요.")}>
                {t("임시 저장")}
              </button>
            )}
          </div>
          {notice && (
            <div className="studio-toast">
              <Check size={15} />
              {t(notice)}
            </div>
          )}
        </>
      )}
    </main>
  );
}
