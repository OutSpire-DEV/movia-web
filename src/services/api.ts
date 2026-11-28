import type { ApiClient } from "../types/api";
import { createApiClient } from "./apiClient";
import { createMockApi } from "./mock";

export { createApiClient } from "./apiClient";

export const backendApiBaseUrl =
  import.meta.env.VITE_API_BASE_URL?.trim() || "https://movia-api-90jb.onrender.com/api/v1";

// Constructing the client does not send requests or create a guest account.
export const backendApi = createApiClient({ baseUrl: backendApiBaseUrl });

// Keep mock and backend IDs separate until auth and media integration are configured.
export const api: ApiClient = createMockApi();
