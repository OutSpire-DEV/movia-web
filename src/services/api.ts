import type { ApiClient } from "../types/api";
import { createMockApi } from "./mock";

export { createApiClient } from "./apiClient";

// Keep mock and backend IDs separate until endpoint/auth and media integration are configured.
export const api: ApiClient = createMockApi();
