import { useCallback, useEffect, useRef } from "react";

import { api } from "../../../services/api";
import type { ApiClient, Submission, SubmitVideoInput } from "../../../types/api";

type SubmissionResult =
  | { status: "success"; submission: Submission }
  | { status: "error"; message: string }
  | { status: "cancelled" };

export function useVideoSubmission(client: Pick<ApiClient, "submitVideo"> = api) {
  const mounted = useRef(false);
  const activeRequest = useRef<AbortController | null>(null);
  const cancel = useCallback(() => {
    activeRequest.current?.abort();
    activeRequest.current = null;
  }, []);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      cancel();
    };
  }, [cancel]);

  const submit = useCallback(
    async (input: SubmitVideoInput): Promise<SubmissionResult> => {
      if (activeRequest.current || !mounted.current) return { status: "cancelled" };
      const controller = new AbortController();
      activeRequest.current = controller;
      const isCurrent = () =>
        mounted.current && !controller.signal.aborted && activeRequest.current === controller;
      try {
        const submission = await client.submitVideo(input, { signal: controller.signal });
        return isCurrent() ? { status: "success", submission } : { status: "cancelled" };
      } catch (error) {
        if (!isCurrent()) return { status: "cancelled" };
        return {
          status: "error",
          message:
            error instanceof Error
              ? error.message
              : "제출하지 못했어요. 영상을 유지했으니 다시 시도해 주세요.",
        };
      } finally {
        if (activeRequest.current === controller) activeRequest.current = null;
      }
    },
    [client],
  );

  return { submit, cancel };
}
