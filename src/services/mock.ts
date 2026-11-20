import { challenges, creators, studioFrames } from "../data/mockData";
import type { Challenge } from "../types";
import type {
  ApiClient,
  ChallengeQuery,
  CreateChallengeInput,
  RequestOptions,
  Submission,
  SubmitVideoInput,
  ViewerState,
  Wallet,
} from "../types/api";
import { ApiError } from "./error";

type MockScenario = "normal" | "slow" | "error" | "empty" | "expired" | "upload-error";
type MockOptions = { scenario?: MockScenario; latencyMs?: number };
export const VIEWER_STORAGE_KEY = "movia.viewer.v1";
export const DEFAULT_VIEWER: ViewerState = {
  followerCount: 8700,
  likedChallengeIds: [],
  savedChallengeIds: [],
  followedCreatorNames: [],
  preferences: { country: "대한민국", language: "한국어" },
};
const ACCOUNT_KEY = "movia.mock.account.v1";
const CATALOG_KEY = "movia.mock.challenges.v1";
const MAX_VIDEO_BYTES = 100 * 1024 * 1024;
const scenarios: MockScenario[] = ["normal", "slow", "error", "empty", "expired", "upload-error"];
let configuration: MockOptions = {};

type StoredChallenge = Omit<Challenge, "likeCount"> & { likeCount?: number };
type CreatedChallenge = { challenge: StoredChallenge; reward: number };
type Account = {
  submissions: Submission[];
  wallet: Wallet;
  rewardedChallengeIds: string[];
  requests: Record<string, { fingerprint: string; submissionId: string }>;
};
const initialAccount = (): Account => ({
  submissions: [],
  wallet: { balance: 12450, transactions: [] },
  rewardedChallengeIds: [],
  requests: {},
});
const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const isStrings = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === "string");

function read<T>(key: string, valid: (value: unknown) => value is T, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const value: unknown = JSON.parse(raw);
      if (valid(value)) return value;
    }
  } catch {
    /* Browser storage can be unavailable or contain an old schema. */
  }
  return copy(fallback);
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    throw new ApiError(
      "NETWORK",
      "변경 내용을 저장하지 못했어요. 저장 공간을 확인하고 다시 시도해 주세요.",
    );
  }
}

function isViewer(value: unknown): value is ViewerState {
  return (
    isObject(value) &&
    isStrings(value.likedChallengeIds) &&
    isStrings(value.savedChallengeIds) &&
    isStrings(value.followedCreatorNames) &&
    isObject(value.preferences) &&
    typeof value.preferences.country === "string" &&
    typeof value.preferences.language === "string"
  );
}

export function readViewerState(): ViewerState {
  const viewer = read(VIEWER_STORAGE_KEY, isViewer, DEFAULT_VIEWER);
  return { ...viewer, followerCount: DEFAULT_VIEWER.followerCount };
}

function isSubmission(value: unknown): value is Submission {
  return (
    isObject(value) &&
    ["id", "challengeId", "title", "createdAt"].every((key) => typeof value[key] === "string") &&
    ["public", "followers", "private"].includes(String(value.privacy)) &&
    ["pending_review", "approved", "rejected"].includes(String(value.status)) &&
    Number.isSafeInteger(value.reward) &&
    Number(value.reward) >= 0
  );
}

function isAccount(value: unknown): value is Account {
  return (
    isObject(value) &&
    Array.isArray(value.submissions) &&
    value.submissions.every(isSubmission) &&
    isObject(value.wallet) &&
    Number.isSafeInteger(value.wallet.balance) &&
    Array.isArray(value.wallet.transactions) &&
    value.wallet.transactions.every(
      (item) =>
        isObject(item) &&
        typeof item.id === "string" &&
        typeof item.title === "string" &&
        typeof item.createdAt === "string" &&
        Number.isSafeInteger(item.amount),
    ) &&
    isStrings(value.rewardedChallengeIds) &&
    isObject(value.requests) &&
    Object.values(value.requests).every(
      (item) =>
        isObject(item) &&
        typeof item.fingerprint === "string" &&
        typeof item.submissionId === "string",
    )
  );
}

