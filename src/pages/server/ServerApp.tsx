import { useCallback, useEffect, useMemo, useState } from "react";

import { BottomNav } from "../../components/BottomNav";
import { PwaStatus } from "../../components/PwaStatus";
import { RequestState } from "../../components/RequestState";
import { CaptureById, type VideoDraft } from "../../features/capture";
import { useApiResource } from "../../hooks/useApiResource";
import { useLanguage } from "../../i18n/language";
import { backendApi } from "../../services/api";
import { createApiClient } from "../../services/apiClient";
import { createServerRuntime } from "../../services/serverRuntime";
import { backendApiBaseUrl, getSession, setSession } from "../../services/session";
import { CatalogProvider } from "../../state/CatalogProvider";
import { ViewerProvider } from "../../state/ViewerProvider";
import { linkGuestDrafts } from "../../storage/drafts";
import type { MyCollection } from "../../types";
import type { AuthSession } from "../../types/user";
import { GoogleButton } from "../GoogleButton";
import { LibraryPage } from "../LibraryPage";
import { MyPage } from "../MyPage";
import {
  type BrowseLinks,
  Discover,
  FrameRow,
  HotBoard,
  Notifications,
  PostRow,
  ServerHome,
} from "./Browse";
import { Channel, FrameDetails, PostDetails, UserProfile } from "./Details";
import { EditDetails, Edits } from "./Edits";
import { PageList, ServerContext, useAction, useServer } from "./shared";
import { ServerStudio } from "./Studio";

type Tab = "home" | "explore" | "challenges" | "my";
type Route =
  | { page: Tab | "library" | "picker" | "notifications" | "studio" | "edits" }
  | { page: "post" | "frame" | "creator" | "user" | "edit"; id: string }
  | { page: "capture"; id: string; draft?: VideoDraft };

export function ServerApp({ session }: { session: AuthSession }) {
  const server = useMemo(
    () =>
      createApiClient({
        baseUrl: backendApiBaseUrl,
        getAccessToken: () =>
          getSession()?.accessToken === session.accessToken ? session.accessToken : null,
        onUnauthorized: (token) => {
          if (getSession()?.accessToken === token) setSession(null);
        },
      }),
    [session],
  );
  const client = useMemo(
    () => createServerRuntime(server, `${backendApiBaseUrl}:${session.user.id}`),
    [server, session.user.id],
  );
  return (
    <ServerContext.Provider value={server}>
      <ViewerProvider api={client}>
        <CatalogProvider client={client}>
          <Screens myId={session.user.id} />
        </CatalogProvider>
      </ViewerProvider>
    </ServerContext.Provider>
  );
}

