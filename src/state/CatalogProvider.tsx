import { createContext, type ReactNode, useContext, useMemo } from "react";

import { createCatalogResources } from "../services/catalogResources";
import type { ApiClient } from "../types/api";

const CatalogContext = createContext<{
  client: ApiClient;
  resources: ReturnType<typeof createCatalogResources>;
} | null>(null);

export function CatalogProvider({ children, client }: { children: ReactNode; client: ApiClient }) {
  const value = useMemo(() => ({ client, resources: createCatalogResources(client) }), [client]);
  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>;
}

export function useCatalogContext() {
  const context = useContext(CatalogContext);
  if (!context) throw new Error("CatalogProvider is required for API queries");
  return context;
}
