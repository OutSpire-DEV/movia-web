import { useMemo } from "react";

import { useCatalogContext } from "../state/CatalogProvider";
import { useResource } from "./useApiResource";

export function useChallenges() {
  const { resources } = useCatalogContext();
  const result = useResource(resources.challenges);
  return { ...result, items: result.data ?? [] };
}

export function useChallenge(id: string) {
  return useResource(useCatalogContext().resources.challenge(id));
}

export function useFrames() {
  const result = useResource(useCatalogContext().resources.frames);
  return { ...result, frames: result.data ?? [] };
}

export function useSubmissions() {
  return useResource(useCatalogContext().resources.submissions);
}

export function useCatalogActions() {
  const { client, resources } = useCatalogContext();
  return { client, invalidateSubmissions: resources.submissions.invalidate };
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
