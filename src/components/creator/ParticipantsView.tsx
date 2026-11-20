import { Check, Play, SlidersHorizontal } from "lucide-react";

import { useChallenges } from "../../hooks/useCatalogQueries";
import { Header } from "../Header";
import { IconButton } from "../IconButton";
import { RequestState } from "../RequestState";

type ParticipantsViewProps = {
  onBack: () => void;
  notice: string;
  onNotify: (message: string) => void;
};

export function ParticipantsView({ onBack, notice, onNotify }: ParticipantsViewProps) {
  const resource = useChallenges();
  const challenges = resource.items;
  return (
    <main className="sub-page">
      <Header
        title="참여자 영상"
        back={onBack}
        right={
          <IconButton label="필터">
            <SlidersHorizontal size={19} />
          </IconButton>
        }
      />
      <div className="participant-summary">
        <div>
          <p className="eyebrow">MAGNETIC MOVE</p>
          <h1>284K 참여 영상</h1>
        </div>
        <span>완주율 67.4%</span>
      </div>
      <RequestState loading={resource.loading} error={resource.error} onRetry={resource.reload} />
      <div className="participant-grid">
        {challenges.slice(0, 4).map((item, index) => (
          <button type="button" key={item.id} onClick={() => onNotify("참여 영상을 불러왔어요.")}>
            <img src={item.image} alt="" />
            <div>
              <Play size={16} fill="white" />
            </div>
            <span>
              <b>@mover_{index + 18}</b>
              <small>{18 + index * 7}K plays</small>
            </span>
          </button>
        ))}
      </div>
      {notice && (
        <div className="studio-toast">
          <Check size={15} />
          {notice}
        </div>
      )}
    </main>
  );
}
