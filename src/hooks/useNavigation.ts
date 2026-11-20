import { useEffect, useState } from "react";

import type { Challenge, Creator, Route, Screen } from "../types";

const ONBOARDING_STORAGE_KEY = "movia.onboarding.v1";

function initialRoutes(): Route[] {
  try {
    if (localStorage.getItem(ONBOARDING_STORAGE_KEY) === "done") {
      return [{ screen: "login" }];
    }
  } catch {
    // Show the introduction when browser storage is unavailable.
  }
  return [{ screen: "onboarding" }];
}

export function useNavigation() {
  const [routes, setRoutes] = useState<Route[]>(initialRoutes);
  const route = routes[routes.length - 1];
  const screen = route.screen;
  const mainScreens: Screen[] = ["home", "explore", "challenges", "my"];
  const reset = (next: Exclude<Screen, "detail" | "profile">) => {
    setRoutes([{ screen: next }]);
  };
  const finishOnboarding = () => {
    try {
      localStorage.setItem(ONBOARDING_STORAGE_KEY, "done");
    } catch {
      // Continue to login when browser storage is unavailable.
    }
    reset("login");
  };
  const open = (next: Screen) => {
    if (next === "detail" || next === "profile") return;
    const nextRoute: Route = { screen: next };
    setRoutes((history) => (mainScreens.includes(next) ? [nextRoute] : [...history, nextRoute]));
  };
  const openDetail = (challenge: Challenge) => {
    setRoutes((history) => [...history, { screen: "detail", challenge }]);
  };
  const openProfile = (creator: Creator) => {
    setRoutes((history) => [...history, { screen: "profile", creator }]);
  };
  const goBack = () => {
    setRoutes((history) => (history.length > 1 ? history.slice(0, -1) : [{ screen: "home" }]));
  };
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, []);
  return {
    route,
    screen,
    mainScreens,
    reset,
    finishOnboarding,
    open,
    openDetail,
    openProfile,
    goBack,
  };
}
