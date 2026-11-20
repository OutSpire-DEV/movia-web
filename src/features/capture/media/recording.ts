export const MAX_RECORDING_SECONDS = 60;
export const MAX_RECORDING_BYTES = 95 * 1024 * 1024;

export function createRecorder(stream: MediaStream): MediaRecorder {
  const formats = [
    "video/mp4;codecs=avc1.42E01E,mp4a.40.2",
    "video/webm;codecs=vp8,opus",
    "video/mp4",
    "video/webm",
  ];
  for (const mimeType of formats) {
    if (!MediaRecorder.isTypeSupported?.(mimeType)) continue;
    try {
      return new MediaRecorder(stream, {
        mimeType,
        videoBitsPerSecond: 3_500_000,
        audioBitsPerSecond: 128_000,
      });
    } catch {
      // A reported codec may still be unavailable because of device resources.
    }
  }
  return new MediaRecorder(stream);
}
