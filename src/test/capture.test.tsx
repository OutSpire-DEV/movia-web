import "fake-indexeddb/auto";
import { Blob as NodeBlob } from "node:buffer";

import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StrictMode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import App from "../App";
import { studioFrames } from "../data/mockData";
import { api } from "../services/api";
import { clearDrafts, listDrafts } from "../storage/drafts";
import { deferred, TestMediaRecorder, TestMediaStream } from "./media";

type User = ReturnType<typeof userEvent.setup>;

describe("촬영 권한과 녹화 생명주기", () => {
  let streams: TestMediaStream[];
  let getUserMedia: ReturnType<typeof vi.fn<() => Promise<MediaStream>>>;
  let restoreMediaDevices: () => void;

  beforeEach(async () => {
    await clearDrafts();
    vi.stubGlobal("Blob", NodeBlob);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("frame video", { headers: { "Content-Type": "video/webm" } })),
    );
    streams = [];
    getUserMedia = vi.fn(async () => {
      const stream = new TestMediaStream();
      streams.push(stream);
      return stream.asMediaStream();
    });
    const original = Object.getOwnPropertyDescriptor(navigator, "mediaDevices");
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: { getUserMedia },
    });
    restoreMediaDevices = () => {
      if (original) Object.defineProperty(navigator, "mediaDevices", original);
      else Reflect.deleteProperty(navigator, "mediaDevices");
    };
    vi.stubGlobal("MediaRecorder", TestMediaRecorder);
    vi.stubGlobal(
      "URL",
      class extends URL {
        static createObjectURL = vi.fn(() => "blob:movia-test-recording");
        static revokeObjectURL = vi.fn();
      },
    );
    vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
    vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
  });

  afterEach(() => {
    restoreMediaDevices();
  });

  async function openPermission(user: User, strict = false) {
    const view = render(
      strict ? (
        <StrictMode>
          <App />
        </StrictMode>
      ) : (
        <App />
      ),
    );
    await user.click(screen.getByRole("button", { name: "건너뛰기" }));
    await user.click(screen.getByRole("button", { name: /Google로 계속하기/ }));
    await user.click(screen.getByRole("button", { name: "MOVIA 시작하기" }));
    await user.click(screen.getByRole("button", { name: "촬영" }));
    await user.click(screen.getByRole("button", { name: /선택하고 촬영 시작/ }));
    expect(screen.getByRole("button", { name: "카메라 접근 허용" })).toBeInTheDocument();
    return view;
  }

  async function openStudio(user: User, strict = false) {
    const view = await openPermission(user, strict);
    await user.click(screen.getByRole("button", { name: "카메라 접근 허용" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "녹화 시작" })).toBeEnabled());
    expect(streams.some((stream) => stream.active)).toBe(true);
    return view;
  }

  async function beginRecording() {
    // Only fake the countdown, keeping user-event's async scheduling on real timers.
    vi.useFakeTimers();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "녹화 시작" }));
    });
    for (let tick = 0; tick < 3; tick += 1) {
      await act(async () => {
        await vi.advanceTimersByTimeAsync(1000);
      });
    }
    expect(screen.getByRole("button", { name: "녹화 종료" })).toBeInTheDocument();
    vi.useRealTimers();
  }

  it("권한을 거절하면 안내를 표시하고 다시 허용하면 촬영을 준비한다", async () => {
    const user = userEvent.setup();
    getUserMedia.mockRejectedValueOnce(new DOMException("Permission denied", "NotAllowedError"));
    await openPermission(user);
    await user.click(screen.getByRole("button", { name: "카메라 접근 허용" }));

    expect(screen.getByRole("heading", { name: "카메라에 접근할 수 없어요" })).toBeInTheDocument();
    expect(screen.getByText("카메라와 마이크 권한이 차단되어 있어요.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "권한 다시 확인" }));
    expect(screen.getByRole("button", { name: "녹화 시작" })).toBeInTheDocument();
  });

  it("녹화 전에 닫으면 프레임 선택으로 돌아오고 모든 트랙을 종료한다", async () => {
    const user = userEvent.setup();
    await openStudio(user);
    await user.click(screen.getByRole("button", { name: "닫기" }));

    expect(screen.getByRole("heading", { name: "프레임 선택" })).toBeInTheDocument();
    expect(streams.every((stream) => !stream.active)).toBe(true);
    for (const stream of streams) {
      for (const track of stream.tracks) expect(track.stop).toHaveBeenCalled();
    }
  });

  it("선택한 프레임의 영상 URL을 데모보다 먼저 불러와 카메라 위에 표시한다", async () => {
    vi.spyOn(api, "listFrames").mockResolvedValue(
      studioFrames.map((frame) => ({ ...frame, videoUrl: `/frames/${frame.id}.webm` })),
    );
    const user = userEvent.setup();
    const view = await openStudio(user);
    expect(fetch).toHaveBeenCalledWith(
      "/frames/magnetic.webm",
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
    expect(view.container.querySelector(".virtual-dancer.overlay video")).toHaveAttribute(
      "src",
      "blob:movia-test-recording",
    );
    expect(screen.getByText("선택한 프레임 영상이 자동으로 적용됐어요.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "OVERLAY" })).toHaveAttribute("aria-pressed", "true");
  });

  it.each(["DUO", "OVERLAY"])(
    "%s 프레임 재생을 시작할 수 없으면 카운트다운과 녹화를 시작하지 않는다",
    async (mode) => {
      const user = userEvent.setup();
      await openStudio(user);
      await user.click(screen.getByRole("button", { name: mode }));
      vi.mocked(HTMLMediaElement.prototype.play).mockRejectedValueOnce(new Error("decode failed"));
      await user.click(screen.getByRole("button", { name: "녹화 시작" }));
      expect(
        screen.getByText("가이드나 음악을 재생하지 못했어요. 파일을 확인하고 다시 시도해 주세요."),
      ).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "녹화 시작" })).toBeEnabled();
      expect(screen.queryByRole("button", { name: "녹화 종료" })).not.toBeInTheDocument();
    },
  );

  it.each([false, true])(
    "[회귀] SOLO는 실패한 프레임을 제외하고 촬영한다 (별도 음원: %s)",
    async (withMusic) => {
      const user = userEvent.setup();
      const view = await openStudio(user);
      if (withMusic) {
        await user.upload(
          screen.getByLabelText("음악 파일 선택"),
          new File(["music"], "music.wav", { type: "audio/wav" }),
        );
      }
      await user.click(screen.getByRole("button", { name: "SOLO" }));
      const guide = view.container.querySelector<HTMLVideoElement>(".virtual-dancer video");
      expect(guide).not.toBeNull();
      fireEvent.error(guide!);
      expect(screen.getByRole("alert")).toHaveTextContent("프레임 영상을 재생할 수 없어요");
      const play = vi.mocked(HTMLMediaElement.prototype.play);
      play.mockClear();
      play.mockImplementation(function (this: HTMLMediaElement) {
        return this === guide
          ? Promise.reject(new DOMException("Unsupported frame", "NotSupportedError"))
          : Promise.resolve();
      });
      await beginRecording();
      expect(play.mock.contexts).not.toContain(guide);
      if (withMusic)
        expect(play.mock.contexts).toContain(view.container.querySelector(".studio-screen audio"));
      await user.click(screen.getByRole("button", { name: "녹화 종료" }));
      expect(await screen.findByRole("heading", { name: "영상 편집" })).toBeInTheDocument();
    },
  );

  it("SOLO에서도 선택한 음원을 재생하지 못하면 카운트다운을 시작하지 않는다", async () => {
    const user = userEvent.setup();
    const view = await openStudio(user);
    await user.upload(
      screen.getByLabelText("음악 파일 선택"),
      new File(["music"], "music.wav", { type: "audio/wav" }),
    );
    await user.click(screen.getByRole("button", { name: "SOLO" }));
    const audio = view.container.querySelector(".studio-screen audio");
    vi.mocked(HTMLMediaElement.prototype.play).mockImplementation(function (
      this: HTMLMediaElement,
    ) {
      return this === audio ? Promise.reject(new Error("audio failed")) : Promise.resolve();
    });
    await user.click(screen.getByRole("button", { name: "녹화 시작" }));
    expect(
      screen.getByText("가이드나 음악을 재생하지 못했어요. 파일을 확인하고 다시 시도해 주세요."),
    ).toBeInTheDocument();
    expect(view.container.querySelector(".countdown-overlay")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "녹화 시작" })).toBeEnabled();
  });

  it("정상 녹화 종료 시 편집 화면을 표시하고 카메라를 끈다", async () => {
    const user = userEvent.setup();
    await openStudio(user);
    await beginRecording();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "녹화 종료" }));
    });

    expect(screen.getByRole("heading", { name: "영상 편집" })).toBeInTheDocument();
    expect(streams.every((stream) => !stream.active)).toBe(true);
    expect(URL.createObjectURL).toHaveBeenCalledWith(expect.any(Blob));
  });

  it("StrictMode에서도 녹화 후 스트림과 각 영상 URL을 한 번씩 정리한다", async () => {
    let nextUrl = 0;
    vi.mocked(URL.createObjectURL).mockImplementation(() => `blob:strict-${++nextUrl}`);
    const user = userEvent.setup();
    const view = await openStudio(user, true);
    await beginRecording();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "녹화 종료" }));
    });
    expect(screen.getByRole("heading", { name: "영상 편집" })).toBeInTheDocument();
    view.unmount();
    expect(streams.every((stream) => !stream.active)).toBe(true);
    for (const { value: url } of vi.mocked(URL.createObjectURL).mock.results) {
      expect(
        vi.mocked(URL.revokeObjectURL).mock.calls.filter(([value]) => value === url),
      ).toHaveLength(1);
    }
  });

  it("[회귀] 권한 요청 중 촬영을 취소하면 나중에 도착한 스트림도 종료한다", async () => {
    const user = userEvent.setup();
    const pending = deferred<MediaStream>();
    const lateStream = new TestMediaStream();
    getUserMedia.mockReturnValueOnce(pending.promise);
    await openPermission(user);
    await user.click(screen.getByRole("button", { name: "카메라 접근 허용" }));
    expect(getUserMedia).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole("button", { name: "나중에 하기" }));
    expect(screen.queryByRole("button", { name: "카메라 접근 허용" })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "추천 챌린지" })).toBeInTheDocument();

    await act(async () => {
      pending.resolve(lateStream.asMediaStream());
      await pending.promise;
    });

    expect(lateStream.active).toBe(false);
  });

  it("[회귀] 카메라 전환 중 닫으면 늦게 도착한 스트림도 종료한다", async () => {
    const user = userEvent.setup();
    const pending = deferred<MediaStream>();
    const lateStream = new TestMediaStream();
    await openStudio(user);
    getUserMedia.mockReturnValueOnce(pending.promise);
    await user.click(screen.getByRole("button", { name: "전환" }));
    expect(screen.getByRole("button", { name: "녹화 시작" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "닫기" }));
    expect(screen.getByRole("heading", { name: "프레임 선택" })).toBeInTheDocument();

    await act(async () => {
      pending.resolve(lateStream.asMediaStream());
      await pending.promise;
    });

    expect(lateStream.active).toBe(false);
  });

  it("녹화 중 닫아도 영상을 버리지 않고 편집 화면과 보관함에 유지한다", async () => {
    const user = userEvent.setup();
    await openStudio(user);
    await beginRecording();
    await user.click(screen.getByRole("button", { name: "닫기" }));
    expect(await screen.findByRole("heading", { name: "영상 편집" })).toBeInTheDocument();
    await waitFor(async () => expect(await listDrafts()).toHaveLength(1));
    expect(streams.every((stream) => !stream.active)).toBe(true);
    expect((await listDrafts())[0].video.size).toBeGreaterThan(0);
  });

  it("카운트다운 중 취소하면 녹화를 시작하지 않고 새 촬영을 준비한다", async () => {
    const user = userEvent.setup();
    await openStudio(user);
    vi.useFakeTimers();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "녹화 시작" }));
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    fireEvent.click(screen.getByRole("button", { name: "닫기" }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });
    expect(screen.getByRole("heading", { name: "프레임 선택" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "권한 설정" })).not.toBeInTheDocument();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:movia-test-recording");
    expect(streams.every((stream) => !stream.active)).toBe(true);
    vi.useRealTimers();

    fireEvent.click(screen.getByRole("button", { name: /선택하고 촬영 시작/ }));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "카메라 접근 허용" }));
    });
    await waitFor(() => expect(screen.getByRole("button", { name: "녹화 시작" })).toBeEnabled());
  });

  it("재촬영하면 이전 영상 URL을 해제하면서 새 카메라 스트림은 유지한다", async () => {
    const user = userEvent.setup();
    await openStudio(user);
    await beginRecording();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "녹화 종료" }));
    });
    expect(screen.getByRole("heading", { name: "영상 편집" })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("button", { name: "재촬영" })).toBeEnabled());
    await user.click(screen.getByRole("button", { name: "재촬영" }));
    await screen.findByRole("button", { name: "녹화 시작" });

    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:movia-test-recording");
    expect(streams.filter((stream) => stream.active)).toHaveLength(1);
    expect(screen.getByRole("button", { name: "녹화 시작" })).toBeEnabled();
    await beginRecording();
    expect(streams.some((stream) => stream.active)).toBe(true);
  });

  it.each([
    ["video/mp4", "mp4"],
    ["video/webm", "webm"],
  ])("%s 녹화 결과를 올바른 파일 확장자로 저장한다", async (mimeType, extension) => {
    vi.stubGlobal(
      "MediaRecorder",
      class extends TestMediaRecorder {
        override readonly mimeType = mimeType;
      },
    );
    const downloads: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      downloads.push(this.download);
    });
    const user = userEvent.setup();
    await openStudio(user);
    await beginRecording();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "녹화 종료" }));
    });
    fireEvent.click(screen.getByRole("button", { name: "저장" }));

    expect(URL.createObjectURL).toHaveBeenCalledWith(expect.objectContaining({ type: mimeType }));
    expect(downloads).toEqual([`movia-magnetic.${extension}`]);
  });

  it("취소한 권한 요청이 늦게 실패해도 현재 프레임 선택 화면을 바꾸지 않는다", async () => {
    const user = userEvent.setup();
    const pending = deferred<MediaStream>();
    getUserMedia.mockReturnValueOnce(pending.promise);
    await openPermission(user);
    await user.click(screen.getByRole("button", { name: "카메라 접근 허용" }));
    await user.click(screen.getByRole("button", { name: "뒤로" }));
    expect(screen.getByRole("heading", { name: "프레임 선택" })).toBeInTheDocument();

    await act(async () => {
      pending.reject(new DOMException("Permission denied", "NotAllowedError"));
      await pending.promise.catch(() => {});
    });

    expect(screen.getByRole("heading", { name: "프레임 선택" })).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "카메라에 접근할 수 없어요" }),
    ).not.toBeInTheDocument();
  });
});
