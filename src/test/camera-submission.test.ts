import { describe, expect, it, vi } from "vitest";

import { createApiClient } from "../services/apiClient";
import type { CameraSubmissionCheckpoint, CameraSubmissionInput } from "../types/media";
import { deferred } from "./media";

const baseUrl = "https://api.movia.test/api/v1";
const raw = new Blob(["original camera bytes"], { type: "video/webm;codecs=vp8,opus" });
const input: CameraSubmissionInput = {
  frameId: "server-frame-1",
  mode: "overlay",
  video: raw,
  title: "My camera video",
  visibility: "PRIVATE",
  durationMs: 4000,
  idempotencyKey: "draft:camera-1",
  composite: { frameOffsetMs: 200, placement: { x: 0.72, y: 0.9 } },
};

function server() {
  let mode = "DONE";
  let failPost = false;
  let missingKey = false;
  const fetcher = vi.fn<typeof fetch>().mockImplementation(async (url, init) => {
    const path = new URL(String(url)).pathname;
    if (new URL(String(url)).host === "storage.movia.test") return new Response(null);
    if (path.endsWith("/uploads/presign")) {
      const body = JSON.parse(String(init?.body));
      const key = `${body.kind === "CAMERA_RAW" ? "camera-raw" : "post-video"}/user-1/raw.webm`;
      return Response.json({
        data: {
          uploadId: "upload-1",
          key,
          method: "PUT",
          url: "https://storage.movia.test/raw?signature=abc",
          headers: { "Content-Type": body.contentType },
          expiresIn: 900,
        },
      });
    }
    if (path.endsWith("/uploads/upload-1/complete")) {
      const presign = fetcher.mock.calls.find(([request]) =>
        String(request).endsWith("uploads/presign"),
      );
      const kind = JSON.parse(String(presign?.[1]?.body)).kind;
      return Response.json({
        data: {
          uploadId: "upload-1",
          key: `${kind === "CAMERA_RAW" ? "camera-raw" : "post-video"}/user-1/raw.webm`,
          status: "COMPLETED",
        },
      });
    }
    if (path.endsWith("/composites"))
      return Response.json(
        { data: { id: "composite-1", status: "QUEUED", progress: 0 } },
        { status: 202 },
      );
    if (path.endsWith("/composites/composite-1"))
      return Response.json({
        data: {
          id: "composite-1",
          status: mode,
          progress: mode === "DONE" ? 100 : 50,
          videoKey: mode === "DONE" && !missingKey ? "post-video/user-1/composite-1.mp4" : null,
          url: "https://storage.movia.test/preview?signature=def",
          error: mode === "FAILED" ? "Worker failed" : null,
        },
      });
    if (path.endsWith("/posts")) {
      if (failPost) throw new TypeError("Connection lost after processing");
      return Response.json(
        { data: { id: "post-1", ...JSON.parse(String(init?.body)) } },
        { status: 201 },
      );
    }
    throw new Error(`Unexpected request: ${path}`);
  });
  return {
    fetcher,
    client: createApiClient({ baseUrl, fetch: fetcher, getAccessToken: () => "access-token" }),
    setStatus: (status: string) => {
      mode = status;
    },
    failPost: (value: boolean) => {
      failPost = value;
    },
    omitVideoKey: () => {
      missingKey = true;
    },
    calls: (suffix: string) =>
      fetcher.mock.calls.filter(([url]) => new URL(String(url)).pathname.endsWith(suffix)),
  };
}

