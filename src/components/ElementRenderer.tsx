import React from 'react';
import {
  ChartElement,
  DesignElement,
  ImageElement,
  ImageFilters,
  PathElement,
  QrElement,
  ShapeElement,
  StickyElement,
  TableElement,
  TextElement,
  VideoElement,
} from '../types/studio';

interface ElementRendererProps {
  element: DesignElement;
  allElements?: DesignElement[];
  isEditing?: boolean;
  isPlaying?: boolean;
  playheadTime?: number;
  sceneStartSec?: number;
  animateIn?: boolean;
  onTextChange?: (id: string, text: string) => void;
  onTableCellChange?: (id: string, r: number, c: number, value: string) => void;
  onDropImageOnFrame?: (id: string, src: string) => void;
  videoRefCallback?: (id: string, el: HTMLVideoElement | null) => void;
}

export function buildCssFilter(f: ImageFilters): string {
  const parts: string[] = [];
  if (f.brightness !== 100) parts.push(`brightness(${f.brightness}%)`);
  if (f.contrast !== 100) parts.push(`contrast(${f.contrast}%)`);
  if (f.saturate !== 100) parts.push(`saturate(${f.saturate}%)`);
  if (f.hueRotate !== 0) parts.push(`hue-rotate(${f.hueRotate}deg)`);
  if (f.blur > 0) parts.push(`blur(${f.blur}px)`);
  if (f.grayscale > 0) parts.push(`grayscale(${f.grayscale}%)`);
  if (f.sepia > 0) parts.push(`sepia(${f.sepia}%)`);
  return parts.length > 0 ? parts.join(' ') : 'none';
}

export function getAnimationClass(element: DesignElement, animateIn?: boolean): {
  className: string;
  style?: React.CSSProperties;
} {
  if (!animateIn || !element.animation || element.animation.preset === 'none') {
    return { className: '' };
  }
  const dur =
    element.animation.speed === 'fast'
      ? '0.35s'
      : element.animation.speed === 'slow'
        ? '1.05s'
        : '0.6s';
  return {
    className: `anim-${element.animation.preset}`,
    style: { '--anim-dur': dur } as React.CSSProperties,
  };
}

function getFrameClipPath(shape: ImageElement['frameShape']): string | undefined {
  switch (shape) {
    case 'circle':
      return 'circle(50% at 50% 50%)';
    case 'star':
      return 'polygon(50% 0%, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%)';
    case 'hexagon':
      return 'polygon(25% 5%, 75% 5%, 100% 50%, 75% 95%, 25% 95%, 0% 50%)';
    case 'brush':
      return 'polygon(4% 12%, 22% 4%, 48% 9%, 75% 3%, 96% 14%, 93% 45%, 98% 78%, 85% 95%, 54% 91%, 26% 97%, 5% 84%, 8% 48%)';
    default:
      return undefined;
  }
}

