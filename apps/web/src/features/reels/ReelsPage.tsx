import { ReelPlayer } from './ReelPlayer';
import type { Reel } from './ReelPlayer';

const REELS: Reel[] = [
  { id: 'sample-1', title: 'SAMPLE reel 1', src: '/samples/recoil-sample.webm' },
  { id: 'sample-2', title: 'SAMPLE reel 2', src: '/samples/recoil-sample.webm' },
];

export function ReelsPage() {
  return (
    <main className="app-main">
      <h1>Handcam reels</h1>
      <p className="sample-note">
        <strong>SAMPLE clips.</strong> The video and the recoil numbers are generated for this lab. They are not match
        footage and prove nothing about any player. Playback fps is measured in your browser.
      </p>
      {REELS.map((reel) => (
        <ReelPlayer key={reel.id} reel={reel} />
      ))}
    </main>
  );
}