describe("카메라 원본 서버 제출", () => {
  it("OVERLAY 원본을 업로드하고 서버 결과 키만 게시한다", async () => {
    const api = server();
    const checkpoint: CameraSubmissionCheckpoint = {};
    const save = vi.fn();
    const progress = vi.fn();
    const post = await api.client.submitCameraVideo(input, {
      checkpoint,
      onCheckpoint: save,
      onProgress: progress,
    });
    expect(post.id).toBe("post-1");
    expect(JSON.parse(String(api.calls("/uploads/presign")[0][1]?.body))).toEqual({
      kind: "CAMERA_RAW",
      contentType: "video/webm",
      size: raw.size,
    });
    const storage = api.fetcher.mock.calls.find(([url]) =>
      String(url).startsWith("https://storage.movia.test"),
    );
    expect(storage?.[1]?.body).toBe(raw);
    expect(new Headers(storage?.[1]?.headers).has("Authorization")).toBe(false);
    expect(JSON.parse(String(api.calls("/composites")[0][1]?.body))).toEqual({
      ...input.composite,
      frameId: input.frameId,
      camKey: "camera-raw/user-1/raw.webm",
    });
    const [, init] = api.calls("/posts")[0];
    expect(JSON.parse(String(init?.body))).toEqual({
      frameId: input.frameId,
      title: input.title,
      videoKey: "post-video/user-1/composite-1.mp4",
      visibility: "PRIVATE",
      durationMs: 4000,
    });
    expect(new Headers(init?.headers).get("Idempotency-Key")).toBe(input.idempotencyKey);
    expect(checkpoint).toMatchObject({
      uploadKey: "camera-raw/user-1/raw.webm",
      compositeId: "composite-1",
      videoKey: "post-video/user-1/composite-1.mp4",
    });
    expect(save).toHaveBeenCalled();
    expect(progress.mock.calls.map(([value]) => value.stage)).toEqual([
      "uploading",
      "compositing",
      "publishing",
    ]);
  });

  it("SOLO는 원본을 그대로 게시하며 공개 범위를 생략하면 비공개로 보관한다", async () => {
    const api = server();
    await api.client.submitCameraVideo(
      { ...input, mode: "solo", composite: undefined, visibility: undefined },
      { checkpoint: {} },
    );
    expect(JSON.parse(String(api.calls("/uploads/presign")[0][1]?.body)).kind).toBe("POST_VIDEO");
    const storage = api.fetcher.mock.calls.find(([url]) =>
      String(url).startsWith("https://storage.movia.test"),
    );
    expect(storage?.[1]?.body).toBe(raw);
    expect(api.calls("/composites")).toHaveLength(0);
    expect(JSON.parse(String(api.calls("/posts")[0][1]?.body))).toMatchObject({
      videoKey: "post-video/user-1/raw.webm",
      visibility: "PRIVATE",
    });
  });

  it("게시 응답을 받지 못해 재시도해도 원본과 합성을 다시 올리지 않는다", async () => {
    const api = server();
    const checkpoint: CameraSubmissionCheckpoint = {};
    api.failPost(true);
    await expect(api.client.submitCameraVideo(input, { checkpoint })).rejects.toMatchObject({
      code: "NETWORK",
    });
    api.failPost(false);
    await api.client.submitCameraVideo(input, { checkpoint });
    expect(api.calls("/uploads/presign")).toHaveLength(1);
    expect(api.calls("/composites")).toHaveLength(1);
    expect(api.calls("/posts")).toHaveLength(2);
    expect(
      api
        .calls("/posts")
        .map(([, init]) => [
          new Headers(init?.headers).get("Idempotency-Key"),
          JSON.parse(String(init?.body)).videoKey,
        ]),
    ).toEqual(Array(2).fill([input.idempotencyKey, "post-video/user-1/composite-1.mp4"]));
  });

  it("대기를 취소하면 게시하지 않으며 재개 시 기존 서버 합성을 조회한다", async () => {
    const api = server();
    api.setStatus("RUNNING");
    const checkpoint: CameraSubmissionCheckpoint = {};
    const controller = new AbortController();
    await expect(
      api.client.submitCameraVideo(input, {
        checkpoint,
        signal: controller.signal,
        onProgress: (progress) => {
          if (progress.stage === "compositing") controller.abort();
        },
      }),
    ).rejects.toMatchObject({ code: "ABORTED" });
    expect(api.calls("/posts")).toHaveLength(0);
    expect(checkpoint.compositeId).toBe("composite-1");
    api.setStatus("DONE");
    await api.client.submitCameraVideo(input, { checkpoint });
    expect(api.calls("/uploads/presign")).toHaveLength(1);
    expect(api.calls("/composites")).toHaveLength(1);
    expect(api.calls("/posts")).toHaveLength(1);
  });

  it("서버 합성 실패 후에는 원본 업로드를 재사용해 명시적으로 재시도한다", async () => {
    const api = server();
    const checkpoint: CameraSubmissionCheckpoint = {};
    api.setStatus("FAILED");
    await expect(api.client.submitCameraVideo(input, { checkpoint })).rejects.toMatchObject({
      message: "Worker failed",
    });
    expect(api.calls("/posts")).toHaveLength(0);
    expect(checkpoint.compositeId).toBeUndefined();
    api.setStatus("DONE");
    await api.client.submitCameraVideo(input, { checkpoint });
    expect(api.calls("/uploads/presign")).toHaveLength(1);
    expect(api.calls("/composites")).toHaveLength(2);
  });

  it("DONE 응답에 videoKey가 없으면 미리보기 URL을 게시 키로 쓰지 않는다", async () => {
    const api = server();
    api.omitVideoKey();
    await expect(api.client.submitCameraVideo(input, { checkpoint: {} })).rejects.toMatchObject({
      code: "NETWORK",
    });
    expect(api.calls("/posts")).toHaveLength(0);
  });

  it("같은 제출의 중복 클릭과 다른 모드로 바꾼 체크포인트 재사용을 막는다", async () => {
    const response = deferred<Response>();
    const fetcher = vi.fn<typeof fetch>().mockReturnValue(response.promise);
    const client = createApiClient({ baseUrl, fetch: fetcher, getAccessToken: () => "session" });
    const checkpoint: CameraSubmissionCheckpoint = {};
    const controller = new AbortController();
    const first = client.submitCameraVideo(input, { checkpoint, signal: controller.signal });
    await expect(client.submitCameraVideo(input, { checkpoint })).rejects.toMatchObject({
      code: "CONFLICT",
    });
    controller.abort();
    response.resolve(Response.json({ data: {} }));
    await expect(first).rejects.toMatchObject({ code: "ABORTED" });
    await expect(
      client.submitCameraVideo({ ...input, mode: "solo" }, { checkpoint }),
    ).rejects.toMatchObject({ code: "CONFLICT" });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
});
