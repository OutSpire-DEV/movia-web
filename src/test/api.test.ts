import { assert, beforeEach, describe, expect, it, vi } from "vitest";

import {
  configureMock,
  createMockApi,
  DEFAULT_VIEWER,
  readViewerState,
  resetMock,
  VIEWER_STORAGE_KEY,
} from "../services/mock";
import type { SubmitVideoInput } from "../types/api";

function videoInput(overrides: Partial<SubmitVideoInput> = {}): SubmitVideoInput {
  return {
    challengeId: "magnetic",
    frameId: "magnetic",
    mode: "overlay",
    title: "My Magnetic Move",
    privacy: "private",
    video: new Blob(["encoded video"], { type: "video/webm" }),
    idempotencyKey: "recording-1",
    ...overrides,
  };
}

describe("목업 API 계약", () => {
  beforeEach(() => {
    localStorage.clear();
    resetMock();
    window.history.replaceState({}, "", "/");
  });

  it("이전 프로필 메타데이터가 잘못돼도 기존 국가와 활동을 보존한다", async () => {
    localStorage.setItem(
      VIEWER_STORAGE_KEY,
      JSON.stringify({
        ...DEFAULT_VIEWER,
        profile: { nickname: 12, bio: null },
        preferences: { country: "일본", language: "日本語" },
        savedChallengeIds: ["tokyo"],
      }),
    );
    const viewer = await createMockApi().getViewer();
    expect(viewer).toMatchObject({
      profile: { nickname: "", bio: "" },
      preferences: { country: "일본" },
      savedChallengeIds: ["tokyo"],
    });
  });

  it("구독한 여러 크리에이터만 최신순으로 조회하고 커서를 적용한다", async () => {
    const api = createMockApi();
    const query = { artists: ["MISO", "REN"], sort: "latest" as const, limit: 1 };
    const first = await api.listChallenges(query);
    expect(first.items.map((item) => item.id)).toEqual(["tokyo"]);
    expect(first.total).toBe(2);
    assert(first.nextCursor !== null, "Expected a cursor for the second page");
    const second = await api.listChallenges({ ...query, cursor: first.nextCursor });
    expect(second.items.map((item) => item.id)).toEqual(["magnetic"]);
    expect((await api.listChallenges({ artists: [] })).items).toEqual([]);
  });

  it("새 챌린지는 좋아요 0개로 시작하고 이전 저장 형식도 보존한다", async () => {
    const api = createMockApi();
    const challenge = await api.createChallenge({ title: "New home challenge", reward: 0 });
    expect(challenge.likeCount).toBe(0);
    expect(challenge.demoVideoUrl).toBeUndefined();
    localStorage.setItem(
      "movia.mock.challenges.v1",
      JSON.stringify([{ challenge: { ...challenge, likeCount: undefined }, reward: 0 }]),
    );
    expect(await createMockApi().getChallenge(challenge.id)).toMatchObject({
      title: challenge.title,
      likeCount: 0,
    });
  });

  it("검색·필터·정렬과 커서 페이지를 적용하며 결과가 원본을 변경하지 않는다", async () => {
    const api = createMockApi();
    const first = await api.listChallenges({ limit: 2 });
    expect(first.items.map((item) => item.id)).toEqual(["magnetic", "neon"]);
    assert(first.nextCursor !== null, "Expected a cursor for the second page");
    expect(first.nextCursor).toBe("2");
    const second = await api.listChallenges({ limit: 2, cursor: first.nextCursor });
    expect(second.items.map((item) => item.id)).toEqual(["tokyo", "velvet"]);
    const filtered = await api.listChallenges({
      query: "  MIDNIGHT  ",
    });
    expect(filtered.total).toBe(1);
    expect(filtered.items[0].id).toBe("after-dark");
    const latest = await api.listChallenges({ sort: "latest" });
    expect(latest.items[0].id).toBe("after-dark");
    first.items[0].title = "Changed outside API";
    expect((await api.getChallenge("magnetic")).title).toBe("Magnetic Move");
  });

  it.each([{ limit: 0 }, { limit: 101 }, { cursor: "invalid" }, { cursor: "-1" }])(
    "잘못된 페이지 요청 %j는 validation 오류다",
    async (query) => {
      await expect(createMockApi().listChallenges(query)).rejects.toMatchObject({
        code: "VALIDATION",
      });
    },
  );

  it("손상된 저장 데이터를 무시하고 설정을 복원하며 새 API 인스턴스에도 저장한다", async () => {
    localStorage.setItem(VIEWER_STORAGE_KEY, "{broken json");
    localStorage.setItem("movia.mock.account.v1", JSON.stringify({ wallet: null }));
    expect(readViewerState()).toEqual(DEFAULT_VIEWER);
    expect((await createMockApi().getWallet()).balance).toBe(12450);
    const viewer = {
      ...readViewerState(),
      likedChallengeIds: ["magnetic", "magnetic"],
      preferences: { country: "일본" },
    };
    await createMockApi().updateViewer(viewer);
    const restored = await createMockApi().getViewer();
    expect(restored.likedChallengeIds).toEqual(["magnetic"]);
    expect(restored.preferences.country).toBe("일본");
    restored.preferences.country = "미국";
    expect((await createMockApi().getViewer()).preferences.country).toBe("일본");
  });

  it("동시에 같은 제출을 재시도해도 한 건만 생성하고 새 인스턴스에서도 같은 결과를 반환한다", async () => {
    const api = createMockApi();
    const input = videoInput();
    const [a, b] = await Promise.all([api.submitVideo(input), api.submitVideo(input)]);
    expect(a.id).toBe(b.id);
    expect(a.status).toBe("published");
    expect(await api.listSubmissions()).toHaveLength(1);
    expect((await createMockApi().submitVideo(input)).id).toBe(a.id);
    expect((await api.getWallet()).balance).toBe(12450);
    await expect(api.submitVideo(videoInput({ title: "Other title" }))).rejects.toMatchObject({
      code: "CONFLICT",
    });
  });

  it("이전 심사 형식의 게시 기록을 보존하고 지급 예정 보상은 제거한다", async () => {
    const api = createMockApi();
    const submission = await api.submitVideo(videoInput());
    const stored = JSON.parse(localStorage.getItem("movia.mock.account.v1")!);
    stored.submissions[0].status = "pending_review";
    stored.submissions[0].reward = 500;
    stored.submissions[0].rejectionReason = "이전 데모 값";
    localStorage.setItem("movia.mock.account.v1", JSON.stringify(stored));
    const [restored] = await createMockApi().listSubmissions();
    expect(restored).toMatchObject({
      id: submission.id,
      title: submission.title,
      status: "published",
    });
    expect(restored).not.toHaveProperty("reward");
    expect(restored).not.toHaveProperty("rejectionReason");
    expect((await api.getWallet()).balance).toBe(12450);
  });

  it.each([undefined, { balance: "legacy" }])(
    "이전 지갑 형식(%j)을 복구해도 새 제출과 재시도에서 기존 기록을 보존한다",
    async (wallet) => {
      const api = createMockApi();
      const input = videoInput();
      const original = await api.submitVideo(input);
      const key = "movia.mock.account.v1";
      const stored = JSON.parse(localStorage.getItem(key)!);
      localStorage.setItem(
        key,
        JSON.stringify({ ...stored, wallet, rewardedChallengeIds: undefined }),
      );

      const restored = createMockApi();
      expect(await restored.listSubmissions()).toEqual([original]);
      expect(await restored.getWallet()).toEqual({ balance: 12450, transactions: [] });
      const next = await restored.submitVideo(videoInput({ idempotencyKey: "recording-2" }));
      expect(await createMockApi().submitVideo(input)).toEqual(original);
      expect(await createMockApi().listSubmissions()).toEqual([next, original]);
    },
  );

  it.each([
    { title: "  " },
    { title: "x".repeat(41) },
    { video: new Blob([], { type: "video/webm" }) },
    { video: new Blob(["text"], { type: "text/plain" }) },
  ])("잘못된 영상 제출은 기록이나 보상을 만들지 않는다", async (overrides) => {
    const api = createMockApi();
    await expect(api.submitVideo(videoInput(overrides))).rejects.toMatchObject({
      code: "VALIDATION",
    });
    expect(await api.listSubmissions()).toHaveLength(0);
    expect((await api.getWallet()).balance).toBe(12450);
  });

  it("업로드 실패와 요청 취소는 기록과 보상을 남기지 않고 같은 키로 재시도할 수 있다", async () => {
    const api = createMockApi();
    configureMock({ scenario: "upload-error" });
    await expect(api.submitVideo(videoInput())).rejects.toMatchObject({ code: "NETWORK" });
    configureMock({ scenario: "normal", latencyMs: 1000 });
    const controller = new AbortController();
    const pending = api.submitVideo(videoInput(), { signal: controller.signal });
    const rejected = expect(pending).rejects.toMatchObject({ code: "ABORTED" });
    controller.abort();
    await rejected;
    resetMock();
    expect(await api.listSubmissions()).toHaveLength(0);
    expect((await api.getWallet()).balance).toBe(12450);
    expect((await api.submitVideo(videoInput())).status).toBe("published");
  });

  it("URL 오류 시나리오는 요청마다 읽고 제거 후 재시도가 성공한다", async () => {
    const api = createMockApi();
    window.history.replaceState({}, "", "/?mock=error");
    await expect(api.listChallenges()).rejects.toMatchObject({ code: "NETWORK" });
    window.history.replaceState({}, "", "/?mock=empty");
    expect((await api.listChallenges()).items).toEqual([]);
    window.history.replaceState({}, "", "/?mock=expired");
    expect((await api.listChallenges()).total).toBe(5);
    await expect(api.updateViewer(DEFAULT_VIEWER)).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    window.history.replaceState({}, "", "/");
    expect((await api.listChallenges()).total).toBe(5);
  });

  it("느린 요청은 중간 취소할 수 있으며 지연 뒤 응답하지 않는다", async () => {
    vi.useFakeTimers();
    const controller = new AbortController();
    const pending = createMockApi({ latencyMs: 1500 }).listChallenges(
      {},
      { signal: controller.signal },
    );
    const rejected = expect(pending).rejects.toMatchObject({ code: "ABORTED" });
    controller.abort();
    await rejected;
    await vi.advanceTimersByTimeAsync(1500);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("레거시 챌린지 설정과 게시 기록을 저장해도 마일리지를 지급하지 않는다", async () => {
    const api = createMockApi();
    await expect(api.createChallenge({ title: "My challenge", reward: -1 })).rejects.toMatchObject({
      code: "VALIDATION",
    });
    const created = await api.createChallenge({ title: "  Seoul New Wave  ", reward: 1000 });
    expect((await createMockApi().getChallenge(created.id)).title).toBe("Seoul New Wave");
    const submission = await api.submitVideo(videoInput({ challengeId: created.id }));
    expect(submission.status).toBe("published");
    expect(submission).not.toHaveProperty("reward");
    expect((await api.getWallet()).balance).toBe(12450);
  });
});
