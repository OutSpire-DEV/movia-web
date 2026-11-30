import { type ReactNode, useState } from "react";

import { Header } from "../components/Header";
import { RequestState } from "../components/RequestState";
import type { VideoDraft } from "../features/capture";
import { formatTime } from "../features/capture/media/formatTime";
import { downloadVideo } from "../features/capture/media/videoFiles";
import { useChallengesByIds, useSubmissions } from "../hooks/useCatalogQueries";
import { useLocalDrafts } from "../hooks/useLocalDrafts";
import { useObjectUrl } from "../hooks/useObjectUrl";
import { useLanguage } from "../i18n/language";
import { useCatalogContext } from "../state/CatalogProvider";
import { deleteDraft } from "../storage/drafts";
import type { Challenge } from "../types";

type LibraryPageProps = {
  onBack: () => void;
  onEdits?: () => void;
  savedFrames: ReactNode;
  favorites: ReactNode;
  onResumeDraft?: (draft: VideoDraft) => void;
  onOpenDetail?: (challenge: Challenge) => void;
};

type DraftPreview = Pick<VideoDraft, "id" | "title" | "challengeId" | "video">;

export function LibraryPage({
  onBack,
  onEdits,
  savedFrames,
  favorites,
  onResumeDraft,
  onOpenDetail,
}: LibraryPageProps) {
  const { t } = useLanguage();
  const [tab, setTab] = useState<"영상" | "프레임" | "즐겨찾기">("영상");
  const [preview, setPreview] = useState<DraftPreview | null>(null);
  return (
    <main className="sub-page">
      <Header title={t("보관함")} back={onBack} />
      <div className="library-tabs">
        {(["영상", "프레임", "즐겨찾기"] as const).map((item) => (
          <button
            type="button"
            key={item}
            className={tab === item ? "active" : ""}
            onClick={() => setTab(item)}
          >
            {t(item)}
          </button>
        ))}
      </div>
      {onEdits && (
        <button type="button" className="my-video-action mx-5" onClick={onEdits}>
          {t("편집 프로젝트")}
        </button>
      )}
      {tab === "영상" && (
        <LibraryVideos
          onOpenDetail={onOpenDetail}
          onResumeDraft={onResumeDraft}
          preview={preview}
          setPreview={setPreview}
        />
      )}
      {tab === "프레임" && savedFrames}
      {tab === "즐겨찾기" && favorites}
    </main>
  );
}