function Screens({ myId }: { myId: string }) {
  const [routes, setRoutes] = useState<Route[]>([{ page: "home" }]);
  const [collection, setCollection] = useState<MyCollection>("mine");
  const rootPage = routes[0].page;
  const route = routes[routes.length - 1];
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [route]);
  const open = (next: Route) => setRoutes((history) => [...history, next]);
  const back = () =>
    setRoutes((history) => (history.length > 1 ? history.slice(0, -1) : [{ page: "home" }]));
  const links: BrowseLinks = {
    frame: (id) => open({ page: "frame", id }),
    post: (id) => open({ page: "post", id }),
    creator: (id) => open({ page: "creator", id }),
    user: (id) => open({ page: "user", id }),
    capture: (id) => open({ page: "capture", id }),
  };
  const resume = (draft: VideoDraft) => open({ page: "capture", id: draft.frameId, draft });
  const api = useServer();
  const { t } = useLanguage();
  const savedFrames = (
    <PageList load={api.listSavedFrames}>
      {(frame) => <FrameRow frame={frame} links={links} />}
    </PageList>
  );
  const savedPosts = (
    <PageList load={api.listSavedPosts}>{(post) => <PostRow post={post} links={links} />}</PageList>
  );
  let content;
  switch (route.page) {
    case "home":
      content = (
        <ServerHome links={links} onNotifications={() => open({ page: "notifications" })} />
      );
      break;
    case "explore":
    case "picker":
      content = (
        <Discover
          key={route.page}
          links={links}
          picker={route.page === "picker"}
          back={route.page === "picker" ? back : undefined}
        />
      );
      break;
    case "notifications":
      content = <Notifications back={back} />;
      break;
    case "challenges":
      content = <HotBoard links={links} />;
      break;
    case "user":
      content = <UserProfile key={route.id} {...route} links={links} back={back} myId={myId} />;
      break;
    case "creator":
      content = <Channel key={route.id} {...route} links={links} back={back} myId={myId} />;
      break;
    case "frame":
      content = <FrameDetails key={route.id} {...route} links={links} back={back} />;
      break;
    case "post":
      content = <PostDetails key={route.id} {...route} links={links} back={back} myId={myId} />;
      break;
    case "studio":
      content = <ServerStudio back={back} />;
      break;
    case "edits":
      content = <Edits back={back} openEdit={(id) => open({ page: "edit", id })} />;
      break;
    case "edit":
      content = <EditDetails key={route.id} id={route.id} back={back} post={links.post} />;
      break;
    case "library":
      content = (
        <LibraryPage
          onBack={back}
          onResumeDraft={resume}
          onOpenDetail={(item) => links.frame(item.id)}
          onEdits={() => open({ page: "edits" })}
          savedFrames={savedFrames}
          favorites={savedPosts}
        />
      );
      break;
    case "my":
      content = (
        <MyPage
          collection={collection}
          onChangeCollection={setCollection}
          onEdit={resume}
          onLibrary={() => open({ page: "library" })}
          onCreator={() => open({ page: "studio" })}
          accountSettings={<AccountSettings />}
          savedContent={
            <section className="home-section">
              <h3>{t("영상")}</h3>
              {savedPosts}
              <h3>{t("프레임")}</h3>
              {savedFrames}
            </section>
          }
          onOpenPost={links.post}
        />
      );
      break;
    case "capture":
      content = (
        <CaptureById
          key={`${route.id}:${route.draft?.id ?? "new"}`}
          challengeId={route.id}
          draft={route.draft}
          onClose={back}
          onCompleteAction={(a) => {
            if (a.type === "startChallenge") {
              setRoutes((h) => [...h.slice(0, -1), { page: "capture", id: a.challengeId }]);
              return;
            }
            setCollection("mine");
            setRoutes([{ page: a.type === "goHome" ? "home" : "my" }]);
          }}
        />
      );
      break;
  }
  return (
    <div className="app-shell">
      <PwaStatus />
      {content}
      {(rootPage === "home" ||
        rootPage === "my" ||
        rootPage === "challenges" ||
        rootPage === "explore") &&
        (route.page === rootPage ||
          route.page === "creator" ||
          route.page === "user" ||
          route.page === "frame") && (
          <BottomNav
            active={rootPage}
            onNav={(page) => setRoutes([{ page }])}
            onCapture={() => open({ page: "picker" })}
          />
        )}
    </div>
  );
}

function AccountSettings() {
  const api = useServer();
  const { t } = useLanguage();
  const action = useAction();
  const me = useApiResource(useCallback((signal: AbortSignal) => api.getMe({ signal }), [api]));
  const googleId = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim();
  const run = action.run;
  const linkGoogle = useCallback(
    async (credential: string) => {
      const current = getSession();
      if (!current) return;
      await run(async (o) => {
        const next = await backendApi.loginGoogle(
          { idToken: credential, guestToken: current.accessToken },
          o,
        );
        if (getSession() !== current) return;
        if (next.linkedGuest) linkGuestDrafts(backendApiBaseUrl, current.user.id, next.user.id);
        setSession(next);
      });
    },
    [run],
  );
  return (
    <div className="board-actions">
      {googleId && me.data?.provider === "GUEST" && (
        <div>
          <p>{t("Google 계정 연결")}</p>
          <GoogleButton clientId={googleId} onCredential={linkGoogle} />
        </div>
      )}
      <button type="button" disabled={action.busy} onClick={() => setSession(null)}>
        {t("로그아웃")}
      </button>
      <button
        type="button"
        disabled={action.busy}
        onClick={() => {
          if (window.confirm(t("계정과 게시물을 삭제할까요? 복구할 수 없어요.")))
            void action.run(async (o) => {
              await api.deleteMe(o);
              setSession(null);
            });
        }}
      >
        {t("계정 삭제")}
      </button>
      <RequestState error={action.error} />
    </div>
  );
}
