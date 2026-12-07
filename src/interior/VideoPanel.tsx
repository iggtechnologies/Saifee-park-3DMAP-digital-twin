import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { AlertTriangle, Film } from 'lucide-react';
import type { Interior } from './types';
import { interiorApi } from './api';

export interface VideoPanelHandle {
  seek: (sec: number) => void;
}

/** Walkthrough video with an explicit message when the browser cannot decode it. */
export const VideoPanel = forwardRef<VideoPanelHandle, { interior: Interior }>(function VideoPanel({ interior }, ref) {
  const el = useRef<HTMLVideoElement>(null);
  const [failed, setFailed] = useState(false);
  const v = interior.video;

  useImperativeHandle(ref, () => ({
    seek(sec: number) {
      const node = el.current;
      if (!node) return;
      node.currentTime = sec;
      void node.play().catch(() => undefined);
    },
  }));

  useEffect(() => {
    const node = el.current;
    return () => {
      if (node) {
        node.pause();
        node.removeAttribute('src');
        node.load();
      }
    };
  }, [interior.id]);

  if (!v) {
    return (
      <div className="rounded-lg border border-slate-700 bg-slate-800/60 p-3 text-xs text-slate-300 flex items-center gap-2">
        <Film className="w-4 h-4 text-slate-500 shrink-0" />
        No walkthrough video was uploaded for this floor.
      </div>
    );
  }
  return (
    <div className="space-y-1.5" data-testid="video-panel">
      <video
        key={interior.id}
        ref={el}
        controls
        preload="metadata"
        playsInline
        data-testid="walkthrough-video"
        className="w-full rounded-lg bg-black max-h-56"
        src={interiorApi.fileUrl(interior.id, v.file)}
        onError={() => setFailed(true)}
        onLoadedData={() => setFailed(false)}
      />
      {failed && (
        <div className="flex gap-2 text-[11px] text-amber-300 bg-amber-950/40 border border-amber-700/50 rounded-lg p-2" role="alert" data-testid="video-error">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>
            This browser cannot play the video{v.codec ? ` (codec ${v.codec})` : ''}. {v.note || 'Re-export it as H.264 MP4.'}
          </span>
        </div>
      )}
      {!failed && !v.playableEverywhere && v.note && <p className="text-[11px] text-amber-300/90">{v.note}</p>}
    </div>
  );
});