function LibraryVideos({
  onResumeDraft,
  onOpenDetail,
  preview,
  setPreview,
}: Pick<LibraryPageProps, "onResumeDraft" | "onOpenDetail"> & {
  preview: DraftPreview | null;
  setPreview: (preview: DraftPreview | null) => void;
}) {
  const { t } = useLanguage();
  const [deleteError, setDeleteError] = useState("");
  const drafts = useLocalDrafts();
  const scope = useCatalogContext().client.draftScope;
  const previewUrl = useObjectUrl(preview?.video ?? null);
  const submissions = useSubmissions();
  const challengeResource = useChallengesByIds(
    submissions.data?.map((item) => item.challengeId) ?? [],
  );
  const challenges = challengeResource.data ?? [];
  function showPreview({ id, title, challengeId }: VideoDraft, video: Blob) {
    setPreview({ id, title, challengeId, video });
  }
  async function removeDraft(draft: VideoDraft) {
    if (!window.confirm(t("이 기기에 보관된 영상을 삭제할까요? 삭제한 영상은 복구할 수 없어요.")))
      return;
    setDeleteError("");
    try {
      await deleteDraft(draft.id, scope);
      if (preview?.id === draft.id) setPreview(null);
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : "초안을 삭제하지 못했어요.");
    }
  }
  return (
    <section className="px-5 pb-8">
      <p className="mb-4 text-xs leading-relaxed text-[var(--text-secondary)]">
        {t(
          "촬영 원본은 이 브라우저에 자동 보관되며 제출 후에도 유지됩니다. 브라우저 데이터를 지우면 삭제됩니다.",
        )}
      </p>
      <RequestState loading={drafts.loading} error={drafts.error} onRetry={drafts.reload} />
      <RequestState
        loading={submissions.loading}
        error={submissions.error}
        onRetry={submissions.reload}
      />
      <RequestState error={challengeResource.error} onRetry={challengeResource.reload} />
      {deleteError && (
        <p role="alert" className="my-3 text-sm text-rose-300">
          {t(deleteError)}
        </p>
      )}
      {!drafts.loading &&
        !submissions.loading &&
        !drafts.error &&
        !submissions.error &&
        !drafts.data?.length &&
        !submissions.data?.length && (
          <div className="py-12 text-center">
            <h2>{t("아직 보관한 영상이 없어요")}</h2>
            <p className="mt-2 text-sm text-[var(--text-secondary)]">
              {t("촬영 후 초안을 저장하거나 챌린지를 제출해 보세요.")}
            </p>
          </div>
        )}
      {drafts.data?.map((draft) => (
        <article
          key={draft.id}
          className="mb-3 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4"
        >
          <p className="text-xs text-[var(--primary-text)]">
            {draft.submissionId ? t("제출 원본") : t("초안")} · {formatTime(draft.duration)}
          </p>
          <h2 className="my-2 font-bold">{draft.title || t("제목 없는 영상")}</h2>
          <div className="flex flex-wrap gap-2 text-sm">
            <button
              type="button"
              className="rounded-lg bg-violet-600 px-3 py-2 text-white"
              onClick={() => showPreview(draft, draft.video)}
            >
              {t("원본 재생")}
            </button>
            {draft.outputVideo && (
              <button
                type="button"
                className="rounded-lg border border-[var(--line-strong)] px-3 py-2"
                onClick={() => {
                  if (draft.outputVideo) showPreview(draft, draft.outputVideo);
                }}
              >
                {t("합성본 재생")}
              </button>
            )}
            {onResumeDraft && (
              <button
                type="button"
                className="rounded-lg border border-[var(--line-strong)] px-3 py-2"
                onClick={() => onResumeDraft(draft)}
              >
                {draft.submissionId ? t("새 제출로 편집") : t("이어서 편집")}
              </button>
            )}
            <button
              type="button"
              className="rounded-lg border border-rose-400/40 px-3 py-2"
              onClick={() => void removeDraft(draft)}
            >
              {draft.submissionId ? t("원본 삭제") : t("초안 삭제")}
            </button>
          </div>
        </article>
      ))}
      {preview && previewUrl && (
        <section
          aria-label={t("초안 미리보기")}
          className="mb-5 rounded-xl border border-[var(--line)] p-3"
        >
          <h2 className="mb-2">{preview.title || t("제목 없는 영상")}</h2>
          {/* biome-ignore lint/a11y/useMediaCaption: Local camera recordings and imported user videos do not include caption tracks. */}
          <video src={previewUrl} controls playsInline className="w-full rounded-lg" />
          <button
            type="button"
            className="mt-2 mr-2 rounded-lg border border-[var(--line-strong)] px-3 py-2 text-sm"
            onClick={() => downloadVideo(preview.challengeId, preview.video, previewUrl)}
          >
            {t("영상 파일 저장")}
          </button>
          <button
            type="button"
            className="mt-2 rounded-lg border border-[var(--line-strong)] px-3 py-2 text-sm"
            onClick={() => setPreview(null)}
          >
            {t("미리보기 닫기")}
          </button>
        </section>
      )}
      {submissions.data?.map((submission) => {
        const challenge = challenges.find((item) => item.id === submission.challengeId);
        return (
          <article key={submission.id} className="mb-3 rounded-2xl border border-[var(--line)] p-4">
            <p className="text-xs text-[var(--primary-text)]">{t("게시 완료")}</p>
            <h2 className="my-2 font-bold">{submission.title}</h2>
            {onOpenDetail && challenge && (
              <button
                type="button"
                className="mt-3 text-sm text-[var(--primary-text)]"
                onClick={() => onOpenDetail(challenge)}
              >
                {t("챌린지 보기")}
              </button>
            )}
          </article>
        );
      })}
    </section>
  );
}
