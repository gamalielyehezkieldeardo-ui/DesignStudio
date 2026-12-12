import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play, X } from 'lucide-react';
import { Project } from '../types/studio';
import { ElementRenderer } from './ElementRenderer';

interface PresentationModalProps {
  project: Project;
  initialIndex: number;
  onClose: () => void;
}

function formatSec(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const PresentationModal: React.FC<PresentationModalProps> = ({
  project,
  initialIndex,
  onClose,
}) => {
  const isVideoMode = project.type === 'video';
  const [slideIdx, setSlideIdx] = useState(
    Math.min(Math.max(0, initialIndex), Math.max(0, project.pages.length - 1))
  );
  const [scale, setScale] = useState(1);
  const [videoPlaying, setVideoPlaying] = useState(isVideoMode);
  const [playheadTime, setPlayheadTime] = useState(0);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const touchStartX = useRef<number | null>(null);
  const audioPlayersRef = useRef<Map<string, HTMLAudioElement>>(new Map());

  const sceneBounds = useMemo(() => {
    return project.pages.reduce<{ start: number; end: number }[]>((acc, p) => {
      const start = acc.length > 0 ? acc[acc.length - 1].end : 0;
      acc.push({ start, end: start + Math.max(0.5, p.durationSec || 4) });
      return acc;
    }, []);
  }, [project.pages]);

  const totalDuration =
    sceneBounds.length > 0 ? sceneBounds[sceneBounds.length - 1].end : 4;

  // Initialize playheadTime at initialIndex start when opening in video mode
  useEffect(() => {
    if (isVideoMode && sceneBounds[initialIndex]) {
      setPlayheadTime(sceneBounds[initialIndex].start);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-switch scene according to playheadTime in video preview mode
  useEffect(() => {
    if (!isVideoMode) return;
    const idx = sceneBounds.findIndex(
      (b, i) => playheadTime >= b.start && (playheadTime < b.end || i === sceneBounds.length - 1)
    );
    if (idx >= 0 && idx !== slideIdx) {
      setSlideIdx(idx);
    }
  }, [isVideoMode, playheadTime, sceneBounds, slideIdx]);

  // Real-time requestAnimationFrame playhead advancement for Video Preview
  useEffect(() => {
    if (!isVideoMode || !videoPlaying) {
      audioPlayersRef.current.forEach((a) => a.pause());
      return;
    }

    let rafId = 0;
    let lastTs = performance.now();

    project.audioTracks.forEach((track) => {
      let audio = audioPlayersRef.current.get(track.id);
      if (!audio || audio.src !== track.src) {
        audio = new Audio(track.src);
        audioPlayersRef.current.set(track.id, audio);
      }
      audio.volume = track.volume;
      const trackLen = Math.max(0.1, track.trimEndSec - track.trimStartSec);
      if (playheadTime >= track.startSec && playheadTime <= track.startSec + trackLen) {
        audio.currentTime = track.trimStartSec + (playheadTime - track.startSec);
        audio.play().catch(() => {});
      }
    });

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - lastTs) / 1000);
      lastTs = now;
      setPlayheadTime((prev) => {
        const next = prev + dt;
        if (next >= totalDuration) {
          return 0;
        }
        return next;
      });
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      audioPlayersRef.current.forEach((a) => a.pause());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isVideoMode, videoPlaying, totalDuration]);

  const page = project.pages[slideIdx] || project.pages[0];

  const goNext = useCallback(() => {
    if (isVideoMode) {
      const nextIdx = Math.min(project.pages.length - 1, slideIdx + 1);
      setSlideIdx(nextIdx);
      setPlayheadTime(sceneBounds[nextIdx]?.start || 0);
      return;
    }
    setSlideIdx((i) => Math.min(project.pages.length - 1, i + 1));
  }, [isVideoMode, project.pages.length, slideIdx, sceneBounds]);

  const goPrev = useCallback(() => {
    if (isVideoMode) {
      const prevIdx = Math.max(0, slideIdx - 1);
      setSlideIdx(prevIdx);
      setPlayheadTime(sceneBounds[prevIdx]?.start || 0);
      return;
    }
    setSlideIdx((i) => Math.max(0, i - 1));
  }, [isVideoMode, slideIdx, sceneBounds]);

  // Attempt native fullscreen with graceful viewport fallback
  useEffect(() => {
    const node = containerRef.current;
    if (node && node.requestFullscreen) {
      node.requestFullscreen().catch(() => {});
    }
    return () => {
      audioPlayersRef.current.forEach((a) => a.pause());
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
    };
  }, []);

  const handleExit = useCallback(() => {
    audioPlayersRef.current.forEach((a) => a.pause());
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
    onClose();
  }, [onClose]);

  // Keyboard navigation
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleExit();
      } else if (e.key === ' ') {
        e.preventDefault();
        if (isVideoMode) {
          setVideoPlaying((p) => !p);
        } else {
          goNext();
        }
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        goNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goPrev();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [goNext, goPrev, handleExit, isVideoMode]);

  // Responsive Letterbox Scaling
  useEffect(() => {
    const recalc = () => {
      const vw = window.innerWidth - 32;
      const vh = window.innerHeight - (isVideoMode ? 96 : 32);
      const next = Math.min(vw / project.width, vh / project.height);
      setScale(Math.max(0.1, next));
    };
    recalc();
    window.addEventListener('resize', recalc);
    return () => window.removeEventListener('resize', recalc);
  }, [project.width, project.height, isVideoMode]);

  const transClass =
    page.transition && page.transition !== 'none' ? `trans-${page.transition}` : '';

  const bgStyle: React.CSSProperties = page.backgroundGradient?.enabled
    ? {
        backgroundImage: `linear-gradient(${page.backgroundGradient.angle}deg, ${page.backgroundGradient.color1}, ${page.backgroundGradient.color2})`,
      }
    : { backgroundColor: page.background || '#FFFFFF' };

  return (
    <div
      ref={containerRef}
      onTouchStart={(e) => {
        touchStartX.current = e.touches[0].clientX;
      }}
      onTouchEnd={(e) => {
        if (touchStartX.current === null) return;
        const dx = e.changedTouches[0].clientX - touchStartX.current;
        if (dx < -45) goNext();
        else if (dx > 45) goPrev();
        touchStartX.current = null;
      }}
      className="fixed inset-0 z-50 bg-black flex items-center justify-center overflow-hidden select-none"
    >
      {/* Always-visible floating circular X close button in top-right (mobile & desktop) */}
      <button
        type="button"
        onClick={handleExit}
        aria-label="Exit presentation"
        className="fixed top-4 right-4 z-50 w-11 h-11 rounded-full bg-slate-900/80 hover:bg-slate-800 text-white border border-white/20 flex items-center justify-center shadow-lg transition-colors"
      >
        <X className="w-5 h-5" />
      </button>

      {/* Scaled Letterbox Slide */}
      <div
        key={page.id}
        style={{
          width: project.width * scale,
          height: project.height * scale,
        }}
        className={`relative overflow-hidden shadow-2xl ${transClass}`}
      >
        <div
          style={{
            width: project.width,
            height: project.height,
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
            ...bgStyle,
          }}
          className="relative overflow-hidden"
        >
          {page.elements.map((el) => (
            <div
              key={el.id}
              style={{
                position: 'absolute',
                left: el.x,
                top: el.y,
                width: el.width,
                height: el.height,
                transform: `rotate(${el.rotation}deg)`,
                opacity: el.opacity,
              }}
            >
              <ElementRenderer
                element={el}
                allElements={page.elements}
                animateIn={true}
                isPlaying={isVideoMode ? videoPlaying : true}
                playheadTime={isVideoMode ? playheadTime : undefined}
                sceneStartSec={isVideoMode ? sceneBounds[slideIdx]?.start || 0 : 0}
              />
            </div>
          ))}
        </div>
      </div>

      {/* Bottom Controls: Video Preview Scrubber OR Slide Counter */}
      {isVideoMode ? (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 w-[min(92vw,540px)] flex items-center gap-3 bg-slate-900/85 border border-white/15 backdrop-blur-sm text-white px-4 py-2.5 rounded-full">
          <button
            type="button"
            onClick={() => setVideoPlaying((p) => !p)}
            aria-label={videoPlaying ? 'Pause' : 'Play'}
            className="w-8 h-8 rounded-full bg-indigo-600 hover:bg-indigo-500 flex items-center justify-center shrink-0"
          >
            {videoPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
          </button>

          <span className="text-xs font-mono-tabular shrink-0">
            {formatSec(playheadTime)} / {formatSec(totalDuration)}
          </span>

          <input
            type="range"
            min={0}
            max={totalDuration}
            step={0.05}
            value={playheadTime}
            onChange={(e) => setPlayheadTime(Number(e.target.value))}
            className="flex-1 accent-indigo-500"
          />

          <span className="text-[11px] font-mono-tabular text-slate-300 shrink-0">
            Scene {slideIdx + 1}/{project.pages.length}
          </span>
        </div>
      ) : (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 bg-slate-900/80 border border-white/15 backdrop-blur-sm text-white px-3.5 py-2 rounded-full">
          <button
            type="button"
            onClick={goPrev}
            disabled={slideIdx === 0}
            className="p-1.5 rounded-full hover:bg-white/15 disabled:opacity-35"
            aria-label="Previous slide"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <span className="text-xs font-mono-tabular px-2">
            {slideIdx + 1} / {project.pages.length}
          </span>

          <button
            type="button"
            onClick={goNext}
            disabled={slideIdx >= project.pages.length - 1}
            className="p-1.5 rounded-full hover:bg-white/15 disabled:opacity-35"
            aria-label="Next slide"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      )}
    </div>
  );
};