function isCreated(value: unknown): value is CreatedChallenge[] {
  return (
    Array.isArray(value) &&
    value.every((item) => {
      if (!isObject(item) || !isObject(item.challenge)) return false;
      const challenge = item.challenge;
      return (
        [
          "id",
          "title",
          "artist",
          "country",
          "views",
          "image",
          "level",
          "tag",
          "genre",
          "music",
          "publishedAt",
        ].every((key) => typeof challenge[key] === "string") &&
        (challenge.likeCount === undefined ||
          (Number.isSafeInteger(challenge.likeCount) && Number(challenge.likeCount) >= 0)) &&
        Number.isSafeInteger(item.reward) &&
        Number(item.reward) >= 0
      );
    })
  );
}

const account = () => read(ACCOUNT_KEY, isAccount, initialAccount());
const created = () => read(CATALOG_KEY, isCreated, []);
const catalog = () => [
  ...new Map(
    [
      ...challenges.map((item) => ({ ...item, reward: 500 })),
      ...created().map((item) => ({
        ...item.challenge,
        demoVideoUrl: challenges.find((seed) => seed.id === item.challenge.id)?.demoVideoUrl,
        likeCount: item.challenge.likeCount ?? 0,
        reward: item.reward,
      })),
    ].map((item) => [item.id, item]),
  ).values(),
];
const makeId = () =>
  typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

export function configureMock(options: MockOptions) {
  configuration = { ...configuration, ...options };
}
export function resetMock() {
  configuration = {};
}

function optionsFromUrl(): MockOptions {
  if (typeof window === "undefined") return {};
  const params = new URLSearchParams(window.location.search);
  const candidate = params.get("mock") as MockScenario | null;
  const latency = params.get("latency");
  return {
    scenario: candidate && scenarios.includes(candidate) ? candidate : "normal",
    ...(latency !== null && /^\d+$/.test(latency)
      ? { latencyMs: Math.min(Number(latency), 30000) }
      : {}),
  };
}

function checkAbort(signal?: AbortSignal) {
  if (signal?.aborted) throw new ApiError("ABORTED", "요청이 취소됐어요.");
}

async function gate(
  options: RequestOptions | undefined,
  mode: "public" | "private" | "upload",
  overrides: MockOptions,
) {
  const current = { ...optionsFromUrl(), ...configuration, ...overrides };
  checkAbort(options?.signal);
  const latency = current.latencyMs ?? (current.scenario === "slow" ? 1500 : 0);
  if (!Number.isFinite(latency) || latency < 0)
    throw new ApiError("VALIDATION", "올바른 지연 시간을 지정해 주세요.");
  if (latency > 0) {
    await new Promise<void>((resolve, reject) => {
      const done = () => {
        options?.signal?.removeEventListener("abort", abort);
        resolve();
      };
      const timer = setTimeout(done, latency);
      const abort = () => {
        clearTimeout(timer);
        options?.signal?.removeEventListener("abort", abort);
        reject(new ApiError("ABORTED", "요청이 취소됐어요."));
      };
      options?.signal?.addEventListener("abort", abort, { once: true });
    });
  } else await Promise.resolve();
  checkAbort(options?.signal);
  if (current.scenario === "error")
    throw new ApiError("NETWORK", "데이터를 불러오지 못했어요. 다시 시도해 주세요.");
  if (current.scenario === "expired" && mode !== "public")
    throw new ApiError("UNAUTHORIZED", "로그인이 만료됐어요. 다시 로그인해 주세요.");
  if (current.scenario === "upload-error" && mode === "upload")
    throw new ApiError(
      "NETWORK",
      "영상 제출에 실패했어요. 초안을 유지한 채 다시 시도할 수 있어요.",
    );
  return current;
}

function audienceCount(value: string) {
  return Number.parseFloat(value) * (value.endsWith("M") ? 1e6 : value.endsWith("K") ? 1e3 : 1);
}

