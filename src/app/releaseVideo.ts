/** Phones can only decode a few videos at once, so removed players give theirs back. */
export function releaseVideo(video: HTMLVideoElement): void {
  video.pause();
  setTimeout(() => {
    if (video.isConnected) return;
    video.removeAttribute('src');
    video.load();
  });
}
