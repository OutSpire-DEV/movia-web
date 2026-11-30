import { expect, type Page, test } from "@playwright/test";

import { serveAccount } from "./accountFixture";

test.beforeEach(async ({ page }) => {
  await serveAccount(page, true);
  await page.route("**/test-frame.webm", async (route) =>
    route.fulfill({ contentType: "video/webm", body: await guideFile(page, "#e41aba", true) }),
  );
  await page.addInitScript(() => {
    if (!localStorage.getItem("movia.language.v1"))
      localStorage.setItem("movia.language.v1", "한국어");
  });
});

async function openStudio(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "건너뛰기" }).click();
  await page.getByRole("button", { name: "게스트로 시작" }).click();
  await page.getByRole("button", { name: "촬영", exact: true }).click();
  await page.getByRole("button", { name: /Studio frame/ }).click();
  await page.getByRole("button", { name: /선택하고 촬영 시작/ }).click();
  await page.getByRole("button", { name: "카메라 접근 허용" }).click();
}

async function record(page: Page, mode?: "OVERLAY") {
  await openStudio(page);
  if (mode) await page.getByRole("button", { name: mode, exact: true }).click();
  await page.getByRole("button", { name: "녹화 시작", exact: true }).click();
  await expect(page.getByText("REC 00:01", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "녹화 종료", exact: true }).click();
  await expect(page.getByRole("heading", { name: "영상 편집" })).toBeVisible();
  await expect(page.getByRole("button", { name: "재촬영", exact: true })).toBeEnabled();
}

async function drafts(page: Page) {
  return page.evaluate(async () => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const sessionKey = Object.keys(sessionStorage).find((key) =>
        key.startsWith("movia.session.v1:"),
      );
      if (!sessionKey) throw new Error("Missing signed-in session");
      const base = sessionKey.slice("movia.session.v1:".length);
      const session = JSON.parse(sessionStorage.getItem(sessionKey)!);
      const request = indexedDB.open(`movia-drafts:${base}:${session.user.id}`, 1);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    try {
      const records = await new Promise<
        {
          video: Blob;
          outputVideo?: Blob;
          submissionId?: string;
          referenceVideo?: Blob;
          referenceAudio?: Blob;
        }[]
      >((resolve, reject) => {
        const request = database.transaction("videos", "readonly").objectStore("videos").getAll();
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      return records.map((item) => ({
        bytes: item.video.size,
        outputBytes: item.outputVideo?.size ?? 0,
        submissionId: item.submissionId,
        guideBytes: item.referenceVideo?.size ?? 0,
        musicBytes: item.referenceAudio?.size ?? 0,
      }));
    } finally {
      database.close();
    }
  });
}

async function guideFile(page: Page, color = "#00ff00", stacked = false) {
  const base64 = await page.evaluate(
    async ({ color, stacked }) => {
      const canvas = document.createElement("canvas");
      canvas.width = stacked ? 90 : 120;
      canvas.height = stacked ? 320 : 240;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("가이드 영상용 2D 캔버스를 열 수 없어요.");
      const draw = () => {
        context.fillStyle = color;
        context.fillRect(0, 0, canvas.width, canvas.height);
        if (stacked) {
          context.fillStyle = "#ffffff";
          context.fillRect(0, 160, 90, 160);
        }
      };
      draw();
      const stream = canvas.captureStream(15);
      const recorder = new MediaRecorder(stream, { mimeType: "video/webm;codecs=vp8" });
      const chunks: Blob[] = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size) chunks.push(event.data);
      };
      const stopped = new Promise<void>((resolve) => {
        recorder.onstop = () => resolve();
      });
      const timer = setInterval(draw, 66);
      recorder.start(100);
      await new Promise((resolve) => setTimeout(resolve, 1600));
      recorder.stop();
      await stopped;
      clearInterval(timer);
      stream.getTracks().forEach((track) => {
        track.stop();
      });
      const blob = new Blob(chunks, { type: recorder.mimeType });
      return await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(",")[1]);
        reader.readAsDataURL(blob);
      });
    },
    { color, stacked },
  );
  return Buffer.from(base64, "base64");
}

function musicFile() {
  const rate = 16000;
  const samples = rate * 2;
  const buffer = Buffer.alloc(44 + samples * 2);
  buffer.write("RIFF");
  buffer.writeUInt32LE(buffer.length - 8, 4);
  buffer.write("WAVEfmt ", 8);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(rate, 24);
  buffer.writeUInt32LE(rate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write("data", 36);
  buffer.writeUInt32LE(samples * 2, 40);
  for (let i = 0; i < samples; i += 1)
    buffer.writeInt16LE(Math.round(Math.sin((2 * Math.PI * 880 * i) / rate) * 5000), 44 + i * 2);
  return buffer;
}

test.beforeEach(async ({ page }) => {
  await page.route("https://images.unsplash.com/**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="500"><rect width="300" height="500" fill="#292137"/></svg>',
    }),
  );
  await page.route("https://fonts.googleapis.com/**", (route) =>
    route.fulfill({ status: 200, contentType: "text/css", body: "" }),
  );
});

