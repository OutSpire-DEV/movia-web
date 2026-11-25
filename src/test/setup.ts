import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach, expect, vi } from "vitest";

import { resetMock } from "../services/mock";

beforeEach(() => {
  localStorage.clear();
  if (expect.getState().testPath?.endsWith(".tsx"))
    localStorage.setItem("movia.language.v1", "한국어");
  resetMock();
  window.history.replaceState(null, "", "/");
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
});

afterEach(() => {
  // Unmount while media mocks are still installed so stream cleanup runs normally.
  cleanup();
  if (vi.isFakeTimers()) vi.clearAllTimers();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
