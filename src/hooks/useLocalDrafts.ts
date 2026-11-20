import { useEffect } from "react";

import { listDrafts, subscribeToDraftChanges } from "../storage/drafts";
import { useApiResource } from "./useApiResource";

export function useLocalDrafts() {
  const drafts = useApiResource(listDrafts);
  useEffect(() => subscribeToDraftChanges(drafts.reload), [drafts.reload]);
  return drafts;
}
