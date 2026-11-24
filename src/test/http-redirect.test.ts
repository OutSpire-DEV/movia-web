import { expect, it, vi } from "vitest";

import { createApiClient } from "../services/apiClient";

const baseUrl = "https://api.movia.test/api/v1/";
const json = () => Response.json({ data: { id: "user-1" } });
const redirect = (location: string, status = 307) =>
  new Response(null, { status, headers: { Location: location } });

it.each([301, 302, 303, 307, 308])(
  "%s 리디렉션에서 Google 인증 본문을 HTTP로 보내지 않는다",
  async (status) => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(redirect("http://api.movia.test/auth/google", status))
      .mockResolvedValueOnce(json());
    const client = createApiClient({ baseUrl, fetch: fetcher });
    await expect(client.loginGoogle("google-id-token")).rejects.toMatchObject({ code: "NETWORK" });
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher.mock.calls[0][1]?.redirect).toBe("manual");
  },
);

it.each([307, 308])("%s HTTPS 리디렉션은 검증 후 인증 본문과 메서드를 유지한다", async (status) => {
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(redirect("./google-next", status))
    .mockResolvedValueOnce(json());
  const client = createApiClient({ baseUrl, fetch: fetcher });
  await expect(client.loginGoogle("google-id-token")).resolves.toEqual({ id: "user-1" });
  expect(fetcher).toHaveBeenCalledTimes(2);
  for (const [url, init] of fetcher.mock.calls) {
    expect(String(url)).toMatch(/^https:/);
    expect(init?.redirect).toBe("manual");
    expect(init?.method).toBe("POST");
    expect(JSON.parse(String(init?.body))).toEqual({ idToken: "google-id-token" });
    expect(new Headers(init?.headers).get("Content-Type")).toBe("application/json");
  }
  expect(fetcher.mock.calls[1][0]).toBe("https://api.movia.test/api/v1/auth/google-next");
});

it.each([307, 308])(
  "%s 리디렉션에서 다른 HTTPS 출처에 인증 본문을 보내지 않는다",
  async (status) => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(redirect("/api/v2/auth/google", status))
      .mockResolvedValueOnce(redirect("https://other.movia.test/auth/google", status))
      .mockResolvedValueOnce(json());
    const client = createApiClient({ baseUrl, fetch: fetcher });
    await expect(client.loginGoogle("google-id-token")).rejects.toMatchObject({ code: "NETWORK" });
    expect(fetcher).toHaveBeenCalledTimes(2);
  },
);

it("HTTPS 리디렉션 뒤의 HTTP 목적지도 요청 전에 차단한다", async () => {
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(redirect("/api/v2/auth/google"))
    .mockResolvedValueOnce(redirect("http://api.movia.test/auth/google"))
    .mockResolvedValueOnce(json());
  const client = createApiClient({ baseUrl, fetch: fetcher });
  await expect(client.loginGoogle("google-id-token")).rejects.toMatchObject({ code: "NETWORK" });
  expect(fetcher).toHaveBeenCalledTimes(2);
  expect(
    fetcher.mock.calls.every(
      ([url, init]) => String(url).startsWith("https:") && init?.redirect === "manual",
    ),
  ).toBe(true);
});

it.each([301, 302, 303])("%s HTTPS 리디렉션의 POST는 본문 없는 GET으로 바꾼다", async (status) => {
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(redirect("https://other.movia.test/auth/google", status))
    .mockResolvedValueOnce(json());
  const client = createApiClient({ baseUrl, fetch: fetcher });
  await client.loginGoogle("google-id-token");
  const init = fetcher.mock.calls[1][1];
  expect(init?.method).toBe("GET");
  expect(init?.body).toBeUndefined();
  expect(new Headers(init?.headers).has("Content-Type")).toBe(false);
  expect(init?.redirect).toBe("manual");
});

it("다른 origin으로 이동한 Bearer 토큰을 제거하고 돌아와도 다시 붙이지 않는다", async () => {
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(redirect("https://other.movia.test/me"))
    .mockResolvedValueOnce(redirect("https://api.movia.test/api/v2/me"))
    .mockResolvedValueOnce(json());
  const client = createApiClient({ baseUrl, fetch: fetcher, getAccessToken: () => "access-token" });
  await client.getMe();
  expect(new Headers(fetcher.mock.calls[0][1]?.headers).get("Authorization")).toBe(
    "Bearer access-token",
  );
  for (const [, init] of fetcher.mock.calls.slice(1)) {
    expect(new Headers(init?.headers).has("Authorization")).toBe(false);
    expect(init?.redirect).toBe("manual");
  }
});

it("같은 origin의 HTTPS 이동은 Bearer 토큰을 유지한다", async () => {
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(redirect("/api/v2/me"))
    .mockResolvedValueOnce(json());
  const client = createApiClient({ baseUrl, fetch: fetcher, getAccessToken: () => "access-token" });
  await client.getMe();
  expect(new Headers(fetcher.mock.calls[1][1]?.headers).get("Authorization")).toBe(
    "Bearer access-token",
  );
});

it("브라우저가 목적지를 숨긴 리디렉션은 자동 추적으로 다시 시도하지 않는다", async () => {
  const response = Response.error();
  Object.defineProperty(response, "type", { value: "opaqueredirect" });
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(response)
    .mockResolvedValueOnce(json());
  const client = createApiClient({ baseUrl, fetch: fetcher });
  await expect(client.loginGoogle("google-id-token")).rejects.toMatchObject({ code: "NETWORK" });
  expect(fetcher).toHaveBeenCalledTimes(1);
  expect(fetcher.mock.calls[0][1]?.redirect).toBe("manual");
});

it.each([null, "", "https://[", "https://user:password@api.movia.test/me", "data:text/plain,no"])(
  "검증할 수 없는 Location=%s는 전송하지 않는다",
  async (location) => {
    const response = new Response(null, {
      status: 307,
      headers: location === null ? {} : { Location: location },
    });
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(response);
    const client = createApiClient({ baseUrl, fetch: fetcher });
    await expect(client.loginGoogle("google-id-token")).rejects.toMatchObject({ code: "NETWORK" });
    expect(fetcher).toHaveBeenCalledTimes(1);
  },
);

it("리디렉션 루프는 20번을 초과해 이어가지 않는다", async () => {
  const fetcher = vi.fn<typeof fetch>().mockImplementation(async () => redirect("/loop"));
  const client = createApiClient({ baseUrl, fetch: fetcher });
  await expect(client.loginGoogle("google-id-token")).rejects.toMatchObject({ code: "NETWORK" });
  expect(fetcher).toHaveBeenCalledTimes(21);
});

it("리디렉션 응답 중 취소되면 다음 목적지에 전송하지 않는다", async () => {
  const controller = new AbortController();
  const fetcher = vi.fn<typeof fetch>().mockImplementation(async (_url, init) => {
    expect(init?.signal).toBe(controller.signal);
    controller.abort();
    return redirect("/api/v2/auth/google");
  });
  const client = createApiClient({ baseUrl, fetch: fetcher });
  await expect(
    client.loginGoogle("google-id-token", { signal: controller.signal }),
  ).rejects.toMatchObject({ code: "ABORTED" });
  expect(fetcher).toHaveBeenCalledTimes(1);
});
