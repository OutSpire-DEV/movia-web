import { useCreators } from "../../hooks/useCatalogQueries";
import { useLanguage } from "../../i18n/language";
import type { Creator } from "../../types";
import { CreatorRow } from "../CreatorRow";
import { RequestState } from "../RequestState";

export function CreatorList({
  query,
  onOpenProfile,
}: {
  query: string;
  onOpenProfile: (creator: Creator) => void;
}) {
  const { t } = useLanguage();
  const { creators, loading, error, reload } = useCreators();
  const search = query.trim().toLowerCase();
  const matches = creators.filter(({ name, handle }) =>
    [name, handle].some((field) => field.toLowerCase().includes(search)),
  );
  return (
    <section aria-label={t("크리에이터 목록")}>
      <div className="result-heading">
        <h2>
          {t("크리에이터")} <span>{matches.length}</span>
        </h2>
      </div>
      <RequestState loading={loading} error={error} onRetry={reload} />
      <div className="creator-list">
        {matches.map((creator) => (
          <CreatorRow key={creator.handle} creator={creator} onOpenProfile={onOpenProfile} />
        ))}
      </div>
      {!loading && !error && !matches.length && (
        <p className="empty-state">
          {search ? t("검색 결과가 없어요") : t("등록된 크리에이터가 없어요")}
        </p>
      )}
    </section>
  );
}