test("원본을 자동 저장하고 제출 후에도 보관함에서 재생한다", async ({ page }) => {
  await record(page);
  const originals = await drafts(page);
  expect(originals).toHaveLength(1);
  expect(originals[0].bytes).toBeGreaterThan(0);
  await page.reload();
  await page.getByRole("button", { name: "MY", exact: true }).click();
  await page.getByRole("button", { name: "이어서 편집" }).click();
  await expect(page.getByRole("button", { name: "챌린지 제출" })).toBeDisabled();
  await page.getByRole("checkbox", { name: /카메라 원본이/ }).check();
  await page.getByRole("button", { name: "챌린지 제출", exact: true }).click();
  await expect(page.getByRole("heading", { name: "게시 기록을 저장했어요" })).toBeVisible();
  await expect.poll(async () => (await drafts(page))[0]?.submissionId).toBeTruthy();
  expect((await drafts(page))[0].bytes).toBe(originals[0].bytes);
  await page.getByRole("button", { name: "MY에서 제출 확인" }).click();
  const myVideo = page.getByRole("region", { name: "완료한 영상" }).getByRole("article").first();
  await expect(myVideo.getByText("조회수 0", { exact: true })).toBeVisible();
  await expect(myVideo.getByText("좋아요 0", { exact: true })).toBeVisible();
  await myVideo.getByRole("button", { name: "시청", exact: true }).click();
  await expect(page.locator("video[controls]")).toBeVisible();
  await page.getByRole("button", { name: "뒤로" }).click();
  await page.getByRole("button", { name: /보관함/ }).click();
  await page.getByRole("button", { name: "원본 재생", exact: true }).click();
  await expect(page.locator('section[aria-label="초안 미리보기"] video')).toHaveJSProperty(
    "readyState",
    4,
  );
});

test("가이드와 음악을 실제 합성하고 원본과 완성본을 함께 보관한다", async ({ page }) => {
  await record(page, "OVERLAY");
  await page
    .getByLabel("가이드 영상 선택", { exact: true })
    .setInputFiles({ name: "guide.webm", mimeType: "video/webm", buffer: await guideFile(page) });
  await page
    .getByLabel("음악 파일 선택", { exact: true })
    .setInputFiles({ name: "music.wav", mimeType: "audio/wav", buffer: musicFile() });
  await expect(page.getByText(/합성 모드: OVERLAY/)).toBeVisible();
  await page.getByRole("button", { name: "편집 미리보기 만들기" }).click();
  await expect(page.getByText(/편집 미리보기입니다/)).toBeVisible();
  const video = page.locator(".result-preview video");
  await expect(video).toHaveJSProperty("videoWidth", 720);
  await expect(video).toHaveJSProperty("videoHeight", 1280);
  const pixels = await video.evaluate((element: HTMLVideoElement) => {
    const canvas = document.createElement("canvas");
    canvas.width = 720;
    canvas.height = 1280;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("합성 영상 검사용 2D 캔버스를 열 수 없어요.");
    context.drawImage(element, 0, 0);
    return {
      guide: [...context.getImageData(540, 300, 1, 1).data],
      border: [...context.getImageData(17, 500, 1, 1).data],
    };
  });
  expect(pixels.guide[1]).toBeGreaterThan(200);
  expect(pixels.guide[0]).toBeLessThan(70);
  expect(pixels.border[2]).toBeGreaterThan(180);
  await expect.poll(async () => (await drafts(page))[0]?.outputBytes).toBeGreaterThan(0);
  const musicAmplitude = await page.evaluate(async () => {
    const database = await new Promise<IDBDatabase>((resolve) => {
      const sessionKey = Object.keys(sessionStorage).find((key) =>
        key.startsWith("movia.session.v1:"),
      );
      if (!sessionKey) throw new Error("Missing signed-in session");
      const base = sessionKey.slice("movia.session.v1:".length);
      const session = JSON.parse(sessionStorage.getItem(sessionKey)!);
      const request = indexedDB.open(`movia-drafts:${base}:${session.user.id}`, 1);
      request.onsuccess = () => resolve(request.result);
    });
    const records = await new Promise<{ outputVideo: Blob }[]>((resolve) => {
      const request = database.transaction("videos").objectStore("videos").getAll();
      request.onsuccess = () => resolve(request.result);
    });
    database.close();
    const audio = new AudioContext();
    try {
      const decoded = await audio.decodeAudioData(await records[0].outputVideo.arrayBuffer());
      const samples = decoded.getChannelData(0);
      const offset = Math.floor(decoded.sampleRate * 0.2);
      const count = Math.min(8192, samples.length - offset);
      let real = 0;
      let imaginary = 0;
      for (let i = 0; i < count; i += 1) {
        const phase = (2 * Math.PI * 880 * i) / decoded.sampleRate;
        real += samples[offset + i] * Math.cos(phase);
        imaginary += samples[offset + i] * Math.sin(phase);
      }
      return (2 * Math.hypot(real, imaginary)) / count;
    } finally {
      await audio.close();
    }
  });
  expect(musicAmplitude).toBeGreaterThan(0.04);
  const saved = (await drafts(page))[0];
  expect(saved.bytes).toBeGreaterThan(0);
  expect(saved.guideBytes).toBeGreaterThan(0);
  expect(saved.musicBytes).toBeGreaterThan(0);
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "저장", exact: true }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toMatch(/\.mp4$|\.webm$/);
});

