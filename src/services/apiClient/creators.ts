import type { RequestOptions } from "../../types/api";
import type { Creator, CreatorDetail } from "../../types/creator";
import type { CursorQuery } from "../../types/http";
import { cursorQuery, type HttpClient } from "../http";

export function createCreatorsApi(http: HttpClient) {
  return {
    listCreators: async (query: CursorQuery = {}, options?: RequestOptions) =>
      http.page<Creator>("creators", { ...options, query: cursorQuery(query) }),
    getCreator: async (handle: string, options?: RequestOptions) =>
      http.request<CreatorDetail>(`creators/${encodeURIComponent(handle)}`, options),
  };
}
