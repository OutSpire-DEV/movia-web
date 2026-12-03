import { readFileSync, writeFileSync } from "node:fs";

import { expect, type Page, test } from "@playwright/test";

import { serveAccount } from "./accountFixture";

test.beforeEach(async ({ page }) => {
  await serveAccount(page);
  await page.addInitScript(() => {
    if (!localStorage.getItem("movia.language.v1"))
      localStorage.setItem("movia.language.v1", "한국어");
  });
});

async function enterAppFromLogin(page: Page) {
  await page.getByRole("button", { name: "게스트로 시작" }).click();
}

async function enterApp(page: Page) {
  await page.getByRole("button", { name: "건너뛰기" }).click();
  await enterAppFromLogin(page);
}

async function openSettings(page: Page) {
  await page.getByRole("button", { name: "MY", exact: true }).click();
  await page.getByRole("button", { name: "설정", exact: true }).click();
}

async function waitForServiceWorker(page: Page) {
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await new Promise<void>((resolve) => {
        navigator.serviceWorker.addEventListener("controllerchange", () => resolve(), {
          once: true,
        });
      });
    }
  });
}

test("설치용 매니페스트와 PNG 아이콘을 제공한다", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle("MOVIA");
  const manifest = await page.evaluate(async () => {
    const link = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
    if (!link) throw new Error("앱 매니페스트 링크가 필요해요.");
    return (await fetch(link.href)).json();
  });
  expect(manifest.name).toBe("MOVIA");
  expect(manifest.display).toBe("standalone");
  expect(manifest.start_url).toBe("./");
  expect(manifest.scope).toBe("./");
  expect(manifest.icons).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ sizes: "192x192", purpose: "any" }),
      expect.objectContaining({ sizes: "512x512", purpose: "any" }),
      expect.objectContaining({ sizes: "512x512", purpose: "maskable" }),
    ]),
  );
  for (const [filename, size] of [
    ["icon-192.png", 192],
    ["icon-512.png", 512],
    ["apple-touch-icon.png", 180],
  ] as const) {
    expect(
      await page.evaluate(async (file) => {
        const image = new Image();
        image.src = `icons/${file}`;
        await image.decode();
        return [image.naturalWidth, image.naturalHeight];
      }, filename),
    ).toEqual([size, size]);
  }
});

test("오프라인으로 다시 열어도 테마와 보관한 촬영 초안을 유지한다", async ({ page, context }) => {
  await page.goto("/");
  await waitForServiceWorker(page);
  await enterApp(page);
  await openSettings(page);
  await page.getByRole("radio", { name: "다크 모드" }).check();
  await page.getByRole("button", { name: "닫기", exact: true }).click();
  await page.getByRole("button", { name: "촬영", exact: true }).click();
  await page.getByRole("button", { name: /Studio frame/ }).click();
  await page.getByRole("button", { name: /선택하고 촬영 시작/ }).click();
  await page.getByRole("button", { name: "카메라 접근 허용" }).click();
  await page.getByRole("button", { name: "녹화 시작" }).click();
  await expect(page.getByText("REC 00:01", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "녹화 종료" }).click();
  await page.getByRole("textbox", { name: "영상 제목" }).fill("오프라인 촬영 초안");
  await page.getByRole("button", { name: "초안 저장", exact: true }).click();
  await expect(page.getByText("이 브라우저의 보관함에 초안을 저장했어요.")).toBeVisible();

  await page.route("**/api/v1/**", (route) => route.abort("internetdisconnected"));
  await context.setOffline(true);
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.getByRole("status").filter({ hasText: "오프라인이에요." })).toBeVisible();
  await page.getByRole("button", { name: "MY", exact: true }).click();
  await page.getByRole("button", { name: /보관함/ }).click();
  await expect(page.getByRole("heading", { name: "오프라인 촬영 초안" })).toBeVisible();
  await page.getByRole("button", { name: "원본 재생" }).click();
  await expect(page.locator("video[controls]")).toHaveJSProperty("readyState", 4);
  await context.setOffline(false);
  await expect(page.getByRole("status").filter({ hasText: "오프라인이에요." })).toHaveCount(0);
});

test("새 버전은 설정에서 적용하며 앱 캐시만 교체하고 사용자 데이터를 유지한다", async ({
  page,
}) => {
  await page.goto("/");
  await waitForServiceWorker(page);
  await enterApp(page);
  await openSettings(page);
  await page.getByRole("radio", { name: "다크 모드" }).check();
  await page.evaluate(async () => {
    const unrelated = await caches.open("unrelated-cache");
    await unrelated.put("/keep-me", new Response("keep"));
    const stale = await caches.open(`movia-pwa:${location.origin}/:stale`);
    await stale.put("/old-file", new Response("old"));
  });
  const originalWorker = readFileSync("dist/sw.js", "utf8");
  const nextWorker = originalWorker.replace(
    /const BUILD_VERSION = "[^"]+";/,
    'const BUILD_VERSION = "e2e-updated";',
  );
  // Serve an actual changed worker: browser worker-update requests bypass page routing.
  // The PWA configuration runs serially, and the build output is always restored.
  try {
    // Past the startup window a new build waits for the user instead of applying itself.
    await page.waitForFunction(() => performance.now() > 8500, null, { timeout: 20_000 });
    writeFileSync("dist/sw.js", nextWorker);
    await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.ready;
      await registration.update();
    });
    const update = page.getByRole("button", { name: "새로고침하여 업데이트" });
    await expect(update).toBeVisible();
    await expect(page.getByRole("dialog", { name: "설정", exact: true })).toBeVisible();
    await update.click();
    await expect(page.getByRole("button", { name: "MY", exact: true })).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    const keys = await page.evaluate(() => caches.keys());
    expect(keys).toContain("unrelated-cache");
    expect(keys.some((key) => key.endsWith(":stale"))).toBe(false);
    expect(keys.some((key) => key.endsWith(":e2e-updated"))).toBe(true);
  } finally {
    writeFileSync("dist/sw.js", originalWorker);
  }
});

test("앱을 다시 열 때 기다리던 새 버전은 바로 적용한다", async ({ page }) => {
  await page.goto("/");
  await waitForServiceWorker(page);
  const originalWorker = readFileSync("dist/sw.js", "utf8");
  const nextWorker = originalWorker.replace(
    /const BUILD_VERSION = "[^"]+";/,
    'const BUILD_VERSION = "e2e-launch";',
  );
  try {
    writeFileSync("dist/sw.js", nextWorker);
    await page.reload();
    await expect
      .poll(
        () =>
          page
            .evaluate(async () => (await caches.keys()).some((k) => k.endsWith(":e2e-launch")))
            .catch(() => false),
        { timeout: 20_000 },
      )
      .toBe(true);
    await expect
      .poll(() =>
        page
          .evaluate(async () => {
            const registration = await navigator.serviceWorker.getRegistration();
            return Boolean(registration?.waiting);
          })
          .catch(() => true),
      )
      .toBe(false);
  } finally {
    writeFileSync("dist/sw.js", originalWorker);
  }
});
