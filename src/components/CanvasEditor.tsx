import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Grid,
  MessageSquare,
  Plus,
  RotateCw,
  Trash2,
  X,
} from 'lucide-react';
import {
  DesignElement,
  GuideLine,
  ImageElement,
  PageData,
  PageTransitionType,
  PathElement,
  Project,
} from '../types/studio';
import { ElementRenderer } from './ElementRenderer';
import { uid } from '../data/templates';

export interface DrawToolState {
  active: boolean;
  tool: 'pen' | 'marker' | 'highlighter' | 'eraser';
  color: string;
  size: number;
}

interface CanvasEditorProps {
  project: Project;
  activePageIndex: number;
  selectedIds: string[];
  zoom: number;
  fitRequestKey?: number;
  showRulers: boolean;
  showMargins: boolean;
  showBleed: boolean;
  snapToGrid: boolean;
  drawState: DrawToolState;
  styleCopyActive: boolean;
  croppingId: string | null;
  isPlaying?: boolean;
  playheadTime?: number;
  sceneStartSec?: number;
  onSelectPage: (idx: number) => void;
  onSelectIds: (ids: string[]) => void;
  onUpdatePage: (pageIndex: number, updater: (p: PageData) => PageData, recordHistory?: boolean) => void;
  onUpdateElement: (elId: string, updater: (el: DesignElement) => DesignElement, recordHistory?: boolean) => void;
  onAddElement: (el: DesignElement) => void;
  onDeleteElement: (elId: string) => void;
  onAddPage: () => void;
  onDuplicatePage: (idx: number) => void;
  onDeletePage: (idx: number) => void;
  onMovePage: (fromIdx: number, toIdx: number) => void;
  onApplyCopiedStyle: (targetId: string) => void;
  onZoomChange: (nextZoom: number) => void;
  onFinishCrop: () => void;
  videoRefCallback?: (id: string, el: HTMLVideoElement | null) => void;
}

interface SmartGuide {
  orientation: 'h' | 'v';
  pos: number;
}

