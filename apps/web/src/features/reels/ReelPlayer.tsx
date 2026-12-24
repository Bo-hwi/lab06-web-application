import { useEffect, useId, useRef, useState } from 'react';
import { createFpsMeter, sampleAt } from './telemetry';

export interface Reel {
  id: string;
  title: string;
  src: string;
}

const prefersReducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

export function ReelPlayer({ reel }: { reel: Reel }) {
  const titleId = useId();
  const videoRef = useRef<HTMLVideoElement>(null);
  const recoilRef = useRef<HTMLElement>(null);
  const shotsRef = useRef<HTMLElement>(null);
  const fpsRef = useRef<HTMLElement>(null);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  /** Set once the viewer pauses: scrolling must not start the clip again. */
  const pausedByUser = useRef(false);

  // Plays only while most of the reel is on screen, which frees the decoder for the others.
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !('IntersectionObserver' in window) || prefersReducedMotion()) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = (entries.at(-1)?.intersectionRatio ?? 0) >= 0.6;
        if (!visible) video.pause();
        else if (!pausedByUser.current) video.play().catch(() => {}); // Autoplay refused: the Play button remains.
      },
      { threshold: [0, 0.6] },
    );
    observer.observe(video);
    return () => observer.disconnect();
  }, []);

  // One callback per presented frame. It writes to the DOM directly: 60 React renders a second would drop frames.
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !playing || typeof video.requestVideoFrameCallback !== 'function') return;
    const meter = createFpsMeter();
    let handle = 0;
    const onFrame: VideoFrameRequestCallback = (now, frame) => {
      const sample = sampleAt(frame.mediaTime);
      const fps = meter.add(now, frame.presentedFrames);
      if (recoilRef.current) recoilRef.current.textContent = `${sample.recoilDeg.toFixed(1)}°`;
      if (shotsRef.current) shotsRef.current.textContent = String(sample.shots);
      if (fpsRef.current && fps !== null) fpsRef.current.textContent = fps.toFixed(0);
      handle = video.requestVideoFrameCallback(onFrame);
    };
    handle = video.requestVideoFrameCallback(onFrame);
    return () => video.cancelVideoFrameCallback(handle);
  }, [playing]);

  function toggle() {
    const video = videoRef.current;
    if (!video) return;
    // Follow the label the viewer clicked, not video.paused: scrolling may have paused the clip a moment ago.
    pausedByUser.current = playing;
    if (playing) video.pause();
    else video.play().catch(() => setFailed(true));
  }

  return (
    <article className="reel" aria-labelledby={titleId}>
      <h2 id={titleId}>{reel.title}</h2>
      <div className="reel__stage">
        <video
          ref={videoRef}
          src={reel.src}
          muted
          loop
          playsInline
          preload="metadata"
          aria-label={`${reel.title}, silent clip`}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onError={() => setFailed(true)}
        />
        {/* On the clip, not below it: scrolling to a button below would move the clip away and pause it. */}
        <button type="button" className="reel__toggle" onClick={toggle}>
          {playing ? 'Pause' : 'Play'} {reel.title}
        </button>
        <dl className="reel__hud" aria-label="Recoil telemetry (sample)">
          <div>
            <dt>Recoil</dt>
            <dd ref={recoilRef}>–</dd>
          </div>
          <div>
            <dt>Shots</dt>
            <dd ref={shotsRef}>–</dd>
          </div>
          <div>
            <dt>Playback fps</dt>
            <dd ref={fpsRef}>–</dd>
          </div>
        </dl>
      </div>
      {failed && <p role="alert">This clip cannot be played in your browser.</p>}
    </article>
  );
}
