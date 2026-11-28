import "fake-indexeddb/auto";
import { Blob as NodeBlob } from "node:buffer";

import { expect, it } from "vitest";

import { clearDrafts, getDraft, listDrafts } from "../storage/drafts";

it("기존 DUO 초안을 원본·미리보기를 보존한 OVERLAY 초안으로 읽는다", async () => {
  await clearDrafts();
  const video = new NodeBlob(["camera"], { type: "video/webm" });
  const outputVideo = new NodeBlob(["old preview"], { type: "video/webm" });
  const database = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("movia-drafts", 1);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction("videos", "readwrite");
      transaction.objectStore("videos").put({
        id: "old-draft",
        challengeId: "magnetic",
        frameId: "magnetic",
        mode: "duo",
        title: "Saved dance",
        privacy: "private",
        duration: 4,
        video,
        outputVideo,
        createdAt: "2026-11-20T00:00:00Z",
        updatedAt: "2026-11-20T00:00:00Z",
      });
      transaction.oncomplete = () => resolve();
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    database.close();
  }
  const draft = await getDraft("old-draft");
  expect(draft).toMatchObject({ id: "old-draft", mode: "overlay", title: "Saved dance" });
  expect(draft?.video.size).toBe(video.size);
  expect(draft?.outputVideo?.size).toBe(outputVideo.size);
  expect((await listDrafts())[0].mode).toBe("overlay");
});
