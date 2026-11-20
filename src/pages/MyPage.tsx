import {
  ArrowUpRight,
  Award,
  Check,
  ChevronRight,
  Edit3,
  Layers3,
  Settings,
  Sparkles,
  Wallet,
} from "lucide-react";
import { useState } from "react";

import { Header } from "../components/Header";
import { IconButton } from "../components/IconButton";
import { PersonalVideos } from "../components/my/PersonalVideos";
import { PremiumTeaser } from "../components/my/PremiumTeaser";
import { SavedChallenges } from "../components/my/SavedChallenges";
import { PwaSettings } from "../components/PwaSettings";
import { RequestState } from "../components/RequestState";
import { ThemePicker } from "../components/ThemePicker";
import { photos } from "../data/assets";
import type { VideoDraft } from "../features/capture";
import { useWallet } from "../hooks/useCatalogQueries";
import { useViewer } from "../state/ViewerProvider";
import type { Challenge, MyCollection, Screen } from "../types";

export function MyPage({
  collection,
  onChangeCollection,
  onOpenDetail,
  onEdit,
  onNavigate,
  onCreator,
}: {
  collection: MyCollection;
  onChangeCollection: (collection: MyCollection) => void;
  onOpenDetail: (challenge: Challenge) => void;
  onEdit: (draft: VideoDraft) => void;
  onNavigate: (screen: Screen) => void;
  onCreator: () => void;
}) {
  const viewer = useViewer();
  const wallet = useWallet();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [draftPreferences, setDraftPreferences] = useState(viewer.preferences);
  const [settingsSaved, setSettingsSaved] = useState(false);
  const [notice, setNotice] = useState("");
  const following = viewer.followedCreatorNames.length.toLocaleString("ko-KR");
  const followers = viewer.followerCount?.toLocaleString("ko-KR");
  const notify = (message: string) => {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 1500);
  };
  return (
    <main className="app-page">
      <Header
        title="MY"
        right={
          <IconButton
            label="설정"
            expanded={settingsOpen}
            controls="my-settings"
            onClick={() => {
              setDraftPreferences(viewer.preferences);
              setSettingsSaved(false);
              setSettingsOpen((open) => !open);
            }}
          >
            <Settings size={21} />
          </IconButton>
        }
      />
      {settingsOpen && (
        <section id="my-settings" className="my-settings" aria-labelledby="preferences-heading">
          <h2 id="preferences-heading" className="mb-4 text-base font-bold">
            설정
          </h2>
          <ThemePicker />
          <PwaSettings />
          <h3 className="settings-subtitle">국가와 선호 언어</h3>
          <label className="mb-3 grid gap-2 text-sm">
            국가
            <select
              className="settings-select"
              value={draftPreferences.country}
              onChange={(event) => {
                setDraftPreferences((previous) => ({ ...previous, country: event.target.value }));
                setSettingsSaved(false);
              }}
            >
              {["대한민국", "미국", "일본", "프랑스"].map((country) => (
                <option key={country}>{country}</option>
              ))}
            </select>
          </label>
          <label className="mb-3 grid gap-2 text-sm">
            선호 언어
            <select
              className="settings-select"
              value={draftPreferences.language}
              onChange={(event) => {
                setDraftPreferences((previous) => ({ ...previous, language: event.target.value }));
                setSettingsSaved(false);
              }}
            >
              {["한국어", "English", "日本語"].map((language) => (
                <option key={language}>{language}</option>
              ))}
            </select>
          </label>
          <p className="settings-description mb-3">
            선호 언어를 저장합니다. 현재 화면은 한국어로 제공해요.
          </p>
          <button
            type="button"
            className="rounded-lg bg-violet-600 px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
            disabled={viewer.pending}
            onClick={async () => {
              setSettingsSaved(await viewer.updatePreferences(draftPreferences));
            }}
          >
            설정 저장
          </button>
          {settingsSaved && !viewer.error && (
            <output className="settings-success mt-2 block text-sm">설정을 저장했어요.</output>
          )}
        </section>
      )}
      <section className="my-profile-card">
        <div className="my-profile-main">
          <div className="my-photo">
            <img src={photos.dance2} alt="내 프로필" />
            <i />
          </div>
          <div>
            <p className="eyebrow">LEVEL 08 · MOVER</p>
            <h1>
              Hana Kim <i className="verified">✓</i>
            </h1>
            <span>🇰🇷 Seoul, Korea · @hana.moves</span>
          </div>
          <button
            type="button"
            aria-label="프로필 수정"
            onClick={() => notify("프로필 편집을 열었어요.")}
          >
            <Edit3 size={16} />
          </button>
        </div>
        <div className="my-stats">
          <div>
            <span className="sr-only">팔로잉 {following}명</span>
            <b aria-hidden="true">{following}</b>
            <small aria-hidden="true">팔로잉</small>
          </div>
          <div>
            <span className="sr-only">
              {followers === undefined ? "팔로워 수를 확인할 수 없어요" : `팔로워 ${followers}명`}
            </span>
            <b aria-hidden="true">{followers ?? "—"}</b>
            <small aria-hidden="true">팔로워</small>
          </div>
        </div>
      </section>
      <PremiumTeaser />
      <fieldset className="my-collections min-w-0" aria-label="내 활동">
        <button
          type="button"
          aria-pressed={collection === "mine"}
          onClick={() => onChangeCollection("mine")}
        >
          내 챌린지
        </button>
        <button
          type="button"
          aria-pressed={collection === "saved"}
          onClick={() => onChangeCollection("saved")}
        >
          저장
        </button>
      </fieldset>
      {collection === "mine" ? (
        <PersonalVideos onEdit={onEdit} />
      ) : (
        <SavedChallenges onOpenDetail={onOpenDetail} />
      )}
      <section className="my-dashboard">
        {wallet.error && <RequestState error={wallet.error} onRetry={wallet.reload} />}
        <button type="button" onClick={() => onNavigate("mileage")}>
          <span>
            <Wallet size={19} />
          </span>
          <small>마일리지</small>
          <b>{wallet.data ? wallet.data.balance.toLocaleString("ko-KR") : "—"} M</b>
          <ArrowUpRight size={15} />
        </button>
        <button type="button" onClick={() => onNavigate("ranking")}>
          <span>
            <Award size={19} />
          </span>
          <small>이번 주 랭킹</small>
          <b>#128</b>
          <ArrowUpRight size={15} />
        </button>
      </section>
      <button type="button" className="my-library-link" onClick={() => onNavigate("library")}>
        <Layers3 size={18} />
        영상·프레임 보관함 <ChevronRight size={16} />
      </button>
      <button type="button" className="creator-entry" onClick={onCreator}>
        <div>
          <Sparkles size={21} />
          <span>
            <small>CREATOR MODE</small>
            <b>크리에이터 스튜디오로 전환</b>
          </span>
        </div>
        <ChevronRight size={19} />
      </button>
      {notice && (
        <div className="studio-toast">
          <Check size={15} />
          {notice}
        </div>
      )}
    </main>
  );
}
