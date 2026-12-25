/** Keeps at most one seek running and always finishes on the latest requested time. */
export function createSeeker(video: HTMLVideoElement) {
  let next: number | null = null;
  const flush = () => {
    if (next === null) return;
    const time = next;
    next = null;
    video.currentTime = time;
  };
  video.addEventListener('seeked', flush);
  return {
    to(time: number) {
      next = time;
      if (!video.seeking) flush();
    },
    close: () => video.removeEventListener('seeked', flush),
  };
}
