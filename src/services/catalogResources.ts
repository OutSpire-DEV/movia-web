import type { Challenge } from "../types";
import type { ApiClient } from "../types/api";
import { type ApiResource, createApiResource, type ResourceSnapshot } from "./resource";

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
    challenges: createApiResource((signal) => client.listChallenges({ signal })),
    challenge,
    challengesByIds(ids: readonly string[]) {
      return selectChallenges(ids.map(challenge));
    },
    frames: createApiResource((signal) => client.listFrames({ signal })),
    submissions: createApiResource((signal) => client.listSubmissions({ signal })),
  };
}
