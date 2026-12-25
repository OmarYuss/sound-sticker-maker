let context: AudioContext | null = null;

/** Must be called from a tap, otherwise browsers keep the sound blocked. */
export function unlockAudio(): void {
  const session = (navigator as { audioSession?: { type: string } }).audioSession;
  if (session) session.type = 'playback';
  context ??= new AudioContext();
  void context.resume();
}

export function playBuffer(buffer: AudioBuffer, volume: number, offset = 0) {
  if (!context) return null;
  const node = context.createBufferSource();
  const gain = context.createGain();
  node.buffer = buffer;
  gain.gain.value = volume;
  node.connect(gain).connect(context.destination);
  node.start(0, offset);
  return {
    setVolume: (value: number) => (gain.gain.value = value),
    stop: () => {
      node.stop();
      gain.disconnect();
    },
  };
}
