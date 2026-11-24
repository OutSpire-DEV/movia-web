import { expect, test } from "@playwright/test";

for (const method of ["getMe", "loginGoogle"] as const) {
  for (const protocol of ["https", "http"] as const) {
    test(`${method}는 목적지를 검증할 수 없는 ${protocol} 리디렉션을 중단한다`, async ({
      page,
    }) => {
      await page.route("https://images.unsplash.com/**", (route) =>
        route.fulfill({ status: 200, contentType: "image/svg+xml", body: "<svg/>" }),
      );
      await page.route("https://fonts.googleapis.com/**", (route) =>
        route.fulfill({ status: 200, contentType: "text/css", body: "" }),
      );
      const requests: { url: string; body: string | null }[] = [];
      await page.route(/^https?:\/\/api\.movia\.test\//, async (route) => {
        const request = route.request();
        const headers = {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
          "Access-Control-Allow-Headers": "Authorization, Content-Type",
        };
        if (request.method() === "OPTIONS") {
          await route.fulfill({ status: 204, headers });
          return;
        }
        requests.push({ url: request.url(), body: request.postData() });
        if (new URL(request.url()).pathname === "/redirected") {
          await route.fulfill({ status: 200, headers, json: { data: { id: "user-1" } } });
          return;
        }
        await route.fulfill({
          status: 307,
          headers: { ...headers, Location: `${protocol}://api.movia.test/redirected` },
        });
      });
      await page.goto("/");
      const result = await page.evaluate(async (method) => {
        const moduleUrl = "/src/services/apiClient/index.ts";
        const { createApiClient } = await import(moduleUrl);
        let responseType: ResponseType | undefined;
        const client = createApiClient({
          baseUrl: "https://api.movia.test/api/v1/",
          getAccessToken: () => (method === "getMe" ? "access-token" : null),
          fetch: async (input: RequestInfo | URL, init?: RequestInit) => {
            const response = await fetch(input, init);
            responseType = response.type;
            return response;
          },
        });
        try {
          if (method === "getMe") await client.getMe();
          else await client.loginGoogle("google-id-token");
          return { code: null, responseType };
        } catch (error) {
          return { code: (error as { code: string }).code, responseType };
        }
      }, method);
      expect(result).toEqual({ code: "NETWORK", responseType: "opaqueredirect" });
      expect(requests).toEqual([
        {
          url: `https://api.movia.test/api/v1/${method === "getMe" ? "me" : "auth/google"}`,
          body: method === "getMe" ? null : JSON.stringify({ idToken: "google-id-token" }),
        },
      ]);
    });
  }
}
