import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach, expect, vi } from "vitest";

import { setSession } from "../services/session";

beforeEach(() => {
  localStorage.clear();
  if (expect.getState().testPath?.endsWith(".tsx"))
    localStorage.setItem("movia.language.v1", "한국어");
  setSession(null);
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
