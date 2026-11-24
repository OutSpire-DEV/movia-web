import { useState } from "react";

import { BottomNav } from "./components/BottomNav";
import { PwaStatus } from "./components/PwaStatus";
import type { CaptureCompleteAction, VideoDraft } from "./features/capture";
import { useChallenges, useFrames } from "./hooks/useCatalogQueries";
import { useNavigation } from "./hooks/useNavigation";
import { CaptureById } from "./pages/CaptureFlow";
import { ChallengeDetail } from "./pages/ChallengeDetail";
import { ChallengesPage } from "./pages/ChallengesPage";
import { CountrySetup } from "./pages/CountrySetup";
import { CreatorDashboard } from "./pages/CreatorDashboard";
import { CreatorProfile } from "./pages/CreatorProfile";
import { Explore } from "./pages/Explore";
import { Home } from "./pages/Home";
import { LibraryPage } from "./pages/LibraryPage";
import { Login } from "./pages/Login";
import { MembershipPage } from "./pages/MembershipPage";
import { MileagePage } from "./pages/MileagePage";
import { MyPage } from "./pages/MyPage";
import { Onboarding } from "./pages/Onboarding";
import { RankingPage } from "./pages/RankingPage";
import { CatalogProvider } from "./state/CatalogProvider";
import { PwaProvider } from "./state/PwaProvider";
import { ThemeProvider } from "./state/ThemeProvider";
import { ViewerProvider } from "./state/ViewerProvider";
import type { ExploreMode, MyCollection } from "./types";

export default function App() {
  return (
    <ThemeProvider>
      <PwaProvider>
        <ViewerProvider>
          <CatalogProvider>
            <Application />
          </CatalogProvider>
        </ViewerProvider>
      </PwaProvider>
    </ThemeProvider>
  );
}

function Application() {
  const challengeResource = useChallenges();
  const frames = useFrames();
  const challenges = challengeResource.items;
  const {
    route,
    screen,
    mainScreens,
    reset,
    finishOnboarding,
    open,
    openDetail,
    openProfile,
    goBack,
  } = useNavigation();
  const [capture, setCapture] = useState<{ challengeId: string; draft?: VideoDraft } | null>(null);
  const [myCollection, setMyCollection] = useState<MyCollection>("mine");
  const [exploreMode, setExploreMode] = useState<ExploreMode>("trends");

  function handleCompleteAction(action: CaptureCompleteAction) {
    switch (action.type) {
      case "viewMySubmissions":
        setMyCollection("mine");
        setCapture(null);
        reset("my");
        return;
      case "goHome":
        setCapture(null);
        reset("home");
        return;
      case "startChallenge":
        setCapture({ challengeId: action.challengeId });
        return;
    }
  }

  return (
    <div className="app-shell">
      <PwaStatus />
      {screen === "onboarding" && <Onboarding onDone={finishOnboarding} />}
      {screen === "login" && (
        <Login onDone={() => reset("setup")} onCreator={() => reset("creator")} />
      )}
      {screen === "setup" && <CountrySetup onDone={() => reset("home")} />}
      {screen === "home" && (
        <Home
          onFindCreators={() => {
            setExploreMode("creators");
            open("explore");
          }}
          onOpenDetail={openDetail}
        />
      )}
      {screen === "explore" && (
        <Explore
          mode={exploreMode}
          onModeChange={setExploreMode}
          onOpenProfile={openProfile}
          onOpenDetail={openDetail}
          onJoin={(challenge) => setCapture({ challengeId: challenge.id })}
        />
      )}
      {screen === "challenges" && !capture && (
        <ChallengesPage
          onOpenProfile={openProfile}
          onJoin={(challenge) => setCapture({ challengeId: challenge.id })}
        />
      )}
      {route.screen === "detail" && (
        <ChallengeDetail
          key={`detail:${route.challenge.id}`}
          challenge={route.challenge}
          onBack={goBack}
          onProfile={openProfile}
          onCapture={() => {
            setCapture({ challengeId: route.challenge.id });
          }}
        />
      )}
      {route.screen === "profile" && (
        <CreatorProfile
          key={`profile:${route.creator.name}`}
          creator={route.creator}
          onBack={goBack}
          onOpenDetail={openDetail}
        />
      )}
      {screen === "my" && !capture && (
        <MyPage
          collection={myCollection}
          onChangeCollection={setMyCollection}
          onEdit={(draft) => setCapture({ challengeId: draft.challengeId, draft })}
          onOpenDetail={openDetail}
          onNavigate={open}
          onCreator={() => open("creator")}
        />
      )}
      {screen === "ranking" && <RankingPage onBack={goBack} />}
      {screen === "library" && (
        <LibraryPage
          onBack={goBack}
          onOpenDetail={openDetail}
          framesAvailable={frames.frames.length > 0}
          onResumeDraft={(draft) => setCapture({ challengeId: draft.challengeId, draft })}
        />
      )}
      {screen === "mileage" && (
        <MileagePage onBack={goBack} onMembership={() => open("membership")} />
      )}
      {screen === "membership" && <MembershipPage onBack={goBack} />}
      {screen === "creator" && <CreatorDashboard onExit={() => reset("my")} />}
      {mainScreens.includes(screen) && (
        <BottomNav
          active={screen}
          captureDisabled={!challenges.length || !frames.frames.length}
          onNav={open}
          onCapture={() => {
            if (challenges[0]) {
              setCapture({ challengeId: challenges[0].id });
            }
          }}
        />
      )}
      {capture && (
        <CaptureById
          key={`${capture.challengeId}:${capture.draft?.id ?? "new"}`}
          challengeId={capture.challengeId}
          draft={capture.draft}
          onClose={() => setCapture(null)}
          onCompleteAction={handleCompleteAction}
        />
      )}
    </div>
  );
}
