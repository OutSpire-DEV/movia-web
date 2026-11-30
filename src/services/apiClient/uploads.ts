import type { RequestOptions } from "../../types/api";
import type {
  AbortedUpload,
  CompletedUpload,
  MultipartUpload,
  MultipartUploadInput,
  PresignedUpload,
  PresignUploadInput,
  UploadKind,
  UploadPart,
  UploadPartUrls,
} from "../../types/media";
import { ApiError } from "../error";
import type { HttpClient } from "../http";

export function createUploadsApi(http: HttpClient, fetcher: typeof fetch) {
  const transport = {
    presignUpload: async (input: PresignUploadInput, options?: RequestOptions) =>
      http.request<PresignedUpload>("uploads/presign", {
        ...options,
        method: "POST",
        body: input,
        authenticated: true,
      }),
    completeUpload: async (id: string, options?: RequestOptions) =>
      http.request<CompletedUpload>(`uploads/${encodeURIComponent(id)}/complete`, {
        ...options,
        method: "POST",
        authenticated: true,
      }),
    createMultipartUpload: async (input: MultipartUploadInput, options?: RequestOptions) =>
      http.request<MultipartUpload>("uploads/multipart", {
        ...options,
        method: "POST",
        body: input,
        authenticated: true,
      }),
    getUploadPartUrls: async (id: string, partNumbers: number[], options?: RequestOptions) =>
      http.request<UploadPartUrls>(`uploads/multipart/${encodeURIComponent(id)}/part-urls`, {
        ...options,
        method: "POST",
        body: { partNumbers },
        authenticated: true,
      }),
    completeMultipartUpload: async (id: string, parts: UploadPart[], options?: RequestOptions) =>
      http.request<CompletedUpload>(`uploads/multipart/${encodeURIComponent(id)}/complete`, {
        ...options,
        method: "POST",
        body: { parts },
        authenticated: true,
      }),
    abortMultipartUpload: async (id: string, options?: RequestOptions) =>
      http.request<AbortedUpload>(`uploads/multipart/${encodeURIComponent(id)}`, {
        ...options,
        method: "DELETE",
        authenticated: true,
      }),
    /** Storage PUT uses the signed URL directly, without the API Bearer token or JSON envelope. */
    putUpload: async (
      url: string,
      data: Blob,
      options: RequestOptions & { headers?: Record<string, string> } = {},
    ): Promise<{ etag: string | null }> => {
      const aborted = () => new ApiError("ABORTED", "요청이 취소됐어요.");
      if (options.signal?.aborted) throw aborted();
      try {
        const target = new URL(url);
        if (target.protocol !== "https:" || target.username || target.password || target.hash)
          throw new Error("Invalid upload URL");
      } catch {
        throw new ApiError("VALIDATION", "HTTPS 업로드 주소를 확인해 주세요.");
      }
      const headers = new Headers(options.headers);
      headers.delete("Authorization");
      try {
        const response = await fetcher(url, {
          method: "PUT",
          headers,
          body: data,
          signal: options.signal,
          credentials: "omit",
          redirect: "error",
        });
        if (options.signal?.aborted) throw aborted();
        if (!response.ok || response.redirected)
          throw new ApiError("NETWORK", "파일을 업로드하지 못했어요.", { status: response.status });
        return { etag: response.headers.get("ETag") };
      } catch (error) {
        if (
          options.signal?.aborted ||
          (error instanceof DOMException && error.name === "AbortError")
        )
          throw aborted();
        if (error instanceof ApiError) throw error;
        throw new ApiError("NETWORK", "파일을 업로드하지 못했어요.");
      }
    },
  };

  async function uploadFile(kind: UploadKind, file: Blob, options: RequestOptions = {}) {
    const contentType = file.type.split(";", 1)[0].trim().toLowerCase();
    const input = { kind, contentType, size: file.size };
    const upload = await transport.presignUpload(input, options).catch((error: unknown) => {
      if (error instanceof ApiError && error.details?.serverCode === "USE_MULTIPART") return null;
      throw error;
    });
    if (upload) {
      const sent = await transport
        .putUpload(upload.url, file, { ...options, headers: upload.headers })
        .then(() => true)
        .catch((error: unknown) => {
          if (error instanceof ApiError && error.code === "NETWORK") return false;
          throw error;
        });
      if (sent) return transport.completeUpload(upload.uploadId, options);
    }
    const multi = await transport.createMultipartUpload(input, options);
    const parts: UploadPart[] = [];
    try {
      for (let first = 1; first <= multi.partCount; first += 3) {
        const numbers = Array.from(
          { length: Math.min(3, multi.partCount - first + 1) },
          (_, i) => first + i,
        );
        const { urls } = await transport.getUploadPartUrls(multi.uploadId, numbers, options);
        const results = await Promise.allSettled(
          urls.map(async ({ partNumber, url }) => {
            const offset = (partNumber - 1) * multi.partSize;
            const bytes = file.slice(offset, offset + multi.partSize);
            const put = () => transport.putUpload(url, bytes, options);
            const { etag } = await put().catch((error: unknown) => {
              if (error instanceof ApiError && error.code === "NETWORK") return put();
              throw error;
            });
            if (!etag) throw new ApiError("NETWORK", "업로드 ETag를 확인할 수 없어요.");
            return { partNumber, etag };
          }),
        );
        for (const result of results) {
          if (result.status === "rejected") throw result.reason;
          parts.push(result.value);
        }
      }
      return await transport.completeMultipartUpload(multi.uploadId, parts, options);
    } catch (error) {
      await transport.abortMultipartUpload(multi.uploadId).catch(() => {});
      throw error;
    }
  }
  return { ...transport, uploadFile };
}
