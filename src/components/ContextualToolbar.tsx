import React, { useState } from 'react';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  CaseUpper,
  Copy,
  Crop,
  FlipHorizontal,
  FlipVertical,
  Group,
  Highlighter,
  Italic,
  Layers,
  List,
  ListOrdered,
  Lock,
  PaintRoller,
  Scissors,
  Sliders,
  Sparkles,
  Strikethrough,
  Trash2,
  Underline,
  Ungroup,
  Unlock,
} from 'lucide-react';
import {
  AnimationPreset,
  DEFAULT_FILTERS,
  DesignElement,
  ImageElement,
  PageData,
  ShapeElement,
  TextEffectType,
  TextElement,
  VideoElement,
} from '../types/studio';
import { STUDIO_FONTS, loadGoogleFont } from '../utils/googleFonts';

interface ContextualToolbarProps {
  page: PageData;
  selectedElements: DesignElement[];
  styleCopyActive: boolean;
  onUpdatePage: (updater: (p: PageData) => PageData, recordHistory?: boolean) => void;
  onUpdateSelected: (updater: (el: DesignElement) => DesignElement, recordHistory?: boolean) => void;
  onLayerAction: (action: 'forward' | 'backward' | 'front' | 'back') => void;
  onAlignToPage: (align: 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom') => void;
  onGroupToggle: () => void;
  onToggleCopyStyle: () => void;
  onDuplicateSelected: () => void;
  onDeleteSelected: () => void;
  onStartCrop: (id: string) => void;
  onSplitVideoElement?: (id: string) => void;
}

export const ContextualToolbar: React.FC<ContextualToolbarProps> = ({
  page,
  selectedElements,
  styleCopyActive,
  onUpdatePage,
  onUpdateSelected,
  onLayerAction,
  onAlignToPage,
  onGroupToggle,
  onToggleCopyStyle,
  onDuplicateSelected,
  onDeleteSelected,
  onStartCrop,
  onSplitVideoElement,
}) => {
  const [popover, setPopover] = useState<
    null | 'effects' | 'animate' | 'adjust' | 'position' | 'gradient' | 'spacing'
  >(null);

  const primary = selectedElements.length === 1 ? selectedElements[0] : null;
  const anySelected = selectedElements.length > 0;
  const allGrouped = anySelected && selectedElements.every((e) => Boolean(e.groupId));

  const togglePopover = (name: typeof popover) =>
    setPopover((prev) => (prev === name ? null : name));

  return (
    <div className="bg-white border-b border-slate-200 px-2 md:px-3 relative z-30 shrink-0 select-none">
      <div className="min-h-[48px] flex items-center flex-nowrap gap-2 overflow-x-auto whitespace-nowrap ds-scroll py-1">
        {/* Left: Type-specific Contextual Controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          {!anySelected && (
            <div className="flex items-center gap-2.5 md:gap-3 text-xs text-slate-700 shrink-0">
              <label className="flex items-center gap-2 cursor-pointer min-h-[36px] md:min-h-0">
                <span className="font-medium text-slate-600">Canvas Background</span>
                <input
                  type="color"
                  value={page.background || '#FFFFFF'}
                  onChange={(e) =>
                    onUpdatePage((p) => ({
                      ...p,
                      background: e.target.value,
                      backgroundGradient: p.backgroundGradient
                        ? { ...p.backgroundGradient, enabled: false }
                        : undefined,
                    }))
                  }
                  className="w-6 h-6 rounded border border-slate-300 cursor-pointer"
                />
              </label>

              <button
                type="button"
                onClick={() =>
                  onUpdatePage((p) => ({
                    ...p,
                    backgroundGradient: {
                      enabled: !p.backgroundGradient?.enabled,
                      color1: p.backgroundGradient?.color1 || '#0F172A',
                      color2: p.backgroundGradient?.color2 || '#2563EB',
                      angle: p.backgroundGradient?.angle ?? 135,
                    },
                  }))
                }
                className={`px-2.5 min-h-[36px] md:min-h-0 py-1 rounded-md border text-xs font-medium shrink-0 ${
                  page.backgroundGradient?.enabled
                    ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                    : 'border-slate-200 hover:bg-slate-50 text-slate-600'
                }`}
              >
                Gradient Backdrop
              </button>

              {page.backgroundGradient?.enabled && (
                <div className="flex items-center gap-1.5 shrink-0">
                  <input
                    type="color"
                    value={page.backgroundGradient.color1}
                    onChange={(e) =>
                      onUpdatePage((p) => ({
                        ...p,
                        backgroundGradient: { ...p.backgroundGradient!, color1: e.target.value },
                      }))
                    }
                    className="w-6 h-6 rounded cursor-pointer"
                  />
                  <input
                    type="color"
                    value={page.backgroundGradient.color2}
                    onChange={(e) =>
                      onUpdatePage((p) => ({
                        ...p,
                        backgroundGradient: { ...p.backgroundGradient!, color2: e.target.value },
                      }))
                    }
                    className="w-6 h-6 rounded cursor-pointer"
                  />
                </div>
              )}
            </div>
          )}

        {/* TEXT CONTROLS */}
        {primary?.type === 'text' && (
          <>
            <select
              value={primary.fontFamily}
              onChange={(e) => {
                loadGoogleFont(e.target.value);
                onUpdateSelected((el) =>
                  el.type === 'text' ? { ...el, fontFamily: e.target.value } : el
                );
              }}
              className="px-2 min-h-[36px] md:min-h-0 py-1 text-xs border border-slate-200 rounded-md bg-white max-w-[135px] shrink-0"
            >
              {STUDIO_FONTS.map((f) => (
                <option key={f.name} value={f.name}>
                  {f.name}
                </option>
              ))}
            </select>

            <div className="flex items-center border border-slate-200 rounded-md overflow-hidden min-h-[36px] md:min-h-0 shrink-0">
              <button
                type="button"
                onClick={() =>
                  onUpdateSelected((el) =>
                    el.type === 'text' ? { ...el, fontSize: Math.max(8, el.fontSize - 2) } : el
                  )
                }
                className="px-2.5 md:px-1.5 py-1 text-xs hover:bg-slate-100 min-h-[34px] md:min-h-0"
              >
                -
              </button>
              <input
                type="number"
                min={8}
                max={240}
                value={primary.fontSize}
                onChange={(e) =>
                  onUpdateSelected((el) =>
                    el.type === 'text' ? { ...el, fontSize: Math.max(8, Number(e.target.value)) } : el
                  )
                }
                className="w-11 text-center text-xs py-1 outline-none tabular-nums"
              />
              <button
                type="button"
                onClick={() =>
                  onUpdateSelected((el) =>
                    el.type === 'text' ? { ...el, fontSize: Math.min(240, el.fontSize + 2) } : el
                  )
                }
                className="px-2.5 md:px-1.5 py-1 text-xs hover:bg-slate-100 min-h-[34px] md:min-h-0"
              >
                +
              </button>
            </div>

            <label className="flex items-center gap-1 cursor-pointer px-1" title="Text color">
              <span className="text-xs font-bold">A</span>
              <input
                type="color"
                value={primary.fill}
                onChange={(e) =>
                  onUpdateSelected((el) =>
                    el.type === 'text' ? { ...el, fill: e.target.value } : el
                  )
                }
                className="w-5 h-5 rounded border border-slate-300 cursor-pointer"
              />
            </label>

            <label className="flex items-center gap-1 cursor-pointer px-1" title="Highlight color">
              <Highlighter className="w-3.5 h-3.5 text-slate-600" />
              <input
                type="color"
                value={
                  primary.highlightColor && primary.highlightColor !== 'transparent'
                    ? primary.highlightColor
                    : '#FEF08A'
                }
                onChange={(e) =>
                  onUpdateSelected((el) =>
                    el.type === 'text' ? { ...el, highlightColor: e.target.value } : el
                  )
                }
                className="w-5 h-5 rounded border border-slate-300 cursor-pointer"
              />
            </label>

            <button
              type="button"
              onClick={() =>
                onUpdateSelected((el) => (el.type === 'text' ? { ...el, bold: !el.bold } : el))
              }
              className={`min-h-[36px] min-w-[36px] md:min-h-0 md:min-w-0 flex items-center justify-center p-1.5 rounded ${primary.bold ? 'bg-indigo-50 text-indigo-600' : 'hover:bg-slate-100 text-slate-700'}`}
              title="Bold"
            >
              <Bold className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() =>
                onUpdateSelected((el) => (el.type === 'text' ? { ...el, italic: !el.italic } : el))
              }
              className={`min-h-[36px] min-w-[36px] md:min-h-0 md:min-w-0 flex items-center justify-center p-1.5 rounded ${primary.italic ? 'bg-indigo-50 text-indigo-600' : 'hover:bg-slate-100 text-slate-700'}`}
              title="Italic"
            >
              <Italic className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() =>
                onUpdateSelected((el) =>
                  el.type === 'text' ? { ...el, underline: !el.underline } : el
                )
              }
              className={`min-h-[36px] min-w-[36px] md:min-h-0 md:min-w-0 flex items-center justify-center p-1.5 rounded ${primary.underline ? 'bg-indigo-50 text-indigo-600' : 'hover:bg-slate-100 text-slate-700'}`}
              title="Underline"
            >
              <Underline className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() =>
                onUpdateSelected((el) =>
                  el.type === 'text' ? { ...el, strikethrough: !el.strikethrough } : el
                )
              }
              className={`min-h-[36px] min-w-[36px] md:min-h-0 md:min-w-0 flex items-center justify-center p-1.5 rounded ${primary.strikethrough ? 'bg-indigo-50 text-indigo-600' : 'hover:bg-slate-100 text-slate-700'}`}
              title="Strikethrough"
            >
              <Strikethrough className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() =>
                onUpdateSelected((el) =>
                  el.type === 'text' ? { ...el, uppercase: !el.uppercase } : el
                )
              }
              className={`min-h-[36px] min-w-[36px] md:min-h-0 md:min-w-0 flex items-center justify-center p-1.5 rounded ${primary.uppercase ? 'bg-indigo-50 text-indigo-600' : 'hover:bg-slate-100 text-slate-700'}`}
              title="Uppercase"
            >
              <CaseUpper className="w-3.5 h-3.5" />
            </button>

