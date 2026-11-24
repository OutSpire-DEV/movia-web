import { createHttpClient, type HttpClientOptions } from "../http";
import { createAuthApi } from "./auth";
import { createCreatorsApi } from "./creators";
import { createFeedsApi } from "./feeds";
import { createFramesApi } from "./frames";
import { createPostsApi } from "./posts";
import { createSearchApi } from "./search";
import { createUsersApi } from "./users";

/** Server resources retain their own IDs and stacked-alpha media format. */
export function createApiClient(options: HttpClientOptions) {
  const http = createHttpClient(options);
  return {
    ...createAuthApi(http),
    ...createCreatorsApi(http),
    ...createFeedsApi(http),
    ...createFramesApi(http),
    ...createPostsApi(http),
    ...createSearchApi(http),
    ...createUsersApi(http),
  };
}