function pageOf(query: ChallengeQuery = {}, empty = false) {
  const limit = query.limit ?? 20;
  const offset = query.cursor === undefined ? 0 : Number(query.cursor);
  if (
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 100 ||
    (query.cursor !== undefined && !/^\d+$/.test(query.cursor)) ||
    !Number.isSafeInteger(offset)
  )
    throw new ApiError("VALIDATION", "목록 요청 범위를 확인해 주세요.");
  const keyword = query.query?.trim().toLowerCase() ?? "";
  const all = (empty ? [] : catalog()).filter(
    (item) =>
      (!query.country || query.country === "전체" || query.country === item.country) &&
      (!query.genre || query.genre === "전체" || query.genre === item.genre) &&
      (!query.difficulty || query.difficulty === "전체" || query.difficulty === item.level) &&
      (!query.artist || query.artist === item.artist) &&
      (query.artists === undefined || query.artists.includes(item.artist)) &&
      [item.title, item.artist, item.music].some((field) => field.toLowerCase().includes(keyword)),
  );
  all.sort(
    query.sort === "latest"
      ? (a, b) => b.publishedAt.localeCompare(a.publishedAt)
      : (a, b) => audienceCount(b.views) - audienceCount(a.views),
  );
  return {
    items: copy(all.slice(offset, offset + limit)),
    total: all.length,
    nextCursor: offset + limit < all.length ? String(offset + limit) : null,
  };
}

function validTitle(value: string) {
  const title = value.trim();
  if (!title || title.length > 40)
    throw new ApiError("VALIDATION", "제목은 1~40자로 입력해 주세요.");
  return title;
}

