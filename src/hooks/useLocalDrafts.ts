import { useCallback, useEffect } from "react";

import { useCatalogContext } from "../state/CatalogProvider";
import { listDrafts, subscribeToDraftChanges } from "../storage/drafts";
import { useApiResource } from "./useApiResource";

export function useLocalDrafts() {
  const scope = useCatalogContext().client.draftScope;
  const drafts = useApiResource(useCallback(() => listDrafts(scope), [scope]));
  useEffect(() => subscribeToDraftChanges(drafts.reload), [drafts.reload]);
  return drafts;
}
