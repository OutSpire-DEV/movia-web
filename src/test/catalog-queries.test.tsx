import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

import { useChallenge, useChallengesByIds } from "../hooks/useCatalogQueries";
import { CatalogProvider } from "../state/CatalogProvider";
import { captureClient, challenge } from "./captureFixture";

describe("카탈로그 조회", () => {
  it("상세와 보관함이 같은 ID의 응답을 공유하고 누락된 항목을 건너뛴다", async () => {
    const client = captureClient();
    const detail = vi.spyOn(client, "getChallenge");
    const wrapper = ({ children }: { children: ReactNode }) => (
      <CatalogProvider client={client}>{children}</CatalogProvider>
    );
    const { result, rerender } = renderHook(
      ({ ids }) => ({ detail: useChallenge(challenge.id), selection: useChallengesByIds(ids) }),
      { wrapper, initialProps: { ids: [challenge.id, "missing"] } },
    );
    await waitFor(() =>
      expect(result.current.selection.data?.map(({ id }) => id)).toEqual([challenge.id]),
    );
    rerender({ ids: [challenge.id, challenge.id, "missing"] });
    await waitFor(() =>
      expect(result.current.selection.data?.map(({ id }) => id)).toEqual([challenge.id]),
    );
    expect(result.current.selection.error).toBeNull();
    expect(result.current.selection.data?.[0]).toBe(result.current.detail.data);
    expect(detail.mock.calls.map(([id]) => id).sort()).toEqual([challenge.id, "missing"]);
  });
});
