import { createContext, type ReactNode, useContext, useEffect, useRef, useState } from "react";

/** A new build found this soon after the page loads is applied without asking. */
const STARTUP_UPDATE_MS = 8000;

type InstallPrompt = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

type PwaState = {
  installed: boolean;
  installing: boolean;
  canInstall: boolean;
  ios: boolean;
  online: boolean;
  message: string;
  updateAvailable: boolean;
  install: () => Promise<void>;
  update: () => void;
};

const PwaContext = createContext<PwaState | null>(null);

function isStandalone() {
  return (
    window.matchMedia?.("(display-mode: standalone)").matches === true ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export function PwaProvider({ children }: { children: ReactNode }) {
  const [installed, setInstalled] = useState(isStandalone);
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  const [installing, setInstalling] = useState(false);
  const [online, setOnline] = useState(() => navigator.onLine);
  const [message, setMessage] = useState("");
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null);
  const refreshRequested = useRef(false);
  const ios =
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

  useEffect(() => {
    const beforeInstall = (event: Event) => {
      event.preventDefault();
      setPrompt(event as InstallPrompt);
      setMessage("");
    };
    const onInstalled = () => {
      setInstalled(true);
      setPrompt(null);
      setMessage("MOVIA 앱을 설치했어요.");
    };
    const syncConnection = () => setOnline(navigator.onLine);
    const syncDisplay = () => setInstalled(isStandalone());
    const display = window.matchMedia?.("(display-mode: standalone)");
    window.addEventListener("beforeinstallprompt", beforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    window.addEventListener("online", syncConnection);
    window.addEventListener("offline", syncConnection);
    display?.addEventListener("change", syncDisplay);
    return () => {
      window.removeEventListener("beforeinstallprompt", beforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
      window.removeEventListener("online", syncConnection);
      window.removeEventListener("offline", syncConnection);
      display?.removeEventListener("change", syncDisplay);
    };
  }, []);

  useEffect(() => {
    // Development stays free of cached bundles so Vite hot reload remains reliable.
    if (!import.meta.env.PROD || !("serviceWorker" in navigator) || !window.isSecureContext) return;
    let cancelled = false;
    let registration: ServiceWorkerRegistration | undefined;
    let installingWorker: ServiceWorker | null | undefined;
    const serviceWorker = navigator.serviceWorker;
    const checkUpdate = () => {
      if (!cancelled && registration?.waiting && serviceWorker.controller) {
        // Right after launch nothing can be recording yet, so apply a new build at once
        // instead of keeping a returning visitor on the old cached app.
        if (performance.now() < STARTUP_UPDATE_MS) {
          refreshRequested.current = true;
          registration.waiting.postMessage({ type: "SKIP_WAITING" });
          return;
        }
        setWaitingWorker(registration.waiting);
      }
    };
    const watchUpdate = () => {
      installingWorker?.removeEventListener("statechange", checkUpdate);
      installingWorker = registration?.installing;
      installingWorker?.addEventListener("statechange", checkUpdate);
      checkUpdate();
    };
    const onControllerChange = () => {
      setWaitingWorker(null);
      if (refreshRequested.current) {
        refreshRequested.current = false;
        window.location.reload();
      }
    };
    const base = new URL(import.meta.env.BASE_URL, window.location.href);
    serviceWorker.addEventListener("controllerchange", onControllerChange);
    void serviceWorker
      .register(new URL("sw.js", base).href, { scope: base.pathname, updateViaCache: "none" })
      .then((value) => {
        if (cancelled) return;
        registration = value;
        registration.addEventListener("updatefound", watchUpdate);
        watchUpdate();
      })
      .catch(() => {
        if (!cancelled && !serviceWorker.controller) {
          setMessage("오프라인 기능을 준비하지 못했어요. 연결 상태를 확인한 뒤 다시 열어 주세요.");
        }
      });
    return () => {
      cancelled = true;
      registration?.removeEventListener("updatefound", watchUpdate);
      installingWorker?.removeEventListener("statechange", checkUpdate);
      serviceWorker.removeEventListener("controllerchange", onControllerChange);
    };
  }, []);

  const install = async () => {
    if (!prompt || installing) return;
    setInstalling(true);
    setMessage("");
    try {
      await prompt.prompt();
      const choice = await prompt.userChoice;
      if (choice.outcome === "dismissed") setMessage("브라우저 메뉴에서도 앱을 설치할 수 있어요.");
    } catch {
      setMessage("설치 창을 열지 못했어요. 브라우저 메뉴에서 앱 설치를 선택해 주세요.");
    } finally {
      setPrompt(null);
      setInstalling(false);
    }
  };

  return (
    <PwaContext.Provider
      value={{
        installed,
        installing,
        canInstall: prompt !== null,
        ios,
        online,
        message,
        updateAvailable: waitingWorker !== null,
        install,
        update: () => {
          if (!waitingWorker) return;
          refreshRequested.current = true;
          waitingWorker.postMessage({ type: "SKIP_WAITING" });
        },
      }}
    >
      {children}
    </PwaContext.Provider>
  );
}

export function usePwa() {
  const context = useContext(PwaContext);
  if (!context) throw new Error("usePwa must be used inside PwaProvider");
  return context;
}
