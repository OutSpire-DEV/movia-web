import {
  ArrowUpRight,
  ChevronRight,
  Edit3,
  Layers3,
  Settings,
  Sparkles,
  UserRound,
  Wallet,
  X,
} from "lucide-react";
import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";

import { Header } from "../components/Header";
import { IconButton } from "../components/IconButton";
import { LanguagePicker } from "../components/LanguagePicker";
import { PersonalVideos } from "../components/my/PersonalVideos";
import { PremiumTeaser } from "../components/my/PremiumTeaser";
import { PwaSettings, ThemePicker } from "../components/my/Settings";
import type { VideoDraft } from "../features/capture";
import { useLanguage } from "../i18n/language";
import { useViewer } from "../state/ViewerProvider";
import type { MyCollection } from "../types";
import { maxProfilePhotoBytes, profilePhotoTypes } from "../types/user";

const countries = ["인도", "대한민국", "미국", "일본", "프랑스"];

export function MyPage({
  collection,
  onChangeCollection,
  onEdit,
  onLibrary,
  onCreator,
  accountSettings,
  savedContent,
  onOpenPost,
}: {
  collection: MyCollection;
  onChangeCollection: (collection: MyCollection) => void;
  onEdit: (draft: VideoDraft) => void;
  onLibrary: () => void;
  onCreator: () => void;
  accountSettings: ReactNode;
  savedContent: ReactNode;
  onOpenPost: (id: string) => void;
}) {
  const { locale, t } = useLanguage();
  const viewer = useViewer();
  const { reloadViewer } = viewer;
  useEffect(() => {
    void reloadViewer();
  }, [reloadViewer]);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [draftCountry, setDraftCountry] = useState(viewer.preferences.country);
  const [draftProfile, setDraftProfile] = useState(viewer.profile ?? { nickname: "", bio: "" });
  const [settingsSaved, setSettingsSaved] = useState(false);
  const [photoLoading, setPhotoLoading] = useState(false);
  const [photoError, setPhotoError] = useState("");
  const settingsDialog = useRef<HTMLDialogElement>(null);
  const backdropPressed = useRef(false);
  const photoReader = useRef<FileReader | null>(null);
  const draftAvatar = useRef<Blob | undefined>(undefined);
  useLayoutEffect(() => {
    if (settingsOpen) settingsDialog.current?.showModal();
  }, [settingsOpen]);
  useEffect(
    () => () => {
      const reader = photoReader.current;
      photoReader.current = null;
      reader?.abort();
    },
    [],
  );
  const cancelPhoto = () => {
    const reader = photoReader.current;
    photoReader.current = null;
    reader?.abort();
    setPhotoLoading(false);
  };
  const selectPhoto = (file?: File) => {
    if (!file) return;
    cancelPhoto();
    if (!file.size || file.size > maxProfilePhotoBytes || !profilePhotoTypes.includes(file.type)) {
      setPhotoError("프로필 사진은 5MB 이하의 JPEG·PNG·WebP 파일을 선택해 주세요.");
      return;
    }
    setPhotoError("");
    setPhotoLoading(true);
    const reader = new FileReader();
    photoReader.current = reader;
    reader.onload = () => {
      if (photoReader.current !== reader) return;
      photoReader.current = null;
      setPhotoLoading(false);
      const avatarUrl = reader.result;
      if (typeof avatarUrl === "string") {
        draftAvatar.current = file;
        setDraftProfile((profile) => ({ ...profile, avatarUrl }));
      }
    };
    reader.onerror = () => {
      if (photoReader.current !== reader) return;
      photoReader.current = null;
      setPhotoLoading(false);
      setPhotoError("프로필 사진을 불러오지 못했어요. 다른 사진으로 다시 시도해 주세요.");
    };
    reader.readAsDataURL(file);
  };
  const following = viewer.followingCount?.toLocaleString(locale) ?? "—";
  const followers = viewer.followerCount?.toLocaleString(locale);
  const openSettings = () => {
    cancelPhoto();
    backdropPressed.current = false;
    draftAvatar.current = undefined;
    setPhotoError("");
    setDraftCountry(viewer.preferences.country);
    setDraftProfile(viewer.profile ?? { nickname: "", bio: "" });
    setSettingsSaved(false);
    setSettingsOpen(true);
  };
  const countryOptions =
    draftCountry && !countries.includes(draftCountry) ? [draftCountry, ...countries] : countries;
  return (
    <main className="app-page">
      <Header
        title="MY"
        right={
          <IconButton
            label={t("설정")}
            expanded={settingsOpen}
            controls="my-settings"
            onClick={openSettings}
          >
            <Settings size={21} />
          </IconButton>
        }
      />
      {settingsOpen && (
        <dialog
          ref={settingsDialog}
          id="my-settings"
          className="my-settings"
          aria-labelledby="preferences-heading"
          onClose={() => {
            cancelPhoto();
            setSettingsOpen(false);
          }}
          onPointerDown={(event) => {
            backdropPressed.current = event.target === event.currentTarget;
          }}
          onClick={(event) => {
            if (backdropPressed.current && event.target === event.currentTarget)
              event.currentTarget.close();
          }}
        >
          <div className="my-settings-panel">
            <header className="my-settings-header">
              <h2 id="preferences-heading" className="text-base font-bold">
                {t("설정")}
              </h2>
              <IconButton label={t("닫기")} onClick={() => settingsDialog.current?.close()}>
                <X size={20} aria-hidden="true" />
              </IconButton>
            </header>
            <div className="my-settings-content">
              <ThemePicker />
              <LanguagePicker />
              <PwaSettings />
              {accountSettings}
              <h3 className="settings-subtitle">{t("내 프로필")}</h3>
              <label className="mb-3 grid gap-2 text-sm">
                {t("프로필 사진")}
                {draftProfile.avatarUrl && (
                  <span className="my-photo">
                    <img src={draftProfile.avatarUrl} alt={t("프로필 사진 미리보기")} />
                  </span>
                )}
                <input
                  type="file"
                  aria-label={t("프로필 사진")}
                  aria-describedby="profile-photo-description"
                  accept={profilePhotoTypes.join(",")}
                  disabled={viewer.pending}
                  onChange={(event) => {
                    selectPhoto(event.target.files?.[0]);
                    event.target.value = "";
                  }}
                />
                <small id="profile-photo-description">{t("JPEG·PNG·WebP, 최대 5MB")}</small>
              </label>
              {photoError && (
                <p className="mb-3 text-sm text-rose-600" role="alert">
                  {t(photoError)}
                </p>
              )}
              <label className="mb-3 grid gap-2 text-sm">
                {t("닉네임")}
                <input
                  className="settings-select"
                  maxLength={20}
                  value={draftProfile.nickname}
                  placeholder={t("MOVIA 댄서")}
                  autoComplete="nickname"
                  onChange={(event) =>
                    setDraftProfile({ ...draftProfile, nickname: event.target.value })
                  }
                />
              </label>
              <label className="mb-3 grid gap-2 text-sm">
                {t("소개")}
                <textarea
                  className="settings-select"
                  rows={3}
                  maxLength={150}
                  value={draftProfile.bio}
                  onChange={(event) =>
                    setDraftProfile({ ...draftProfile, bio: event.target.value })
                  }
                />
              </label>
              <h3 className="settings-subtitle">{t("국가 설정")}</h3>
              <label className="mb-3 grid gap-2 text-sm">
                {t("국가")}
                <select
                  className="settings-select"
                  value={draftCountry ?? ""}
                  onChange={(event) => setDraftCountry(event.target.value || null)}
                >
                  <option value="" disabled={viewer.preferences.country !== null}>
                    {t("국가 미설정")}
                  </option>
                  {countryOptions.map((name) => (
                    <option key={name} value={name}>
                      {t(name)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>
          <div className="my-settings-actions">
            {viewer.error && (
              <p className="settings-error" role="alert">
                {t(viewer.error)}
              </p>
            )}
            <button
              type="button"
              className="my-settings-save"
              disabled={
                viewer.pending ||
                photoLoading ||
                !viewer.initialized ||
                !draftProfile.nickname.trim()
              }
              onClick={async () => {
                const dialog = settingsDialog.current;
                const avatar = draftAvatar.current;
                const saved = await viewer.updateProfile(draftProfile, draftCountry, avatar);
                if (!saved || !dialog?.open || settingsDialog.current !== dialog) return;
                if (draftAvatar.current === avatar) draftAvatar.current = undefined;
                setSettingsSaved(true);
                dialog.close();
              }}
            >
              {t("설정 저장")}
            </button>
          </div>
        </dialog>
      )}
      {settingsSaved && !settingsOpen && !viewer.error && (
        <output className="settings-success">{t("설정을 저장했어요.")}</output>
      )}
      <section className="my-profile-card">
        <div className="my-profile-main">
          <div className="my-photo my-avatar">
            {viewer.profile?.avatarUrl ? (
              <img src={viewer.profile.avatarUrl} alt={t("내 프로필")} />
            ) : (
              <UserRound size={28} aria-hidden="true" />
            )}
          </div>
          <div>
            <p className="eyebrow">MY MOVIA</p>
            <h1>{viewer.profile?.nickname || t("MOVIA 댄서")}</h1>
            {viewer.initialized && <span>{t(viewer.preferences.country ?? "국가 미설정")}</span>}
            {viewer.profile?.bio && <p className="my-bio">{viewer.profile.bio}</p>}
          </div>
          <button
            type="button"
            aria-label={t("프로필 수정")}
            onClick={openSettings}
            disabled={!viewer.initialized}
          >
            <Edit3 size={16} />
          </button>
        </div>
        <div className="my-stats">
          <div>
            <span className="sr-only">
              {t("팔로잉")} {following}
              {t("명")}
            </span>
            <b aria-hidden="true">{following}</b>
            <small aria-hidden="true">{t("팔로잉")}</small>
          </div>
          <div>
            <span className="sr-only">
              {followers === undefined
                ? t("팔로워 수를 확인할 수 없어요")
                : t("팔로워 {0}명", followers)}
            </span>
            <b aria-hidden="true">{followers ?? "—"}</b>
            <small aria-hidden="true">{t("팔로워")}</small>
          </div>
        </div>
      </section>
      <PremiumTeaser />
      <button type="button" className="my-library-link" onClick={onLibrary}>
        <Layers3 size={18} />
        {t("영상·프레임 보관함")} <ChevronRight size={16} />
      </button>
      <button type="button" className="creator-entry" onClick={onCreator}>
        <div>
          <Sparkles size={21} />
          <span>
            <small>{t("CREATOR MODE")}</small>
            <b>{t("크리에이터 스튜디오로 전환")}</b>
          </span>
        </div>
        <ChevronRight size={19} />
      </button>
      <fieldset className="my-collections min-w-0" aria-label={t("내 활동")}>
        <button
          type="button"
          aria-pressed={collection === "mine"}
          onClick={() => onChangeCollection("mine")}
        >
          {t("내 챌린지")}
        </button>
        <button
          type="button"
          aria-pressed={collection === "saved"}
          onClick={() => onChangeCollection("saved")}
        >
          {t("저장")}
        </button>
      </fieldset>
      {collection === "mine" ? (
        <PersonalVideos onEdit={onEdit} onOpenPost={onOpenPost} />
      ) : (
        savedContent
      )}
      <section className="my-dashboard">
        <button type="button" disabled>
          <span>
            <Wallet size={19} />
          </span>
          <small>{t("마일리지")}</small>
          <b>{t("미지원")}</b>
          <ArrowUpRight size={15} />
        </button>
      </section>
    </main>
  );
}
