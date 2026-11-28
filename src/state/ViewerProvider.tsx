import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

import {
  isLanguage,
  type Language,
  LanguageContext,
  languageKey,
  languages,
  storedLanguage,
  translator,
} from "../i18n/language";
import { api as defaultApi } from "../services/api";
import type { ApiClient, Preferences, ViewerState } from "../types/api";

export const VIEWER_CACHE_KEY = "movia.viewer.cache.v1";
const defaultPreferences: Preferences = { country: "대한민국", language: "English" };

function normalizeViewer(value: unknown): ViewerState {
  const source = value && typeof value === "object" ? (value as Partial<ViewerState>) : {};
  const strings = (items: unknown) =>
    Array.isArray(items)
      ? [...new Set(items.filter((item): item is string => typeof item === "string"))]
      : [];
  return {
    followerCount: source.followerCount,
    likedChallengeIds: strings(source.likedChallengeIds),
    savedChallengeIds: strings(source.savedChallengeIds),
    followedCreatorNames: strings(source.followedCreatorNames),
    preferences: {
      country:
        typeof source.preferences?.country === "string"
          ? source.preferences.country
          : defaultPreferences.country,
      language: isLanguage(source.preferences?.language)
        ? source.preferences.language
        : defaultPreferences.language,
    },
  };
}

function loadCachedViewer(): { viewer: ViewerState; dirty: boolean } {
  try {
    const cached: unknown = JSON.parse(localStorage.getItem(VIEWER_CACHE_KEY) ?? "null");
    if (cached && typeof cached === "object" && "viewer" in cached) {
      return {
        viewer: normalizeViewer(cached.viewer),
        dirty: "dirty" in cached && cached.dirty === true,
      };
    }
    return {
      viewer: normalizeViewer(JSON.parse(localStorage.getItem("movia.viewer.v1") ?? "null")),
      dirty: false,
    };
  } catch {
    return { viewer: normalizeViewer(null), dirty: false };
  }
}

function cacheViewer(viewer: ViewerState, dirty: boolean) {
  try {
    localStorage.setItem(VIEWER_CACHE_KEY, JSON.stringify({ viewer, dirty }));
  } catch {
    // A blocked/full browser cache must not prevent API-backed activity updates.
  }
}

type ViewerContextValue = ViewerState & {
  initialized: boolean;
  pending: boolean;
  error: string | null;
  toggleLike: (id: string) => Promise<boolean>;
  toggleSaved: (id: string) => Promise<boolean>;
  toggleFollow: (name: string) => Promise<boolean>;
  setLanguage: (language: Language) => void;
  updatePreferences: (preferences: Preferences) => Promise<boolean>;
};

const ViewerContext = createContext<ViewerContextValue | null>(null);

