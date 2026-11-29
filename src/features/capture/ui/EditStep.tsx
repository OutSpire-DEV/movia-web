import {
  Check,
  Crown,
  Download,
  EyeOff,
  Globe2,
  Pause,
  Play,
  RotateCcw,
  Send,
  Upload,
  Users,
} from "lucide-react";

import { Header } from "../../../components/Header";
import { useLanguage } from "../../../i18n/language";
import type { EditStepProps } from "../model";
import { ReferencePicker } from "./ReferencePicker";

export function EditStep({
  submissionTarget,
  uploadConsent,
  onUploadConsentChange,
  challenge,
  captureFrames,
  selectedFrame,
  onSelectFrame,
  mode,
  recordedUrl,
  title,
  onTitleChange,
  privacy,
  onPrivacyChange,
  previewPlaying,
  feedback,
  editVideoRef,
  retry,
  submit,
  togglePreview,
  saveVideo,
  shareVideo,
  saveCurrentDraft,
  savingDraft,
  submissionError,
  leave,
  draftError,
  reference,
  referenceVideoRef,
  referenceAudioRef,
  onPreviewPlayback,
  onPreviewError,
  previewFailed,
  exportBusy,
  exportProgress,
  exportError,
  hasOutput,
  generateOutput,
  cancelExport,
  saveOriginal,
}: EditStepProps) {
  const { t } = useLanguage();
  return (
    <div className="capture-flow edit-screen">
      <Header
        title={t("영상 편집")}
        back={leave}
        right={<span className="flow-step">3 / 4</span>}
      />
      <section className="result-preview" aria-label={t("{0} 촬영 결과", challenge.title)}>
        {recordedUrl ? (
          <video
            ref={editVideoRef}
            src={recordedUrl}
            autoPlay
            muted
            loop
            playsInline
            controls
            onPlay={() => onPreviewPlayback(true)}
            onPause={() => onPreviewPlayback(false)}
            onError={onPreviewError}
          />
        ) : (
          <img src={selectedFrame.image} alt={t("촬영 결과")} />
        )}
        <button
          type="button"
          className="preview-play"
          aria-label={previewPlaying ? t("미리보기 일시정지") : t("미리보기 재생")}
          onClick={togglePreview}
        >
          {previewPlaying ? <Pause size={18} /> : <Play size={18} fill="white" />}
        </button>
      </section>
      <p className="mx-5 my-3 text-xs leading-relaxed text-[var(--text-secondary)]">
        {hasOutput
          ? t("기기 미리보기입니다. 저장·공유에 사용할 수 있으며 제출에는 카메라 원본을 사용해요.")
          : t("촬영 원본 미리보기입니다. 재생 바에서 소리를 켜고 원하는 구간을 확인하세요.")}
      </p>
      <p className="mx-5 my-3 text-xs leading-relaxed text-[var(--text-secondary)]">
        {submissionTarget === "device"
          ? t(
              "현재 미리보기에서는 원본과 제출 기록을 이 브라우저에만 보관하며 서버로 전송하지 않아요.",
            )
          : mode === "overlay"
            ? t("OVERLAY는 촬영 원본을 업로드한 뒤 서버에서 프레임을 합성해요.")
            : t("SOLO는 프레임을 겹치지 않고 촬영 원본 그대로 게시해요.")}
      </p>
      <section className="edit-tools">
        {previewFailed && (
          <p className="media-error" role="alert">
            {hasOutput
              ? t("기기 미리보기를 재생하지 못했어요. 촬영 원본은 그대로 제출할 수 있어요.")
              : t(
                  "재생할 수 없는 영상이에요. 제출을 중단했으며 원본은 보관됩니다. 파일로 저장하거나 재촬영해 주세요.",
                )}
          </p>
        )}
        <div className="edit-heading">
          <div>
            <p className="eyebrow">{t("FINAL TOUCH")}</p>
            <h1>{t("마지막으로 다듬어볼까요?")}</h1>
          </div>
          <button type="button" onClick={retry} disabled={savingDraft || exportBusy}>
            <RotateCcw size={15} /> {t("재촬영")}
          </button>
        </div>
        {draftError && (
          <p className="media-error" role="alert">
            {t(draftError)}{" "}
            {t(
              "영상은 화면에 유지됩니다. 기기에 저장하거나 저장 공간을 확보한 뒤 다시 시도해 주세요.",
            )}
          </p>
        )}
        <div className="media-export-panel">
          <ReferencePicker
            reference={reference}
            videoRef={referenceVideoRef}
            audioRef={referenceAudioRef}
            disabled={exportBusy}
            preview
          />
          <p>
            {t("합성 모드:")} {mode.toUpperCase()} {t("· 720 × 1280 · MOVIA 프레임")}
          </p>
          <p>{t("기기에서 고른 가이드·음악은 미리보기용이며 서버로 전송하지 않아요.")}</p>
          {exportBusy ? (
            <div className="media-export-progress">
              <progress aria-label={t("영상 합성 진행률")} max="1" value={exportProgress} />
              <output>
                {t("합성 중")} {Math.round(exportProgress * 100)}
                {t("% · 이 화면을 유지해 주세요.")}
              </output>
              <button type="button" onClick={cancelExport}>
                {t("합성 취소")}
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={generateOutput}
              disabled={
                savingDraft ||
                (previewFailed && !hasOutput) ||
                (mode !== "solo" &&
                  (!reference.videoUrl || reference.videoLoading || Boolean(reference.videoError)))
              }
            >
              {t("기기 미리보기 만들기")}
            </button>
          )}
          {hasOutput && (
            <button type="button" onClick={saveOriginal}>
              {t("원본 파일 저장")}
            </button>
          )}
          {exportError && (
            <p className="media-error" role="alert">
              {t(exportError)}
            </p>
          )}
        </div>
        <button
          type="button"
          className="mt-4 w-full rounded-xl border border-violet-400/40 px-4 py-3 text-sm"
          onClick={saveCurrentDraft}
          disabled={savingDraft || exportBusy}
        >
          {savingDraft ? t("초안 저장 중") : t("초안 저장")}
        </button>
        <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
          {t(
            "초안은 이 브라우저에만 보관됩니다. 다른 기기에는 표시되지 않으며 브라우저 데이터를 지우면 삭제됩니다.",
          )}
        </p>
        {submissionError && (
          <div role="alert" className="mt-3 rounded-xl border border-rose-400/40 p-3 text-sm">
            <p>{t(submissionError)}</p>
            <p className="my-2">{t("촬영한 영상과 입력 내용은 유지되어 있어요.")}</p>
            <button
              type="button"
              onClick={submit}
              disabled={savingDraft}
              className="rounded-lg bg-violet-600 px-3 py-2 text-white"
            >
              {t("다시 제출")}
            </button>
          </div>
        )}
        <label className="edit-field">
          <span>{t("영상 제목")}</span>
          <div>
            <input
              disabled={exportBusy}
              aria-label={t("영상 제목")}
              value={title}
              maxLength={40}
              onChange={(event) => onTitleChange(event.target.value)}
            />
            <small>{title.length}/40</small>
          </div>
        </label>
        <div className="edit-field">
          <span>{t("프레임 변경")}</span>
          <div className="frame-picker">
            {captureFrames.map((frame) => (
              <button
                type="button"
                key={frame.id}
                aria-label={t("{0} 프레임 선택", frame.name)}
                aria-pressed={selectedFrame.id === frame.id}
                disabled={exportBusy}
                className={selectedFrame.id === frame.id ? "active" : ""}
                onClick={() => onSelectFrame(frame)}
              >
                <img src={frame.image} alt="" />
                {frame.premium && <Crown size={10} />}
                {selectedFrame.id === frame.id && <Check size={13} />}
              </button>
            ))}
          </div>
        </div>
        <div className="edit-field">
          <span>{t("공개 범위")}</span>
          <div className="privacy-options">
            <button
              type="button"
              disabled={exportBusy}
              aria-pressed={privacy === "public"}
              className={privacy === "public" ? "active" : ""}
              onClick={() => onPrivacyChange("public")}
            >
              <Globe2 size={16} />
              <b>{t("전체 공개")}</b>
              <small>{t("모든 MOVEr")}</small>
            </button>
            <button
              type="button"
              disabled={exportBusy}
              aria-pressed={privacy === "followers"}
              className={privacy === "followers" ? "active" : ""}
              onClick={() => onPrivacyChange("followers")}
            >
              <Users size={16} />
              <b>{t("팔로워")}</b>
              <small>{t("나를 팔로우한 사람")}</small>
            </button>
            <button
              type="button"
              disabled={exportBusy}
              aria-pressed={privacy === "private"}
              className={privacy === "private" ? "active" : ""}
              onClick={() => onPrivacyChange("private")}
            >
              <EyeOff size={16} />
              <b>{t("나만 보기")}</b>
              <small>{t("비공개 보관")}</small>
            </button>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
            {t("새 촬영은 나만 보기로 시작해요. 전체 공개나 팔로워 공개는 직접 선택할 수 있어요.")}
          </p>
        </div>
        {submissionTarget === "server" && (
          <label className="flex items-start gap-3 text-sm leading-relaxed">
            <input
              type="checkbox"
              checked={uploadConsent}
              disabled={exportBusy}
              onChange={(event) => onUploadConsentChange(event.target.checked)}
            />
            <span>
              {t("카메라 원본이 합성 및 게시 처리를 위해 서버로 전송되는 것에 동의합니다.")}
            </span>
          </label>
        )}
      </section>
      <div className="edit-actions">
        <button type="button" onClick={saveVideo} disabled={exportBusy}>
          <Download size={20} />
          <small>{t("저장")}</small>
        </button>
        <button type="button" onClick={shareVideo} disabled={exportBusy}>
          <Upload size={20} />
          <small>{t("공유")}</small>
        </button>
        <button
          type="button"
          className="primary-cta"
          onClick={submit}
          disabled={
            !title.trim() ||
            savingDraft ||
            exportBusy ||
            (previewFailed && !hasOutput) ||
            (submissionTarget === "server" && !uploadConsent)
          }
        >
          {t("챌린지 제출")} <Send size={18} />
        </button>
      </div>
      {feedback && (
        <div className="studio-toast">
          <Check size={15} /> {t(feedback)}
        </div>
      )}
    </div>
  );
}
