import React, { useRef, useState } from 'react';
import {
  GitCommitHorizontal,
  Hand,
  MousePointer,
  PenTool,
  Square,
  StickyNote,
  Type,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  DesignElement,
  PageData,
  PathElement,
  Project,
  ShapeElement,
  StickyElement,
  TextElement,
} from '../types/studio';
import { ElementRenderer } from './ElementRenderer';
import { uid } from '../data/templates';

interface WhiteboardEditorProps {
  project: Project;
  selectedIds: string[];
  onSelectIds: (ids: string[]) => void;
  onUpdatePage: (pageIndex: number, updater: (p: PageData) => PageData, recordHistory?: boolean) => void;
  onUpdateElement: (elId: string, updater: (el: DesignElement) => DesignElement, recordHistory?: boolean) => void;
  onAddElement: (el: DesignElement) => void;
  onUpdateWhiteboard: (wb: { panX: number; panY: number; zoom: number }) => void;
}

type WbTool = 'select' | 'pan' | 'sticky' | 'shape' | 'text' | 'draw' | 'connect';

const STICKY_COLORS = [
  { bg: '#FEF08A', text: '#422006' },
  { bg: '#BAE6FD', text: '#0C4A6E' },
  { bg: '#BBF7D0', text: '#14532D' },
  { bg: '#FBCFE8', text: '#831843' },
  { bg: '#DDD6FE', text: '#4C1D95' },
];