export function ViewerProvider({
  children,
  api = defaultApi,
}: {
  children: ReactNode;
  api?: ApiClient;
}) {
  const [initialCache] = useState(loadCachedViewer);
  const [state, setState] = useState(() => ({
    ...initialCache.viewer,
    preferences: {
      ...initialCache.viewer.preferences,
      language: storedLanguage() ?? initialCache.viewer.preferences.language,
    },
  }));
  const language = isLanguage(state.preferences.language) ? state.preferences.language : "English";
  const t = translator(language);
  useEffect(() => {
    document.documentElement.lang = languages[language];
  }, [language]);
  const [initialized, setInitialized] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(
    initialCache.dirty ? "아직 동기화하지 못한 변경 사항이 있어요." : null,
  );
  const stateRef = useRef(state);
  const dirtyRef = useRef(initialCache.dirty);
  const revisionRef = useRef(0);
  const mountedRef = useRef(false);
  const queuedRef = useRef<Promise<unknown>>(Promise.resolve());
  const pendingCountRef = useRef(0);
  const failureModeRef = useRef<"load" | "save" | null>(initialCache.dirty ? "save" : null);
  const loadControllerRef = useRef<AbortController | null>(null);
  const saveControllersRef = useRef(new Set<AbortController>());
  const generationRef = useRef(0);

  const publishState = useCallback((next: ViewerState, dirty = false) => {
    stateRef.current = next;
    dirtyRef.current = dirty;
    setState(next);
    cacheViewer(next, dirty);
  }, []);

  const load = useCallback(() => {
    loadControllerRef.current?.abort();
    const controller = new AbortController();
    loadControllerRef.current = controller;
    const revision = revisionRef.current;
    // Normalize synchronous adapter failures into asynchronous request failures too.
    return Promise.resolve()
      .then(() => api.getViewer({ signal: controller.signal }))
      .then((loaded) => {
        if (!mountedRef.current || controller.signal.aborted) return false;
        if (revision === revisionRef.current && !dirtyRef.current) {
          const next = normalizeViewer(loaded);
          next.preferences.language = stateRef.current.preferences.language;
          publishState(next);
          failureModeRef.current = null;
          setError(null);
        }
        return true;
      })
      .catch((cause: unknown) => {
        if (!mountedRef.current || controller.signal.aborted) return false;
        if (revision === revisionRef.current && !dirtyRef.current) {
          failureModeRef.current = "load";
          setError(cause instanceof Error ? cause.message : "내 활동을 불러오지 못했어요.");
        }
        return false;
      })
      .finally(() => {
        if (mountedRef.current && !controller.signal.aborted) setInitialized(true);
      });
  }, [api, publishState]);

  useEffect(() => {
    mountedRef.current = true;
    const saveControllers = saveControllersRef.current;
    void load();
    return () => {
      mountedRef.current = false;
      generationRef.current += 1;
      loadControllerRef.current?.abort();
      saveControllers.forEach((controller) => {
        controller.abort();
      });
    };
  }, [load]);

  const save = useCallback(
    (next: ViewerState): Promise<boolean> => {
      const revision = ++revisionRef.current;
      const generation = generationRef.current;
      publishState(next, true);
      pendingCountRef.current += 1;
      setPending(true);
      const operation = queuedRef.current
        .catch(() => {})
        .then(async () => {
          const controller = new AbortController();
          try {
            if (!mountedRef.current || generation !== generationRef.current) return false;
            saveControllersRef.current.add(controller);
            const saved = await api.updateViewer(next, { signal: controller.signal });
            if (
              mountedRef.current &&
              generation === generationRef.current &&
              !controller.signal.aborted &&
              revision === revisionRef.current
            ) {
              const nextState = normalizeViewer(saved);
              nextState.preferences.language = stateRef.current.preferences.language;
              publishState(nextState);
              failureModeRef.current = null;
              setError(null);
            }
            return true;
          } catch (cause) {
            if (
              mountedRef.current &&
              generation === generationRef.current &&
              !controller.signal.aborted &&
              revision === revisionRef.current
            ) {
              failureModeRef.current = "save";
              setError(cause instanceof Error ? cause.message : "내 활동을 저장하지 못했어요.");
            }
            return false;
          } finally {
            saveControllersRef.current.delete(controller);
            pendingCountRef.current -= 1;
            if (mountedRef.current) setPending(pendingCountRef.current > 0);
          }
        });
      queuedRef.current = operation;
      return operation;
    },
    [api, publishState],
  );

  const toggle = (
    field: "likedChallengeIds" | "savedChallengeIds" | "followedCreatorNames",
    id: string,
  ) => {
    const previous = stateRef.current;
    const values = previous[field];
    return save({
      ...previous,
      [field]: values.includes(id) ? values.filter((value) => value !== id) : [...values, id],
    });
  };
  const retry = () =>
    failureModeRef.current === "load" && revisionRef.current === 0
      ? load()
      : save(stateRef.current);

  return (
    <LanguageContext.Provider value={language}>
      <ViewerContext.Provider
        value={{
          ...state,
          initialized,
          pending,
          error,
          toggleLike: (id) => toggle("likedChallengeIds", id),
          toggleSaved: (id) => toggle("savedChallengeIds", id),
          toggleFollow: (name) => toggle("followedCreatorNames", name),
          setLanguage: (language) => {
            try {
              localStorage.setItem(languageKey, language);
            } catch {
              // The current session still uses the selected language when storage is blocked.
            }
            publishState(
              {
                ...stateRef.current,
                preferences: { ...stateRef.current.preferences, language },
              },
              dirtyRef.current,
            );
          },
          updatePreferences: (preferences) => {
            if (isLanguage(preferences.language)) {
              try {
                localStorage.setItem(languageKey, preferences.language);
              } catch {
                // The current session still uses the selected language when storage is blocked.
              }
            }
            return save({ ...stateRef.current, preferences });
          },
        }}
      >
        {error && (
          <aside
            className="mx-auto max-w-[430px] border-b border-rose-400/40 bg-rose-950 px-4 py-3 text-sm text-white"
            role="alert"
          >
            <p>{t(error)}</p>
            <p className="mt-1">{t("이 기기의 변경 사항을 아직 동기화하지 못했어요.")}</p>
            <button
              type="button"
              className="mt-2 rounded-lg border px-3 py-2"
              onClick={() => void retry()}
              disabled={pending}
            >
              {t("내 활동 다시 동기화")}
            </button>
          </aside>
        )}
        {children}
      </ViewerContext.Provider>
    </LanguageContext.Provider>
  );
}

export function useViewer() {
  const viewer = useContext(ViewerContext);
  if (!viewer) throw new Error("useViewer must be used inside ViewerProvider");
  return viewer;
}