export function createMockApi(overrides: MockOptions = {}): ApiClient {
  return {
    async listChallenges(query, options) {
      const current = await gate(options, "public", overrides);
      return pageOf(query, current.scenario === "empty");
    },
    async getChallenge(id, options) {
      await gate(options, "public", overrides);
      const item = catalog().find((item) => item.id === id);
      if (!item) throw new ApiError("NOT_FOUND", "챌린지를 찾을 수 없어요.");
      return copy(item);
    },
    async listCreators(options) {
      await gate(options, "public", overrides);
      return copy(
        [...creators].sort((a, b) => audienceCount(b.followers) - audienceCount(a.followers)),
      );
    },
    async listFrames(options) {
      await gate(options, "public", overrides);
      return copy(studioFrames);
    },
    async getViewer(options) {
      await gate(options, "private", overrides);
      return readViewerState();
    },
    async updateViewer(viewer, options) {
      await gate(options, "private", overrides);
      if (
        !isViewer(viewer) ||
        !viewer.preferences.country.trim() ||
        !viewer.preferences.language.trim()
      )
        throw new ApiError("VALIDATION", "사용자 설정을 확인해 주세요.");
      const value = copy(viewer);
      value.followerCount = DEFAULT_VIEWER.followerCount;
      value.likedChallengeIds = [...new Set(value.likedChallengeIds)];
      value.savedChallengeIds = [...new Set(value.savedChallengeIds)];
      value.followedCreatorNames = [...new Set(value.followedCreatorNames)];
      write(VIEWER_STORAGE_KEY, value);
      return value;
    },
    async submitVideo(input: SubmitVideoInput, options) {
      await gate(options, "upload", overrides);
      const title = validTitle(input.title);
      const challenge = catalog().find((item) => item.id === input.challengeId);
      if (!challenge) throw new ApiError("NOT_FOUND", "챌린지를 찾을 수 없어요.");
      if (!input.idempotencyKey.trim() || input.idempotencyKey.length > 200)
        throw new ApiError("VALIDATION", "제출 요청 식별자를 확인해 주세요.");
      if (
        !input.video ||
        !Number.isFinite(input.video.size) ||
        input.video.size <= 0 ||
        input.video.size > MAX_VIDEO_BYTES ||
        !/^video\/(webm|mp4|ogg)(;|$)/i.test(input.video.type)
      )
        throw new ApiError("VALIDATION", "100MB 이하의 MP4, WebM 또는 Ogg 영상을 선택해 주세요.");
      if (!["public", "followers", "private"].includes(input.privacy))
        throw new ApiError("VALIDATION", "공개 범위를 확인해 주세요.");
      const fingerprint = JSON.stringify([
        input.challengeId,
        title,
        input.privacy,
        input.video.type,
        input.video.size,
      ]);
      const value = account();
      const previous = Object.getOwnPropertyDescriptor(value.requests, input.idempotencyKey)
        ? value.requests[input.idempotencyKey]
        : undefined;
      if (previous) {
        if (previous.fingerprint !== fingerprint)
          throw new ApiError(
            "CONFLICT",
            "다른 제출에 사용된 요청 식별자예요. 새 제출을 시작해 주세요.",
          );
        const existing = value.submissions.find((item) => item.id === previous.submissionId);
        if (!existing)
          throw new ApiError("CONFLICT", "제출 정보를 확인하지 못했어요. 새 제출을 시작해 주세요.");
        return copy(existing);
      }
      const submission: Submission = {
        viewCount: 0,
        likeCount: 0,
        id: makeId(),
        challengeId: challenge.id,
        title,
        privacy: input.privacy,
        status: "pending_review",
        createdAt: new Date().toISOString(),
        reward: created().find((item) => item.challenge.id === challenge.id)?.reward ?? 500,
      };
      value.submissions.unshift(submission);
      Object.defineProperty(value.requests, input.idempotencyKey, {
        value: { fingerprint, submissionId: submission.id },
        enumerable: true,
        configurable: true,
        writable: true,
      });
      write(ACCOUNT_KEY, value);
      return copy(submission);
    },
    async listSubmissions(options) {
      await gate(options, "private", overrides);
      return copy(account().submissions);
    },
    async getWallet(options) {
      await gate(options, "private", overrides);
      return copy(account().wallet);
    },
    async updateChallenge(id, input, options) {
      await gate(options, "private", overrides);
      const existing = catalog().find((item) => item.id === id);
      if (!existing) throw new ApiError("NOT_FOUND", "챌린지를 찾을 수 없어요.");
      const title = validTitle(input.title);
      if (!Number.isSafeInteger(input.reward) || input.reward < 0)
        throw new ApiError("VALIDATION", "보상은 0 이상의 정수로 입력해 주세요.");
      const challenge = { ...existing, title, reward: input.reward };
      write(CATALOG_KEY, [
        ...created().filter((item) => item.challenge.id !== id),
        { challenge, reward: input.reward },
      ]);
      return copy(challenge);
    },
    async createChallenge(input: CreateChallengeInput, options) {
      await gate(options, "private", overrides);
      const title = validTitle(input.title);
      if (!Number.isSafeInteger(input.reward) || input.reward < 0)
        throw new ApiError("VALIDATION", "보상은 0 이상의 정수로 입력해 주세요.");
      const challenge: Challenge = {
        ...challenges[0],
        demoVideoUrl: undefined,
        id: makeId(),
        title,
        reward: input.reward,
        views: "0",
        likeCount: 0,
        publishedAt: new Date().toISOString(),
      };
      write(CATALOG_KEY, [...created(), { challenge, reward: input.reward }]);
      return copy(challenge);
    },
  };
}

/** Demo/test reviewer only. Production review authorization belongs to the backend. */
export async function reviewSubmission(
  id: string,
  decision: "approved" | "rejected",
  reason = "참여 조건을 확인해 주세요.",
): Promise<Submission> {
  const value = account();
  const submission = value.submissions.find((item) => item.id === id);
  if (!submission) throw new ApiError("NOT_FOUND", "제출을 찾을 수 없어요.");
  if (submission.status !== "pending_review") {
    if (submission.status !== decision)
      throw new ApiError("CONFLICT", "이미 심사가 완료된 제출이에요.");
    return copy(submission);
  }
  submission.status = decision;
  if (decision === "rejected") submission.rejectionReason = reason;
  if (decision === "approved" && !value.rewardedChallengeIds.includes(submission.challengeId)) {
    value.rewardedChallengeIds.push(submission.challengeId);
    value.wallet.balance += submission.reward;
    value.wallet.transactions.unshift({
      id: `reward:${submission.challengeId}`,
      title: `${submission.title} 승인`,
      amount: submission.reward,
      createdAt: new Date().toISOString(),
    });
  }
  write(ACCOUNT_KEY, value);
  return copy(submission);
}
