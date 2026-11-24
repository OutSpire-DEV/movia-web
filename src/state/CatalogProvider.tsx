import { createContext, type ReactNode, useCallback, useContext, useMemo, useState } from "react";

import { api } from "../services/api";
import { createCatalogResources } from "../services/catalogResources";
import type { ApiClient } from "../types/api";

const CatalogContext = createContext<{
  client: ApiClient;
  resources: ReturnType<typeof createCatalogResources>;
  revision: number;
  invalidateChallenges: () => void;
} | null>(null);

export function CatalogProvider({
  children,
  client = api,
}: {
  children: ReactNode;
  client?: ApiClient;
}) {
  const resources = useMemo(() => createCatalogResources(client), [client]);
  const [revision, setRevision] = useState(0);
  const invalidateChallenges = useCallback(() => {
    resources.invalidateChallenges();
    setRevision((value) => value + 1);
  }, [resources]);
  const value = useMemo(
    () => ({ client, resources, revision, invalidateChallenges }),
    [client, resources, revision, invalidateChallenges],
  );
  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>;
}

export function useCatalogContext() {
  const context = useContext(CatalogContext);
  if (!context) throw new Error("CatalogProvider is required for API queries");
  return context;
}
