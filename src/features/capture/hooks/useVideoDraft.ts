import { useCallback, useEffect, useRef, useState } from "react";

import { saveDraft } from "../../../storage/drafts";
import type { DraftContent, VideoDraft } from "../model";

function newId() {
  return (
    globalThis.crypto?.randomUUID?.() ??
    `draft-${Date.now()}-${Math.random().toString(36).slice(2)}`
  );
}
type DraftSaveResult = { ok: true } | { ok: false; message: string };

export function useVideoDraft(draft?: VideoDraft, scope?: string) {
  const [initialSession] = useState(() => ({
    id: draft?.submissionId ? newId() : (draft?.id ?? newId()),
    createdAt: draft?.submissionId ? undefined : draft?.createdAt,
  }));
  const session = useRef(initialSession);
  const mounted = useRef(false);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const pending = useRef(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const startNew = useCallback(() => {
    session.current = { id: newId(), createdAt: undefined };
  }, []);
  const save = useCallback(
    (content: DraftContent): Promise<DraftSaveResult> => {
      const identity = session.current;
      pending.current += 1;
      if (mounted.current) setSaving(true);
      const operation = queue.current.then(async (): Promise<DraftSaveResult> => {
        try {
          const saved = await saveDraft(
            {
              ...content,
              id: identity.id,
              createdAt: identity.createdAt,
            },
            scope,
          );
          identity.createdAt = saved.createdAt;
          if (mounted.current) setError("");
          return { ok: true };
        } catch (cause) {
          const message =
            cause instanceof Error
              ? cause.message
              : "초안을 저장하지 못했어요. 저장 공간을 확인해 주세요.";
          if (mounted.current) setError(message);
          return { ok: false, message };
        } finally {
          pending.current -= 1;
          if (mounted.current) setSaving(pending.current > 0);
        }
      });
      queue.current = operation;
      return operation;
    },
    [scope],
  );

  return { saving, error, save, startNew, idempotencyKey: () => `draft:${session.current.id}` };
}
