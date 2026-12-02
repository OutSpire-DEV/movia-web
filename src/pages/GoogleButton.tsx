import { useEffect, useRef, useState } from "react";

import { useLanguage } from "../i18n/language";

type GoogleIdentity = {
  initialize: (options: {
    client_id: string;
    callback: (response: { credential: string }) => void;
  }) => void;
  renderButton: (
    element: HTMLElement,
    options: { theme: "outline"; size: "large"; width?: string },
  ) => void;
};
declare global {
  interface Window {
    google?: { accounts: { id: GoogleIdentity } };
  }
}
let loading: Promise<GoogleIdentity> | undefined;
function loadGoogle() {
  if (window.google?.accounts.id) return Promise.resolve(window.google.accounts.id);
  loading ??= new Promise<GoogleIdentity>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.onload = () =>
      window.google?.accounts.id ? resolve(window.google.accounts.id) : reject(new Error());
    script.onerror = () => {
      script.remove();
      reject(new Error());
    };
    document.head.append(script);
  }).catch((error: unknown) => {
    loading = undefined;
    throw error;
  });
  return loading;
}

export function GoogleButton({
  clientId,
  matchLoginButton = false,
  onCredential,
}: {
  clientId: string;
  matchLoginButton?: boolean;
  onCredential: (credential: string) => void;
}) {
  const { t } = useLanguage();
  const host = useRef<HTMLDivElement>(null);
  const [retry, setRetry] = useState(0);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    const element = host.current;
    let observer: ResizeObserver | undefined;
    const focusEvents = new AbortController();
    let focusUpdate = 0;
    const showRetry = () => {
      if (!alive) return;
      observer?.disconnect();
      setFailed(true);
    };
    void loadGoogle()
      .then((identity) => {
        if (!alive || !element) return;
        identity.initialize({
          client_id: clientId,
          callback: (response) => {
            if (alive) onCredential(response.credential);
          },
        });
        const options = { theme: "outline", size: "large" } as const;
        if (!matchLoginButton) {
          identity.renderButton(element, options);
          return;
        }

        // Focus inside Google's iframe does not match :focus-within on the host.
        const updateFrameFocus = () => {
          cancelAnimationFrame(focusUpdate);
          focusUpdate = requestAnimationFrame(() => {
            const active = document.activeElement;
            element.toggleAttribute(
              "data-frame-focused",
              active instanceof HTMLIFrameElement &&
                element.contains(active) &&
                document.hasFocus(),
            );
          });
        };
        window.addEventListener("blur", updateFrameFocus, { signal: focusEvents.signal });
        window.addEventListener("focus", updateFrameFocus, { signal: focusEvents.signal });

        let renderedWidth = 0;
        observer = new ResizeObserver(([entry]) => {
          const width = Math.min(400, Math.floor(entry.contentRect.width));
          if (!alive || width <= 0 || width === renderedWidth) return;
          renderedWidth = width;
          element.removeAttribute("data-frame-focused");
          element.replaceChildren();
          try {
            identity.renderButton(element, { ...options, width: String(width) });
          } catch {
            showRetry();
          }
        });
        observer.observe(element);
      })
      .catch(showRetry);
    return () => {
      alive = false;
      observer?.disconnect();
      focusEvents.abort();
      cancelAnimationFrame(focusUpdate);
      element?.removeAttribute("data-frame-focused");
      element?.replaceChildren();
    };
  }, [clientId, matchLoginButton, onCredential, retry]);
  return (
    <>
      <div
        ref={host}
        className={matchLoginButton ? "login-google-button" : undefined}
        hidden={failed}
      />
      {failed && (
        <button
          type="button"
          className={matchLoginButton ? "social google" : undefined}
          onClick={() => {
            setFailed(false);
            setRetry((value) => value + 1);
          }}
        >
          {t("Google 로그인 다시 불러오기")}
        </button>
      )}
    </>
  );
}