export const ChartVisual: React.FC<{ element: ChartElement }> = ({ element }) => {
  const { chartType, title, data, showLegend, showValues, fontFamily, backgroundColor } = element;
  const maxVal = Math.max(1, ...data.map((d) => d.value));
  const total = Math.max(1, data.reduce((acc, d) => acc + Math.max(0, d.value), 0));

  return (
    <div
      className="w-full h-full flex flex-col justify-between p-5 rounded-xl border border-slate-200/80 overflow-hidden"
      style={{ backgroundColor: backgroundColor || '#FFFFFF', fontFamily }}
    >
      {title && (
        <div className="text-slate-900 font-semibold text-[15px] leading-tight truncate mb-2">
          {title}
        </div>
      )}

      <div className="flex-1 min-h-0 flex items-center justify-center relative">
        {chartType === 'bar' && (
          <div className="w-full h-full flex items-end justify-around gap-3 pt-6 pb-2 px-2">
            {data.map((d, idx) => {
              const pct = Math.max(4, (d.value / maxVal) * 100);
              return (
                <div key={idx} className="flex-1 h-full flex flex-col items-center justify-end gap-1.5 min-w-0">
                  {showValues && (
                    <span className="text-[11px] font-semibold text-slate-700 tabular-nums">
                      {d.value}
                    </span>
                  )}
                  <div
                    className="w-full max-w-[56px] rounded-t-md transition-all"
                    style={{ height: `${pct}%`, backgroundColor: d.color }}
                  />
                  <span className="text-[11px] text-slate-600 truncate w-full text-center">
                    {d.label}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {chartType === 'line' && (
          <svg viewBox="0 0 360 180" className="w-full h-full overflow-visible">
            {[0.25, 0.5, 0.75, 1].map((g, i) => (
              <line
                key={i}
                x1={24}
                x2={340}
                y1={150 - g * 120}
                y2={150 - g * 120}
                stroke="#E2E8F0"
                strokeWidth="1"
              />
            ))}
            {data.length > 1 && (
              <polyline
                fill="none"
                stroke={data[0]?.color || '#2563EB'}
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={data
                  .map((d, i) => {
                    const px = 34 + (i / Math.max(1, data.length - 1)) * 296;
                    const py = 150 - (d.value / maxVal) * 120;
                    return `${px},${py}`;
                  })
                  .join(' ')}
              />
            )}
            {data.map((d, i) => {
              const px = 34 + (i / Math.max(1, data.length - 1)) * 296;
              const py = 150 - (d.value / maxVal) * 120;
              return (
                <g key={i}>
                  <circle cx={px} cy={py} r="5.5" fill={d.color} stroke="#FFFFFF" strokeWidth="2" />
                  {showValues && (
                    <text x={px} y={py - 10} textAnchor="middle" fontSize="11" fill="#334155" fontWeight="600">
                      {d.value}
                    </text>
                  )}
                  <text x={px} y={170} textAnchor="middle" fontSize="11" fill="#64748B">
                    {d.label}
                  </text>
                </g>
              );
            })}
          </svg>
        )}

        {(chartType === 'pie' || chartType === 'donut') && (
          <svg viewBox="0 0 200 200" className="w-full h-full max-h-[220px]">
            {(() => {
              let startAngle = -Math.PI / 2;
              return data.map((d, i) => {
                const sliceAngle = (Math.max(0, d.value) / total) * Math.PI * 2;
                const endAngle = startAngle + sliceAngle;
                const largeArc = sliceAngle > Math.PI ? 1 : 0;
                const x1 = 100 + 80 * Math.cos(startAngle);
                const y1 = 100 + 80 * Math.sin(startAngle);
                const x2 = 100 + 80 * Math.cos(endAngle);
                const y2 = 100 + 80 * Math.sin(endAngle);
                const pathData =
                  sliceAngle >= Math.PI * 1.999
                    ? 'M 100 20 A 80 80 0 1 1 99.9 20 Z'
                    : `M 100 100 L ${x1} ${y1} A 80 80 0 ${largeArc} 1 ${x2} ${y2} Z`;
                startAngle = endAngle;
                return <path key={i} d={pathData} fill={d.color} stroke="#FFFFFF" strokeWidth="2" />;
              });
            })()}
            {chartType === 'donut' && (
              <>
                <circle cx="100" cy="100" r="44" fill={backgroundColor || '#FFFFFF'} />
                {showValues && (
                  <text x="100" y="105" textAnchor="middle" fontSize="18" fontWeight="700" fill="#0F172A">
                    {total}
                  </text>
                )}
              </>
            )}
          </svg>
        )}

        {chartType === 'progress' && (
          <div className="w-full flex flex-col gap-3 px-1">
            {data.map((d, i) => {
              const pct = Math.min(100, Math.max(0, d.value));
              return (
                <div key={i} className="w-full">
                  <div className="flex justify-between text-xs font-medium text-slate-700 mb-1">
                    <span className="truncate">{d.label}</span>
                    {showValues && <span className="tabular-nums">{pct}%</span>}
                  </div>
                  <div className="w-full h-3 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${pct}%`, backgroundColor: d.color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {showLegend && chartType !== 'progress' && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-2 border-t border-slate-100">
          {data.map((d, idx) => (
            <div key={idx} className="flex items-center gap-1.5 text-[11px] text-slate-600">
              <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ backgroundColor: d.color }} />
              <span className="truncate max-w-[90px]">{d.label}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

function renderShapeSvg(el: ShapeElement, allElements?: DesignElement[]) {
  const w = Math.max(1, el.width);
  const h = Math.max(1, el.height);
  const gradId = `grad-${el.id}`;
  const dash =
    el.strokeStyle === 'dashed'
      ? `${Math.max(6, el.strokeWidth * 3)},${Math.max(4, el.strokeWidth * 2)}`
      : el.strokeStyle === 'dotted'
        ? `${Math.max(2, el.strokeWidth)},${Math.max(3, el.strokeWidth * 1.8)}`
        : undefined;

  const fillRef =
    el.fillType === 'solid' ? el.fill : `url(#${gradId})`;

  const rad = (el.gradientAngle * Math.PI) / 180;
  const x1 = 50 - Math.cos(rad) * 50;
  const y1 = 50 - Math.sin(rad) * 50;
  const x2 = 50 + Math.cos(rad) * 50;
  const y2 = 50 + Math.sin(rad) * 50;

  // Dynamic connector coordinates if linked to nodes
  if (el.shapeType === 'line' || el.shapeType === 'arrow-line' || el.shapeType === 'elbow-connector') {
    let lx1 = 0;
    let ly1 = h / 2;
    let lx2 = w;
    let ly2 = h / 2;

    if (el.connectedFromId && el.connectedToId && allElements) {
      const fromEl = allElements.find((a) => a.id === el.connectedFromId);
      const toEl = allElements.find((a) => a.id === el.connectedToId);
      if (fromEl && toEl) {
        const fcX = fromEl.x + fromEl.width / 2;
        const fcY = fromEl.y + fromEl.height / 2;
        const tcX = toEl.x + toEl.width / 2;
        const tcY = toEl.y + toEl.height / 2;
        lx1 = fcX - el.x;
        ly1 = fcY - el.y;
        lx2 = tcX - el.x;
        ly2 = tcY - el.y;
      }
    }

    const midX = (lx1 + lx2) / 2;
    const dPath =
      el.shapeType === 'elbow-connector'
        ? `M ${lx1} ${ly1} L ${midX} ${ly1} L ${midX} ${ly2} L ${lx2} ${ly2}`
        : `M ${lx1} ${ly1} L ${lx2} ${ly2}`;

    const markerStart = el.startArrow ? `url(#arrow-start-${el.id})` : undefined;
    const markerEnd = el.endArrow || el.shapeType === 'arrow-line' ? `url(#arrow-end-${el.id})` : undefined;

    return (
      <svg width="100%" height="100%" className="overflow-visible pointer-events-none">
        <defs>
          <marker id={`arrow-end-${el.id}`} markerWidth="10" markerHeight="10" refX="8" refY="5" orient="auto">
            <path d="M 0 1 L 9 5 L 0 9 z" fill={el.stroke || '#0F172A'} />
          </marker>
          <marker id={`arrow-start-${el.id}`} markerWidth="10" markerHeight="10" refX="2" refY="5" orient="auto">
            <path d="M 10 1 L 1 5 L 10 9 z" fill={el.stroke || '#0F172A'} />
          </marker>
        </defs>
        <path
          d={dPath}
          fill="none"
          stroke={el.stroke || '#0F172A'}
          strokeWidth={Math.max(1, el.strokeWidth || 3)}
          strokeDasharray={dash}
          strokeLinecap="round"
          strokeLinejoin="round"
          markerStart={markerStart}
          markerEnd={markerEnd}
        />
      </svg>
    );
  }

  return (
    <svg viewBox={`0 0 ${w} ${h}`} width="100%" height="100%" preserveAspectRatio="none" className="overflow-visible">
      <defs>
        {el.fillType === 'linear' && (
          <linearGradient id={gradId} x1={`${x1}%`} y1={`${y1}%`} x2={`${x2}%`} y2={`${y2}%`}>
            <stop offset="0%" stopColor={el.fill} />
            <stop offset="100%" stopColor={el.gradientColor2} />
          </linearGradient>
        )}
        {el.fillType === 'radial' && (
          <radialGradient id={gradId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={el.fill} />
            <stop offset="100%" stopColor={el.gradientColor2} />
          </radialGradient>
        )}
      </defs>

      {el.iconPath ? (
        <svg viewBox={el.iconViewBox || '0 0 24 24'} width={w} height={h} preserveAspectRatio="xMidYMid meet">
          <path
            d={el.iconPath}
            fill={fillRef}
            stroke={el.strokeWidth > 0 ? el.stroke : 'none'}
            strokeWidth={el.strokeWidth}
          />
        </svg>
      ) : el.shapeType === 'rect' ? (
        <rect
          x={el.strokeWidth / 2}
          y={el.strokeWidth / 2}
          width={Math.max(1, w - el.strokeWidth)}
          height={Math.max(1, h - el.strokeWidth)}
          rx={el.cornerRadius}
          ry={el.cornerRadius}
          fill={fillRef}
          stroke={el.strokeWidth > 0 ? el.stroke : 'none'}
          strokeWidth={el.strokeWidth}
          strokeDasharray={dash}
        />
      ) : el.shapeType === 'pill' ? (
        <rect
          x={el.strokeWidth / 2}
          y={el.strokeWidth / 2}
          width={Math.max(1, w - el.strokeWidth)}
          height={Math.max(1, h - el.strokeWidth)}
          rx={Math.min(w, h) / 2}
          ry={Math.min(w, h) / 2}
          fill={fillRef}
          stroke={el.strokeWidth > 0 ? el.stroke : 'none'}
          strokeWidth={el.strokeWidth}
          strokeDasharray={dash}
        />
      ) : el.shapeType === 'circle' ? (
        <ellipse
          cx={w / 2}
          cy={h / 2}
          rx={Math.max(1, w / 2 - el.strokeWidth / 2)}
          ry={Math.max(1, h / 2 - el.strokeWidth / 2)}
          fill={fillRef}
          stroke={el.strokeWidth > 0 ? el.stroke : 'none'}
          strokeWidth={el.strokeWidth}
          strokeDasharray={dash}
        />
      ) : el.shapeType === 'triangle' ? (
        <polygon
          points={`${w / 2},${el.strokeWidth} ${w - el.strokeWidth},${h - el.strokeWidth} ${el.strokeWidth},${h - el.strokeWidth}`}
          fill={fillRef}
          stroke={el.strokeWidth > 0 ? el.stroke : 'none'}
          strokeWidth={el.strokeWidth}
          strokeDasharray={dash}
          strokeLinejoin="round"
        />
      ) : el.shapeType === 'diamond' ? (
        <polygon
          points={`${w / 2},${el.strokeWidth} ${w - el.strokeWidth},${h / 2} ${w / 2},${h - el.strokeWidth} ${el.strokeWidth},${h / 2}`}
          fill={fillRef}
          stroke={el.strokeWidth > 0 ? el.stroke : 'none'}
          strokeWidth={el.strokeWidth}
          strokeDasharray={dash}
          strokeLinejoin="round"
        />
      ) : el.shapeType === 'hexagon' ? (
        <polygon
          points={`${w * 0.25},0 ${w * 0.75},0 ${w},${h * 0.5} ${w * 0.75},${h} ${w * 0.25},${h} 0,${h * 0.5}`}
          fill={fillRef}
          stroke={el.strokeWidth > 0 ? el.stroke : 'none'}
          strokeWidth={el.strokeWidth}
          strokeDasharray={dash}
          strokeLinejoin="round"
        />
      ) : el.shapeType === 'star' ? (
        <polygon
          points={`${w * 0.5},0 ${w * 0.61},${h * 0.35} ${w},${h * 0.35} ${w * 0.68},${h * 0.57} ${w * 0.79},${h * 0.91} ${w * 0.5},${h * 0.7} ${w * 0.21},${h * 0.91} ${w * 0.32},${h * 0.57} 0,${h * 0.35} ${w * 0.39},${h * 0.35}`}
          fill={fillRef}
          stroke={el.strokeWidth > 0 ? el.stroke : 'none'}
          strokeWidth={el.strokeWidth}
          strokeDasharray={dash}
          strokeLinejoin="round"
        />
      ) : el.shapeType === 'arrow-right' ? (
        <polygon
          points={`0,${h * 0.28} ${w * 0.64},${h * 0.28} ${w * 0.64},0 ${w},${h * 0.5} ${w * 0.64},${h} ${w * 0.64},${h * 0.72} 0,${h * 0.72}`}
          fill={fillRef}
          stroke={el.strokeWidth > 0 ? el.stroke : 'none'}
          strokeWidth={el.strokeWidth}
          strokeDasharray={dash}
          strokeLinejoin="round"
        />
      ) : el.shapeType === 'bubble' ? (
        <path
          d={`M 16 0 H ${w - 16} Q ${w} 0 ${w} 16 V ${h * 0.76 - 16} Q ${w} ${h * 0.76} ${w - 16} ${h * 0.76} H ${w * 0.38} L ${w * 0.22} ${h} V ${h * 0.76} H 16 Q 0 ${h * 0.76} 0 ${h * 0.76 - 16} V 16 Q 0 0 16 0 Z`}
          fill={fillRef}
          stroke={el.strokeWidth > 0 ? el.stroke : 'none'}
          strokeWidth={el.strokeWidth}
          strokeDasharray={dash}
          strokeLinejoin="round"
        />
      ) : el.shapeType === 'badge-burst' ? (
        <polygon
          points={Array.from({ length: 16 })
            .map((_, idx) => {
              const angle = (idx * Math.PI) / 8;
              const r = idx % 2 === 0 ? 0.5 : 0.38;
              return `${w * (0.5 + r * Math.cos(angle))},${h * (0.5 + r * Math.sin(angle))}`;
            })
            .join(' ')}
          fill={fillRef}
          stroke={el.strokeWidth > 0 ? el.stroke : 'none'}
          strokeWidth={el.strokeWidth}
        />
      ) : (
        <polygon
          points={`0,0 ${w},0 ${w * 0.92},${h * 0.5} ${w},${h} 0,${h} ${w * 0.08},${h * 0.5}`}
          fill={fillRef}
          stroke={el.strokeWidth > 0 ? el.stroke : 'none'}
          strokeWidth={el.strokeWidth}
        />
      )}
    </svg>
  );
}

function getTextEffectStyles(el: TextElement): React.CSSProperties {
  const ec = el.effectColor || '#0F172A';
  switch (el.effect) {
    case 'shadow':
      return { textShadow: `4px 6px 12px ${ec}66` };
    case 'lift':
      return { textShadow: `0px 10px 24px rgba(15,23,42,0.45)` };
    case 'hollow':
      return {
        color: 'transparent',
        WebkitTextStroke: `${Math.max(1.5, el.fontSize * 0.035)}px ${el.fill}`,
      };
    case 'splice':
      return {
        color: el.fill,
        WebkitTextStroke: `${Math.max(1, el.fontSize * 0.02)}px ${ec}`,
        textShadow: `4px 4px 0px ${ec}`,
      };
    case 'echo':
      return {
        textShadow: `-4px 4px 0px ${ec}88, -8px 8px 0px ${ec}44`,
      };
    case 'neon':
      return {
        textShadow: `0 0 8px ${ec}, 0 0 18px ${ec}, 0 0 32px ${ec}`,
      };
    case 'pill':
      return {
        backgroundColor: ec,
        borderRadius: `${Math.round(el.fontSize * 0.32)}px`,
        padding: `${Math.round(el.fontSize * 0.14)}px ${Math.round(el.fontSize * 0.35)}px`,
      };
    default:
      return {};
  }
}

const TextVisual: React.FC<{
  element: TextElement;
  isEditing?: boolean;
  onChange?: (text: string) => void;
}> = ({ element, isEditing, onChange }) => {
  const displayLines = element.text.split('\n').map((line, i) => {
    if (element.listType === 'bullet') return `• ${line}`;
    if (element.listType === 'number') return `${i + 1}. ${line}`;
    return line;
  });

  if (isEditing) {
    return (
      <textarea
        autoFocus
        value={element.text}
        onChange={(e) => onChange?.(e.target.value)}
        onMouseDown={(e) => e.stopPropagation()}
        className="w-full h-full bg-transparent resize-none outline-none border-2 border-indigo-500/60 rounded p-0.5 overflow-hidden"
        style={{
          fontFamily: element.fontFamily,
          fontSize: `${element.fontSize}px`,
          color: element.fill,
          fontWeight: element.bold ? 700 : 400,
          fontStyle: element.italic ? 'italic' : 'normal',
          textDecoration: [
            element.underline ? 'underline' : '',
            element.strikethrough ? 'line-through' : '',
          ]
            .filter(Boolean)
            .join(' '),
          textTransform: element.uppercase ? 'uppercase' : 'none',
          textAlign: element.align,
          lineHeight: element.lineHeight,
          letterSpacing: `${element.letterSpacing}px`,
        }}
      />
    );
  }

  if (element.effect === 'curved' && element.curveRadius !== 0) {
    const w = Math.max(100, element.width);
    const h = Math.max(80, element.height);
    const curveId = `curve-${element.id}`;
    const sag = element.curveRadius;
    const pathD = `M 16 ${h / 2} Q ${w / 2} ${h / 2 - sag} ${w - 16} ${h / 2}`;
    return (
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-full overflow-visible">
        <defs>
          <path id={curveId} d={pathD} fill="none" />
        </defs>
        <text
          fill={element.fill}
          fontFamily={element.fontFamily}
          fontSize={element.fontSize}
          fontWeight={element.bold ? 700 : 400}
          fontStyle={element.italic ? 'italic' : 'normal'}
          letterSpacing={element.letterSpacing}
        >
          <textPath href={`#${curveId}`} startOffset="50%" textAnchor="middle">
            {element.uppercase ? element.text.toUpperCase() : element.text}
          </textPath>
        </text>
      </svg>
    );
  }

  const effectStyles = getTextEffectStyles(element);

  return (
    <div
      className="w-full h-full whitespace-pre-wrap break-words select-none"
      style={{
        fontFamily: element.fontFamily,
        fontSize: `${element.fontSize}px`,
        color: element.fill,
        backgroundColor:
          element.effect === 'pill'
            ? undefined
            : element.highlightColor && element.highlightColor !== 'transparent'
              ? element.highlightColor
              : undefined,
        fontWeight: element.bold ? 700 : 400,
        fontStyle: element.italic ? 'italic' : 'normal',
        textDecoration: [
          element.underline ? 'underline' : '',
          element.strikethrough ? 'line-through' : '',
        ]
          .filter(Boolean)
          .join(' '),
        textTransform: element.uppercase ? 'uppercase' : 'none',
        textAlign: element.align,
        lineHeight: element.lineHeight,
        letterSpacing: `${element.letterSpacing}px`,
        ...effectStyles,
      }}
    >
      {displayLines.join('\n')}
    </div>
  );
};

const ImageVisual: React.FC<{
  element: ImageElement;
  onDropImage?: (src: string) => void;
}> = ({ element, onDropImage }) => {
  const clipPath = getFrameClipPath(element.frameShape);
  const cssFilter = buildCssFilter(element.filters);
  const scaleX = (element.flipX ? -1 : 1) * (100 / Math.max(10, element.crop.w));
  const scaleY = (element.flipY ? -1 : 1) * (100 / Math.max(10, element.crop.h));

  const handleDrop = (e: React.DragEvent) => {
    const droppedSrc = e.dataTransfer.getData('application/x-ds-image');
    if (droppedSrc) {
      e.preventDefault();
      e.stopPropagation();
      onDropImage?.(droppedSrc);
    }
  };

  const innerImg = (
    <div
      className="w-full h-full relative overflow-hidden bg-slate-200"
      style={{
        borderRadius: element.frameShape === 'none' ? `${element.borderRadius}px` : undefined,
        clipPath,
        border:
          element.strokeWidth > 0 && element.frameShape === 'none'
            ? `${element.strokeWidth}px solid ${element.stroke}`
            : undefined,
      }}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('application/x-ds-image')) {
          e.preventDefault();
        }
      }}
      onDrop={handleDrop}
    >
      <img
        src={element.src}
        alt={element.name}
        referrerPolicy="no-referrer"
        draggable={false}
        className="w-full h-full object-cover pointer-events-none select-none"
        style={{
          filter: cssFilter,
          transform: `scale(${scaleX}, ${scaleY})`,
          objectPosition: `${element.crop.x + element.crop.w / 2}% ${element.crop.y + element.crop.h / 2}%`,
        }}
      />
      {element.filters.vignette > 0 && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            boxShadow: `inset 0 0 ${Math.round(element.filters.vignette * 1.4)}px rgba(0,0,0,${Math.min(0.9, element.filters.vignette / 100)})`,
          }}
        />
      )}
    </div>
  );

  if (element.frameShape === 'laptop') {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center">
        <div className="w-[88%] flex-1 bg-slate-900 rounded-t-2xl p-[3%] border-2 border-slate-700 shadow-lg overflow-hidden">
          <div className="w-full h-full rounded-md overflow-hidden">{innerImg}</div>
        </div>
        <div className="w-full h-[7%] bg-gradient-to-b from-slate-300 to-slate-400 rounded-b-xl border-t border-slate-500 flex items-center justify-center">
          <div className="w-[16%] h-[30%] bg-slate-500 rounded-full" />
        </div>
      </div>
    );
  }

  if (element.frameShape === 'phone') {
    return (
      <div className="w-full h-full bg-slate-900 rounded-[28px] p-[4.5%] border-[3px] border-slate-700 shadow-xl flex flex-col items-center relative">
        <div className="w-[26%] h-[3.5%] bg-black rounded-full mb-[3%]" />
        <div className="w-full flex-1 rounded-[18px] overflow-hidden">{innerImg}</div>
      </div>
    );
  }

  if (element.frameShape === 'tablet') {
    return (
      <div className="w-full h-full bg-slate-900 rounded-[20px] p-[3.5%] border-2 border-slate-700 shadow-lg">
        <div className="w-full h-full rounded-[12px] overflow-hidden">{innerImg}</div>
      </div>
    );
  }

  if (element.frameShape === 'poster') {
    return (
      <div className="w-full h-full bg-white p-[5%] border-[8px] border-slate-900 shadow-xl">
        <div className="w-full h-full overflow-hidden">{innerImg}</div>
      </div>
    );
  }

  return innerImg;
};

const VideoVisual: React.FC<{
  element: VideoElement;
  isPlaying?: boolean;
  playheadTime?: number;
  sceneStartSec?: number;
  videoRefCallback?: (id: string, el: HTMLVideoElement | null) => void;
}> = ({ element, isPlaying, playheadTime, sceneStartSec = 0, videoRefCallback }) => {
  const ref = React.useRef<HTMLVideoElement | null>(null);
  const resolvedInfinityRef = React.useRef(false);

  React.useEffect(() => {
    videoRefCallback?.(element.id, ref.current);
    return () => videoRefCallback?.(element.id, null);
  }, [element.id, videoRefCallback]);

  React.useEffect(() => {
    resolvedInfinityRef.current = false;
  }, [element.src]);

  React.useEffect(() => {
    const v = ref.current;
    if (!v) return;
    v.playbackRate = element.playbackRate || 1;
    v.muted = element.muted;
    v.volume = Math.max(0, Math.min(1, element.volume ?? 1));
  }, [element.playbackRate, element.muted, element.volume]);

  const computeTargetTime = React.useCallback(() => {
    const rate = element.playbackRate || 1;
    const localTime = Math.max(0, (playheadTime ?? 0) - sceneStartSec);
    const maxTime =
      element.trimEnd > element.trimStart ? element.trimEnd : element.duration || 10;
    const span = Math.max(0.25, maxTime - element.trimStart);
    return element.trimStart + ((localTime * rate) % span);
  }, [playheadTime, sceneStartSec, element.playbackRate, element.trimStart, element.trimEnd, element.duration]);

  const safePlay = React.useCallback((v: HTMLVideoElement) => {
    const playPromise = v.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        // Browser autoplay policy blocked unmuted playback; mute and retry so video stays in motion
        v.muted = true;
        v.play().catch(() => {});
      });
    }
  }, []);

  const syncVideoElement = React.useCallback(() => {
    const v = ref.current;
    if (!v) return;
    const target = computeTargetTime();

    if (isPlaying) {
      if (v.readyState >= 1 && Math.abs(v.currentTime - target) > 0.4) {
        try {
          v.currentTime = target;
        } catch {
          // Ignore seek errors before media is ready
        }
      }
      if (v.paused && v.readyState >= 1) {
        safePlay(v);
      }
    } else {
      if (!v.paused) v.pause();
      if (v.readyState >= 1 && Math.abs(v.currentTime - target) > 0.04) {
        try {
          v.currentTime = target;
        } catch {
          // Ignore seek errors before media is ready
        }
      }
    }
  }, [computeTargetTime, isPlaying, safePlay]);

  React.useEffect(() => {
    syncVideoElement();
  }, [syncVideoElement]);

  const handleLoadedMetadata = () => {
    const v = ref.current;
    if (!v) return;
    // Handle Chromium MediaRecorder WebM blobs whose duration initially reports Infinity
    if (!Number.isFinite(v.duration) && !resolvedInfinityRef.current) {
      resolvedInfinityRef.current = true;
      const restore = () => {
        v.removeEventListener('timeupdate', restore);
        v.removeEventListener('seeked', restore);
        syncVideoElement();
      };
      v.addEventListener('timeupdate', restore);
      v.addEventListener('seeked', restore);
      try {
        v.currentTime = 1e6;
      } catch {
        restore();
      }
      return;
    }
    syncVideoElement();
  };

  return (
    <div
      className="w-full h-full overflow-hidden bg-slate-950 relative"
      style={{ borderRadius: `${element.borderRadius}px` }}
    >
      {element.src ? (
        <video
          ref={ref}
          src={element.src}
          playsInline
          preload="auto"
          loop
          onLoadedMetadata={handleLoadedMetadata}
          onLoadedData={syncVideoElement}
          onCanPlay={syncVideoElement}
          className="w-full h-full object-cover pointer-events-none"
          style={{
            filter: buildCssFilter(element.filters),
            transform: `scale(${element.flipX ? -1 : 1}, ${element.flipY ? -1 : 1})`,
          }}
        />
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-slate-300 bg-slate-900">
          <div className="w-6 h-6 rounded-full border-2 border-indigo-400 border-t-transparent animate-spin" />
          <span className="text-xs font-medium">Preparing sample video...</span>
        </div>
      )}
    </div>
  );
};

const PathVisual: React.FC<{ element: PathElement }> = ({ element }) => {
  const w = Math.max(1, element.width);
  const h = Math.max(1, element.height);
  if (element.points.length < 2) return null;

  const d = element.points
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x * w} ${pt.y * h}`)
    .join(' ');

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-full overflow-visible pointer-events-none">
      <path
        d={d}
        fill="none"
        stroke={element.stroke}
        strokeWidth={element.strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeOpacity={element.drawTool === 'highlighter' ? 0.45 : 1}
      />
    </svg>
  );
};

const StickyVisual: React.FC<{
  element: StickyElement;
  isEditing?: boolean;
  onChange?: (text: string) => void;
}> = ({ element, isEditing, onChange }) => {
  return (
    <div
      className="w-full h-full p-4 rounded-lg shadow-md flex flex-col justify-between border border-black/10"
      style={{ backgroundColor: element.color, color: element.textColor }}
    >
      {isEditing ? (
        <textarea
          autoFocus
          value={element.text}
          onChange={(e) => onChange?.(e.target.value)}
          onMouseDown={(e) => e.stopPropagation()}
          className="w-full flex-1 bg-transparent resize-none outline-none font-medium"
          style={{ fontSize: `${element.fontSize}px`, color: element.textColor }}
        />
      ) : (
        <div
          className="w-full flex-1 whitespace-pre-wrap break-words font-medium leading-snug select-none overflow-hidden"
          style={{ fontSize: `${element.fontSize}px` }}
        >
          {element.text}
        </div>
      )}
      {element.author && (
        <div className="text-[11px] opacity-65 pt-2 border-t border-black/10 truncate">
          {element.author}
        </div>
      )}
    </div>
  );
};

const TableVisual: React.FC<{
  element: TableElement;
  isEditing?: boolean;
  onCellChange?: (r: number, c: number, val: string) => void;
}> = ({ element, isEditing, onCellChange }) => {
  return (
    <div className="w-full h-full overflow-hidden rounded-lg border" style={{ borderColor: element.borderColor }}>
      <table className="w-full h-full border-collapse table-fixed" style={{ fontFamily: element.fontFamily }}>
        <tbody>
          {element.rows.map((row, rIdx) => (
            <tr key={rIdx}>
              {row.map((cell, cIdx) => {
                const isHeader = rIdx === 0;
                const customBg = element.cellColors[`${rIdx}-${cIdx}`];
                const bg = customBg || (isHeader ? element.headerBg : '#FFFFFF');
                const fg = isHeader && !customBg ? element.headerColor : '#0F172A';
                return (
                  <td
                    key={cIdx}
                    className="border px-2.5 py-1.5 align-middle"
                    style={{
                      borderColor: element.borderColor,
                      backgroundColor: bg,
                      color: fg,
                      fontSize: `${element.fontSize}px`,
                      fontWeight: isHeader ? 600 : 400,
                    }}
                  >
                    {isEditing ? (
                      <input
                        value={cell}
                        onChange={(e) => onCellChange?.(rIdx, cIdx, e.target.value)}
                        onMouseDown={(e) => e.stopPropagation()}
                        className="w-full bg-transparent outline-none"
                      />
                    ) : (
                      <span className="block truncate select-none">{cell}</span>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export const ElementRenderer: React.FC<ElementRendererProps> = ({
  element,
  allElements,
  isEditing,
  isPlaying,
  playheadTime,
  sceneStartSec,
  animateIn,
  onTextChange,
  onTableCellChange,
  onDropImageOnFrame,
  videoRefCallback,
}) => {
  if (!element.visible) return null;
  const anim = getAnimationClass(element, animateIn);

  return (
    <div className={`w-full h-full ${anim.className}`} style={anim.style}>
      {element.type === 'text' && (
        <TextVisual
          element={element}
          isEditing={isEditing}
          onChange={(t) => onTextChange?.(element.id, t)}
        />
      )}
      {element.type === 'shape' && renderShapeSvg(element, allElements)}
      {element.type === 'image' && (
        <ImageVisual
          element={element}
          onDropImage={(src) => onDropImageOnFrame?.(element.id, src)}
        />
      )}
      {element.type === 'video' && (
        <VideoVisual
          element={element}
          isPlaying={isPlaying}
          playheadTime={playheadTime}
          sceneStartSec={sceneStartSec}
          videoRefCallback={videoRefCallback}
        />
      )}
      {element.type === 'path' && <PathVisual element={element} />}
      {element.type === 'sticky' && (
        <StickyVisual
          element={element}
          isEditing={isEditing}
          onChange={(t) => onTextChange?.(element.id, t)}
        />
      )}
      {element.type === 'chart' && <ChartVisual element={element} />}
      {element.type === 'table' && (
        <TableVisual
          element={element}
          isEditing={isEditing}
          onCellChange={(r, c, val) => onTableCellChange?.(element.id, r, c, val)}
        />
      )}
      {element.type === 'qr' && (
        <div
          className="w-full h-full p-2 rounded-lg flex items-center justify-center"
          style={{ backgroundColor: (element as QrElement).bgColor }}
        >
          <img
            src={(element as QrElement).dataUrl}
            alt="QR Code"
            className="w-full h-full object-contain pointer-events-none select-none"
          />
        </div>
      )}
    </div>
  );
};
