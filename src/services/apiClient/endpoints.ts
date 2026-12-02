import type { FeedbackInput, RequestOptions } from "../../types/api";
import type {
  CreateFrameInput,
  CreatePostInput,
  Creator,
  CreatorDetail,
  Frame,
  FrameQuery,
  FrameSave,
  HomeFeed,
  HotPost,
  Post,
  PostDownload,
  SavedFrame,
  SearchResult,
  SearchType,
  StudioFrame,
  TrendingFrame,
  TrendQuery,
  UpdateFrameInput,
} from "../../types/catalog";
import type { CursorQuery } from "../../types/http";
import type {
  Composite,
  CreateCompositeInput,
  CreatedComposite,
  CreatedEdit,
  CreatedRender,
  CreateEditInput,
  Edit,
  EditSummary,
  Render,
  UpdateEditInput,
} from "../../types/media";
import type {
  AuthSession,
  GoogleLoginInput,
  MyProfile,
  Notification,
  UpdateMyProfileInput,
} from "../../types/user";
import { ApiError } from "../error";
import { cursorQuery, type HttpClient } from "../http";

export function createEndpointsApi(http: HttpClient) {
  return {
    loginGoogle: async (input: string | GoogleLoginInput, options?: RequestOptions) =>
      http.request<AuthSession>("auth/google", {
        ...options,
        method: "POST",
        body: typeof input === "string" ? { idToken: input } : input,
        credentialsInBody: true,
      }),
    loginGuest: async (nickname?: string, options?: RequestOptions) =>
      http.request<AuthSession>("auth/guest", {
        ...options,
        method: "POST",
        body: nickname === undefined ? {} : { nickname },
      }),

    getMe: async (options?: RequestOptions) =>
      http.request<MyProfile>("me", { ...options, authenticated: true }),
    updateMe: async (input: UpdateMyProfileInput, options?: RequestOptions) =>
      http.request<MyProfile>("me", {
        ...options,
        method: "PATCH",
        authenticated: true,
        body: {
          nickname: input.nickname,
          bio: input.bio,
          country: input.country,
          avatarKey: input.avatarKey,
        },
      }),
    deleteMe: async (options?: RequestOptions) =>
      http.request<{ deleted: true }>("me", { ...options, method: "DELETE", authenticated: true }),
    followUser: async (userId: string, options?: RequestOptions) =>
      http.request<{ following: boolean }>(`users/${encodeURIComponent(userId)}/follow`, {
        ...options,
        method: "POST",
        authenticated: true,
      }),
    unfollowUser: async (userId: string, options?: RequestOptions) =>
      http.request<{ following: boolean }>(`users/${encodeURIComponent(userId)}/follow`, {
        ...options,
        method: "DELETE",
        authenticated: true,
      }),

    listNotifications: async (query: CursorQuery = {}, options?: RequestOptions) =>
      http.page<Notification>("notifications", {
        ...options,
        query: cursorQuery(query),
        authenticated: true,
      }),
    getUnreadNotificationCount: async (options?: RequestOptions) =>
      http.request<{ count: number }>("notifications/unread-count", {
        ...options,
        authenticated: true,
      }),
    readAllNotifications: async (options?: RequestOptions) =>
      http.request<{ updated: number }>("notifications/read-all", {
        ...options,
        method: "POST",
        authenticated: true,
      }),

    listCreators: async (query: CursorQuery = {}, options?: RequestOptions) =>
      http.page<Creator>("creators", { ...options, query: cursorQuery(query) }),
    getCreator: async (handle: string, options?: RequestOptions) =>
      http.request<CreatorDetail>(`creators/${encodeURIComponent(handle)}`, options),

    listFrames: async (query: FrameQuery = {}, options?: RequestOptions) => {
      if (
        (query.maxDifficulty !== undefined &&
          (!Number.isInteger(query.maxDifficulty) ||
            query.maxDifficulty < 1 ||
            query.maxDifficulty > 3)) ||
        (query.maxDurationMs !== undefined &&
          (!Number.isInteger(query.maxDurationMs) || query.maxDurationMs < 1000))
      )
        throw new ApiError("VALIDATION", "프레임 검색 조건을 확인해 주세요.");
      return http.page<Frame>("frames", {
        ...options,
        query: {
          ...cursorQuery(query),
          creator: query.creator,
          tag: query.tag,
          maxDifficulty: query.maxDifficulty,
          maxDurationMs: query.maxDurationMs,
        },
      });
    },
    getFrame: async (id: string, options?: RequestOptions) =>
      http.request<Frame>(`frames/${encodeURIComponent(id)}`, options),
    saveFrame: async (id: string, options?: RequestOptions) =>
      http.request<FrameSave>(`frames/${encodeURIComponent(id)}/save`, {
        ...options,
        method: "POST",
        authenticated: true,
      }),
    unsaveFrame: async (id: string, options?: RequestOptions) =>
      http.request<FrameSave>(`frames/${encodeURIComponent(id)}/save`, {
        ...options,
        method: "DELETE",
        authenticated: true,
      }),
    listSavedFrames: async (query: CursorQuery = {}, options?: RequestOptions) =>
      http.page<SavedFrame>("me/frame-saves", {
        ...options,
        query: cursorQuery(query),
        authenticated: true,
      }),
    listStudioFrames: async (options?: RequestOptions) =>
      http.request<StudioFrame[]>("frames/studio", { ...options, authenticated: true }),
    createFrame: async (input: CreateFrameInput, options?: RequestOptions) =>
      http.request<Frame>("frames", {
        ...options,
        method: "POST",
        body: input,
        authenticated: true,
      }),
    updateFrame: async (id: string, input: UpdateFrameInput, options?: RequestOptions) =>
      http.request<Frame>(`frames/${encodeURIComponent(id)}`, {
        ...options,
        method: "PATCH",
        body: input,
        authenticated: true,
      }),
    publishFrame: async (id: string, options?: RequestOptions) =>
      http.request<Frame>(`frames/${encodeURIComponent(id)}/publish`, {
        ...options,
        method: "POST",
        authenticated: true,
      }),

    sendFeedback: async (input: FeedbackInput, options?: RequestOptions) =>
      http.request<{ saved: boolean }>("feedback", {
        ...options,
        method: "POST",
        body: input,
        authenticated: true,
      }),
    getPost: async (id: string, options?: RequestOptions) =>
      http.request<Post>(`posts/${encodeURIComponent(id)}`, options),
    getPostDownload: async (id: string, options?: RequestOptions) =>
      http.request<PostDownload>(`posts/${encodeURIComponent(id)}/download`, {
        ...options,
        authenticated: true,
      }),
    listMyPosts: async (query: CursorQuery = {}, options?: RequestOptions) =>
      http.page<Post>("me/posts", {
        ...options,
        query: cursorQuery(query),
        authenticated: true,
      }),
    listSavedPosts: async (query: CursorQuery = {}, options?: RequestOptions) =>
      http.page<Post>("me/saves", {
        ...options,
        query: cursorQuery(query),
        authenticated: true,
      }),
    createPost: async (
      input: CreatePostInput,
      idempotencyKey: string,
      options?: RequestOptions,
    ) => {
      if (!/^[A-Za-z0-9_\-:.]{8,128}$/.test(idempotencyKey))
        throw new ApiError("VALIDATION", "게시 요청 식별자를 확인해 주세요.");
      return http.request<Post>("posts", {
        ...options,
        method: "POST",
        authenticated: true,
        body: input,
        idempotencyKey,
      });
    },

    getHome: async (options?: RequestOptions) => http.request<HomeFeed>("feeds/home", options),
    listRecommended: async (query: CursorQuery = {}, options?: RequestOptions) =>
      http.page<Post>("feeds/recommended", { ...options, query: cursorQuery(query) }),
    listFollowing: async (query: CursorQuery = {}, options?: RequestOptions) =>
      http.page<Post>("feeds/following", {
        ...options,
        query: cursorQuery(query),
        authenticated: true,
      }),
    listHot: async (query: TrendQuery = {}, options?: RequestOptions) =>
      http.page<HotPost>("feeds/hot", {
        ...options,
        query: { ...cursorQuery(query), period: query.period },
      }),
    listTrendingFrames: async (query: TrendQuery = {}, options?: RequestOptions) =>
      http.page<TrendingFrame>("feeds/trending-frames", {
        ...options,
        query: { ...cursorQuery(query), period: query.period },
      }),

    search: async (q: string, type: SearchType = "all", options?: RequestOptions) =>
      http.request<SearchResult>("search", { ...options, query: { q, type } }),

    createEdit: async (input: CreateEditInput, options?: RequestOptions) =>
      http.request<CreatedEdit>("edits", {
        ...options,
        method: "POST",
        body: input,
        authenticated: true,
      }),
    listEdits: async (options?: RequestOptions) =>
      http.request<EditSummary[]>("edits", { ...options, authenticated: true }),
    getEdit: async (id: string, options?: RequestOptions) =>
      http.request<Edit>(`edits/${encodeURIComponent(id)}`, { ...options, authenticated: true }),
    updateEdit: async (id: string, input: UpdateEditInput, options?: RequestOptions) =>
      http.request<{ id: string; version: number }>(`edits/${encodeURIComponent(id)}`, {
        ...options,
        method: "PUT",
        body: input,
        authenticated: true,
      }),
    deleteEdit: async (id: string, options?: RequestOptions) =>
      http.request<{ id: string; deleted: true }>(`edits/${encodeURIComponent(id)}`, {
        ...options,
        method: "DELETE",
        authenticated: true,
      }),
    createRender: async (editId: string, options?: RequestOptions) =>
      http.request<CreatedRender>(`edits/${encodeURIComponent(editId)}/renders`, {
        ...options,
        method: "POST",
        authenticated: true,
      }),
    getRender: async (id: string, options?: RequestOptions) =>
      http.request<Render>(`renders/${encodeURIComponent(id)}`, {
        ...options,
        authenticated: true,
      }),

    createComposite: async (input: CreateCompositeInput, options?: RequestOptions) =>
      http.request<CreatedComposite>("composites", {
        ...options,
        method: "POST",
        authenticated: true,
        body: input,
      }),
    getComposite: async (id: string, options?: RequestOptions) =>
      http.request<Composite>(`composites/${encodeURIComponent(id)}`, {
        ...options,
        authenticated: true,
      }),
  };
}
