import { createHttpClient, type HttpClientOptions } from "../http";
import { createCameraSubmissionApi } from "./cameraSubmission";
import { createEndpointsApi } from "./endpoints";
import { createUploadsApi } from "./uploads";

/** Server resources retain their own IDs and stacked-alpha media format. */
export function createApiClient(options: HttpClientOptions) {
  const http = createHttpClient(options);
  const client = {
    ...createEndpointsApi(http),
    ...createUploadsApi(http, options.fetch ?? globalThis.fetch),
  };
  return { ...client, ...createCameraSubmissionApi(client) };
}
