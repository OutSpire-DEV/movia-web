import { useEffect, useRef, useState } from "react";

import { useLanguage } from "../i18n/language";

type GoogleIdentity = {
  initialize: (options: {
    client_id: string;
    callback: (response: { credential: string }) => void;
  }) => void;
  renderButton: (element: HTMLElement, options: { theme: "outline"; size: "large" }) => void;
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
  onCredential,
}: {
  clientId: string;
  onCredential: (credential: string) => void;
}) {
  const { t } = useLanguage();
  const host = useRef<HTMLDivElement>(null);
  const [retry, setRetry] = useState(0);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    const element = host.current;
    void loadGoogle()
      .then((identity) => {
        if (!alive || !element) return;
        identity.initialize({
          client_id: clientId,
          callback: (response) => {
            if (alive) onCredential(response.credential);
          },
        });
        identity.renderButton(element, { theme: "outline", size: "large" });
      })
      .catch(() => {
        if (alive) setFailed(true);
      });
    return () => {
      alive = false;
      element?.replaceChildren();
    };
  }, [clientId, onCredential, retry]);
  return (
    <>
      <div ref={host} />
      {failed && (
        <button
          type="button"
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
