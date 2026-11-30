import { Upload } from "lucide-react";

import { useLanguage } from "../../../i18n/language";
import type { CameraSubmissionProgress } from "../../../types/media";

export function SubmittingStep({
  savingDraft,
  progress,
  onCancel,
}: {
  savingDraft: boolean;
  progress?: CameraSubmissionProgress | null;
  onCancel: () => void;
}) {
  const { t } = useLanguage();
  return (
    <div className="capture-flow submitting-screen">
      <div className="upload-orbit">
        <div>
          <Upload size={29} />
        </div>
        <i />
        <span />
      </div>
      <p className="eyebrow">{t("UPLOADING YOUR MOVE")}</p>
      <h1>{savingDraft ? t("촬영 원본을 보관하고 있어요") : t("영상을 제출하고 있어요")}</h1>
      <p role="status">
        {progress?.stage === "compositing"
          ? t("서버 합성 {0}%", progress.progress)
          : progress?.stage === "publishing"
            ? t("게시 중")
            : t("완료 후 MY에서 게시 기록을 확인할 수 있어요.")}
      </p>
      <div className="upload-progress">
        <i />
      </div>
      <small>{t("앱을 닫지 말고 잠시만 기다려 주세요.")}</small>
      <button
        type="button"
        onClick={onCancel}
        className="mt-5 rounded-xl border border-violet-400/50 px-5 py-3 text-sm"
      >
        {t("제출 취소하고 편집으로")}
      </button>
    </div>
  );
}