export const CanvasEditor: React.FC<CanvasEditorProps> = ({
  project,
  activePageIndex,
  selectedIds,
  zoom,
  fitRequestKey,
  showRulers,
  showMargins,
  showBleed,
  snapToGrid,
  drawState,
  styleCopyActive,
  croppingId,
  isPlaying,
  playheadTime,
  sceneStartSec,
  onSelectPage,
  onSelectIds,
  onUpdatePage,
  onUpdateElement,
  onAddElement,
  onDeleteElement,
  onAddPage,
  onDuplicatePage,
  onDeletePage,
  onMovePage,
  onApplyCopiedStyle,
  onZoomChange,
  onFinishCrop,
  videoRefCallback,
}) => {
  const page = project.pages[activePageIndex] || project.pages[0];
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const canvasBoxRef = useRef<HTMLDivElement | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [smartGuides, setSmartGuides] = useState<SmartGuide[]>([]);
  const [rotateBadge, setRotateBadge] = useState<{ id: string; angle: number } | null>(null);
  const [notesOpen, setNotesOpen] = useState(false);
  const [gridViewOpen, setGridViewOpen] = useState(false);
  const [marquee, setMarquee] = useState<{ x: number; y: number; w: number; h: number } | null>(null);

  // Freehand drawing live points
  const [liveDrawPts, setLiveDrawPts] = useState<{ x: number; y: number }[] | null>(null);

  // Auto-fit zoom on project open, dimension change, or viewport resize
  const fitToViewport = useCallback(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const pad = vp.clientWidth < 768 ? 24 : 48;
    const availW = vp.clientWidth - pad;
    const availH = vp.clientHeight - pad;
    if (availW > 40 && availH > 40) {
      const maxScale = vp.clientWidth >= 1600 && project.width < 1200 ? 1.25 : 1;
      const fit = Math.min(availW / project.width, availH / project.height, maxScale);
      onZoomChange(Math.max(0.05, Number(fit.toFixed(3))));
    }
  }, [project.width, project.height, onZoomChange]);

  useEffect(() => {
    if (fitRequestKey) {
      fitToViewport();
    }
  }, [fitRequestKey, fitToViewport]);

  useEffect(() => {
    const raf = requestAnimationFrame(() => fitToViewport());
    const vp = viewportRef.current;
    if (!vp || typeof ResizeObserver === 'undefined') {
      return () => cancelAnimationFrame(raf);
    }
    let lastW = vp.clientWidth;
    let lastH = vp.clientHeight;
    const ro = new ResizeObserver(() => {
      if (Math.abs(vp.clientWidth - lastW) > 8 || Math.abs(vp.clientHeight - lastH) > 8) {
        lastW = vp.clientWidth;
        lastH = vp.clientHeight;
        fitToViewport();
      }
    });
    ro.observe(vp);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.id, project.width, project.height]);

  const toCanvasCoords = useCallback(
    (clientX: number, clientY: number) => {
      const rect = canvasBoxRef.current?.getBoundingClientRect();
      if (!rect) return { x: 0, y: 0 };
      return {
        x: (clientX - rect.left) / zoom,
        y: (clientY - rect.top) / zoom,
      };
    },
    [zoom]
  );

  // Drag / Resize / Rotate State via pointer listeners
  const startDragElement = (e: React.PointerEvent, el: DesignElement) => {
    if (drawState.active) {
      if (drawState.tool === 'eraser' && el.type === 'path') {
        e.stopPropagation();
        onDeleteElement(el.id);
      }
      return;
    }

    e.stopPropagation();

    if (styleCopyActive) {
      onApplyCopiedStyle(el.id);
      return;
    }

    if (editingId && editingId !== el.id) {
      setEditingId(null);
    }

    // Selection logic (including groups & shift-click)
    let activeSel = selectedIds;
    if (e.shiftKey) {
      activeSel = selectedIds.includes(el.id)
        ? selectedIds.filter((id) => id !== el.id)
        : [...selectedIds, el.id];
      onSelectIds(activeSel);
    } else if (!selectedIds.includes(el.id)) {
      if (el.groupId) {
        activeSel = page.elements.filter((item) => item.groupId === el.groupId).map((i) => i.id);
      } else {
        activeSel = [el.id];
      }
      onSelectIds(activeSel);
    }

    if (el.locked || editingId === el.id) return;

    const startPt = toCanvasCoords(e.clientX, e.clientY);
    const initialMap = new Map<string, { x: number; y: number; w: number; h: number }>();
    page.elements.forEach((item) => {
      if (activeSel.includes(item.id)) {
        initialMap.set(item.id, { x: item.x, y: item.y, w: item.width, h: item.height });
      }
    });

    const onMove = (ev: PointerEvent) => {
      const cur = toCanvasCoords(ev.clientX, ev.clientY);
      let dx = cur.x - startPt.x;
      let dy = cur.y - startPt.y;

      const primaryInit = initialMap.get(el.id);
      const guides: SmartGuide[] = [];

      if (primaryInit && activeSel.length === 1) {
        let nx = primaryInit.x + dx;
        let ny = primaryInit.y + dy;

        if (snapToGrid) {
          nx = Math.round(nx / 20) * 20;
          ny = Math.round(ny / 20) * 20;
          dx = nx - primaryInit.x;
          dy = ny - primaryInit.y;
        }

        // Smart alignment guides to canvas center/edges and siblings
        const threshold = 8 / zoom;
        const cx = nx + primaryInit.w / 2;
        const cy = ny + primaryInit.h / 2;
        const canvasCx = project.width / 2;
        const canvasCy = project.height / 2;

        if (Math.abs(cx - canvasCx) < threshold) {
          dx += canvasCx - cx;
          guides.push({ orientation: 'v', pos: canvasCx });
        }
        if (Math.abs(cy - canvasCy) < threshold) {
          dy += canvasCy - cy;
          guides.push({ orientation: 'h', pos: canvasCy });
        }

        // Sibling edges & centers
        for (const sib of page.elements) {
          if (sib.id === el.id) continue;
          const sibCx = sib.x + sib.width / 2;
          const sibCy = sib.y + sib.height / 2;
          if (Math.abs(nx - sib.x) < threshold) {
            dx += sib.x - nx;
            guides.push({ orientation: 'v', pos: sib.x });
          } else if (Math.abs(cx - sibCx) < threshold) {
            dx += sibCx - cx;
            guides.push({ orientation: 'v', pos: sibCx });
          }
          if (Math.abs(ny - sib.y) < threshold) {
            dy += sib.y - ny;
            guides.push({ orientation: 'h', pos: sib.y });
          } else if (Math.abs(cy - sibCy) < threshold) {
            dy += sibCy - cy;
            guides.push({ orientation: 'h', pos: sibCy });
          }
        }
      }

      setSmartGuides(guides);
      onUpdatePage(
        activePageIndex,
        (p) => ({
          ...p,
          elements: p.elements.map((item) => {
            const init = initialMap.get(item.id);
            if (!init) return item;
            return { ...item, x: Math.round(init.x + dx), y: Math.round(init.y + dy) };
          }),
        }),
        false
      );
    };

    const onUp = () => {
      setSmartGuides([]);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      // Commit history snapshot
      onUpdatePage(activePageIndex, (p) => ({ ...p }), true);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const startResize = (
    e: React.PointerEvent,
    el: DesignElement,
    handle: 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w'
  ) => {
    e.stopPropagation();
    if (el.locked) return;
    const startPt = toCanvasCoords(e.clientX, e.clientY);
    const init = { x: el.x, y: el.y, w: el.width, h: el.height };
    const ratio = init.w / Math.max(1, init.h);

    const onMove = (ev: PointerEvent) => {
      const cur = toCanvasCoords(ev.clientX, ev.clientY);
      const dx = cur.x - startPt.x;
      const dy = cur.y - startPt.y;
      let nx = init.x;
      let ny = init.y;
      let nw = init.w;
      let nh = init.h;

      if (handle.includes('e')) nw = Math.max(20, init.w + dx);
      if (handle.includes('s')) nh = Math.max(20, init.h + dy);
      if (handle.includes('w')) {
        nw = Math.max(20, init.w - dx);
        nx = init.x + (init.w - nw);
      }
      if (handle.includes('n')) {
        nh = Math.max(20, init.h - dy);
        ny = init.y + (init.h - nh);
      }

      if (ev.shiftKey && handle.length === 2) {
        nh = Math.max(20, nw / ratio);
      }

      onUpdateElement(
        el.id,
        (item) => ({
          ...item,
          x: Math.round(nx),
          y: Math.round(ny),
          width: Math.round(nw),
          height: Math.round(nh),
        }),
        false
      );
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      onUpdatePage(activePageIndex, (p) => ({ ...p }), true);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const startRotate = (e: React.PointerEvent, el: DesignElement) => {
    e.stopPropagation();
    if (el.locked) return;
    const center = { x: el.x + el.width / 2, y: el.y + el.height / 2 };

    const onMove = (ev: PointerEvent) => {
      const pt = toCanvasCoords(ev.clientX, ev.clientY);
      let deg = (Math.atan2(pt.y - center.y, pt.x - center.x) * 180) / Math.PI + 90;
      if (deg < 0) deg += 360;
      if (ev.shiftKey) deg = Math.round(deg / 15) * 15;
      const rounded = Math.round(deg) % 360;
      setRotateBadge({ id: el.id, angle: rounded });
      onUpdateElement(el.id, (item) => ({ ...item, rotation: rounded }), false);
    };

    const onUp = () => {
      setRotateBadge(null);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      onUpdatePage(activePageIndex, (p) => ({ ...p }), true);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleCanvasPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    setEditingId(null);

    if (drawState.active) {
      if (drawState.tool === 'eraser') return;
      const start = toCanvasCoords(e.clientX, e.clientY);
      const pts: { x: number; y: number }[] = [start];
      setLiveDrawPts(pts);

      const onMove = (ev: PointerEvent) => {
        const pt = toCanvasCoords(ev.clientX, ev.clientY);
        pts.push(pt);
        setLiveDrawPts([...pts]);
      };

      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        setLiveDrawPts(null);
        if (pts.length >= 2) {
          const xs = pts.map((p) => p.x);
          const ys = pts.map((p) => p.y);
          const minX = Math.min(...xs);
          const minY = Math.min(...ys);
          const w = Math.max(8, Math.max(...xs) - minX);
          const h = Math.max(8, Math.max(...ys) - minY);
          const normPts = pts.map((p) => ({
            x: (p.x - minX) / w,
            y: (p.y - minY) / h,
          }));
          const pathEl: PathElement = {
            id: uid('path'),
            name: 'Freehand Stroke',
            type: 'path',
            x: Math.round(minX),
            y: Math.round(minY),
            width: Math.round(w),
            height: Math.round(h),
            rotation: 0,
            opacity: 1,
            locked: false,
            visible: true,
            points: normPts,
            stroke: drawState.color,
            strokeWidth: drawState.size,
            drawTool: drawState.tool === 'highlighter' ? 'highlighter' : drawState.tool === 'marker' ? 'marker' : 'pen',
          };
          onAddElement(pathEl);
        }
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      return;
    }

    // Marquee selection
    onSelectIds([]);
    const start = toCanvasCoords(e.clientX, e.clientY);
    const onMove = (ev: PointerEvent) => {
      const cur = toCanvasCoords(ev.clientX, ev.clientY);
      setMarquee({
        x: Math.min(start.x, cur.x),
        y: Math.min(start.y, cur.y),
        w: Math.abs(cur.x - start.x),
        h: Math.abs(cur.y - start.y),
      });
    };
    const onUp = (ev: PointerEvent) => {
      const cur = toCanvasCoords(ev.clientX, ev.clientY);
      const rx = Math.min(start.x, cur.x);
      const ry = Math.min(start.y, cur.y);
      const rw = Math.abs(cur.x - start.x);
      const rh = Math.abs(cur.y - start.y);
      if (rw > 6 && rh > 6) {
        const hits = page.elements
          .filter(
            (el) =>
              el.visible &&
              el.x < rx + rw &&
              el.x + el.width > rx &&
              el.y < ry + rh &&
              el.y + el.height > ry
          )
          .map((e) => e.id);
        onSelectIds(hits);
      }
      setMarquee(null);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const addGuide = (orientation: 'h' | 'v') => {
    const newGuide: GuideLine = {
      id: uid('guide'),
      orientation,
      position: Math.round((orientation === 'h' ? project.height : project.width) / 2),
    };
    onUpdatePage(
      activePageIndex,
      (p) => ({ ...p, guides: [...(p.guides || []), newGuide] }),
      false
    );
  };

  const startDragGuide = (e: React.PointerEvent, guide: GuideLine) => {
    e.stopPropagation();
    const onMove = (ev: PointerEvent) => {
      const pt = toCanvasCoords(ev.clientX, ev.clientY);
      const pos = Math.round(guide.orientation === 'h' ? pt.y : pt.x);
      onUpdatePage(
        activePageIndex,
        (p) => ({
          ...p,
          guides: (p.guides || []).map((g) => (g.id === guide.id ? { ...g, position: pos } : g)),
        }),
        false
      );
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const canvasBgStyle = useMemo<React.CSSProperties>(() => {
    if (page.backgroundGradient?.enabled) {
      return {
        backgroundImage: `linear-gradient(${page.backgroundGradient.angle}deg, ${page.backgroundGradient.color1}, ${page.backgroundGradient.color2})`,
      };
    }
    return { backgroundColor: page.background || '#FFFFFF' };
  }, [page.background, page.backgroundGradient]);

  const croppingElement = croppingId
    ? (page.elements.find((e) => e.id === croppingId && e.type === 'image') as ImageElement | undefined)
    : undefined;

  const projectRatio = project.width / Math.max(1, project.height);
  const displayWidth = Math.max(40, Math.round(project.width * zoom));
  const displayHeight = Math.max(40, Math.round(displayWidth / projectRatio));
  const orientationLabel =
    project.height > project.width
      ? 'Portrait'
      : project.width > project.height
        ? 'Landscape'
        : 'Square';

  return (
    <div className="flex-1 flex flex-col min-w-0 min-h-0 bg-slate-100 relative overflow-hidden">
      {/* Optional Rulers */}
      {showRulers && (
        <div className="h-7 md:h-6 bg-white border-b border-slate-200 flex items-center justify-between px-2.5 md:px-4 text-[10px] text-slate-500 font-mono-tabular shrink-0 select-none overflow-x-auto whitespace-nowrap ds-scroll gap-3">
          <div className="flex items-center gap-2.5 md:gap-3 shrink-0">
            <span>
              {project.width} × {project.height} px · {orientationLabel}
            </span>
            <button
              type="button"
              onClick={() => addGuide('v')}
              className="text-indigo-600 hover:underline font-sans font-medium"
            >
              + V Guide
            </button>
            <button
              type="button"
              onClick={() => addGuide('h')}
              className="text-indigo-600 hover:underline font-sans font-medium"
            >
              + H Guide
            </button>
          </div>
          <div className="flex items-center gap-2.5 md:gap-3 shrink-0">
            <button
              type="button"
              onClick={fitToViewport}
              className="text-slate-600 hover:text-indigo-600 hover:underline font-sans font-medium"
            >
              Fit Canvas
            </button>
            {(page.guides?.length || 0) > 0 && (
              <button
                type="button"
                onClick={() => onUpdatePage(activePageIndex, (p) => ({ ...p, guides: [] }), false)}
                className="text-rose-600 hover:underline font-sans"
              >
                Clear Guides
              </button>
            )}
          </div>
        </div>
      )}

      {/* Main Scrollable Canvas Viewport */}
      <div
        ref={viewportRef}
        className="flex-1 overflow-auto ds-scroll flex p-3 md:p-6 relative"
        onClick={() => {
          if (!drawState.active) {
            onSelectIds([]);
            setEditingId(null);
          }
        }}
      >
        <div
          style={{
            width: displayWidth,
            height: displayHeight,
            aspectRatio: `${project.width} / ${project.height}`,
          }}
          className="relative shrink-0 shadow-xl m-auto"
        >
          {/* Scaled Canvas Surface */}
          <div
            ref={canvasBoxRef}
            onPointerDown={handleCanvasPointerDown}
            onClick={(e) => e.stopPropagation()}
            style={{
              width: project.width,
              height: project.height,
              transform: `scale(${zoom})`,
              transformOrigin: 'top left',
              cursor: drawState.active ? 'crosshair' : styleCopyActive ? 'copy' : 'default',
              ...canvasBgStyle,
            }}
            className="relative overflow-hidden select-none"
          >
            {/* Optional Print Bleed & Margins */}
            {showBleed && (
              <div
                className="absolute inset-0 pointer-events-none border-[18px] border-rose-400/20 z-30"
                title="Print Bleed"
              />
            )}
            {showMargins && (
              <div
                className="absolute pointer-events-none border border-dashed border-sky-400/70 z-30"
                style={{
                  left: Math.round(project.width * 0.06),
                  right: Math.round(project.width * 0.06),
                  top: Math.round(project.height * 0.06),
                  bottom: Math.round(project.height * 0.06),
                }}
              />
            )}

            {/* User Guide Lines */}
            {(page.guides || []).map((g) => (
              <div
                key={g.id}
                onPointerDown={(e) => startDragGuide(e, g)}
                style={
                  g.orientation === 'h'
                    ? { top: g.position, left: 0, right: 0, height: 2 / zoom, cursor: 'row-resize' }
                    : { left: g.position, top: 0, bottom: 0, width: 2 / zoom, cursor: 'col-resize' }
                }
                className="absolute bg-cyan-500/80 z-40"
              />
            ))}

            {/* Elements */}
            {page.elements.map((el) => {
              const isSelected = selectedIds.includes(el.id);
              const isEditing = editingId === el.id;

              return (
                <div
                  key={el.id}
                  onPointerDown={(e) => startDragElement(e, el)}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    if (el.type === 'text' || el.type === 'sticky' || el.type === 'table') {
                      setEditingId(el.id);
                    }
                  }}
                  style={{
                    position: 'absolute',
                    left: el.x,
                    top: el.y,
                    width: el.width,
                    height: el.height,
                    transform: `rotate(${el.rotation}deg)`,
                    opacity: el.opacity,
                    zIndex: isSelected ? 20 : 10,
                  }}
                  className={`group ${
                    isSelected && !isEditing ? 'outline outline-2 outline-indigo-600' : 'hover:outline hover:outline-1 hover:outline-indigo-400/70'
                  }`}
                >
                  <ElementRenderer
                    element={el}
                    allElements={page.elements}
                    isEditing={isEditing}
                    animateIn={Boolean(isPlaying)}
                    isPlaying={isPlaying}
                    playheadTime={playheadTime}
                    sceneStartSec={sceneStartSec}
                    onTextChange={(id, txt) =>
                      onUpdateElement(
                        id,
                        (item) =>
                          item.type === 'text' || item.type === 'sticky'
                            ? { ...item, text: txt }
                            : item,
                        false
                      )
                    }
                    onTableCellChange={(id, r, c, val) =>
                      onUpdateElement(
                        id,
                        (item) => {
                          if (item.type !== 'table') return item;
                          const nextRows = item.rows.map((row, ri) =>
                            ri === r ? row.map((cell, ci) => (ci === c ? val : cell)) : row
                          );
                          return { ...item, rows: nextRows };
                        },
                        false
                      )
                    }
                    onDropImageOnFrame={(id, src) =>
                      onUpdateElement(
                        id,
                        (item) => (item.type === 'image' ? { ...item, src } : item),
                        true
                      )
                    }
                    videoRefCallback={videoRefCallback}
                  />

                  {/* Selection Handles (8 resize + 1 rotate) */}
                  {isSelected && !isEditing && !el.locked && selectedIds.length === 1 && (
                    <>
                      {(
                        [
                          ['nw', '-top-1.5 -left-1.5 cursor-nwse-resize'],
                          ['n', '-top-1.5 left-1/2 -translate-x-1/2 cursor-ns-resize'],
                          ['ne', '-top-1.5 -right-1.5 cursor-nesw-resize'],
                          ['e', 'top-1/2 -translate-y-1/2 -right-1.5 cursor-ew-resize'],
                          ['se', '-bottom-1.5 -right-1.5 cursor-nwse-resize'],
                          ['s', '-bottom-1.5 left-1/2 -translate-x-1/2 cursor-ns-resize'],
                          ['sw', '-bottom-1.5 -left-1.5 cursor-nesw-resize'],
                          ['w', 'top-1/2 -translate-y-1/2 -left-1.5 cursor-ew-resize'],
                        ] as const
                      ).map(([h, cls]) => (
                        <div
                          key={h}
                          onPointerDown={(e) => startResize(e, el, h)}
                          style={{
                            transform: `scale(${1 / Math.max(0.35, zoom)})`,
                          }}
                          className={`absolute w-3 h-3 bg-white border-2 border-indigo-600 rounded-xs z-30 ${cls}`}
                        />
                      ))}

                      {/* Rotate Handle */}
                      <div
                        onPointerDown={(e) => startRotate(e, el)}
                        style={{
                          transform: `translateX(-50%) scale(${1 / Math.max(0.35, zoom)})`,
                        }}
                        className="absolute -bottom-9 left-1/2 w-6 h-6 bg-white border border-slate-300 shadow rounded-full flex items-center justify-center cursor-grab text-slate-700 hover:text-indigo-600 z-30"
                        title="Drag to rotate"
                      >
                        <RotateCw className="w-3.5 h-3.5" />
                      </div>

                      {rotateBadge && rotateBadge.id === el.id && (
                        <div className="absolute -bottom-16 left-1/2 -translate-x-1/2 bg-slate-900 text-white text-xs px-2 py-0.5 rounded font-mono-tabular">
                          {rotateBadge.angle}°
                        </div>
                      )}
                    </>
                  )}
                </div>
              );
            })}

            {/* Smart Magenta Alignment Guides */}
            {smartGuides.map((g, idx) => (
              <div
                key={idx}
                style={
                  g.orientation === 'v'
                    ? { left: g.pos, top: 0, bottom: 0, width: Math.max(1, 1.5 / zoom) }
                    : { top: g.pos, left: 0, right: 0, height: Math.max(1, 1.5 / zoom) }
                }
                className="absolute bg-pink-500 pointer-events-none z-50"
              />
            ))}

            {/* Marquee Selection Box */}
            {marquee && (
              <div
                style={{
                  left: marquee.x,
                  top: marquee.y,
                  width: marquee.w,
                  height: marquee.h,
                }}
                className="absolute border border-indigo-600 bg-indigo-500/10 pointer-events-none z-50"
              />
            )}

            {/* Live Freehand Drawing Stroke */}
            {liveDrawPts && liveDrawPts.length > 1 && (
              <svg
                width={project.width}
                height={project.height}
                className="absolute inset-0 pointer-events-none z-50"
              >
                <path
                  d={liveDrawPts
                    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`)
                    .join(' ')}
                  fill="none"
                  stroke={drawState.color}
                  strokeWidth={drawState.size}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeOpacity={drawState.tool === 'highlighter' ? 0.45 : 1}
                />
              </svg>
            )}
          </div>
        </div>

        {/* Aspect-Ratio Crop Panel Floating Overlay */}
        {croppingElement && (
          <div className="fixed bottom-20 md:bottom-24 left-3 right-3 md:left-1/2 md:right-auto md:-translate-x-1/2 z-40 bg-white border border-slate-200 shadow-xl rounded-xl p-2.5 md:p-3 flex flex-wrap items-center justify-center gap-2 md:gap-3">
            <span className="text-xs font-semibold text-slate-900">Crop Image</span>
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg">
              {(
                [
                  ['Free', 100, 100],
                  ['1:1', 80, 80],
                  ['16:9', 100, 56],
                  ['4:3', 96, 72],
                  ['3:4', 75, 100],
                ] as const
              ).map(([label, wPct, hPct]) => (
                <button
                  key={label}
                  type="button"
                  onClick={() =>
                    onUpdateElement(croppingElement.id, (item) =>
                      item.type === 'image'
                        ? { ...item, crop: { x: (100 - wPct) / 2, y: (100 - hPct) / 2, w: wPct, h: hPct } }
                        : item
                    )
                  }
                  className="px-2.5 py-1 text-xs font-medium rounded hover:bg-white text-slate-700"
                >
                  {label}
                </button>
              ))}
            </div>
            <label className="text-xs text-slate-600 flex items-center gap-1.5">
              Zoom
              <input
                type="range"
                min={35}
                max={100}
                value={croppingElement.crop.w}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  onUpdateElement(
                    croppingElement.id,
                    (item) =>
                      item.type === 'image'
                        ? { ...item, crop: { x: (100 - val) / 2, y: (100 - val) / 2, w: val, h: val } }
                        : item,
                    false
                  );
                }}
              />
            </label>
            <button
              type="button"
              onClick={onFinishCrop}
              className="px-3 py-1.5 text-xs font-medium bg-indigo-600 text-white rounded-lg"
            >
              Done
            </button>
          </div>
        )}
      </div>

      {/* Speaker Notes Drawer (for Presentations / Designs) */}
      {notesOpen && project.type !== 'video' && (
        <div className="h-24 max-h-[120px] md:max-h-none md:h-32 bg-white border-t border-slate-200 px-3 md:px-6 py-2.5 md:py-3 flex flex-col gap-1.5 shrink-0">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-700">
              Speaker Notes · {page.name}
            </span>
            <button
              type="button"
              onClick={() => setNotesOpen(false)}
              className="text-slate-400 hover:text-slate-700"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <textarea
            value={page.notes}
            onChange={(e) =>
              onUpdatePage(activePageIndex, (p) => ({ ...p, notes: e.target.value }), false)
            }
            placeholder="Write presenter cues or talking points for this slide..."
            className="flex-1 w-full text-xs text-slate-700 resize-none outline-none bg-slate-50 border border-slate-200 rounded-lg p-2"
          />
        </div>
      )}

      {/* Bottom Page / Slide Strip (hidden for Video since Video has VideoTimeline) */}
      {project.type !== 'video' && (
        <div className="h-14 max-h-[120px] md:max-h-none md:h-16 bg-white border-t border-slate-200 px-2.5 md:px-4 flex items-center justify-between gap-2 md:gap-4 shrink-0 overflow-x-auto whitespace-nowrap ds-scroll">
          <div className="flex items-center gap-2 py-1 flex-1 min-w-max">
            {project.pages.map((p, idx) => {
              const active = idx === activePageIndex;
              return (
                <div
                  key={p.id}
                  onClick={() => onSelectPage(idx)}
                  className={`group relative h-10 md:h-11 min-w-[74px] px-2.5 rounded-lg border flex items-center gap-2 cursor-pointer transition-colors shrink-0 ${
                    active
                      ? 'border-indigo-600 bg-indigo-50/70 text-indigo-700'
                      : 'border-slate-200 bg-slate-50 hover:bg-white text-slate-700'
                  }`}
                >
                  <span className="text-xs font-mono-tabular font-semibold">{idx + 1}</span>
                  <span className="text-xs truncate max-w-[70px]">{p.name}</span>
                  {active && (
                    <div className="flex items-center gap-0.5 ml-1">
                      {idx > 0 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onMovePage(idx, idx - 1);
                          }}
                          title="Move left"
                          className="p-0.5 hover:bg-indigo-100 rounded"
                        >
                          <ChevronLeft className="w-3 h-3" />
                        </button>
                      )}
                      {idx < project.pages.length - 1 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onMovePage(idx, idx + 1);
                          }}
                          title="Move right"
                          className="p-0.5 hover:bg-indigo-100 rounded"
                        >
                          <ChevronRight className="w-3 h-3" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDuplicatePage(idx);
                        }}
                        title="Duplicate page"
                        className="p-0.5 hover:bg-indigo-100 rounded"
                      >
                        <Copy className="w-3 h-3" />
                      </button>
                      {project.pages.length > 1 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeletePage(idx);
                          }}
                          title="Delete page"
                          className="p-0.5 hover:bg-rose-100 text-rose-600 rounded"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}

            <button
              type="button"
              onClick={onAddPage}
              className="h-10 md:h-11 px-3 rounded-lg border border-dashed border-slate-300 hover:border-indigo-500 text-xs font-medium text-slate-600 hover:text-indigo-600 flex items-center gap-1.5 shrink-0 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Page
            </button>
          </div>

          <div className="flex items-center gap-2 md:gap-3 shrink-0">
            <select
              value={page.transition}
              onChange={(e) =>
                onUpdatePage(activePageIndex, (p) => ({
                  ...p,
                  transition: e.target.value as PageTransitionType,
                }))
              }
              title="Page Transition"
              className="text-xs border border-slate-200 rounded-lg px-2 py-1.5 bg-white text-slate-700 min-h-[36px] md:min-h-0"
            >
              <option value="none">Transition: None</option>
              <option value="fade">Transition: Fade</option>
              <option value="slide">Transition: Slide</option>
              <option value="zoom">Transition: Zoom</option>
              <option value="wipe">Transition: Wipe</option>
            </select>

            <button
              type="button"
              onClick={() => setNotesOpen(!notesOpen)}
              className={`px-2.5 py-1.5 min-h-[36px] md:min-h-0 rounded-lg text-xs font-medium flex items-center gap-1.5 border ${
                notesOpen
                  ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Notes</span>
            </button>

            <button
              type="button"
              onClick={() => setGridViewOpen(true)}
              className="px-2.5 py-1.5 min-h-[36px] md:min-h-0 rounded-lg text-xs font-medium border border-slate-200 text-slate-600 hover:bg-slate-50 flex items-center gap-1.5"
            >
              <Grid className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Grid</span>
            </button>

            <div className="hidden md:flex items-center gap-1.5 border-l border-slate-200 pl-3">
              <input
                type="range"
                min={0.05}
                max={2}
                step={0.02}
                value={zoom}
                onChange={(e) => onZoomChange(Number(e.target.value))}
                className="w-20"
              />
              <span className="text-xs font-mono-tabular text-slate-600 w-10 text-right">
                {Math.round(zoom * 100)}%
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Grid Overview Modal */}
      {gridViewOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-6">
          <div className="w-[95vw] max-w-5xl max-h-[90vh] bg-white rounded-xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">
                All Pages ({project.pages.length})
              </h3>
              <button
                type="button"
                onClick={() => setGridViewOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              {project.pages.map((p, idx) => (
                <div
                  key={p.id}
                  onClick={() => {
                    onSelectPage(idx);
                    setGridViewOpen(false);
                  }}
                  className={`rounded-xl border-2 p-2 cursor-pointer transition-colors ${
                    idx === activePageIndex ? 'border-indigo-600 bg-indigo-50/40' : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div
                    className="aspect-video rounded-lg border border-slate-200 flex items-center justify-center p-3 overflow-hidden"
                    style={{ backgroundColor: p.background || '#FFFFFF' }}
                  >
                    <span className="text-xs font-medium text-slate-700 truncate">
                      {p.name}
                    </span>
                  </div>
                  <div className="flex items-center justify-between mt-2 px-1">
                    <span className="text-xs font-semibold text-slate-800 tabular-nums">
                      Page {idx + 1}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDuplicatePage(idx);
                        }}
                        className="p-1 hover:bg-slate-100 rounded text-slate-500"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      {project.pages.length > 1 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeletePage(idx);
                          }}
                          className="p-1 hover:bg-rose-50 rounded text-rose-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