            <div className="h-5 w-px bg-slate-200 mx-0.5 shrink-0" />

            {(
              [
                ['left', AlignLeft],
                ['center', AlignCenter],
                ['right', AlignRight],
                ['justify', AlignJustify],
              ] as const
            ).map(([al, Icon]) => (
              <button
                key={al}
                type="button"
                onClick={() =>
                  onUpdateSelected((el) => (el.type === 'text' ? { ...el, align: al } : el))
                }
                className={`min-h-[36px] min-w-[36px] md:min-h-0 md:min-w-0 flex items-center justify-center p-1.5 rounded ${primary.align === al ? 'bg-indigo-50 text-indigo-600' : 'hover:bg-slate-100 text-slate-700'}`}
              >
                <Icon className="w-3.5 h-3.5" />
              </button>
            ))}

            <button
              type="button"
              onClick={() =>
                onUpdateSelected((el) =>
                  el.type === 'text'
                    ? { ...el, listType: el.listType === 'bullet' ? 'none' : 'bullet' }
                    : el
                )
              }
              className={`min-h-[36px] min-w-[36px] md:min-h-0 md:min-w-0 flex items-center justify-center p-1.5 rounded ${primary.listType === 'bullet' ? 'bg-indigo-50 text-indigo-600' : 'hover:bg-slate-100 text-slate-700'}`}
              title="Bulleted list"
            >
              <List className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() =>
                onUpdateSelected((el) =>
                  el.type === 'text'
                    ? { ...el, listType: el.listType === 'number' ? 'none' : 'number' }
                    : el
                )
              }
              className={`min-h-[36px] min-w-[36px] md:min-h-0 md:min-w-0 flex items-center justify-center p-1.5 rounded ${primary.listType === 'number' ? 'bg-indigo-50 text-indigo-600' : 'hover:bg-slate-100 text-slate-700'}`}
              title="Numbered list"
            >
              <ListOrdered className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => togglePopover('spacing')}
              className={`px-2.5 min-h-[36px] md:min-h-0 py-1 rounded text-xs font-medium ${popover === 'spacing' ? 'bg-indigo-50 text-indigo-700' : 'hover:bg-slate-100 text-slate-700'}`}
            >
              Spacing
            </button>

            <button
              type="button"
              onClick={() => togglePopover('effects')}
              className={`px-2.5 min-h-[36px] md:min-h-0 py-1 rounded text-xs font-medium flex items-center gap-1 ${popover === 'effects' ? 'bg-indigo-50 text-indigo-700' : 'hover:bg-slate-100 text-slate-700'}`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              Effects
            </button>
          </>
        )}

        {/* SHAPE & LINE CONTROLS */}
        {primary?.type === 'shape' && (
          <>
            <label className="flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
              Fill
              <input
                type="color"
                value={primary.fill === 'transparent' ? '#2563EB' : primary.fill}
                onChange={(e) =>
                  onUpdateSelected((el) =>
                    el.type === 'shape' ? { ...el, fill: e.target.value } : el
                  )
                }
                className="w-6 h-6 rounded border border-slate-300 cursor-pointer"
              />
            </label>

            <button
              type="button"
              onClick={() => togglePopover('gradient')}
              className={`px-2 py-1 rounded text-xs font-medium border ${
                primary.fillType !== 'solid'
                  ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                  : 'border-slate-200 hover:bg-slate-50 text-slate-700'
              }`}
            >
              Gradient
            </button>

            <label className="flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer ml-1">
              Border
              <input
                type="color"
                value={primary.stroke === 'transparent' ? '#0F172A' : primary.stroke}
                onChange={(e) =>
                  onUpdateSelected((el) =>
                    el.type === 'shape'
                      ? { ...el, stroke: e.target.value, strokeWidth: Math.max(1, el.strokeWidth) }
                      : el
                  )
                }
                className="w-6 h-6 rounded border border-slate-300 cursor-pointer"
              />
            </label>

            <select
              value={primary.strokeStyle}
              onChange={(e) =>
                onUpdateSelected((el) =>
                  el.type === 'shape'
                    ? { ...el, strokeStyle: e.target.value as ShapeElement['strokeStyle'] }
                    : el
                )
              }
              className="px-2 py-1 text-xs border border-slate-200 rounded-md bg-white"
            >
              <option value="solid">Solid</option>
              <option value="dashed">Dashed</option>
              <option value="dotted">Dotted</option>
            </select>

            <label className="flex items-center gap-1 text-xs text-slate-600">
              Weight
              <input
                type="number"
                min={0}
                max={40}
                value={primary.strokeWidth}
                onChange={(e) =>
                  onUpdateSelected((el) =>
                    el.type === 'shape' ? { ...el, strokeWidth: Number(e.target.value) } : el
                  )
                }
                className="w-12 px-1.5 py-1 border border-slate-200 rounded text-xs tabular-nums"
              />
            </label>

            {primary.shapeType === 'rect' && (
              <label className="flex items-center gap-1 text-xs text-slate-600">
                Radius
                <input
                  type="number"
                  min={0}
                  max={200}
                  value={primary.cornerRadius}
                  onChange={(e) =>
                    onUpdateSelected((el) =>
                      el.type === 'shape' ? { ...el, cornerRadius: Number(e.target.value) } : el
                    )
                  }
                  className="w-12 px-1.5 py-1 border border-slate-200 rounded text-xs tabular-nums"
                />
              </label>
            )}

            {(primary.shapeType === 'line' ||
              primary.shapeType === 'arrow-line' ||
              primary.shapeType === 'elbow-connector') && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSelected((el) =>
                      el.type === 'shape' ? { ...el, startArrow: !el.startArrow } : el
                    )
                  }
                  className={`px-2 py-1 text-xs rounded border ${primary.startArrow ? 'border-indigo-600 bg-indigo-50 text-indigo-700' : 'border-slate-200 text-slate-600'}`}
                >
                  Start Arrow
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSelected((el) =>
                      el.type === 'shape' ? { ...el, endArrow: !el.endArrow } : el
                    )
                  }
                  className={`px-2 py-1 text-xs rounded border ${primary.endArrow ? 'border-indigo-600 bg-indigo-50 text-indigo-700' : 'border-slate-200 text-slate-600'}`}
                >
                  End Arrow
                </button>
              </>
            )}
          </>
        )}

        {/* IMAGE CONTROLS */}
        {primary?.type === 'image' && (
          <>
            <button
              type="button"
              onClick={() => onStartCrop(primary.id)}
              className="px-2.5 py-1 text-xs font-medium rounded-md border border-slate-200 hover:bg-slate-50 flex items-center gap-1 text-slate-700"
            >
              <Crop className="w-3.5 h-3.5" />
              Crop
            </button>
            <button
              type="button"
              onClick={() => togglePopover('adjust')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md border flex items-center gap-1 ${
                popover === 'adjust'
                  ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                  : 'border-slate-200 hover:bg-slate-50 text-slate-700'
              }`}
            >
              <Sliders className="w-3.5 h-3.5" />
              Adjust
            </button>
            <button
              type="button"
              onClick={() =>
                onUpdateSelected((el) =>
                  el.type === 'image' ? { ...el, flipX: !el.flipX } : el
                )
              }
              title="Flip Horizontal"
              className="p-1.5 rounded hover:bg-slate-100 text-slate-700"
            >
              <FlipHorizontal className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() =>
                onUpdateSelected((el) =>
                  el.type === 'image' ? { ...el, flipY: !el.flipY } : el
                )
              }
              title="Flip Vertical"
              className="p-1.5 rounded hover:bg-slate-100 text-slate-700"
            >
              <FlipVertical className="w-3.5 h-3.5" />
            </button>
            <label className="flex items-center gap-1 text-xs text-slate-600">
              Round
              <input
                type="number"
                min={0}
                max={400}
                value={primary.borderRadius}
                onChange={(e) =>
                  onUpdateSelected((el) =>
                    el.type === 'image' ? { ...el, borderRadius: Number(e.target.value) } : el
                  )
                }
                className="w-12 px-1.5 py-1 border border-slate-200 rounded text-xs tabular-nums"
              />
            </label>
          </>
        )}

        {/* VIDEO CONTROLS */}
        {primary?.type === 'video' && (
          <>
            <label className="flex items-center gap-1 text-xs text-slate-600">
              Speed
              <select
                value={primary.playbackRate}
                onChange={(e) =>
                  onUpdateSelected((el) =>
                    el.type === 'video' ? { ...el, playbackRate: Number(e.target.value) } : el
                  )
                }
                className="px-2 py-1 border border-slate-200 rounded text-xs bg-white tabular-nums"
              >
                <option value={0.5}>0.5×</option>
                <option value={1}>1×</option>
                <option value={1.5}>1.5×</option>
                <option value={2}>2×</option>
              </select>
            </label>
            <label className="flex items-center gap-1 text-xs text-slate-600">
              Trim Start
              <input
                type="number"
                step={0.5}
                min={0}
                max={Math.max(0, primary.duration - 0.5)}
                value={primary.trimStart}
                onChange={(e) =>
                  onUpdateSelected((el) =>
                    el.type === 'video' ? { ...el, trimStart: Number(e.target.value) } : el
                  )
                }
                className="w-14 px-1.5 py-1 border border-slate-200 rounded text-xs tabular-nums"
              />
            </label>
            <label className="flex items-center gap-1 text-xs text-slate-600">
              End
              <input
                type="number"
                step={0.5}
                min={0.5}
                max={primary.duration}
                value={primary.trimEnd}
                onChange={(e) =>
                  onUpdateSelected((el) =>
                    el.type === 'video' ? { ...el, trimEnd: Number(e.target.value) } : el
                  )
                }
                className="w-14 px-1.5 py-1 border border-slate-200 rounded text-xs tabular-nums"
              />
            </label>
            {onSplitVideoElement && (
              <button
                type="button"
                onClick={() => onSplitVideoElement(primary.id)}
                className="px-2.5 py-1 text-xs font-medium border border-slate-200 rounded hover:bg-slate-50 flex items-center gap-1"
              >
                <Scissors className="w-3.5 h-3.5" />
                Split Clip
              </button>
            )}
          </>
        )}

        {/* TABLE QUICK ROW/COL */}
        {primary?.type === 'table' && (
          <div className="flex items-center gap-1.5 text-xs">
            <button
              type="button"
              onClick={() =>
                onUpdateSelected((el) =>
                  el.type === 'table'
                    ? { ...el, rows: [...el.rows, Array(el.rows[0]?.length || 3).fill('Cell')] }
                    : el
                )
              }
              className="px-2 py-1 border border-slate-200 rounded hover:bg-slate-50"
            >
              + Row
            </button>
            <button
              type="button"
              onClick={() =>
                onUpdateSelected((el) =>
                  el.type === 'table'
                    ? { ...el, rows: el.rows.map((r) => [...r, 'Col']) }
                    : el
                )
              }
              className="px-2 py-1 border border-slate-200 rounded hover:bg-slate-50"
            >
              + Col
            </button>
          </div>
        )}

        {/* STICKY COLOR */}
        {primary?.type === 'sticky' && (
          <div className="flex items-center gap-1.5">
            {['#FEF08A', '#BAE6FD', '#BBF7D0', '#FBCFE8', '#DDD6FE'].map((c) => (
              <button
                key={c}
                type="button"
                onClick={() =>
                  onUpdateSelected((el) => (el.type === 'sticky' ? { ...el, color: c } : el))
                }
                className="w-5 h-5 rounded-full border border-slate-300"
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
        )}

        {/* Animate Button for Text / Shape / Image / Chart */}
        {primary && (
          <button
            type="button"
            onClick={() => togglePopover('animate')}
            className={`px-2.5 min-h-[36px] md:min-h-0 py-1 rounded text-xs font-medium ml-1 ${
              primary.animation && primary.animation.preset !== 'none'
                ? 'bg-indigo-50 text-indigo-700'
                : 'hover:bg-slate-100 text-slate-700'
            }`}
          >
            Animate
          </button>
        )}
        </div>

        {/* Right: Universal Object Controls */}
        {anySelected && (
          <div className="flex items-center gap-1 shrink-0 border-l border-slate-200 pl-2 ml-auto">
            <label className="hidden xl:flex items-center gap-1 text-xs text-slate-600 mr-1">
              Opacity
              <input
                type="range"
                min={0.05}
                max={1}
                step={0.05}
                value={primary ? primary.opacity : 1}
                onChange={(e) =>
                  onUpdateSelected((el) => ({ ...el, opacity: Number(e.target.value) }), false)
                }
                className="w-16"
              />
            </label>

            <button
              type="button"
              onClick={() => togglePopover('position')}
              className={`px-2.5 min-h-[36px] md:min-h-0 py-1 rounded text-xs font-medium flex items-center gap-1 ${
                popover === 'position'
                  ? 'bg-indigo-50 text-indigo-700'
                  : 'hover:bg-slate-100 text-slate-700'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              Position
            </button>

            {(selectedElements.length > 1 || allGrouped) && (
              <button
                type="button"
                onClick={onGroupToggle}
                title={allGrouped ? 'Ungroup (Ctrl+G)' : 'Group (Ctrl+G)'}
                className="min-h-[36px] min-w-[36px] md:min-h-0 md:min-w-0 flex items-center justify-center p-1.5 rounded hover:bg-slate-100 text-slate-700"
              >
                {allGrouped ? <Ungroup className="w-3.5 h-3.5" /> : <Group className="w-3.5 h-3.5" />}
              </button>
            )}

            {primary && (
              <button
                type="button"
                onClick={onToggleCopyStyle}
                title="Copy Style (Paint Roller)"
                className={`min-h-[36px] min-w-[36px] md:min-h-0 md:min-w-0 flex items-center justify-center p-1.5 rounded ${
                  styleCopyActive ? 'bg-indigo-600 text-white' : 'hover:bg-slate-100 text-slate-700'
                }`}
              >
                <PaintRoller className="w-3.5 h-3.5" />
              </button>
            )}

            <button
              type="button"
              onClick={() => onUpdateSelected((el) => ({ ...el, locked: !el.locked }))}
              title={primary?.locked ? 'Unlock' : 'Lock'}
              className={`min-h-[36px] min-w-[36px] md:min-h-0 md:min-w-0 flex items-center justify-center p-1.5 rounded ${primary?.locked ? 'bg-amber-50 text-amber-700' : 'hover:bg-slate-100 text-slate-700'}`}
            >
              {primary?.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
            </button>

            <button
              type="button"
              onClick={onDuplicateSelected}
              title="Duplicate (Ctrl+D)"
              className="min-h-[36px] min-w-[36px] md:min-h-0 md:min-w-0 flex items-center justify-center p-1.5 rounded hover:bg-slate-100 text-slate-700"
            >
              <Copy className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={onDeleteSelected}
              title="Delete"
              className="min-h-[36px] min-w-[36px] md:min-h-0 md:min-w-0 flex items-center justify-center p-1.5 rounded hover:bg-rose-50 text-slate-600 hover:text-rose-600"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {popover && (
        <div
          className="fixed inset-0 z-40"
          onClick={() => setPopover(null)}
        />
      )}

      {/* POPOVERS */}
      {popover === 'spacing' && primary?.type === 'text' && (
        <div className="fixed left-3 right-3 top-[108px] max-h-[60vh] overflow-y-auto md:max-h-none md:overflow-visible md:absolute md:right-auto md:left-4 md:top-full md:mt-1.5 md:w-64 bg-white border border-slate-200 rounded-xl shadow-xl p-4 z-50 space-y-3 text-xs">
          <div>
            <div className="flex justify-between mb-1">
              <span className="font-medium text-slate-700">Line Spacing</span>
              <span className="tabular-nums text-slate-500">{primary.lineHeight}</span>
            </div>
            <input
              type="range"
              min={0.8}
              max={2.5}
              step={0.05}
              value={primary.lineHeight}
              onChange={(e) =>
                onUpdateSelected(
                  (el) => (el.type === 'text' ? { ...el, lineHeight: Number(e.target.value) } : el),
                  false
                )
              }
              className="w-full"
            />
          </div>
          <div>
            <div className="flex justify-between mb-1">
              <span className="font-medium text-slate-700">Letter Spacing</span>
              <span className="tabular-nums text-slate-500">{primary.letterSpacing}px</span>
            </div>
            <input
              type="range"
              min={-4}
              max={24}
              step={1}
              value={primary.letterSpacing}
              onChange={(e) =>
                onUpdateSelected(
                  (el) =>
                    el.type === 'text' ? { ...el, letterSpacing: Number(e.target.value) } : el,
                  false
                )
              }
              className="w-full"
            />
          </div>
        </div>
      )}

      {popover === 'effects' && primary?.type === 'text' && (
        <div className="fixed left-3 right-3 top-[108px] max-h-[60vh] overflow-y-auto md:max-h-none md:overflow-visible md:absolute md:right-auto md:left-40 md:top-full md:mt-1.5 md:w-72 bg-white border border-slate-200 rounded-xl shadow-xl p-4 z-50 space-y-3 text-xs">
          <div className="font-semibold text-slate-900">Text Effects</div>
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                ['none', 'None'],
                ['shadow', 'Shadow'],
                ['lift', 'Lift'],
                ['hollow', 'Hollow'],
                ['splice', 'Splice'],
                ['echo', 'Echo'],
                ['neon', 'Neon'],
                ['pill', 'Pill BG'],
                ['curved', 'Curved'],
              ] as [TextEffectType, string][]
            ).map(([eff, label]) => (
              <button
                key={eff}
                type="button"
                onClick={() =>
                  onUpdateSelected((el) =>
                    el.type === 'text'
                      ? {
                          ...el,
                          effect: eff,
                          curveRadius: eff === 'curved' && el.curveRadius === 0 ? 120 : el.curveRadius,
                        }
                      : el
                  )
                }
                className={`py-1.5 px-2 rounded-lg border font-medium ${
                  primary.effect === eff
                    ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                    : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <label className="flex items-center justify-between pt-2 border-t border-slate-100">
            <span className="text-slate-600">Effect Color</span>
            <input
              type="color"
              value={primary.effectColor || '#2563EB'}
              onChange={(e) =>
                onUpdateSelected((el) =>
                  el.type === 'text' ? { ...el, effectColor: e.target.value } : el
                )
              }
              className="w-6 h-6 rounded border border-slate-300 cursor-pointer"
            />
          </label>

          {primary.effect === 'curved' && (
            <div>
              <div className="flex justify-between mb-1">
                <span className="text-slate-600">Curve Arc</span>
                <span className="tabular-nums">{primary.curveRadius}</span>
              </div>
              <input
                type="range"
                min={-240}
                max={240}
                step={10}
                value={primary.curveRadius}
                onChange={(e) =>
                  onUpdateSelected(
                    (el) =>
                      el.type === 'text' ? { ...el, curveRadius: Number(e.target.value) } : el,
                    false
                  )
                }
                className="w-full"
              />
            </div>
          )}
        </div>
      )}

      {popover === 'gradient' && primary?.type === 'shape' && (
        <div className="fixed left-3 right-3 top-[108px] max-h-[60vh] overflow-y-auto md:max-h-none md:overflow-visible md:absolute md:right-auto md:left-12 md:top-full md:mt-1.5 md:w-64 bg-white border border-slate-200 rounded-xl shadow-xl p-4 z-50 space-y-3 text-xs">
          <div className="font-semibold text-slate-900">Shape Fill Mode</div>
          <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
            {(['solid', 'linear', 'radial'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() =>
                  onUpdateSelected((el) => (el.type === 'shape' ? { ...el, fillType: m } : el))
                }
                className={`py-1 rounded capitalize font-medium ${
                  primary.fillType === m ? 'bg-white shadow-xs text-slate-900' : 'text-slate-600'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
          <div className="flex items-center justify-between">
            <span>Color 1</span>
            <input
              type="color"
              value={primary.fill}
              onChange={(e) =>
                onUpdateSelected((el) => (el.type === 'shape' ? { ...el, fill: e.target.value } : el))
              }
              className="w-7 h-7 rounded cursor-pointer"
            />
          </div>
          {primary.fillType !== 'solid' && (
            <>
              <div className="flex items-center justify-between">
                <span>Color 2</span>
                <input
                  type="color"
                  value={primary.gradientColor2}
                  onChange={(e) =>
                    onUpdateSelected((el) =>
                      el.type === 'shape' ? { ...el, gradientColor2: e.target.value } : el
                    )
                  }
                  className="w-7 h-7 rounded cursor-pointer"
                />
              </div>
              {primary.fillType === 'linear' && (
                <div>
                  <div className="flex justify-between mb-1">
                    <span>Angle</span>
                    <span className="tabular-nums">{primary.gradientAngle}°</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={360}
                    value={primary.gradientAngle}
                    onChange={(e) =>
                      onUpdateSelected(
                        (el) =>
                          el.type === 'shape'
                            ? { ...el, gradientAngle: Number(e.target.value) }
                            : el,
                        false
                      )
                    }
                    className="w-full"
                  />
                </div>
              )}
            </>
          )}
        </div>
      )}

      {popover === 'adjust' && primary?.type === 'image' && (
        <div className="fixed left-3 right-3 top-[108px] max-h-[60vh] overflow-y-auto md:max-h-none md:overflow-visible md:absolute md:right-auto md:left-16 md:top-full md:mt-1.5 md:w-72 bg-white border border-slate-200 rounded-xl shadow-xl p-4 z-50 space-y-2.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-slate-900">Photo Adjustments</span>
            <button
              type="button"
              onClick={() =>
                onUpdateSelected((el) =>
                  el.type === 'image' ? { ...el, filters: { ...DEFAULT_FILTERS } } : el
                )
              }
              className="text-indigo-600 hover:underline"
            >
              Reset
            </button>
          </div>
          {(
            [
              ['brightness', 'Brightness', 20, 200],
              ['contrast', 'Contrast', 20, 200],
              ['saturate', 'Saturation', 0, 200],
              ['hueRotate', 'Tint / Hue', -180, 180],
              ['blur', 'Blur', 0, 20],
              ['vignette', 'Vignette', 0, 100],
              ['grayscale', 'Grayscale', 0, 100],
              ['sepia', 'Sepia', 0, 100],
            ] as [keyof ImageElement['filters'], string, number, number][]
          ).map(([key, label, min, max]) => (
            <div key={key}>
              <div className="flex justify-between text-slate-600 mb-0.5">
                <span>{label}</span>
                <span className="tabular-nums">{primary.filters[key]}</span>
              </div>
              <input
                type="range"
                min={min}
                max={max}
                value={primary.filters[key]}
                onChange={(e) =>
                  onUpdateSelected(
                    (el) =>
                      el.type === 'image'
                        ? { ...el, filters: { ...el.filters, [key]: Number(e.target.value) } }
                        : el,
                    false
                  )
                }
                className="w-full"
              />
            </div>
          ))}
        </div>
      )}

      {popover === 'animate' && primary && (
        <div className="fixed left-3 right-3 top-[108px] max-h-[60vh] overflow-y-auto md:max-h-none md:overflow-visible md:absolute md:right-auto md:left-56 md:top-full md:mt-1.5 md:w-72 bg-white border border-slate-200 rounded-xl shadow-xl p-4 z-50 space-y-3 text-xs">
          <div className="font-semibold text-slate-900">Element Animation</div>
          <div className="grid grid-cols-4 gap-1.5">
            {(
              ['none', 'fade', 'rise', 'pan', 'pop', 'typewriter', 'wipe', 'breathe'] as AnimationPreset[]
            ).map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() =>
                  onUpdateSelected((el) => ({
                    ...el,
                    animation: {
                      preset,
                      speed: el.animation?.speed || 'normal',
                      direction: el.animation?.direction || 'up',
                    },
                  }))
                }
                className={`py-1.5 px-1.5 rounded-lg border capitalize font-medium ${
                  (primary.animation?.preset || 'none') === preset
                    ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                    : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                }`}
              >
                {preset}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-100">
            <span className="text-slate-600">Speed</span>
            <div className="flex gap-1">
              {(['slow', 'normal', 'fast'] as const).map((sp) => (
                <button
                  key={sp}
                  type="button"
                  onClick={() =>
                    onUpdateSelected((el) => ({
                      ...el,
                      animation: {
                        preset: el.animation?.preset || 'fade',
                        speed: sp,
                        direction: el.animation?.direction || 'up',
                      },
                    }))
                  }
                  className={`px-2 py-1 rounded capitalize ${
                    (primary.animation?.speed || 'normal') === sp
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {sp}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {popover === 'position' && primary && (
        <div className="fixed left-3 right-3 top-[108px] max-h-[60vh] overflow-y-auto md:max-h-none md:overflow-visible md:absolute md:left-auto md:right-4 md:top-full md:mt-1.5 md:w-72 bg-white border border-slate-200 rounded-xl shadow-xl p-4 z-50 space-y-3 text-xs">
          <div>
            <div className="font-semibold text-slate-900 mb-1.5">Layer Order</div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => onLayerAction('forward')}
                className="py-1.5 px-2 border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                Bring Forward
              </button>
              <button
                type="button"
                onClick={() => onLayerAction('backward')}
                className="py-1.5 px-2 border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                Send Backward
              </button>
              <button
                type="button"
                onClick={() => onLayerAction('front')}
                className="py-1.5 px-2 border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                Bring to Front
              </button>
              <button
                type="button"
                onClick={() => onLayerAction('back')}
                className="py-1.5 px-2 border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                Send to Back
              </button>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100">
            <div className="font-semibold text-slate-900 mb-1.5">Align to Page</div>
            <div className="grid grid-cols-3 gap-1.5">
              {(['top', 'middle', 'bottom', 'left', 'center', 'right'] as const).map((a) => (
                <button
                  key={a}
                  type="button"
                  onClick={() => onAlignToPage(a)}
                  className="py-1.5 border border-slate-200 rounded-lg hover:bg-slate-50 capitalize"
                >
                  {a}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100 grid grid-cols-2 gap-2">
            {(
              [
                ['X', 'x'],
                ['Y', 'y'],
                ['W', 'width'],
                ['H', 'height'],
                ['Rotate °', 'rotation'],
              ] as const
            ).map(([label, prop]) => (
              <label key={prop} className="flex items-center justify-between gap-2">
                <span className="text-slate-500">{label}</span>
                <input
                  type="number"
                  value={Math.round(primary[prop])}
                  onChange={(e) =>
                    onUpdateSelected((el) => ({
                      ...el,
                      [prop]: Number(e.target.value),
                    }))
                  }
                  className="w-20 px-2 py-1 border border-slate-200 rounded tabular-nums"
                />
              </label>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