export const WhiteboardEditor: React.FC<WhiteboardEditorProps> = ({
  project,
  selectedIds,
  onSelectIds,
  onUpdateElement,
  onAddElement,
  onUpdateWhiteboard,
}) => {
  const page = project.pages[0];
  const wb = project.whiteboard || { panX: 0, panY: 0, zoom: 1 };
  const [tool, setTool] = useState<WbTool>('select');
  const [stickyIdx, setStickyIdx] = useState(0);
  const [connectStartId, setConnectStartId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [liveDraw, setLiveDraw] = useState<{ x: number; y: number }[] | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const toBoardCoords = (clientX: number, clientY: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: (clientX - rect.left - wb.panX) / wb.zoom,
      y: (clientY - rect.top - wb.panY) / wb.zoom,
    };
  };

  const handleWheel = (e: React.WheelEvent) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const delta = e.deltaY > 0 ? -0.08 : 0.08;
      const nextZoom = Math.min(2.5, Math.max(0.25, Number((wb.zoom + delta).toFixed(2))));
      onUpdateWhiteboard({ ...wb, zoom: nextZoom });
    } else {
      onUpdateWhiteboard({
        ...wb,
        panX: wb.panX - e.deltaX,
        panY: wb.panY - e.deltaY,
      });
    }
  };

  const handleBoardPointerDown = (e: React.PointerEvent) => {
    setEditingId(null);

    // Pan tool or middle mouse
    if (tool === 'pan' || e.button === 1) {
      const startX = e.clientX;
      const startY = e.clientY;
      const initPan = { x: wb.panX, y: wb.panY };
      const onMove = (ev: PointerEvent) => {
        onUpdateWhiteboard({
          ...wb,
          panX: initPan.x + (ev.clientX - startX),
          panY: initPan.y + (ev.clientY - startY),
        });
      };
      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      return;
    }

    const pt = toBoardCoords(e.clientX, e.clientY);

    if (tool === 'sticky') {
      const palette = STICKY_COLORS[stickyIdx % STICKY_COLORS.length];
      setStickyIdx((i) => i + 1);
      const sticky: StickyElement = {
        id: uid('wb-sticky'),
        name: 'Sticky Note',
        type: 'sticky',
        x: Math.round(pt.x - 110),
        y: Math.round(pt.y - 100),
        width: 220,
        height: 200,
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: true,
        text: 'Double-click to edit note...',
        color: palette.bg,
        textColor: palette.text,
        fontSize: 18,
        author: 'Studio Note',
      };
      onAddElement(sticky);
      onSelectIds([sticky.id]);
      setTool('select');
      return;
    }

    if (tool === 'shape') {
      const shape: ShapeElement = {
        id: uid('wb-shape'),
        name: 'Board Card',
        type: 'shape',
        shapeType: 'rect',
        x: Math.round(pt.x - 110),
        y: Math.round(pt.y - 60),
        width: 220,
        height: 120,
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: true,
        fillType: 'solid',
        fill: '#FFFFFF',
        gradientColor2: '#F8FAFC',
        gradientAngle: 90,
        stroke: '#334155',
        strokeWidth: 2,
        strokeStyle: 'solid',
        cornerRadius: 14,
        startArrow: false,
        endArrow: false,
      };
      onAddElement(shape);
      onSelectIds([shape.id]);
      setTool('select');
      return;
    }

    if (tool === 'text') {
      const txt: TextElement = {
        id: uid('wb-txt'),
        name: 'Board Label',
        type: 'text',
        x: Math.round(pt.x - 120),
        y: Math.round(pt.y - 24),
        width: 260,
        height: 60,
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: true,
        text: 'Section Heading',
        fontFamily: 'Outfit',
        fontSize: 32,
        fill: '#0F172A',
        highlightColor: 'transparent',
        bold: true,
        italic: false,
        underline: false,
        strikethrough: false,
        uppercase: false,
        align: 'left',
        listType: 'none',
        lineHeight: 1.2,
        letterSpacing: 0,
        effect: 'none',
        effectColor: '#000000',
        curveRadius: 0,
      };
      onAddElement(txt);
      onSelectIds([txt.id]);
      setTool('select');
      return;
    }

    if (tool === 'draw') {
      const pts = [pt];
      setLiveDraw(pts);
      const onMove = (ev: PointerEvent) => {
        pts.push(toBoardCoords(ev.clientX, ev.clientY));
        setLiveDraw([...pts]);
      };
      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        setLiveDraw(null);
        if (pts.length >= 2) {
          const xs = pts.map((p) => p.x);
          const ys = pts.map((p) => p.y);
          const minX = Math.min(...xs);
          const minY = Math.min(...ys);
          const w = Math.max(8, Math.max(...xs) - minX);
          const h = Math.max(8, Math.max(...ys) - minY);
          const pathEl: PathElement = {
            id: uid('wb-path'),
            name: 'Sketch Stroke',
            type: 'path',
            x: Math.round(minX),
            y: Math.round(minY),
            width: Math.round(w),
            height: Math.round(h),
            rotation: 0,
            opacity: 1,
            locked: false,
            visible: true,
            points: pts.map((p) => ({ x: (p.x - minX) / w, y: (p.y - minY) / h })),
            stroke: '#0F172A',
            strokeWidth: 4,
            drawTool: 'pen',
          };
          onAddElement(pathEl);
        }
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      return;
    }

    onSelectIds([]);
  };

  const startDragElement = (e: React.PointerEvent, el: DesignElement) => {
    e.stopPropagation();

    if (tool === 'connect') {
      if (!connectStartId) {
        setConnectStartId(el.id);
      } else if (connectStartId !== el.id) {
        const fromEl = page.elements.find((item) => item.id === connectStartId);
        if (fromEl) {
          const x1 = fromEl.x + fromEl.width / 2;
          const y1 = fromEl.y + fromEl.height / 2;
          const x2 = el.x + el.width / 2;
          const y2 = el.y + el.height / 2;
          const conn: ShapeElement = {
            id: uid('wb-conn'),
            name: 'Connector',
            type: 'shape',
            shapeType: 'elbow-connector',
            x: Math.min(x1, x2),
            y: Math.min(y1, y2),
            width: Math.max(20, Math.abs(x2 - x1)),
            height: Math.max(20, Math.abs(y2 - y1)),
            rotation: 0,
            opacity: 1,
            locked: false,
            visible: true,
            fillType: 'solid',
            fill: 'transparent',
            gradientColor2: 'transparent',
            gradientAngle: 0,
            stroke: '#475569',
            strokeWidth: 3,
            strokeStyle: 'solid',
            cornerRadius: 0,
            startArrow: false,
            endArrow: true,
            connectedFromId: connectStartId,
            connectedToId: el.id,
          };
          onAddElement(conn);
        }
        setConnectStartId(null);
        setTool('select');
      }
      return;
    }

    onSelectIds([el.id]);
    if (el.locked || editingId === el.id) return;

    const startPt = toBoardCoords(e.clientX, e.clientY);
    const init = { x: el.x, y: el.y };

    const onMove = (ev: PointerEvent) => {
      const cur = toBoardCoords(ev.clientX, ev.clientY);
      const dx = cur.x - startPt.x;
      const dy = cur.y - startPt.y;
      onUpdateElement(
        el.id,
        (item) => ({ ...item, x: Math.round(init.x + dx), y: Math.round(init.y + dy) }),
        false
      );
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      onUpdateElement(el.id, (item) => ({ ...item }), true);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  return (
    <div className="flex-1 flex flex-col min-w-0 min-h-0 relative overflow-hidden">
      {/* Infinite Dot-Grid Canvas */}
      <div
        ref={containerRef}
        onWheel={handleWheel}
        onPointerDown={handleBoardPointerDown}
        style={{
          backgroundPosition: `${wb.panX}px ${wb.panY}px`,
          backgroundSize: `${24 * wb.zoom}px ${24 * wb.zoom}px`,
          cursor:
            tool === 'pan'
              ? 'grab'
              : tool === 'draw' || tool === 'sticky' || tool === 'shape'
                ? 'crosshair'
                : 'default',
        }}
        className="flex-1 bg-whiteboard-dots relative overflow-hidden select-none"
      >
        <div
          style={{
            transform: `translate(${wb.panX}px, ${wb.panY}px) scale(${wb.zoom})`,
            transformOrigin: '0 0',
          }}
          className="absolute top-0 left-0"
        >
          {page.elements.map((el) => {
            const isSelected = selectedIds.includes(el.id);
            const isConnectSource = connectStartId === el.id;
            return (
              <div
                key={el.id}
                onPointerDown={(e) => startDragElement(e, el)}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  if (el.type === 'text' || el.type === 'sticky') setEditingId(el.id);
                }}
                style={{
                  position: 'absolute',
                  left: el.x,
                  top: el.y,
                  width: el.width,
                  height: el.height,
                  transform: `rotate(${el.rotation}deg)`,
                  zIndex:
                    el.type === 'shape' && el.shapeType === 'elbow-connector'
                      ? 5
                      : isSelected
                        ? 20
                        : 10,
                }}
                className={`${
                  isConnectSource
                    ? 'outline outline-2 outline-emerald-500'
                    : isSelected
                      ? 'outline outline-2 outline-indigo-600'
                      : ''
                }`}
              >
                <ElementRenderer
                  element={el}
                  allElements={page.elements}
                  isEditing={editingId === el.id}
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
                />
              </div>
            );
          })}

          {liveDraw && liveDraw.length > 1 && (
            <svg className="overflow-visible pointer-events-none absolute top-0 left-0">
              <path
                d={liveDraw.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ')}
                fill="none"
                stroke="#0F172A"
                strokeWidth={4}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          )}
        </div>
      </div>

      {/* Floating Bottom Whiteboard Dock */}
      <div className="absolute bottom-3 md:bottom-5 left-1/2 -translate-x-1/2 max-w-[calc(100%-16px)] overflow-x-auto whitespace-nowrap ds-scroll z-30 bg-white border border-slate-200 shadow-lg rounded-xl px-2 md:px-2.5 py-1.5 flex items-center gap-1">
        {(
          [
            ['select', 'Select', MousePointer],
            ['pan', 'Pan Board', Hand],
            ['sticky', 'Sticky Note', StickyNote],
            ['shape', 'Shape Card', Square],
            ['text', 'Heading', Type],
            ['draw', 'Freehand', PenTool],
            ['connect', connectStartId ? 'Click Target' : 'Connector', GitCommitHorizontal],
          ] as [WbTool, string, React.ElementType][]
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              setConnectStartId(null);
              setTool(id);
            }}
            className={`px-2.5 py-1.5 min-h-[36px] md:min-h-0 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
              tool === id
                ? 'bg-indigo-600 text-white'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            <span className="hidden md:inline">{label}</span>
          </button>
        ))}

        <div className="h-5 w-px bg-slate-200 mx-1 shrink-0" />

        <button
          type="button"
          onClick={() =>
            onUpdateWhiteboard({ ...wb, zoom: Math.max(0.25, Number((wb.zoom - 0.1).toFixed(2))) })
          }
          className="p-1.5 text-slate-600 hover:bg-slate-100 rounded-lg"
          title="Zoom out"
        >
          <ZoomOut className="w-4 h-4" />
        </button>
        <span className="text-xs font-mono-tabular text-slate-700 w-10 text-center">
          {Math.round(wb.zoom * 100)}%
        </span>
        <button
          type="button"
          onClick={() =>
            onUpdateWhiteboard({ ...wb, zoom: Math.min(2.5, Number((wb.zoom + 0.1).toFixed(2))) })
          }
          className="p-1.5 text-slate-600 hover:bg-slate-100 rounded-lg"
          title="Zoom in"
        >
          <ZoomIn className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
