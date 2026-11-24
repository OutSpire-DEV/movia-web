import type { RequestOptions } from "../../types/api";
import type { Frame, FrameQuery } from "../../types/frame";
import { cursorQuery, type HttpClient } from "../http";

export function createFramesApi(http: HttpClient) {
  return {
    listFrames: async (query: FrameQuery = {}, options?: RequestOptions) =>
      http.page<Frame>("frames", {
        ...options,
        query: { ...cursorQuery(query), creator: query.creator, tag: query.tag },
      }),
    getFrame: async (id: string, options?: RequestOptions) =>
      http.request<Frame>(`frames/${encodeURIComponent(id)}`, options),
  };
}
