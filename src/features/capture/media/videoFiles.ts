function filename(challengeId: string, video: Blob) {
  const extension = video.type.startsWith("video/mp4")
    ? "mp4"
    : video.type.startsWith("video/ogg")
      ? "ogg"
      : "webm";
  return `movia-${challengeId}.${extension}`;
}

export function downloadVideo(challengeId: string, video: Blob, url: string) {
  if (!url) return;
  const link = document.createElement("a");
  link.href = url;
  link.download = filename(challengeId, video);
  link.click();
}

export async function shareVideoFile(
  challengeId: string,
  title: string,
  video: Blob,
): Promise<string> {
  const file = new File([video], filename(challengeId, video), { type: video.type });
  if (!navigator.share || !navigator.canShare?.({ files: [file] })) {
    return "이 브라우저는 영상 파일 공유를 지원하지 않아요. 저장한 영상을 직접 공유해 주세요.";
  }
  try {
    await navigator.share({ title, files: [file] });
    return "공유 준비가 완료됐어요.";
  } catch {
    return "";
  }
}
