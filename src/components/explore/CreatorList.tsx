import { useCreators } from "../../hooks/useCatalogQueries";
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
  const { creators, loading, error, reload } = useCreators();
  const search = query.trim().toLowerCase();
  const matches = creators.filter(({ name, handle }) =>
    [name, handle].some((field) => field.toLowerCase().includes(search)),
  );
  return (
    <section aria-label="크리에이터 목록">
      <div className="result-heading">
        <h2>
          크리에이터 <span>{matches.length}</span>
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
          {search ? "검색 결과가 없어요" : "등록된 크리에이터가 없어요"}
        </p>
      )}
    </section>
  );
}
