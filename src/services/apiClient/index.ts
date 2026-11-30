import type { RequestOptions } from "../../types/api";
import {
  maxProfilePhotoBytes,
  profilePhotoTypes,
  type UpdateMyProfileInput,
} from "../../types/user";
import { ApiError } from "../error";
import { createHttpClient, type HttpClientOptions } from "../http";
import { createCameraSubmissionApi } from "./cameraSubmission";
import { createCommunityApi } from "./community";
import { createEndpointsApi } from "./endpoints";
import { createUploadsApi } from "./uploads";

/** Server resources retain their own IDs and stacked-alpha media format. */
export function createApiClient(options: HttpClientOptions) {
  const http = createHttpClient(options);
  const client = {
    ...createEndpointsApi(http),
    ...createCommunityApi(http),
    ...createUploadsApi(http, options.fetch ?? globalThis.fetch),
  };
  return {
    ...client,
    ...createCameraSubmissionApi(client),
    updateMyProfile: async (
      input: UpdateMyProfileInput,
      avatar?: Blob,
      request?: RequestOptions,
    ) => {
      if (!avatar) return client.updateMe(input, request);
      if (
        !avatar.size ||
        avatar.size > maxProfilePhotoBytes ||
        !profilePhotoTypes.includes(avatar.type)
      )
        throw new ApiError(
          "VALIDATION",
          "프로필 사진은 5MB 이하의 JPEG·PNG·WebP 파일을 선택해 주세요.",
        );
      const upload = await client.presignUpload(
        { kind: "AVATAR", contentType: avatar.type, size: avatar.size },
        request,
      );
      await client.putUpload(upload.url, avatar, { ...request, headers: upload.headers });
      const completed = await client.completeUpload(upload.uploadId, request);
      return client.updateMe({ ...input, avatarKey: completed.key }, request);
    },
  };
}

export type BackendClient = ReturnType<typeof createApiClient>;
