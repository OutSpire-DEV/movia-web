import { createApiClient } from "./apiClient";
import { backendApiBaseUrl } from "./session";

export { createApiClient } from "./apiClient";

export { backendApiBaseUrl } from "./session";

// Constructing the client does not send requests or create a guest account.
export const backendApi = createApiClient({
  baseUrl: backendApiBaseUrl,
  fetch: (...args) => fetch(...args),
});
