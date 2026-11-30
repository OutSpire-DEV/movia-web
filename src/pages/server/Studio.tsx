import { useCallback, useEffect, useState } from "react";

import { Header } from "../../components/Header";
import { RequestState } from "../../components/RequestState";
import { useApiResource } from "../../hooks/useApiResource";
import { useLanguage } from "../../i18n/language";
import type { Song, StudioFrame } from "../../types/catalog";
import { useAction, useServer } from "./shared";

export function ServerStudio({ back }: { back: () => void }) {
  const api = useServer();
  const { t } = useLanguage();
  const action = useAction();
  const me = useApiResource(useCallback((signal: AbortSignal) => api.getMe({ signal }), [api]));
  const [handle, setHandle] = useState("");
  const [name, setName] = useState("");
  return (
    <main className="app-page">
      <Header back={back} title={t("크리에이터 스튜디오")} />
      <section className="home-section">
        <RequestState {...me} onRetry={me.reload} />
        {me.data &&
          (me.data.creator ? (
            <FrameManager />
          ) : me.data.creatorApplication ? (
            <p>
              {t("신청 상태")} · {me.data.creatorApplication.status}
            </p>
          ) : (
            <form
              className="my-settings"
              onSubmit={(e) => {
                e.preventDefault();
                void action.run(async (o) => {
                  await api.applyCreator({ handle, displayName: name.trim() }, o);
                  await me.reload();
                });
              }}
            >
              <label>
                {t("채널 핸들")}
                <input
                  className="settings-select"
                  value={handle}
                  onChange={(e) => setHandle(e.target.value)}
                  required
                  pattern="[a-z0-9_.]{3,30}"
                  maxLength={30}
                />
              </label>
              <label>
                {t("이름")}
                <input
                  className="settings-select"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  maxLength={40}
                />
              </label>
              <button type="submit" className="primary-cta" disabled={action.busy || !name.trim()}>
                {t("크리에이터 신청")}
              </button>
            </form>
          ))}
        <RequestState error={action.error} />
      </section>
    </main>
  );
}

function FrameManager() {
  const api = useServer();
  const { t } = useLanguage();
  const action = useAction();
  const frames = useApiResource(
    useCallback((signal: AbortSignal) => api.listStudioFrames({ signal }), [api]),
  );
  const songs = useApiResource(
    useCallback((signal: AbortSignal) => api.listSongs(undefined, { signal }), [api]),
  );
  const [title, setTitle] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [songId, setSongId] = useState("");
  const reloadFrames = frames.reload;
  const processing = frames.data?.some((f) => f.status === "PROCESSING");
  useEffect(() => {
    if (!processing) return;
    const timer = window.setInterval(() => void reloadFrames(), 4000);
    return () => clearInterval(timer);
  }, [processing, reloadFrames]);
  return (
    <>
      <h2>{t("새 프레임")}</h2>
      <form
        className="my-settings"
        onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget;
          if (!file) return;
          void action.run(async (o) => {
            const upload = await api.uploadFile("FRAME_SOURCE", file, o);
            await api.createFrame(
              { sourceKey: upload.key, title: title.trim(), songId: songId || undefined },
              o,
            );
            setFile(null);
            setTitle("");
            setSongId("");
            form.reset();
            await frames.reload();
          });
        }}
      >
        <fieldset disabled={action.busy}>
          <label>
            {t("제목")}
            <input
              className="settings-select"
              value={title}
              maxLength={60}
              required
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>
          <label>
            {t("프레임 원본 영상")}
            <input
              type="file"
              accept="video/mp4,video/webm,video/quicktime"
              required
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
          </label>
          <label>
            {t("음악")}
            <select
              className="settings-select"
              value={songId}
              onChange={(e) => setSongId(e.target.value)}
            >
              <option value="">{t("없음")}</option>
              {songs.data?.map((song) => (
                <option key={song.id} value={song.id}>
                  {song.title} · {song.artist}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className="primary-cta" disabled={!file || !title.trim()}>
            {t("원본 업로드")}
          </button>
        </fieldset>
      </form>
      <RequestState {...songs} onRetry={songs.reload} />
      <SongForm onSaved={songs.reload} />
      <RequestState error={action.error} />
      <h2>{t("프레임")}</h2>
      <RequestState {...frames} onRetry={frames.reload} />
      {frames.data?.map((f) => (
        <StudioItem key={f.id} frame={f} reload={frames.reload} />
      ))}
    </>
  );
}

function StudioItem({ frame: f, reload }: { frame: StudioFrame; reload: () => Promise<void> }) {
  const api = useServer();
  const { t } = useLanguage();
  const action = useAction();
  const [title, setTitle] = useState(f.title);
  return (
    <article className="my-video-card">
      <h3>{f.title}</h3>
      <p>
        {f.status} {f.job && `· ${f.job.progress}%`}
      </p>
      {f.job?.lastError && <p role="alert">{f.job.lastError}</p>}
      <input
        className="settings-select"
        value={title}
        aria-label={t("제목")}
        maxLength={60}
        onChange={(e) => setTitle(e.target.value)}
      />
      <button
        type="button"
        className="my-video-action"
        disabled={action.busy || !title.trim() || title.trim() === f.title}
        onClick={() =>
          void action.run(async (o) => {
            await api.updateFrame(f.id, { title: title.trim(), version: f.version }, o);
            await reload();
          })
        }
      >
        {t("저장")}
      </button>
      {f.status === "READY" && (
        <button
          type="button"
          className="my-video-action"
          disabled={action.busy}
          onClick={() =>
            void action.run(async (o) => {
              await api.publishFrame(f.id, o);
              await reload();
            })
          }
        >
          {t("공개")}
        </button>
      )}
      <RequestState error={action.error} onRetry={reload} />
    </article>
  );
}

function SongForm({ onSaved }: { onSaved: () => Promise<void> }) {
  const api = useServer();
  const { t } = useLanguage();
  const action = useAction();
  const [saved, setSaved] = useState(false);
  return (
    <details className="my-settings">
      <summary>{t("음원 등록")}</summary>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const data = new FormData(form);
          setSaved(false);
          void action.run(async (o) => {
            await api.createSong(
              {
                title: String(data.get("title")).trim(),
                artist: String(data.get("artist")).trim(),
                licenseType: data.get("license") as Song["licenseType"],
                attribution: String(data.get("attribution")).trim() || undefined,
              },
              o,
            );
            form.reset();
            setSaved(true);
            await onSaved();
          });
        }}
      >
        <label>
          {t("제목")}
          <input className="settings-select" name="title" required maxLength={100} />
        </label>
        <label>
          {t("아티스트")}
          <input className="settings-select" name="artist" required maxLength={100} />
        </label>
        <label>
          {t("라이선스")}
          <select name="license" required defaultValue="">
            <option disabled value="">
              {t("선택")}
            </option>
            {["OWNED", "CC0", "CC_BY", "LICENSED", "PREVIEW_ONLY", "BYO"].map((l) => (
              <option key={l}>{l}</option>
            ))}
          </select>
        </label>
        <label>
          {t("출처")}
          <input name="attribution" className="settings-select" />
        </label>
        <button type="submit" className="my-video-action" disabled={action.busy}>
          {t("저장")}
        </button>
        {saved && <output>{t("설정을 저장했어요.")}</output>}
        <RequestState error={action.error} />
      </form>
    </details>
  );
}
