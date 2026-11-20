import { useEffect, useRef, useState } from "react";

import { api } from "../services/api";
import type { Challenge, CreatorTab } from "../types";
import { useCatalogActions } from "./useCatalogQueries";

export function useCreatorDashboard() {
  const { invalidateChallenges } = useCatalogActions();
  const [tab, setTab] = useState<CreatorTab>("대시보드");
  const [wizard, setWizard] = useState(false);
  const [wizardStep, setWizardStep] = useState(1);
  const [mode, setMode] = useState<{ kind: "create" } | { kind: "edit"; id: string }>({
    kind: "create",
  });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [endedIds, setEndedIds] = useState<string[]>([]);
  const [title, setTitle] = useState("New Wave Challenge");
  const [reward, setReward] = useState("500");
  const [manageFilter, setManageFilter] = useState("진행 중");
  const [participants, setParticipants] = useState(false);
  const [notice, setNotice] = useState("");
  const noticeTimer = useRef<number | null>(null);
  const publishRequest = useRef<AbortController | null>(null);
  const rewardValid = /^\d+$/.test(reward) && Number.isSafeInteger(Number(reward));

  useEffect(
    () => () => {
      if (noticeTimer.current !== null) window.clearTimeout(noticeTimer.current);
      publishRequest.current?.abort();
    },
    [],
  );

  const cancelPublish = () => {
    publishRequest.current?.abort();
    publishRequest.current = null;
    setSaving(false);
  };
  const resetWizard = () => {
    cancelPublish();
    if (noticeTimer.current !== null) window.clearTimeout(noticeTimer.current);
    noticeTimer.current = null;
    setNotice("");
    setWizardStep(1);
    setMode({ kind: "create" });
    setSaved(false);
    setTitle("New Wave Challenge");
    setReward("500");
  };
  const startWizard = () => {
    resetWizard();
    setWizard(true);
  };
  const editChallenge = (challenge: Challenge) => {
    resetWizard();
    setMode({ kind: "edit", id: challenge.id });
    setTitle(challenge.title);
    setReward(String(challenge.reward ?? 500));
    setWizard(true);
  };
  const closeWizard = () => {
    resetWizard();
    setWizard(false);
  };
  const backInWizard = () => {
    cancelPublish();
    if (saved || wizardStep === 1) closeWizard();
    else setWizardStep((step) => step - 1);
  };
  const notify = (message: string) => {
    setNotice(message);
    if (noticeTimer.current !== null) window.clearTimeout(noticeTimer.current);
    noticeTimer.current = window.setTimeout(() => {
      setNotice("");
      noticeTimer.current = null;
    }, 1600);
  };
  const publish = async () => {
    if (!rewardValid || publishRequest.current) return;
    if (!title.trim()) {
      notify("챌린지 제목을 입력해 주세요.");
      return;
    }
    setSaving(true);
    const request = new AbortController();
    publishRequest.current = request;
    try {
      const input = { title: title.trim(), reward: Number(reward) };
      if (mode.kind === "edit")
        await api.updateChallenge(mode.id, input, { signal: request.signal });
      else await api.createChallenge(input, { signal: request.signal });
      if (request.signal.aborted || publishRequest.current !== request) return;
      setSaved(true);
      invalidateChallenges();
    } catch (error) {
      if (!request.signal.aborted)
        notify(error instanceof Error ? error.message : "공개하지 못했어요. 다시 시도해 주세요.");
    } finally {
      if (publishRequest.current === request) {
        publishRequest.current = null;
        setSaving(false);
      }
    }
  };
  const nextInWizard = () => {
    if (wizardStep === 2 && !rewardValid) return;
    if (wizardStep < 3) setWizardStep((step) => step + 1);
    else void publish();
  };

  return {
    tab,
    setTab,
    wizard,
    wizardStep,
    mode,
    saving,
    saved,
    endedIds,
    toggleEnded: (id: string) =>
      setEndedIds((previous) =>
        previous.includes(id) ? previous.filter((item) => item !== id) : [...previous, id],
      ),
    title,
    setTitle,
    reward,
    setReward,
    rewardValid,
    manageFilter,
    setManageFilter,
    participants,
    setParticipants,
    notice,
    startWizard,
    editChallenge,
    closeWizard,
    backInWizard,
    notify,
    nextInWizard,
  };
}

export type CreatorDashboardController = ReturnType<typeof useCreatorDashboard>;
