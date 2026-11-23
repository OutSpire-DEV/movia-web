import { useCallback } from "react";

import { useApiResource } from "../../../hooks/useApiResource";

const MAX_FRAME_VIDEO_BYTES = 100 * 1024 * 1024;

export function useFrameVideo(url: string | undefined) {
  const load = useCallback(
    async (signal: AbortSignal) => {
      if (!url) return null;
      let response: Response;
      try {
        response = await fetch(url, { signal });
      } catch (error) {
        if (signal.aborted) throw error;
        throw new Error("프레임 영상을 불러오지 못했어요. 연결을 확인하고 다시 시도해 주세요.");
      }
      if (!response.ok) throw new Error("프레임 영상을 불러오지 못했어요. 다시 시도해 주세요.");
      if (Number(response.headers.get("content-length")) > MAX_FRAME_VIDEO_BYTES)
        throw new Error("프레임 영상은 100MB 이하여야 해요.");
      const video = await response.blob();
      if (
        !video.size ||
        video.size > MAX_FRAME_VIDEO_BYTES ||
        (video.type &&
          !video.type.startsWith("video/") &&
          video.type !== "application/octet-stream")
      )
        throw new Error("프레임 영상 파일을 확인해 주세요.");
      return video;
    },
    [url],
  );
  return useApiResource(load);
}
