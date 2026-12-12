import React, { useRef, useState } from 'react';
import {
  Copy,
  Music,
  Pause,
  Play,
  Plus,
  Scissors,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import { AudioTrackItem, PageData, PageTransitionType, Project } from '../types/studio';
import { SYNTH_PRESETS, getSynthPresetAudioUrl } from '../utils/audioSynth';
import { uid } from '../data/templates';

interface VideoTimelineProps {
  project: Project;
  activePageIndex: number;
  isPlaying: boolean;
  playheadTime: number;
  onTogglePlay: () => void;
  onSeek: (timeSec: number) => void;
  onSelectPage: (idx: number) => void;
  onUpdatePage: (idx: number, updater: (p: PageData) => PageData) => void;
  onAddScene: () => void;
  onDuplicateScene: (idx: number) => void;
  onDeleteScene: (idx: number) => void;
  onSplitSceneAtPlayhead: () => void;
  onUpdateAudioTracks: (tracks: AudioTrackItem[]) => void;
  zoom: number;
  onZoomChange: (z: number) => void;
}

function formatTimer(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const tenths = Math.floor((sec % 1) * 10);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${tenths}`;
}

export const VideoTimeline: React.FC<VideoTimelineProps> = ({
  project,
  activePageIndex,
  isPlaying,
  playheadTime,
  onTogglePlay,
  onSeek,
  onSelectPage,
  onUpdatePage,
  onAddScene,
  onDuplicateScene,
  onDeleteScene,
  onSplitSceneAtPlayhead,
  onUpdateAudioTracks,
  zoom,
  onZoomChange,
}) => {
  const [timelinePxPerSec, setTimelinePxPerSec] = useState(44);
  const [transitionPickerIdx, setTransitionPickerIdx] = useState<number | null>(null);
  const [synthMenuOpen, setSynthMenuOpen] = useState(false);
  const audioInputRef = useRef<HTMLInputElement | null>(null);

  const totalDuration = Math.max(
    1,
    project.pages.reduce((sum, p) => sum + (p.durationSec || 4), 0)
  );

  // Scene start times
  const sceneBounds = project.pages.reduce<{ start: number; end: number; page: PageData }[]>(
    (acc, page) => {
      const prevEnd = acc.length > 0 ? acc[acc.length - 1].end : 0;
      const dur = Math.max(0.5, page.durationSec || 4);
      acc.push({ start: prevEnd, end: prevEnd + dur, page });
      return acc;
    },
    []
  );

  const handleRulerPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const updateFromClient = (clientX: number) => {
      const x = Math.max(0, clientX - rect.left);
      const t = Math.min(totalDuration, x / timelinePxPerSec);
      onSeek(Number(t.toFixed(2)));
    };
    updateFromClient(e.clientX);
    const onMove = (ev: PointerEvent) => updateFromClient(ev.clientX);
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const startTrimScene = (e: React.PointerEvent, idx: number, initDur: number) => {
    e.stopPropagation();
    const startX = e.clientX;
    const onMove = (ev: PointerEvent) => {
      const deltaSec = (ev.clientX - startX) / timelinePxPerSec;
      const nextDur = Math.max(1, Math.min(30, Number((initDur + deltaSec).toFixed(1))));
      onUpdatePage(idx, (p) => ({ ...p, durationSec: nextDur }));
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleAudioUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const src = String(reader.result);
      const audioEl = new Audio(src);
      audioEl.onloadedmetadata = () => {
        const dur = Math.min(totalDuration, audioEl.duration || 10);
        const item: AudioTrackItem = {
          id: uid('aud'),
          name: file.name,
          src,
          startSec: 0,
          durationSec: audioEl.duration || 10,
          trimStartSec: 0,
          trimEndSec: dur,
          volume: 0.75,
        };
        onUpdateAudioTracks([...project.audioTracks, item]);
      };
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const addSynthPreset = (presetId: string) => {
    const preset = SYNTH_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    const url = getSynthPresetAudioUrl(preset.id);
    const item: AudioTrackItem = {
      id: uid('aud'),
      name: preset.name,
      src: url,
      startSec: 0,
      durationSec: preset.durationSec,
      trimStartSec: 0,
      trimEndSec: Math.min(preset.durationSec, totalDuration),
      volume: 0.7,
      isSynthPreset: true,
      presetId: preset.id,
    };
    onUpdateAudioTracks([...project.audioTracks, item]);
    setSynthMenuOpen(false);
  };

  const startTrimAudio = (e: React.PointerEvent, track: AudioTrackItem) => {
    e.stopPropagation();
    const startX = e.clientX;
    const initLen = track.trimEndSec - track.trimStartSec;
    const onMove = (ev: PointerEvent) => {
      const deltaSec = (ev.clientX - startX) / timelinePxPerSec;
      const nextLen = Math.max(1, Math.min(track.durationSec - track.trimStartSec, initLen + deltaSec));
      onUpdateAudioTracks(
        project.audioTracks.map((t) =>
          t.id === track.id ? { ...t, trimEndSec: Number((t.trimStartSec + nextLen).toFixed(1)) } : t
        )
      );
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  return (
    <div className="h-[120px] max-h-[120px] md:max-h-none md:h-[235px] bg-white border-t border-slate-200 flex flex-col shrink-0 select-none">
      {/* Timeline Controls Bar */}
      <div className="min-h-[38px] md:min-h-[44px] px-2 md:px-4 border-b border-slate-200 flex items-center justify-between flex-nowrap gap-2 md:gap-4 overflow-x-auto whitespace-nowrap ds-scroll shrink-0">
        <div className="flex items-center gap-1.5 md:gap-3 shrink-0">
          <button
            type="button"
            onClick={onTogglePlay}
            className="w-7 h-7 md:w-8 md:h-8 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white flex items-center justify-center shrink-0"
            title={isPlaying ? 'Pause' : 'Play'}
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5 md:w-4 md:h-4" /> : <Play className="w-3.5 h-3.5 md:w-4 md:h-4 ml-0.5" />}
          </button>

          <div className="text-xs font-mono-tabular text-slate-800 shrink-0">
            <span>{formatTimer(playheadTime)}</span>
            <span className="text-slate-400 mx-1">/</span>
            <span className="text-slate-500">{formatTimer(totalDuration)}</span>
          </div>

          <button
            type="button"
            onClick={onSplitSceneAtPlayhead}
            className="px-2 md:px-2.5 min-h-[30px] md:min-h-0 py-1 text-xs font-medium border border-slate-200 hover:bg-slate-50 rounded-md flex items-center gap-1.5 text-slate-700 shrink-0"
            title="Split scene at playhead"
          >
            <Scissors className="w-3.5 h-3.5" />
            Split
          </button>

          <button
            type="button"
            onClick={onAddScene}
            className="px-2 md:px-2.5 min-h-[30px] md:min-h-0 py-1 text-xs font-medium border border-slate-200 hover:bg-slate-50 rounded-md flex items-center gap-1.5 text-slate-700 shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Scene
          </button>
        </div>

        <div className="flex items-center gap-2 md:gap-4 shrink-0">
          <div className="relative">
            <input
              ref={audioInputRef}
              type="file"
              accept="audio/*"
              onChange={handleAudioUpload}
              className="hidden"
            />
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => audioInputRef.current?.click()}
                className="px-2 md:px-2.5 min-h-[30px] md:min-h-0 py-1 text-xs font-medium border border-slate-200 hover:bg-slate-50 rounded-md flex items-center gap-1.5 text-slate-700 shrink-0"
              >
                <Upload className="w-3.5 h-3.5" />
                Upload Audio
              </button>
              <button
                type="button"
                onClick={() => setSynthMenuOpen(!synthMenuOpen)}
                className="px-2 md:px-2.5 min-h-[30px] md:min-h-0 py-1 text-xs font-medium border border-slate-200 hover:bg-slate-50 rounded-md flex items-center gap-1.5 text-slate-700 shrink-0"
              >
                <Music className="w-3.5 h-3.5" />
                Sample Tracks
              </button>
            </div>

            {synthMenuOpen && (
              <>
                <div
                  className="fixed inset-0 z-30"
                  onClick={() => setSynthMenuOpen(false)}
                />
                <div className="fixed left-3 right-3 bottom-[185px] md:left-auto md:right-0 md:bottom-full md:mb-2 md:w-64 md:absolute bg-white border border-slate-200 rounded-xl shadow-xl z-40 p-1.5 whitespace-normal">
                  {SYNTH_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => addSynthPreset(preset.id)}
                      className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-50"
                    >
                      <div className="text-xs font-semibold text-slate-900">{preset.name}</div>
                      <div className="text-[11px] text-slate-500">
                        {preset.mood} · {preset.durationSec}s
                      </div>
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-500 shrink-0">
            <span>Timeline</span>
            <input
              type="range"
              min={24}
              max={100}
              value={timelinePxPerSec}
              onChange={(e) => setTimelinePxPerSec(Number(e.target.value))}
              className="w-16 md:w-20"
            />
          </div>

          <div className="hidden md:flex items-center gap-1.5 border-l border-slate-200 pl-3 text-xs text-slate-500 shrink-0">
            <span>Canvas</span>
            <input
              type="range"
              min={0.05}
              max={1.5}
              step={0.02}
              value={zoom}
              onChange={(e) => onZoomChange(Number(e.target.value))}
              className="w-16"
            />
            <span className="font-mono-tabular w-9 text-right">{Math.round(zoom * 100)}%</span>
          </div>
        </div>
      </div>

      {/* Scrollable Timeline Tracks */}
      <div className="flex-1 overflow-auto ds-scroll px-2.5 md:px-4 py-1 md:py-2 relative">
        <div
          style={{ width: Math.max(720, totalDuration * timelinePxPerSec + 120) }}
          className="relative min-h-full flex flex-col gap-1 md:gap-2"
        >
          {/* Time Scrubber Ruler */}
          <div
            onPointerDown={handleRulerPointerDown}
            className="h-4 md:h-5 border-b border-slate-200 relative cursor-pointer flex items-end shrink-0"
          >
            {Array.from({ length: Math.ceil(totalDuration) + 1 }).map((_, sec) => (
              <div
                key={sec}
                style={{ left: sec * timelinePxPerSec }}
                className="absolute bottom-0 flex flex-col items-start pointer-events-none"
              >
                <span className="text-[10px] font-mono-tabular text-slate-400 -translate-x-1/2">
                  {sec}s
                </span>
                <div className="w-px h-1.5 bg-slate-300" />
              </div>
            ))}
          </div>

          {/* Video / Scene Track */}
          <div className="flex items-center h-10 md:h-16 relative shrink-0">
            {sceneBounds.map((sb, idx) => {
              const w = Math.max(44, (sb.end - sb.start) * timelinePxPerSec);
              const active = idx === activePageIndex;
              return (
                <React.Fragment key={sb.page.id}>
                  <div
                    onClick={() => {
                      onSelectPage(idx);
                      onSeek(sb.start);
                    }}
                    style={{ width: w }}
                    className={`h-9 md:h-14 rounded-lg border-2 px-2 md:px-2.5 py-0.5 md:py-1.5 relative flex flex-col justify-between cursor-pointer shrink-0 transition-colors ${
                      active
                        ? 'border-indigo-600 bg-indigo-50/70'
                        : 'border-slate-200 bg-slate-50 hover:bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[11px] font-semibold text-slate-900 truncate">
                        {sb.page.name}
                      </span>
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDuplicateScene(idx);
                          }}
                          className="p-0.5 text-slate-400 hover:text-slate-700"
                          title="Duplicate scene"
                        >
                          <Copy className="w-3 h-3" />
                        </button>
                        {project.pages.length > 1 && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteScene(idx);
                            }}
                            className="p-0.5 text-slate-400 hover:text-rose-600"
                            title="Delete scene"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="text-[10px] font-mono-tabular text-slate-500">
                      {sb.page.durationSec.toFixed(1)}s
                    </div>

                    {/* Drag-to-trim right edge handle */}
                    <div
                      onPointerDown={(e) => startTrimScene(e, idx, sb.page.durationSec)}
                      title="Drag to trim duration"
                      className="absolute right-0 top-0 bottom-0 w-2 cursor-ew-resize hover:bg-indigo-500/40 rounded-r-md"
                    />
                  </div>

                  {/* Scene Transition + button between clips */}
                  {idx < sceneBounds.length - 1 && (
                    <div className="relative mx-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setTransitionPickerIdx(transitionPickerIdx === idx + 1 ? null : idx + 1)
                        }
                        title={`Transition: ${project.pages[idx + 1].transition}`}
                        className="w-5 h-5 rounded-full bg-white border border-slate-300 hover:border-indigo-600 flex items-center justify-center text-slate-600 hover:text-indigo-600 shadow-xs"
                      >
                        <Plus className="w-3 h-3" />
                      </button>

                      {transitionPickerIdx === idx + 1 && (
                        <div className="absolute left-1/2 -translate-x-1/2 bottom-full mb-2 bg-white border border-slate-200 rounded-lg shadow-xl p-1 z-40 w-28">
                          {(['none', 'fade', 'slide', 'zoom', 'wipe'] as PageTransitionType[]).map(
                            (tr) => (
                              <button
                                key={tr}
                                type="button"
                                onClick={() => {
                                  onUpdatePage(idx + 1, (p) => ({ ...p, transition: tr }));
                                  setTransitionPickerIdx(null);
                                }}
                                className={`w-full text-left px-2 py-1 text-xs rounded capitalize ${
                                  project.pages[idx + 1].transition === tr
                                    ? 'bg-indigo-50 text-indigo-700 font-medium'
                                    : 'hover:bg-slate-50 text-slate-700'
                                }`}
                              >
                                {tr}
                              </button>
                            )
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </React.Fragment>
              );
            })}
          </div>

          {/* Audio Track Lane */}
          <div className="h-7 md:h-11 bg-slate-50 border border-slate-200 rounded-lg relative flex items-center px-2 shrink-0">
            {project.audioTracks.length === 0 ? (
              <span className="text-[11px] text-slate-400">
                Audio Track — Upload MP3/WAV or pick a built-in sample track above
              </span>
            ) : (
              project.audioTracks.map((track) => {
                const lenSec = Math.max(1, track.trimEndSec - track.trimStartSec);
                return (
                  <div
                    key={track.id}
                    style={{
                      left: track.startSec * timelinePxPerSec,
                      width: lenSec * timelinePxPerSec,
                    }}
                    className="absolute top-1 bottom-1 bg-emerald-50 border border-emerald-400 rounded-md px-2 flex items-center justify-between gap-2 overflow-hidden"
                  >
                    <span className="text-[11px] font-medium text-emerald-900 truncate">
                      {track.name}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <Volume2 className="w-3 h-3 text-emerald-700" />
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={track.volume}
                        onChange={(e) =>
                          onUpdateAudioTracks(
                            project.audioTracks.map((t) =>
                              t.id === track.id ? { ...t, volume: Number(e.target.value) } : t
                            )
                          )
                        }
                        className="w-12"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateAudioTracks(project.audioTracks.filter((t) => t.id !== track.id))
                        }
                        className="text-emerald-700 hover:text-rose-600"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                    <div
                      onPointerDown={(e) => startTrimAudio(e, track)}
                      title="Drag to trim audio"
                      className="absolute right-0 top-0 bottom-0 w-2 cursor-ew-resize hover:bg-emerald-500/40"
                    />
                  </div>
                );
              })
            )}
          </div>

          {/* Playhead Needle */}
          <div
            style={{ left: playheadTime * timelinePxPerSec }}
            className="absolute top-0 bottom-0 w-0.5 bg-rose-600 pointer-events-none z-30"
          >
            <div className="w-2.5 h-2.5 bg-rose-600 rounded-full -translate-x-[4px] -translate-y-0.5" />
          </div>
        </div>
      </div>
    </div>
  );
};
