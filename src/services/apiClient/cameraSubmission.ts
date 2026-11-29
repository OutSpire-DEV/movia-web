import type { RequestOptions } from "../../types/api";
import type {
  CameraSubmissionCheckpoint,
  CameraSubmissionInput,
  CameraSubmissionProgress,
} from "../../types/media";
import { ApiError } from "../error";
import type { createEndpointsApi } from "./endpoints";
import type { createUploadsApi } from "./uploads";

type Client = ReturnType<typeof createUploadsApi> &
  Pick<ReturnType<typeof createEndpointsApi>, "createComposite" | "getComposite" | "createPost">;

type Options = RequestOptions & {
  checkpoint: CameraSubmissionCheckpoint;
  onCheckpoint?: (checkpoint: CameraSubmissionCheckpoint) => void | Promise<void>;
  onProgress?: (progress: CameraSubmissionProgress) => void;
};

function waitForPoll(signal?: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const aborted = () => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", aborted);
      reject(new ApiError("ABORTED", "요청이 취소됐어요."));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", aborted);
      resolve();
    }, 2000);
    signal?.addEventListener("abort", aborted, { once: true });
    if (signal?.aborted) aborted();
  });
}

export function createCameraSubmissionApi(client: Client) {
  const active = new Set<string>();
  const submit = async (input: CameraSubmissionInput, options: Options) => {
    const { checkpoint, signal, onProgress } = options;
    const check = () => {
      if (signal?.aborted) throw new ApiError("ABORTED", "요청이 취소됐어요.");
    };
    check();
    const contentType = input.video.type.split(";", 1)[0].trim().toLowerCase();
    if (
      !input.frameId.trim() ||
      !input.video.size ||
      !input.title.trim() ||
      !["video/webm", "video/mp4", "video/quicktime"].includes(contentType) ||
      !["overlay", "solo"].includes(input.mode) ||
      !/^[A-Za-z0-9_\-:.]{8,128}$/.test(input.idempotencyKey)
    )
      throw new ApiError("VALIDATION", "촬영 원본과 게시 정보를 확인해 주세요.");
    const visibility = input.visibility ?? "PRIVATE";
    const requestKey = JSON.stringify([
      input.idempotencyKey,
      input.frameId,
      input.mode,
      input.title,
      visibility,
      input.durationMs,
      input.video.type,
      input.video.size,
      input.composite,
    ]);
    if (checkpoint.requestKey && checkpoint.requestKey !== requestKey)
      throw new ApiError("CONFLICT", "변경한 촬영에는 새 게시 요청을 사용해 주세요.");
    checkpoint.requestKey = requestKey;
    const save = async () => {
      await options.onCheckpoint?.({ ...checkpoint });
      check();
    };
    if (!checkpoint.uploadKey) {
      onProgress?.({ stage: "uploading" });
      const upload = await client.presignUpload(
        {
          kind: input.mode === "overlay" ? "CAMERA_RAW" : "POST_VIDEO",
          contentType,
          size: input.video.size,
        },
        { signal },
      );
      check();
      await client.putUpload(upload.url, input.video, { signal, headers: upload.headers });
      check();
      const completed = await client.completeUpload(upload.uploadId, { signal });
      check();
      checkpoint.uploadKey = completed.key;
      await save();
    }
    if (input.mode === "solo") {
      checkpoint.videoKey = checkpoint.uploadKey;
    } else if (!checkpoint.videoKey) {
      if (!checkpoint.compositeId) {
        const job = await client.createComposite(
          {
            ...input.composite,
            frameId: input.frameId,
            camKey: checkpoint.uploadKey,
          },
          { signal },
        );
        check();
        checkpoint.compositeId = job.id;
        await save();
      }
      for (;;) {
        check();
        const job = await client.getComposite(checkpoint.compositeId, { signal });
        check();
        onProgress?.({ stage: "compositing", progress: job.progress });
        if (job.status === "FAILED") {
          checkpoint.compositeId = undefined;
          await save();
          throw new ApiError(
            "NETWORK",
            job.error || "서버 합성에 실패했어요. 원본은 보관되어 있어요.",
          );
        }
        if (job.status === "DONE") {
          if (!job.videoKey) throw new ApiError("NETWORK", "완성 영상 정보를 확인하지 못했어요.");
          checkpoint.videoKey = job.videoKey;
          break;
        }
        await waitForPoll(signal);
      }
    }
    await save();
    onProgress?.({ stage: "publishing" });
    const post = await client.createPost(
      {
        frameId: input.frameId,
        title: input.title.trim(),
        videoKey: checkpoint.videoKey,
        visibility,
        durationMs: input.durationMs,
      },
      input.idempotencyKey,
      { signal },
    );
    check();
    return post;
  };
  return {
    submitCameraVideo: async (input: CameraSubmissionInput, options: Options) => {
      if (active.has(input.idempotencyKey))
        throw new ApiError("CONFLICT", "같은 촬영 영상을 이미 제출하고 있어요.");
      active.add(input.idempotencyKey);
      try {
        return await submit(input, options);
      } finally {
        active.delete(input.idempotencyKey);
      }
    },
  };
}
