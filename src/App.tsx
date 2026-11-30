import { type ComponentProps, useEffect, useState, useSyncExternalStore } from "react";

import { PwaStatus } from "./components/PwaStatus";
import { initialLanguage, LanguageContext, languageKey, languages } from "./i18n/language";
import { Login } from "./pages/Login";
import { Onboarding } from "./pages/Onboarding";
import { ServerApp } from "./pages/server/ServerApp";
import { getSession, subscribeSession } from "./services/session";
import { PwaProvider } from "./state/PwaProvider";
import { ThemeProvider } from "./state/ThemeProvider";

export default function App() {
  const session = useSyncExternalStore(subscribeSession, getSession);
  const [language, setLanguage] = useState(initialLanguage);
  useEffect(() => {
    document.documentElement.lang = languages[language];
    try {
      localStorage.setItem(languageKey, language);
    } catch {
      // Keep the selected language for this session when device storage is blocked.
    }
  }, [language]);

  return (
    <LanguageContext.Provider value={language}>
      <ThemeProvider>
        <PwaProvider>
          {session ? (
            <ServerApp key={session.user.id} session={session} />
          ) : (
            <Welcome setLanguage={setLanguage} />
          )}
        </PwaProvider>
      </ThemeProvider>
    </LanguageContext.Provider>
  );
}

function Welcome({ setLanguage }: ComponentProps<typeof Login>) {
  const [introduced, setIntroduced] = useState(() => {
    try {
      return localStorage.getItem("movia.onboarding.v1") === "done";
    } catch {
      return false;
    }
  });
  function finishOnboarding() {
    try {
      localStorage.setItem("movia.onboarding.v1", "done");
    } catch {
      // Continue to sign-in when device storage is blocked.
    }
    setIntroduced(true);
  }
  return (
    <div className="app-shell">
      <PwaStatus />
      {introduced ? <Login setLanguage={setLanguage} /> : <Onboarding onDone={finishOnboarding} />}
    </div>
  );
}
