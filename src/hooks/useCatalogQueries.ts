import { useMemo, useState } from "react";

import { challengeQueryKey } from "../services/catalogResources";
import { useCatalogContext } from "../state/CatalogProvider";
import type { Challenge } from "../types";
import type { ChallengeQuery } from "../types/api";
import { useResource } from "./useApiResource";

export function useChallenges(query: ChallengeQuery = {}) {
  const { resources } = useCatalogContext();
  const result = useResource(resources.page(query));
  return { ...result, items: result.data?.items ?? [] };
}

export function useChallenge(id: string) {
  return useResource(useCatalogContext().resources.challenge(id));
}

export function useCreators() {
  const result = useResource(useCatalogContext().resources.creators);
  return { ...result, creators: result.data ?? [] };
}

export function useFrames() {
  const result = useResource(useCatalogContext().resources.frames);
  return { ...result, frames: result.data ?? [] };
}

export function useWallet() {
  return useResource(useCatalogContext().resources.wallet);
}

export function useSubmissions() {
  return useResource(useCatalogContext().resources.submissions);
}

export function useCatalogActions() {
  const { client, resources, invalidateChallenges } = useCatalogContext();
  return { client, invalidateChallenges, invalidateSubmissions: resources.submissions.invalidate };
}

export function useChallengeFeed(query: Omit<ChallengeQuery, "cursor"> = {}) {
  const { revision } = useCatalogContext();
  const key = `${revision}:${challengeQueryKey(query)}`;
  const [pagination, setPagination] = useState<{
    key: string;
    cursor?: string;
    previous: Challenge[];
  }>({ key, previous: [] });
  const current = pagination.key === key ? pagination : { key, cursor: undefined, previous: [] };
  const page = useChallenges({ ...query, cursor: current.cursor });
  const items = useMemo(
    () => [
      ...new Map([...current.previous, ...page.items].map((item) => [item.id, item])).values(),
    ],
    [current.previous, page.items],
  );
  const loadMore = () => {
    if (!page.loading && page.data?.nextCursor) {
      setPagination({ key, cursor: page.data.nextCursor, previous: items });
    }
  };
  return {
    ...page,
    items,
    total: page.data?.total ?? items.length,
    hasMore: Boolean(page.data?.nextCursor),
    loadMore,
  };
}

export function useChallengesByIds(ids: readonly string[]) {
  const { resources } = useCatalogContext();
  const key = JSON.stringify([...new Set(ids)].sort());
  const selection = useMemo(
    () => resources.challengesByIds(JSON.parse(key) as string[]),
    [resources, key],
  );
  return useResource(selection);
}
