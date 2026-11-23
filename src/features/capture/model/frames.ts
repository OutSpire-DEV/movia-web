import type { Challenge, StudioFrame, StudioMode } from "../../../types";

const modes: Record<StudioFrame["mode"], StudioMode> = {
  DUO: "duo",
  OVERLAY: "overlay",
  SOLO: "solo",
};
export const frameMode = (frame: StudioFrame): StudioMode => modes[frame.mode];

export function framesForChallenge(
  challenge: Challenge,
  frames: readonly StudioFrame[],
): StudioFrame[] {
  return frames.map((frame) =>
    challenge.artist === "MISO"
      ? frame
      : {
          ...frame,
          creator: frame.creator === "MOVIA" ? "MOVIA" : challenge.artist,
          image: challenge.image,
          name: `${challenge.title} ${frame.name}`,
        },
  );
}
