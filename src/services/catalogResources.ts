import type { Challenge } from "../types";
import type { ApiClient, ChallengeQuery, Page } from "../types/api";
import { type ApiResource, createApiResource, type ResourceSnapshot } from "./resource";

function normalizeChallengeQuery(query: ChallengeQuery): ChallengeQuery {
  const selected = (value?: string) => (!value || value === "전체" ? undefined : value);
  return {
    query: query.query?.trim() || undefined,
    artist: selected(query.artist),
    artists: query.artists === undefined ? undefined : [...new Set(query.artists)].sort(),
    sort: query.sort ?? "popular",
    cursor: query.cursor,
    limit: query.limit ?? 20,
  };
}

export function challengeQueryKey(query: ChallengeQuery = {}) {
  return JSON.stringify(normalizeChallengeQuery(query));
}

function selectChallenges(members: ApiResource<Challenge>[]) {
  let previous: ResourceSnapshot<Challenge>[] = [];
  let snapshot: ResourceSnapshot<Challenge[]> = {
    data: members.length ? null : [],
    loading: members.length > 0,
    error: null,
  };
  return {
    getSnapshot() {
      const next = members.map((resource) => resource.getSnapshot());
      if (next.every((item, index) => item === previous[index])) return snapshot;
      const complete = next.every((item) => item.data || item.error?.code === "NOT_FOUND");
      snapshot = {
        data: complete
          ? next.flatMap((item) =>
              item.data && item.error?.code !== "NOT_FOUND" ? [item.data] : [],
            )
          : snapshot.data,
        loading: next.some((item) => item.loading),
        error: next.find((item) => item.error && item.error.code !== "NOT_FOUND")?.error ?? null,
      };
      previous = next;
      return snapshot;
    },
    subscribe(listener: () => void) {
      const unsubscribes = members.map((resource) => resource.subscribe(listener));
      return () => unsubscribes.forEach((unsubscribe) => unsubscribe());
    },
    ensureLoaded: () => members.forEach((resource) => resource.ensureLoaded()),
    async reload() {
      await Promise.all(members.map((resource) => resource.reload()));
    },
  };
}

export function createCatalogResources(client: ApiClient) {
  const pages = new Map<string, ApiResource<Page<Challenge>>>();
  const details = new Map<string, ApiResource<Challenge>>();
  function challenge(id: string) {
    let resource = details.get(id);
    if (!resource) {
      resource = createApiResource((signal) => client.getChallenge(id, { signal }));
      details.set(id, resource);
    }
    return resource;
  }
  return {
    page(query: ChallengeQuery = {}) {
      const normalized = normalizeChallengeQuery(query);
      const key = challengeQueryKey(normalized);
      let resource = pages.get(key);
      if (!resource) {
        resource = createApiResource((signal) => client.listChallenges(normalized, { signal }));
        pages.set(key, resource);
      }
      return resource;
    },
    challenge,
    challengesByIds(ids: readonly string[]) {
      return selectChallenges(ids.map(challenge));
    },
    creators: createApiResource((signal) => client.listCreators({ signal })),
    frames: createApiResource((signal) => client.listFrames({ signal })),
    submissions: createApiResource((signal) => client.listSubmissions({ signal })),
    wallet: createApiResource((signal) => client.getWallet({ signal })),
    invalidateChallenges() {
      pages.forEach((resource) => {
        resource.invalidate();
      });
      details.forEach((resource) => {
        resource.invalidate();
      });
    },
  };
}
