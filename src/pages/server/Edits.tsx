import { useCallback, useEffect, useState } from "react";

import { Header } from "../../components/Header";
import { RequestState } from "../../components/RequestState";
import { useApiResource } from "../../hooks/useApiResource";
import { useFrames } from "../../hooks/useCatalogQueries";
import { useObjectUrl } from "../../hooks/useObjectUrl";
import { useLanguage } from "../../i18n/language";
import type { Edit } from "../../types/media";
import { MediaRow } from "./Browse";
import { useAction, useServer } from "./shared";

export function Edits({ back, openEdit }: { back: () => void; openEdit: (id: string) => void }) {
  const api = useServer();
  const { t } = useLanguage();
  const action = useAction();
  const edits = useApiResource(
    useCallback((signal: AbortSignal) => api.listEdits({ signal }), [api]),
  );
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [duration, setDuration] = useState(0);
  const [mediaError, setMediaError] = useState(false);
  const url = useObjectUrl(file);
  return (
    <main className="app-page">
      <Header title={t("편집 프로젝트")} back={back} />
      <section className="home-section">
        <form
          className="my-settings"
          onSubmit={(e) => {
            e.preventDefault();
            if (!file || !duration) return;
            void action.run(async (o) => {
              const asset = await api.uploadFile("EDIT_ASSET", file, o);
              const edl = {
                version: 1,
                canvas: { aspect: "9:16" },
                export: { resolution: 720, fps: 30 },
                assets: { source: { kind: "video", src: asset.key, duration } },
                main: [
                  {
                    id: "clip",
                    type: "clip",
                    asset: "source",
                    in: 0,
                    out: Math.min(180, duration),
                  },
                ],
              };
              const created = await api.createEdit({ title: title.trim(), edl }, o);
              openEdit(created.id);
            });
          }}
        >
          <fieldset disabled={action.busy}>
            <label>
              {t("편집 원본")}
              <input
                type="file"
                accept="video/mp4,video/webm,video/quicktime"
                onChange={(e) => {
                  const f = e.target.files?.[0] ?? null;
                  setFile(f);
                  setTitle(f?.name.slice(0, 60) ?? "");
                  setDuration(0);
                  setMediaError(false);
                }}
              />
            </label>
            {url && (
              <video
                key={url}
                src={url}
                controls
                playsInline
                preload="metadata"
                onLoadedMetadata={(e) => {
                  const seconds = e.currentTarget.duration;
                  if (Number.isFinite(seconds) && seconds > 0) setDuration(seconds);
                  else setMediaError(true);
                }}
                onError={() => setMediaError(true)}
              />
            )}
            {mediaError && <p role="alert">{t("영상 길이를 읽을 수 없어요.")}</p>}
            <label>
              {t("제목")}
              <input
                className="settings-select"
                maxLength={60}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </label>
            <button
              type="submit"
              className="primary-cta"
              disabled={!file || !title.trim() || !duration}
            >
              {t("원본 업로드 및 편집")}
            </button>
          </fieldset>
        </form>
        <RequestState error={action.error} />
        <RequestState {...edits} onRetry={edits.reload} />
        {edits.data?.map((edit) => (
          <MediaRow key={edit.id} title={edit.title} onClick={() => openEdit(edit.id)} />
        ))}
      </section>
    </main>
  );
}

export function EditDetails({
  id,
  back,
  post,
}: {
  id: string;
  back: () => void;
  post: (id: string) => void;
}) {
  const api = useServer();
  const { t } = useLanguage();
  const resource = useApiResource(
    useCallback((signal: AbortSignal) => api.getEdit(id, { signal }), [api, id]),
  );
  return (
    <main className="app-page">
      <Header back={back} title={t("영상 편집")} />
      <section className="home-section">
        <RequestState {...resource} onRetry={resource.reload} />
        {resource.data && (
          <EditForm
            key={resource.data.version}
            edit={resource.data}
            reload={resource.reload}
            back={back}
            post={post}
          />
        )}
      </section>
    </main>
  );
}

