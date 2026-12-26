import { useRef, useState } from 'react';

export default function MusicToggle() {
  const audio = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState(false);

  async function toggle() {
    const track = audio.current;
    if (!track.paused) {
      track.pause();
      return;
    }

    setError(false);
    try {
      track.volume = 0.28;
      await track.play();
    } catch {
      setError(true);
    }
  }

  return (
    <div className="music-controls">
      <audio ref={audio} src="/night-letter.mp3" preload="none" loop
        onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
        onError={() => { setPlaying(false); setError(true); }} />
      <button type="button" className="btn-quiet" aria-pressed={playing} onClick={toggle}>
        <span aria-hidden="true">♫</span> {playing ? 'ปิดเพลง' : 'เปิดเพลง'}
      </button>
      {error && <span className="music-error" role="status">เล่นเพลงไม่ได้</span>}
    </div>
  );
}
