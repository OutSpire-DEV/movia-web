import { Check, ChevronRight, Crown, UserRound } from "lucide-react";

import { Header } from "../../../components/Header";
import type { FrameSelectionProps } from "../model/contracts";

export function FrameSelection({
  challenge,
  captureFrames,
  selectedFrame,
  onSelectFrame,
  onPrepare,
  onClose,
}: FrameSelectionProps) {
  return (
    <div className="capture-flow">
      <Header title="프레임 선택" back={onClose} right={<span className="flow-step">1 / 4</span>} />
      <section className="frame-intro">
        <p className="eyebrow">{challenge.title.toUpperCase()} · OFFICIAL</p>
        <h1>
          누구와 함께
          <br />
          무대에 설까요?
        </h1>
        <p>프레임에 따라 촬영 레이아웃과 효과가 달라져요.</p>
      </section>
      <div className="frame-gallery">
        {captureFrames.map((frame) => (
          <button
            type="button"
            key={frame.id}
            className={`frame-option ${selectedFrame.id === frame.id ? "selected" : ""}`}
            onClick={() => onSelectFrame(frame)}
          >
            <div className="frame-vertical">
              <img src={frame.image} alt={`${frame.name} 프레임`} />
              <div className="frame-gradient" />
              <span className="frame-mode">{frame.mode}</span>
              {frame.premium && (
                <span className="premium-label">
                  <Crown size={11} fill="currentColor" /> PREMIUM
                </span>
              )}
              {frame.mode === "DUO" && (
                <div className="frame-user-slot">
                  <UserRound size={25} />
                  <small>YOU</small>
                </div>
              )}
              <div className="frame-brand">MOVIA × {frame.creator}</div>
              {selectedFrame.id === frame.id && (
                <i className="frame-selected">
                  <Check size={15} />
                </i>
              )}
            </div>
            <strong>{frame.name}</strong>
            <small>{frame.note}</small>
          </button>
        ))}
      </div>
      <div className="frame-summary">
        <div>
          <img src={selectedFrame.image} alt="" />
          <span>
            <small>선택한 프레임</small>
            <b>{selectedFrame.name}</b>
          </span>
        </div>
        <button type="button" className="primary-cta" onClick={onPrepare}>
          선택하고 촬영 시작 <ChevronRight size={18} />
        </button>
      </div>
    </div>
  );
}
