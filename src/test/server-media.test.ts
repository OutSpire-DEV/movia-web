import { expect, it, vi } from "vitest";

import { createAlphaDecoder } from "../features/capture/media/stackedAlpha";
import { createApiClient } from "../services/apiClient";
import { createServerRuntime } from "../services/serverRuntime";
import type { SubmitVideoInput } from "../types/api";

it("서버 프레임의 위쪽 RGB와 아래쪽 마스크를 같은 픽셀의 RGBA로 복원한다", () => {
  const output = document.createElement("canvas");
  const pixels = new Uint8ClampedArray([
    50, 100, 150, 255, 20, 30, 40, 255, 0, 0, 0, 255, 128, 128, 128, 255,
  ]);
  const read = { drawImage: vi.fn(), getImageData: () => ({ data: pixels }) };
  const write = { putImageData: vi.fn() };
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(function (
    this: HTMLCanvasElement,
  ) {
    return (this === output ? write : read) as unknown as CanvasRenderingContext2D;
  });
  const video = document.createElement("video");
  Object.defineProperties(video, {
    videoWidth: { value: 2 },
    videoHeight: { value: 2 },
    readyState: { value: 2 },
  });
  createAlphaDecoder(output)(video);
  expect(Array.from(pixels.slice(0, 8))).toEqual([50, 100, 150, 0, 20, 30, 40, 128]);
  expect(write.putImageData).toHaveBeenCalledWith({ data: pixels }, 0, 0, 0, 0, 2, 1);
});

it("멀티파트 분할 전송 중 실패한 조각만 재시도하고 ETag를 서버에 반환한다", async () => {
  const bytes = new Blob(["abcdef"], { type: "video/mp4" });
  const parts: string[] = [];
  let attempted = false;
  const fetcher = vi.fn<typeof fetch>(async (input, init) => {
    const url = new URL(String(input));
    if (url.host === "storage.test") {
      expect(new Headers(init?.headers).has("Authorization")).toBe(false);
      parts.push(await (init!.body as Blob).text());
      if (url.pathname === "/2" && !attempted) {
        attempted = true;
        return new Response(null, { status: 503 });
      }
      return new Response(null, { headers: { ETag: `"part${url.pathname.slice(1)}"` } });
    }
    const json = (data: unknown) => Response.json({ data });
    if (url.pathname.endsWith("presign"))
      return Response.json(
        { error: { code: "USE_MULTIPART", message: "multipart" } },
        { status: 400 },
      );
    if (url.pathname.endsWith("/multipart"))
      return json({ uploadId: "u", key: "raw", partSize: 2, partCount: 3 });
    if (url.pathname.endsWith("part-urls"))
      return json({
        urls: [1, 2, 3].map((partNumber) => ({
          partNumber,
          url: `https://storage.test/${partNumber}`,
        })),
      });
    expect(JSON.parse(String(init?.body))).toEqual({
      parts: [1, 2, 3].map((partNumber) => ({ partNumber, etag: `"part${partNumber}"` })),
    });
    return json({ uploadId: "u", key: "raw", status: "COMPLETED" });
  });
  const api = createApiClient({
    baseUrl: "http://localhost:3000/api/v1",
    getAccessToken: () => "token",
    fetch: fetcher,
  });
  await expect(api.uploadFile("FRAME_SOURCE", bytes)).resolves.toMatchObject({ key: "raw" });
  expect(parts.sort()).toEqual(["ab", "cd", "cd", "ef"]);
});

it("새로 연 세션에서도 같은 촬영의 게시 재시도에는 업로드와 합성 결과를 재사용한다", async () => {
  const path: string[] = [];
  const keys: string[] = [];
  let fail = true;
  const fetcher = vi.fn<typeof fetch>(async (u, config) => {
    const p = new URL(String(u)).pathname;
    path.push(p);
    const json = (data: unknown) => Response.json({ data });
    if (p.endsWith("/presign"))
      return json({ uploadId: "u", url: "https://storage.test/raw", headers: {} });
    if (p === "/raw") return new Response(null);
    if (p.endsWith("/complete")) return json({ key: "camera-raw/user/source" });
    if (p.endsWith("/composites")) return json({ id: "job" });
    if (p.endsWith("/job")) return json({ status: "DONE", videoKey: "post-video/user/composite" });
    expect(p).toBe("/api/v1/posts");
    keys.push(new Headers(config?.headers).get("Idempotency-Key")!);
    expect(JSON.parse(String(config?.body))).toMatchObject({
      frameId: "frame",
      videoKey: "post-video/user/composite",
      visibility: "PRIVATE",
    });
    if (fail) {
      fail = false;
      throw new Error("lost response");
    }
    return json({
      id: "post",
      title: "Dance",
      frame: { id: "frame" },
      visibility: "PRIVATE",
      videoUrl: "https://storage.test/result",
    });
  });
  const client = createApiClient({
    baseUrl: "https://api.test/api/v1",
    fetch: fetcher,
    getAccessToken: () => "token",
  });
  const input: SubmitVideoInput = {
    idempotencyKey: "draft:sample",
    challengeId: "frame",
    frameId: "frame",
    privacy: "private",
    mode: "overlay",
    title: "Dance",
    video: new Blob(["original"], { type: "video/webm" }),
  };
  await expect(createServerRuntime(client, "test-user").submitVideo(input)).rejects.toMatchObject({
    code: "NETWORK",
  });
  await expect(createServerRuntime(client, "test-user").submitVideo(input)).resolves.toMatchObject({
    id: "post",
    videoUrl: "https://storage.test/result",
  });
  expect(keys[0]).toBe(keys[1]);
  expect(path.filter((p) => p.endsWith("/presign"))).toHaveLength(1);
  expect(path.filter((p) => p.endsWith("/composites"))).toHaveLength(1);
});