test("프레임 영상을 자동으로 겹쳐 표시하고 촬영 시작에 맞춰 재생한다", async ({ page }) => {
  await page.route("**/test-frame.webm", async (route) => {
    await route.fulfill({
      contentType: "video/webm",
      body: await guideFile(page, "#e41aba", true),
    });
  });
  await openStudio(page);
  await expect(page.getByText("선택한 프레임 영상이 자동으로 적용됐어요.")).toBeVisible();
  await expect(page.getByRole("button", { name: "OVERLAY", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  const dancer = page.locator(".virtual-dancer.overlay");
  await expect(dancer).toBeVisible();
  await expect(dancer).toHaveCSS("opacity", "1");
  await expect(page.locator(".camera-feed")).toHaveCSS("object-fit", "cover");
  const bounds = await dancer.evaluate((node) => {
    const frame = node.parentElement!.getBoundingClientRect();
    const region = node.getBoundingClientRect();
    return {
      frameRatio: frame.width / frame.height,
      left: (region.left - frame.left) / frame.width,
      top: (region.top - frame.top) / frame.height,
      right: (region.right - frame.left) / frame.width,
      bottom: (region.bottom - frame.top) / frame.height,
    };
  });
  expect(bounds.frameRatio).toBeCloseTo(720 / 1280, 3);
  const video = dancer.locator("video");
  await expect
    .poll(() => video.evaluate((node: HTMLVideoElement) => node.readyState))
    .toBeGreaterThanOrEqual(2);
  await page.getByRole("button", { name: "녹화 시작", exact: true }).click();
  await expect(page.getByText("REC 00:01", { exact: true })).toBeVisible();
  await expect(video).toHaveJSProperty("paused", false);
  await expect
    .poll(() => video.evaluate((node: HTMLVideoElement) => node.currentTime))
    .toBeGreaterThan(0.5);
  await page.getByRole("button", { name: "녹화 종료", exact: true }).click();
  await expect(page.getByRole("heading", { name: "영상 편집" })).toBeVisible();
  await expect.poll(async () => (await drafts(page))[0]?.guideBytes).toBeGreaterThan(0);
  await expect(page.getByText(/합성 모드: OVERLAY/)).toBeVisible();
  await page.getByRole("button", { name: "편집 미리보기 만들기" }).click();
  await expect(page.getByText(/편집 미리보기입니다/)).toBeVisible();
  const output = page.locator(".result-preview video");
  await expect(output).toHaveJSProperty("videoWidth", 720);
  const edges = await output.evaluate((video: HTMLVideoElement, box) => {
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(video, 0, 0);
    const isGuide = (x: number, y: number) => {
      const [r, g, b] = ctx.getImageData(x * canvas.width, y * canvas.height, 1, 1).data;
      return Math.abs(r - 228) < 30 && Math.abs(g - 26) < 30 && Math.abs(b - 186) < 30;
    };
    const x = (box.left + box.right) / 2;
    const y = (box.top + box.bottom) / 2;
    return [
      [isGuide(box.left - 0.01, y), isGuide(box.left + 0.01, y)],
      [isGuide(box.right + 0.01, y), isGuide(box.right - 0.01, y)],
      [isGuide(x, box.top - 0.01), isGuide(x, box.top + 0.01)],
      [isGuide(x, box.bottom + 0.01), isGuide(x, box.bottom - 0.01)],
    ];
  }, bounds);
  expect(edges).toEqual(Array(4).fill([false, true]));
});

test("프레임 불러오기에 실패하면 촬영을 막고 재시도로 복구한다", async ({ page }) => {
  let failed = false;
  await page.route("**/test-frame.webm", (route) => {
    if (failed) return route.fallback();
    failed = true;
    return route.fulfill({ status: 503, body: "unavailable" });
  });
  await openStudio(page);
  await expect(page.getByRole("alert")).toContainText("프레임 영상을 불러오지 못했어요");
  await expect(page.getByRole("button", { name: "녹화 시작", exact: true })).toBeDisabled();
  await expect(page.getByRole("button", { name: "OVERLAY", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.getByRole("button", { name: "프레임 영상 다시 불러오기" }).click();
  await expect(page.locator(".virtual-dancer.overlay canvas")).toBeVisible();
  await expect(page.getByRole("button", { name: "녹화 시작", exact: true })).toBeEnabled();
});

test("합성을 취소해도 원본을 유지하고 다시 합성할 수 있다", async ({ page }) => {
  await record(page);
  const bytes = (await drafts(page))[0].bytes;
  await page.getByRole("button", { name: "편집 미리보기 만들기" }).click();
  await page.getByRole("button", { name: "합성 취소" }).click();
  await expect(page.getByRole("alert")).toContainText("취소");
  expect((await drafts(page))[0].bytes).toBe(bytes);
  await page.getByRole("button", { name: "편집 미리보기 만들기" }).click();
  await expect(page.getByText(/편집 미리보기입니다/)).toBeVisible();
});

test("지원하지 않는 프레임도 SOLO를 선택하면 촬영하고 합성할 수 있다", async ({ page }) => {
  await page.route("**/test-frame.webm", (route) =>
    route.fulfill({ status: 200, contentType: "video/webm", body: "unsupported frame video" }),
  );
  await openStudio(page);
  await expect(page.getByRole("alert")).toContainText("프레임 영상을 재생할 수 없어요");
  await expect(page.getByRole("button", { name: "녹화 시작", exact: true })).toBeDisabled();
  await page.getByRole("button", { name: "SOLO", exact: true }).click();
  await page.getByRole("button", { name: "녹화 시작", exact: true }).click();
  await expect(page.getByText("REC 00:01", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "녹화 종료", exact: true }).click();
  await expect(page.getByRole("heading", { name: "영상 편집" })).toBeVisible();
  await page.getByRole("button", { name: "편집 미리보기 만들기" }).click();
  await expect(page.getByText(/편집 미리보기입니다/)).toBeVisible();
});

test("가이드와 음악을 실제 재생하고 촬영 시작에 맞춰 다시 시작한다", async ({ page }) => {
  await openStudio(page);
  await page
    .getByLabel("가이드 영상 선택", { exact: true })
    .setInputFiles({ name: "guide.webm", mimeType: "video/webm", buffer: await guideFile(page) });
  await page
    .getByLabel("음악 파일 선택", { exact: true })
    .setInputFiles({ name: "music.wav", mimeType: "audio/wav", buffer: musicFile() });
  const guide = page.locator(".virtual-dancer video");
  const music = page.locator(".studio-screen audio");
  await expect(guide).toHaveJSProperty("volume", 0.7);
  await expect(music).toHaveJSProperty("volume", 0.7);
  const volume = page.getByRole("slider", { name: "배경음량", exact: true });
  await volume.press("Home");
  await volume.press("ArrowRight");
  await expect(guide).toHaveJSProperty("volume", 0.05);
  await expect(music).toHaveJSProperty("volume", 0.05);

  await page.getByRole("button", { name: "가이드 재생", exact: true }).click();
  await expect(guide).toHaveJSProperty("paused", false);
  await expect(music).toHaveJSProperty("paused", false);
  await page.getByRole("button", { name: "가이드 일시정지", exact: true }).click();
  await expect(guide).toHaveJSProperty("paused", true);
  await expect(music).toHaveJSProperty("paused", true);
  await page.getByRole("button", { name: "녹화 시작", exact: true }).click();
  await expect(page.getByText("REC 00:01", { exact: true })).toBeVisible();
  const times = await page.evaluate(() => {
    const guide = document.querySelector<HTMLVideoElement>(".virtual-dancer video");
    const audio = document.querySelector<HTMLAudioElement>(".studio-screen audio");
    if (!guide || !audio) throw new Error("가이드 영상과 음원 재생 요소가 필요해요.");
    return { guide: guide.currentTime, audio: audio.currentTime };
  });
  expect(Math.abs(times.guide - times.audio)).toBeLessThan(0.3);
  expect(times.guide).toBeGreaterThan(0.5);
  await page.getByRole("button", { name: "닫기", exact: true }).click();
  await expect(page.getByRole("heading", { name: "영상 편집" })).toBeVisible();
  const referencePreview = page.locator(".reference-picker");
  await expect(referencePreview.locator("video")).toHaveJSProperty("volume", 0.05);
  await expect(referencePreview.locator("audio")).toHaveJSProperty("volume", 0.05);
});
