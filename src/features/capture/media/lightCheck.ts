/** Hints shown in the studio when the camera picture is too dark or backlit. */
export type LightHint = "dark" | "backlit" | null;

export const DARK_LUMA = 50;
const BACKLIT_RATIO = 0.6;
const BRIGHT_BORDER = 120;

/** Analyse RGBA pixels (e.g. from a small canvas) and return a lighting hint. */
export function analyzeLight(data: ArrayLike<number>, width: number, height: number): LightHint {
  if (width <= 0 || height <= 0 || data.length < width * height * 4) return null;
  const x0 = Math.floor(width / 3);
  const x1 = Math.ceil((width * 2) / 3);
  const y0 = Math.floor(height / 3);
  const y1 = Math.ceil((height * 2) / 3);
  let total = 0;
  let centre = 0;
  let centreCount = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const luma = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      total += luma;
      if (x >= x0 && x < x1 && y >= y0 && y < y1) {
        centre += luma;
        centreCount++;
      }
    }
  }
  const count = width * height;
  const mean = total / count;
  if (mean < DARK_LUMA) return "dark";
  const borderCount = count - centreCount;
  if (!centreCount || !borderCount) return null;
  const centreMean = centre / centreCount;
  const borderMean = (total - centre) / borderCount;
  if (borderMean > BRIGHT_BORDER && centreMean < BACKLIT_RATIO * borderMean) return "backlit";
  return null;
}

export const lightHintMessages: Record<Exclude<LightHint, null>, string> = {
  dark: "너무 어두워요 — 창문이나 조명 쪽을 바라봐 주세요",
  backlit: "빛이 뒤에 있어요 — 빛을 마주 보도록 돌아서 주세요",
};
