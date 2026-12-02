import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

import { formatLocale, LocaleContext, useLanguage } from "../i18n/language";
import {
  type ApiClient,
  defaultPreferences,
  type Preferences,
  type ViewerData,
  type ViewerProfile,
  type ViewerState,
} from "../types/api";

function normalizeViewer(value: unknown): ViewerState {
  const source = value && typeof value === "object" ? (value as Partial<ViewerState>) : {};
  const profile = source.profile;
  const country = source.preferences?.country;
  return {
    profile: {
      nickname: typeof profile?.nickname === "string" ? profile.nickname.trim().slice(0, 20) : "",
      bio: typeof profile?.bio === "string" ? profile.bio.trim().slice(0, 150) : "",
      ...(typeof profile?.avatarUrl === "string" ? { avatarUrl: profile.avatarUrl } : {}),
    },
    followerCount: source.followerCount,
    followingCount: source.followingCount,
    preferences: {
      country: typeof country === "string" && country.trim() ? country : defaultPreferences.country,
      language: defaultPreferences.language,
    },
  };
}

function toViewerData(viewer: ViewerState): ViewerData {
  return { ...viewer, preferences: { country: viewer.preferences.country } };
}

type ViewerContextValue = ViewerState & {
  reloadViewer: () => Promise<boolean>;
  initialized: boolean;
  pending: boolean;
  error: string | null;
  updateProfile: (
    profile: ViewerProfile,
    country: Preferences["country"],
    avatar?: Blob,
  ) => Promise<boolean>;
};

const ViewerContext = createContext<ViewerContextValue | null>(null);

export function ViewerProvider({ children, api }: { children: ReactNode; api: ApiClient }) {
  const [state, setState] = useState(() => normalizeViewer(null));
  const { language, t } = useLanguage();
  const { country } = state.preferences;
  const locale =
    language === "English" && (country === "인도" || country === "IN")
      ? "en-IN"
      : formatLocale(language);
  const [initialized, setInitialized] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const stateRef = useRef(state);
  const dirtyRef = useRef(false);
  const avatarRef = useRef<Blob | undefined>(undefined);
  const revisionRef = useRef(0);
  const mountedRef = useRef(false);
  const queuedRef = useRef<Promise<unknown>>(Promise.resolve());
  const pendingCountRef = useRef(0);
  const failureModeRef = useRef<"load" | "save" | null>(null);
  const loadControllerRef = useRef<AbortController | null>(null);
  const saveControllersRef = useRef(new Set<AbortController>());
  const generationRef = useRef(0);

  const publishState = useCallback((next: ViewerState, dirty = false) => {
    stateRef.current = next;
    dirtyRef.current = dirty;
    setState(next);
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
    (next: ViewerState, avatar?: Blob): Promise<boolean> => {
      avatarRef.current = avatar;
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
            const saved = await api.updateViewer(toViewerData(next), {
              signal: controller.signal,
              ...(avatar ? { avatar } : {}),
            });
            if (
              mountedRef.current &&
              generation === generationRef.current &&
              !controller.signal.aborted &&
              revision === revisionRef.current
            ) {
              const nextState = normalizeViewer(saved);
              nextState.preferences.language = stateRef.current.preferences.language;
              avatarRef.current = undefined;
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

  const retry = () =>
    failureModeRef.current === "load" && revisionRef.current === 0
      ? load()
      : save(stateRef.current, avatarRef.current);

  return (
    <LocaleContext.Provider value={locale}>
      <ViewerContext.Provider
        value={{
          ...state,
          preferences: { ...state.preferences, language },
          reloadViewer: load,
          initialized,
          pending,
          error,
          updateProfile: (profile, country, avatar) => {
            const nickname = profile.nickname.trim();
            const bio = profile.bio.trim();
            if (nickname.length > 20 || bio.length > 150 || country?.trim() === "") {
              setError("닉네임은 20자, 소개는 150자 이내로 입력해 주세요.");
              return Promise.resolve(false);
            }
            return save(
              {
                ...stateRef.current,
                profile: {
                  nickname,
                  bio,
                  ...(profile.avatarUrl ? { avatarUrl: profile.avatarUrl } : {}),
                },
                preferences: { ...stateRef.current.preferences, country },
              },
              avatar,
            );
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
    </LocaleContext.Provider>
  );
}

export function useViewer() {
  const viewer = useContext(ViewerContext);
  if (!viewer) throw new Error("useViewer must be used inside ViewerProvider");
  return viewer;
}
