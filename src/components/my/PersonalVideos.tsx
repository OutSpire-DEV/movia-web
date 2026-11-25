import { useState } from "react";

import type { VideoDraft } from "../../features/capture";
import { useChallengesByIds, useSubmissions } from "../../hooks/useCatalogQueries";
import { useLocalDrafts } from "../../hooks/useLocalDrafts";
import { useLanguage } from "../../i18n/language";
import { RequestState } from "../RequestState";
import { PersonalVideoCard } from "./PersonalVideoCard";

export function PersonalVideos({ onEdit }: { onEdit: (draft: VideoDraft) => void }) {
  const { t } = useLanguage();
  const drafts = useLocalDrafts();
  const submissions = useSubmissions();
  const [playingId, setPlayingId] = useState<string | null>(null);
  const local = drafts.data ?? [];
  const records = submissions.data ?? [];
  const files = new Map(local.map((draft) => [draft.submissionId, draft]));
  const submittedIds = new Set(records.map((submission) => submission.id));
  const covers = useChallengesByIds(records.map((submission) => submission.challengeId));
  const images = new Map(covers.data?.map((challenge) => [challenge.id, challenge.image]));
  const pending = local.filter((draft) => !draft.submissionId);
  const localOnly = local.filter(
    (draft) => draft.submissionId && !submittedIds.has(draft.submissionId),
  );
  const completed = [
    ...records.map((submission) => ({
      id: submission.id,
      submission,
      challengeId: submission.challengeId,
      draft: files.get(submission.id),
    })),
    ...localOnly.map((draft) => ({
      id: draft.submissionId ?? draft.id,
      submission: undefined,
      challengeId: draft.challengeId,
      draft,
    })),
  ];
  return (
    <div className="my-collection-content">
      <RequestState loading={drafts.loading} error={drafts.error} onRetry={drafts.reload} />
      <section aria-label={t("완료한 영상")}>
        <h3>{t("완료한 영상")}</h3>
        <RequestState
          loading={submissions.loading}
          error={submissions.error}
          onRetry={submissions.reload}
        />
        {completed.map(({ id, submission, draft, challengeId }) => (
          <PersonalVideoCard
            key={id}
            submission={submission}
            draft={draft}
            cover={images.get(challengeId)}
            playing={playingId === id}
            onTogglePlay={() => setPlayingId(playingId === id ? null : id)}
            onEdit={onEdit}
          />
        ))}
        {!drafts.loading &&
          !submissions.loading &&
          !drafts.error &&
          !submissions.error &&
          !completed.length && (
            <p className="collection-empty">{t("아직 제출한 영상이 없어요.")}</p>
          )}
      </section>
      <section aria-label={t("임시저장")}>
        <h3>{t("임시저장")}</h3>
        {pending.map((draft) => (
          <PersonalVideoCard key={draft.id} draft={draft} onEdit={onEdit} />
        ))}
        {!drafts.loading && !drafts.error && !pending.length && (
          <p className="collection-empty">{t("편집 중인 영상이 여기에 보관돼요.")}</p>
        )}
      </section>
    </div>
  );
}