function EditForm({
  edit,
  reload,
  back,
  post,
}: {
  edit: Edit;
  reload: () => Promise<void>;
  back: () => void;
  post: (id: string) => void;
}) {
  const api = useServer();
  const { t } = useLanguage();
  const action = useAction();
  const main = edit.edl.main;
  const clip =
    Array.isArray(main) &&
    main.length === 1 &&
    main[0]?.type === "clip" &&
    typeof main[0].out === "number"
      ? main[0]
      : null;
  const assets = edit.edl.assets;
  const asset =
    clip && assets && typeof assets === "object"
      ? (assets as Record<string, { duration?: number }>)[clip.asset]
      : undefined;
  const sourceDuration = asset?.duration;
  const [start, setStart] = useState<number>(clip?.in ?? 0);
  const [end, setEnd] = useState<number>(clip?.out ?? 0);
  const [title, setTitle] = useState(edit.title);
  const key = `movia.render.v1:${edit.userId}:${edit.id}:${edit.version}`;
  const [renderId, setRenderId] = useState<string | null>(() => {
    try {
      return sessionStorage.getItem(key);
    } catch {
      return null;
    }
  });
  const dirty =
    title !== edit.title || Boolean(clip && (start !== (clip.in ?? 0) || end !== (clip.out ?? 0)));
  return (
    <>
      <form
        className="my-settings"
        onSubmit={(e) => {
          e.preventDefault();
          void action.run(async (o) => {
            const edl =
              clip && (start !== (clip.in ?? 0) || end !== clip.out)
                ? { ...edit.edl, main: [{ ...clip, in: start, out: end }] }
                : edit.edl;
            await api.updateEdit(edit.id, { edl, title: title.trim(), version: edit.version }, o);
            await reload();
          });
        }}
      >
        <label>
          {t("제목")}
          <input
            className="settings-select"
            maxLength={100}
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>
        {clip && (
          <>
            <label>
              {t("시작 (초)")}
              <input
                type="number"
                className="settings-select"
                min={0}
                step="any"
                value={start}
                onChange={(e) => setStart(Number(e.target.value))}
              />
            </label>
            <label>
              {t("종료 (초)")}
              <input
                type="number"
                className="settings-select"
                min={0}
                step="any"
                value={end}
                max={sourceDuration}
                onChange={(e) => setEnd(Number(e.target.value))}
              />
            </label>
          </>
        )}
        <button
          type="submit"
          className="my-video-action"
          disabled={
            action.busy ||
            !dirty ||
            !title.trim() ||
            Boolean(
              clip &&
              (start < 0 ||
                end <= start ||
                end - start > 180 ||
                (sourceDuration !== undefined && end > sourceDuration)),
            )
          }
        >
          {t("저장")}
        </button>
      </form>
      {!renderId && (
        <button
          type="button"
          className="primary-cta"
          disabled={action.busy || dirty}
          onClick={() =>
            void action.run(async (o) => {
              const r = await api.createRender(edit.id, o);
              try {
                sessionStorage.setItem(key, r.id);
              } catch {
                /* keep the running job in memory */
              }
              setRenderId(r.id);
            })
          }
        >
          {t("렌더 시작")}
        </button>
      )}
      {renderId && (
        <RenderResult
          id={renderId}
          title={edit.title}
          post={post}
          onReset={() => {
            try {
              sessionStorage.removeItem(key);
            } catch {
              /* memory only */
            }
            setRenderId(null);
          }}
        />
      )}
      <button
        type="button"
        className="my-video-action"
        disabled={action.busy}
        onClick={() => {
          if (window.confirm(t("이 편집 프로젝트를 삭제할까요?")))
            void action.run(async (o) => {
              await api.deleteEdit(edit.id, o);
              back();
            });
        }}
      >
        {t("프로젝트 삭제")}
      </button>
      <RequestState error={action.error} onRetry={reload} />
    </>
  );
}

function RenderResult({
  id,
  title,
  post,
  onReset,
}: {
  id: string;
  title: string;
  post: (id: string) => void;
  onReset: () => void;
}) {
  const api = useServer();
  const { t } = useLanguage();
  const action = useAction();
  const render = useApiResource(
    useCallback((signal: AbortSignal) => api.getRender(id, { signal }), [api, id]),
  );
  const status = render.data?.status;
  const reload = render.reload;
  useEffect(() => {
    if (render.error || (status !== "QUEUED" && status !== "RUNNING")) return;
    const timer = setTimeout(() => void reload(), 2000);
    return () => clearTimeout(timer);
  }, [render.data, render.error, status, reload]);
  return (
    <section>
      <RequestState {...render} onRetry={reload} />
      {render.data && (
        <>
          <output>
            {status} · {render.data.progress}%
          </output>
          {status === "FAILED" && (
            <>
              <p role="alert">{render.data.lastError}</p>
              <button type="button" onClick={onReset}>
                {t("다시 시도")}
              </button>
            </>
          )}
          {status === "DONE" && render.data.videoKey && (
            <>
              {render.data.url && <video controls playsInline src={render.data.url} />}
              <PublishRender
                busy={action.busy}
                publish={(frameId) =>
                  void action.run(async (o) => {
                    const p = await api.createPost(
                      {
                        frameId,
                        videoKey: render.data!.videoKey!,
                        title: title.slice(0, 60),
                        visibility: "PRIVATE",
                      },
                      `render:${id}:${frameId}`,
                      o,
                    );
                    post(p.id);
                  })
                }
              />
            </>
          )}
        </>
      )}
      <RequestState error={action.error} />
    </section>
  );
}

function PublishRender({ publish, busy }: { publish: (id: string) => void; busy: boolean }) {
  const { t } = useLanguage();
  const frames = useFrames();
  const [frameId, setFrameId] = useState("");
  return (
    <>
      <RequestState {...frames} onRetry={frames.reload} />
      <label>
        {t("프레임 선택")}
        <select
          className="settings-select"
          value={frameId}
          onChange={(e) => setFrameId(e.target.value)}
        >
          <option value="">{t("선택")}</option>
          {frames.frames.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </select>
      </label>
      <button
        type="button"
        className="primary-cta"
        disabled={!frameId || busy}
        onClick={() => publish(frameId)}
      >
        {t("나만 보기로 게시")}
      </button>
    </>
  );
}
