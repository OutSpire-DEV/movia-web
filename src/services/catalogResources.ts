import type { Challenge } from "../types";
import type { ApiClient, ChallengeQuery, Page } from "../types/api";
import { ApiError } from "./error";
import { type ApiResource, createApiResource } from "./resource";

function normalizeChallengeQuery(query: ChallengeQuery): ChallengeQuery {
  const selected = (value?: string) => (!value || value === "전체" ? undefined : value);
  return {
    query: query.query?.trim() || undefined,
    country: selected(query.country),
    genre: selected(query.genre),
    difficulty: selected(query.difficulty),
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

export function createCatalogResources(client: ApiClient) {
  const pages = new Map<string, ApiResource<Page<Challenge>>>();
  const details = new Map<string, ApiResource<Challenge>>();
  const selections = new Map<string, ApiResource<Challenge[]>>();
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
    challenge(id: string) {
      let resource = details.get(id);
      if (!resource) {
        resource = createApiResource((signal) => client.getChallenge(id, { signal }));
        details.set(id, resource);
      }
      return resource;
    },
    challengesByIds(ids: readonly string[]) {
      const selected = [...new Set(ids)].sort();
      const key = JSON.stringify(selected);
      let resource = selections.get(key);
      if (!resource) {
        resource = createApiResource(async (signal) => {
          const items = await Promise.all(
            selected.map(async (id) => {
              try {
                return await client.getChallenge(id, { signal });
              } catch (error) {
                if (error instanceof ApiError && error.code === "NOT_FOUND") return null;
                throw error;
              }
            }),
          );
          return items.filter((item): item is Challenge => item !== null);
        });
        selections.set(key, resource);
      }
      return resource;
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
      selections.forEach((resource) => {
        resource.invalidate();
      });
    },
  };
}
