import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

import {
  useCatalogActions,
  useChallenge,
  useChallengeFeed,
  useChallenges,
  useChallengesByIds,
  useFrames,
} from "../hooks/useCatalogQueries";
import { useCreatorDashboard } from "../hooks/useCreatorDashboard";
import { createMockApi } from "../services/mock";
import { CatalogProvider } from "../state/CatalogProvider";

describe("카탈로그 조회와 갱신", () => {
  it("구독 목록 순서·중복은 요청을 공유하고 구독 대상 변경은 누적 페이지를 초기화한다", async () => {
    const client = createMockApi();
    const list = vi.spyOn(client, "listChallenges");
    const wrapper = ({ children }: { children: ReactNode }) => (
      <CatalogProvider client={client}>{children}</CatalogProvider>
    );
    const { result, rerender } = renderHook(
      ({ artists }) => useChallengeFeed({ artists, sort: "latest", limit: 1 }),
      { wrapper, initialProps: { artists: ["MISO", "REN"] } },
    );
    await waitFor(() => expect(result.current.items.map((item) => item.id)).toEqual(["tokyo"]));
    rerender({ artists: ["REN", "MISO", "REN"] });
    expect(list).toHaveBeenCalledTimes(1);
    act(() => result.current.loadMore());
    await waitFor(() => expect(result.current.items).toHaveLength(2));
    rerender({ artists: ["MISO"] });
    await waitFor(() => expect(result.current.items.map((item) => item.id)).toEqual(["magnetic"]));
    rerender({ artists: [] });
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.items).toEqual([]);
  });

  it("같은 ID 선택은 요청을 공유하고 수정 뒤 갱신한다", async () => {
    const client = createMockApi();
    const detail = vi.spyOn(client, "getChallenge");
    const wrapper = ({ children }: { children: ReactNode }) => (
      <CatalogProvider client={client}>{children}</CatalogProvider>
    );
    const { result } = renderHook(
      () => ({
        first: useChallengesByIds(["magnetic", "magnetic"]),
        second: useChallengesByIds(["magnetic"]),
        actions: useCatalogActions(),
      }),
      { wrapper },
    );
    await waitFor(() => expect(result.current.first.data?.[0].title).toBe("Magnetic Move"));
    expect(result.current.second.data).toEqual(result.current.first.data);
    expect(detail).toHaveBeenCalledTimes(1);
    await act(async () => {
      await client.updateChallenge("magnetic", { title: "Revised", reward: 500 });
      result.current.actions.invalidateChallenges();
    });
    await waitFor(() => expect(result.current.second.data?.[0].title).toBe("Revised"));
    expect(detail).toHaveBeenCalledTimes(2);
  });

  it("즐겨찾기에 ID를 추가하면 새 ID만 조회하고 상세 화면의 결과를 공유한다", async () => {
    const client = createMockApi();
    const detail = vi.spyOn(client, "getChallenge");
    const wrapper = ({ children }: { children: ReactNode }) => (
      <CatalogProvider client={client}>{children}</CatalogProvider>
    );
    const { result, rerender } = renderHook(
      ({ ids }) => ({ detail: useChallenge("magnetic"), selection: useChallengesByIds(ids) }),
      { wrapper, initialProps: { ids: ["magnetic", "missing"] } },
    );
    await waitFor(() =>
      expect(result.current.selection.data?.map(({ id }) => id)).toEqual(["magnetic"]),
    );
    rerender({ ids: ["tokyo", "magnetic", "missing"] });
    await waitFor(() =>
      expect(result.current.selection.data?.map(({ id }) => id)).toEqual(["magnetic", "tokyo"]),
    );
    expect(result.current.selection.error).toBeNull();
    expect(result.current.selection.data?.[0]).toBe(result.current.detail.data);
    expect(detail.mock.calls.map(([id]) => id).sort()).toEqual(["magnetic", "missing", "tokyo"]);
  });

  it("크리에이터가 등록하거나 수정하면 같은 클라이언트의 목록을 갱신한다", async () => {
    const client = createMockApi();
    const create = vi.spyOn(client, "createChallenge");
    const update = vi.spyOn(client, "updateChallenge");
    const wrapper = ({ children }: { children: ReactNode }) => (
      <CatalogProvider client={client}>{children}</CatalogProvider>
    );
    const { result } = renderHook(
      () => ({ dashboard: useCreatorDashboard(), list: useChallenges() }),
      { wrapper },
    );
    const publish = () => {
      for (let step = 0; step < 3; step++) act(() => result.current.dashboard.nextInWizard());
    };
    act(() => result.current.dashboard.startWizard());
    act(() => result.current.dashboard.setTitle("새 챌린지"));
    publish();
    await waitFor(() =>
      expect(result.current.list.items.some(({ title }) => title === "새 챌린지")).toBe(true),
    );
    const created = await create.mock.results[0].value;
    act(() => result.current.dashboard.editChallenge(created));
    act(() => result.current.dashboard.setTitle("새 제목"));
    publish();
    await waitFor(() =>
      expect(result.current.list.items.find(({ id }) => id === created.id)?.title).toBe("새 제목"),
    );
    expect(update).toHaveBeenCalledOnce();
  });

  it("커서로 다음 페이지를 누적하고 검색 조건이 바뀌면 첫 페이지부터 표시한다", async () => {
    const client = createMockApi();
    const list = vi.spyOn(client, "listChallenges");
    const wrapper = ({ children }: { children: ReactNode }) => (
      <CatalogProvider client={client}>{children}</CatalogProvider>
    );
    const { result, rerender } = renderHook(({ query }) => useChallengeFeed({ query, limit: 2 }), {
      wrapper,
      initialProps: { query: "" },
    });
    await waitFor(() => expect(result.current.items).toHaveLength(2));
    act(() => result.current.loadMore());
    await waitFor(() => expect(result.current.items).toHaveLength(4));
    expect(list.mock.calls[1][0]).toMatchObject({ cursor: "2", limit: 2 });
    rerender({ query: "Tokyo" });
    await waitFor(() => expect(result.current.items.map((item) => item.id)).toEqual(["tokyo"]));
    expect(list.mock.calls.at(-1)?.[0]?.cursor).toBeUndefined();
  });

  it("수정 후 목록과 상세를 갱신하며 프레임은 다시 조회하지 않는다", async () => {
    const client = createMockApi();
    const frames = vi.spyOn(client, "listFrames");
    const wrapper = ({ children }: { children: ReactNode }) => (
      <CatalogProvider client={client}>{children}</CatalogProvider>
    );
    const { result } = renderHook(
      () => ({
        list: useChallenges(),
        detail: useChallenge("magnetic"),
        frames: useFrames(),
        actions: useCatalogActions(),
      }),
      { wrapper },
    );
    await waitFor(() => expect(result.current.detail.data?.id).toBe("magnetic"));
    await act(async () => {
      await client.updateChallenge("magnetic", { title: "Changed", reward: 750 });
      result.current.actions.invalidateChallenges();
    });
    await waitFor(() => expect(result.current.detail.data?.title).toBe("Changed"));
    expect(result.current.list.items[0].title).toBe("Changed");
    expect(frames).toHaveBeenCalledTimes(1);
    expect((await createMockApi().getChallenge("magnetic")).reward).toBe(750);
    expect((await client.listChallenges()).total).toBe(5);
  });

  it("100개 이후에 생성된 항목도 서버 검색으로 찾는다", async () => {
    const client = createMockApi();
    for (let index = 0; index < 101; index += 1)
      await client.createChallenge({ title: `Challenge ${index}`, reward: 0 });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <CatalogProvider client={client}>{children}</CatalogProvider>
    );
    const { result } = renderHook(() => useChallengeFeed({ query: "Challenge 100" }), { wrapper });
    await waitFor(() =>
      expect(result.current.items.map((item) => item.title)).toEqual(["Challenge 100"]),
    );
    expect(result.current.total).toBe(1);
  });
});
