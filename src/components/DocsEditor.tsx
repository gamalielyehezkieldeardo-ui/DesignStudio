import React, { useMemo, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  BarChart3,
  Bold,
  CheckSquare,
  Highlighter,
  Image as ImageIcon,
  Italic,
  List,
  ListOrdered,
  Minus,
  Plus,
  Quote,
  Sparkles,
  SquareSplitVertical,
  Strikethrough,
  Table as TableIcon,
  Trash2,
  Underline,
} from 'lucide-react';
import { ChartElement, DocBlock, DocBlockType, Project, UploadedAsset } from '../types/studio';
import { STUDIO_FONTS, loadGoogleFont } from '../utils/googleFonts';
import { uid } from '../data/templates';
import { ChartVisual } from './ElementRenderer';

interface DocsEditorProps {
  project: Project;
  uploads: UploadedAsset[];
  docContainerRef: React.RefObject<HTMLDivElement | null>;
  onUpdateBlocks: (blocks: DocBlock[], recordHistory?: boolean) => void;
  onTogglePageBreak: () => void;
}

const SLASH_OPTIONS: { type: DocBlockType; label: string; desc: string }[] = [
  { type: 'h1', label: 'Heading 1', desc: 'Large section heading' },
  { type: 'h2', label: 'Heading 2', desc: 'Medium subheading' },
  { type: 'h3', label: 'Heading 3', desc: 'Small section title' },
  { type: 'checklist', label: 'Checklist', desc: 'Interactive task checkbox' },
  { type: 'bullet', label: 'Bulleted List', desc: 'Simple list item' },
  { type: 'number', label: 'Numbered List', desc: 'Ordered list item' },
  { type: 'quote', label: 'Blockquote', desc: 'Editorial pull quote' },
  { type: 'callout', label: 'Callout Box', desc: 'Highlighted info container' },
  { type: 'table', label: 'Editable Table', desc: 'Add/remove rows and cell colors' },
  { type: 'chart', label: 'Live Chart', desc: 'Bar, Line, Pie, or Donut chart' },
  { type: 'image', label: 'Image Embed', desc: 'Insert photo or upload' },
  { type: 'banner', label: 'Graphic Banner', desc: 'Custom header banner' },
  { type: 'divider', label: 'Divider', desc: 'Clean horizontal separator' },
  { type: 'pagebreak', label: 'Page Break', desc: 'Start a new print page' },
];

export const DocsEditor: React.FC<DocsEditorProps> = ({
  project,
  uploads,
  docContainerRef,
  onUpdateBlocks,
  onTogglePageBreak,
}) => {
  const blocks = project.docBlocks;
  const [activeBlockId, setActiveBlockId] = useState<string | null>(blocks[0]?.id || null);
  const [slashMenuBlockId, setSlashMenuBlockId] = useState<string | null>(null);
  const [insertMenuBlockId, setInsertMenuBlockId] = useState<string | null>(null);
  const [editingChartBlockId, setEditingChartBlockId] = useState<string | null>(null);
  const imgInputRef = useRef<HTMLInputElement | null>(null);
  const targetImageBlockRef = useRef<string | null>(null);

  const activeBlock = blocks.find((b) => b.id === activeBlockId) || blocks[0];

  const updateBlock = (id: string, patch: Partial<DocBlock>, recordHistory = false) => {
    onUpdateBlocks(
      blocks.map((b) => (b.id === id ? { ...b, ...patch } : b)),
      recordHistory
    );
  };

  const createBlockPayload = (type: DocBlockType): DocBlock => {
    const base: DocBlock = {
      id: uid('db'),
      type,
      content: '',
      fontFamily: type === 'title' || type === 'h1' || type === 'h2' ? 'Outfit' : 'Plus Jakarta Sans',
      fontSize:
        type === 'title'
          ? 34
          : type === 'subtitle'
            ? 20
            : type === 'h1'
              ? 28
              : type === 'h2'
                ? 22
                : type === 'h3'
                  ? 18
                  : 16,
      color: type === 'subtitle' ? '#64748B' : '#0F172A',
      bold: type === 'title' || type === 'h1' || type === 'h2' || type === 'h3',
      lineHeight: 1.65,
      align: 'left',
    };

    if (type === 'table') {
      base.tableRows = [
        ['Column A', 'Column B', 'Column C'],
        ['Item 1', 'Details', '100'],
        ['Item 2', 'Details', '200'],
      ];
      base.tableCellColors = {};
    } else if (type === 'callout') {
      base.calloutColor = '#EFF6FF';
      base.content = 'Note: Highlight important decisions, specifications, or timelines here.';
    } else if (type === 'image') {
      base.imageSrc = uploads.find((u) => u.type === 'image')?.src || '';
      base.imageCaption = 'Figure 1 — Studio photography';
    } else if (type === 'chart') {
      base.chartConfig = {
        chartType: 'bar',
        title: 'Quarterly Performance',
        data: [
          { label: 'Q1', value: 40, color: '#94A3B8' },
          { label: 'Q2', value: 65, color: '#60A5FA' },
          { label: 'Q3', value: 82, color: '#2563EB' },
          { label: 'Q4', value: 98, color: '#1E3A8A' },
        ],
      };
    } else if (type === 'banner') {
      base.bannerConfig = {
        title: 'Project Overview',
        subtitle: 'Prepared by DesignStudio · Editable Graphic Banner',
        bg: '#0F172A',
        accent: '#3B82F6',
        textColor: '#F8FAFC',
      };
    }
    return base;
  };

  const insertBlockAfter = (afterId: string, type: DocBlockType, replaceIfEmpty = false) => {
    const newBlock = createBlockPayload(type);
    const idx = blocks.findIndex((b) => b.id === afterId);
    if (replaceIfEmpty && idx >= 0 && (!blocks[idx].content || blocks[idx].content === '/')) {
      const next = blocks.map((b, i) => (i === idx ? { ...newBlock, id: b.id } : b));
      onUpdateBlocks(next, true);
      setActiveBlockId(blocks[idx].id);
    } else {
      const next = [...blocks];
      next.splice(idx + 1, 0, newBlock);
      onUpdateBlocks(next, true);
      setActiveBlockId(newBlock.id);
    }
    setSlashMenuBlockId(null);
    setInsertMenuBlockId(null);
  };

  const removeBlock = (id: string) => {
    if (blocks.length <= 1) return;
    const next = blocks.filter((b) => b.id !== id);
    onUpdateBlocks(next, true);
    setActiveBlockId(next[0]?.id || null);
  };

  const stats = useMemo(() => {
    const text = blocks
      .map((b) => {
        if (b.tableRows) return b.tableRows.flat().join(' ');
        if (b.bannerConfig) return `${b.bannerConfig.title} ${b.bannerConfig.subtitle}`;
        return b.content || '';
      })
      .join(' ')
      .trim();
    const words = text ? text.split(/\s+/).filter(Boolean).length : 0;
    const chars = text.length;
    const mins = Math.max(1, Math.ceil(words / 200));
    return { words, chars, mins };
  }, [blocks]);

  const handleUploadBlockImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const targetId = targetImageBlockRef.current;
    if (!file || !targetId) return;
    const reader = new FileReader();
    reader.onload = () => {
      updateBlock(targetId, { imageSrc: String(reader.result) }, true);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <div className="flex-1 flex flex-col min-w-0 min-h-0 bg-slate-100">
      <input
        ref={imgInputRef}
        type="file"
        accept="image/*"
        onChange={handleUploadBlockImage}
        className="hidden"
      />

      {/* Top Rich Document Formatting Bar */}
      <div className="min-h-[48px] bg-white border-b border-slate-200 px-2.5 md:px-4 py-1 flex items-center flex-nowrap gap-1.5 md:gap-2 overflow-x-auto whitespace-nowrap ds-scroll shrink-0">
        {activeBlock && (
          <>
            <select
              value={activeBlock.type}
              onChange={(e) => {
                const t = e.target.value as DocBlockType;
                const template = createBlockPayload(t);
                updateBlock(
                  activeBlock.id,
                  {
                    type: t,
                    fontSize: template.fontSize,
                    bold: template.bold,
                    fontFamily: template.fontFamily,
                  },
                  true
                );
              }}
              className="px-2 py-1 text-xs font-medium border border-slate-200 rounded-md bg-white text-slate-800"
            >
              <option value="title">Title</option>
              <option value="subtitle">Subtitle</option>
              <option value="h1">Heading 1</option>
              <option value="h2">Heading 2</option>
              <option value="h3">Heading 3</option>
              <option value="paragraph">Body Text</option>
              <option value="checklist">Checklist</option>
              <option value="bullet">Bulleted List</option>
              <option value="number">Numbered List</option>
              <option value="quote">Blockquote</option>
            </select>

            <select
              value={activeBlock.fontFamily || 'Plus Jakarta Sans'}
              onChange={(e) => {
                loadGoogleFont(e.target.value);
                updateBlock(activeBlock.id, { fontFamily: e.target.value }, true);
              }}
              className="px-2 py-1 text-xs border border-slate-200 rounded-md bg-white max-w-[140px]"
            >
              {STUDIO_FONTS.map((f) => (
                <option key={f.name} value={f.name}>
                  {f.name}
                </option>
              ))}
            </select>

            <input
              type="number"
              min={10}
              max={72}
              value={activeBlock.fontSize || 16}
              onChange={(e) => updateBlock(activeBlock.id, { fontSize: Number(e.target.value) })}
              className="w-14 px-2 py-1 text-xs border border-slate-200 rounded-md tabular-nums"
              title="Font size"
            />

            <div className="h-5 w-px bg-slate-200 mx-1" />

            <label className="flex items-center gap-1 cursor-pointer" title="Text color">
              <span className="text-xs font-bold text-slate-700 px-1">A</span>
              <input
                type="color"
                value={activeBlock.color || '#0F172A'}
                onChange={(e) => updateBlock(activeBlock.id, { color: e.target.value })}
                className="w-5 h-5 rounded border border-slate-300 cursor-pointer"
              />
            </label>

            <label className="flex items-center gap-1 cursor-pointer" title="Highlight color">
              <Highlighter className="w-3.5 h-3.5 text-slate-600" />
              <input
                type="color"
                value={activeBlock.highlightColor && activeBlock.highlightColor !== 'transparent' ? activeBlock.highlightColor : '#FEF08A'}
                onChange={(e) => updateBlock(activeBlock.id, { highlightColor: e.target.value })}
                className="w-5 h-5 rounded border border-slate-300 cursor-pointer"
              />
            </label>

            <div className="h-5 w-px bg-slate-200 mx-1" />

            <button
              type="button"
              onClick={() => updateBlock(activeBlock.id, { bold: !activeBlock.bold }, true)}
              className={`p-1.5 rounded ${activeBlock.bold ? 'bg-indigo-50 text-indigo-600' : 'text-slate-600 hover:bg-slate-100'}`}
              title="Bold"
            >
              <Bold className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => updateBlock(activeBlock.id, { italic: !activeBlock.italic }, true)}
              className={`p-1.5 rounded ${activeBlock.italic ? 'bg-indigo-50 text-indigo-600' : 'text-slate-600 hover:bg-slate-100'}`}
              title="Italic"
            >
              <Italic className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => updateBlock(activeBlock.id, { underline: !activeBlock.underline }, true)}
              className={`p-1.5 rounded ${activeBlock.underline ? 'bg-indigo-50 text-indigo-600' : 'text-slate-600 hover:bg-slate-100'}`}
              title="Underline"
            >
              <Underline className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() =>
                updateBlock(activeBlock.id, { strikethrough: !activeBlock.strikethrough }, true)
              }
              className={`p-1.5 rounded ${activeBlock.strikethrough ? 'bg-indigo-50 text-indigo-600' : 'text-slate-600 hover:bg-slate-100'}`}
              title="Strikethrough"
            >
              <Strikethrough className="w-3.5 h-3.5" />
            </button>

            <div className="h-5 w-px bg-slate-200 mx-1" />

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
                onClick={() => updateBlock(activeBlock.id, { align: al }, true)}
                className={`p-1.5 rounded ${activeBlock.align === al ? 'bg-indigo-50 text-indigo-600' : 'text-slate-600 hover:bg-slate-100'}`}
              >
                <Icon className="w-3.5 h-3.5" />
              </button>
            ))}

            <div className="h-5 w-px bg-slate-200 mx-1" />

            <select
              value={activeBlock.lineHeight || 1.65}
              onChange={(e) => updateBlock(activeBlock.id, { lineHeight: Number(e.target.value) })}
              title="Line spacing"
              className="px-2 py-1 text-xs border border-slate-200 rounded-md bg-white tabular-nums"
            >
              <option value={1.2}>1.2× Line</option>
              <option value={1.5}>1.5× Line</option>
              <option value={1.65}>1.65× Line</option>
              <option value={2}>2.0× Line</option>
            </select>

            <div className="h-5 w-px bg-slate-200 mx-1" />

            <button
              type="button"
              onClick={() => insertBlockAfter(activeBlock.id, 'checklist')}
              className="p-1.5 rounded text-slate-600 hover:bg-slate-100"
              title="Insert Checklist"
            >
              <CheckSquare className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => insertBlockAfter(activeBlock.id, 'bullet')}
              className="p-1.5 rounded text-slate-600 hover:bg-slate-100"
              title="Insert Bullet List"
            >
              <List className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => insertBlockAfter(activeBlock.id, 'number')}
              className="p-1.5 rounded text-slate-600 hover:bg-slate-100"
              title="Insert Numbered List"
            >
              <ListOrdered className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => insertBlockAfter(activeBlock.id, 'quote')}
              className="p-1.5 rounded text-slate-600 hover:bg-slate-100"
              title="Insert Blockquote"
            >
              <Quote className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => insertBlockAfter(activeBlock.id, 'table')}
              className="p-1.5 rounded text-slate-600 hover:bg-slate-100"
              title="Insert Table"
            >
              <TableIcon className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => insertBlockAfter(activeBlock.id, 'chart')}
              className="p-1.5 rounded text-slate-600 hover:bg-slate-100"
              title="Insert Live Chart"
            >
              <BarChart3 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => insertBlockAfter(activeBlock.id, 'image')}
              className="p-1.5 rounded text-slate-600 hover:bg-slate-100"
              title="Insert Image"
            >
              <ImageIcon className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => insertBlockAfter(activeBlock.id, 'divider')}
              className="p-1.5 rounded text-slate-600 hover:bg-slate-100"
              title="Insert Divider"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
          </>
        )}
      </div>

      {/* Scrollable Page-Flow Document Canvas */}
      <div className="flex-1 overflow-y-auto ds-scroll py-4 px-3 sm:py-8 sm:px-5 md:py-10 md:px-6 flex justify-center">
        <div
          ref={docContainerRef}
          className={`w-full max-w-[816px] bg-white border border-slate-200 shadow-sm rounded-sm px-6 py-6 sm:px-10 sm:py-10 md:px-14 md:py-12 space-y-3 h-fit ${
            project.docPageBreak ? 'min-h-[1056px]' : 'min-h-[700px]'
          }`}
        >
          {blocks.map((block, bIdx) => {
            const numberIndex =
              block.type === 'number'
                ? blocks
                    .slice(0, bIdx + 1)
                    .reverse()
                    .findIndex((x) => x.type !== 'number')
                : 0;
            const listNum = numberIndex === -1 ? bIdx + 1 : numberIndex;

            return (
              <div
                key={block.id}
                onClick={() => setActiveBlockId(block.id)}
                className={`group relative rounded-lg transition-colors ${
                  activeBlockId === block.id ? 'ring-1 ring-indigo-200/80' : ''
                }`}
              >
                {/* Left + Insert Trigger & Trash */}
                <div className="absolute -left-5 md:-left-11 top-1.5 flex items-center gap-0.5 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setInsertMenuBlockId(insertMenuBlockId === block.id ? null : block.id);
                    }}
                    title="Insert block below"
                    className="w-5 h-5 rounded hover:bg-slate-200 text-slate-500 flex items-center justify-center"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                  {blocks.length > 1 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        removeBlock(block.id);
                      }}
                      title="Delete block"
                      className="w-5 h-5 rounded hover:bg-rose-100 text-slate-400 hover:text-rose-600 flex items-center justify-center"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>

                {/* + Insert Menu or / Slash Menu */}
                {(insertMenuBlockId === block.id || slashMenuBlockId === block.id) && (
                  <div className="absolute left-0 top-full mt-1 w-72 bg-white border border-slate-200 rounded-xl shadow-xl z-30 p-1.5 max-h-72 overflow-y-auto ds-scroll">
                    <div className="px-2.5 py-1 text-[11px] font-semibold text-slate-400">
                      Insert Block
                    </div>
                    {SLASH_OPTIONS.map((opt) => (
                      <button
                        key={opt.type}
                        type="button"
                        onClick={() =>
                          insertBlockAfter(block.id, opt.type, slashMenuBlockId === block.id)
                        }
                        className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-slate-50 flex items-center justify-between"
                      >
                        <span className="text-xs font-medium text-slate-900">{opt.label}</span>
                        <span className="text-[11px] text-slate-400">{opt.desc}</span>
                      </button>
                    ))}
                  </div>
                )}

                {/* Block Renderers */}
                {block.type === 'divider' && <hr className="my-4 border-slate-200" />}

                {block.type === 'pagebreak' && (
                  <div className="my-6 flex items-center gap-3 text-xs text-slate-400">
                    <div className="flex-1 border-t border-dashed border-slate-300" />
                    <span>Page Break</span>
                    <div className="flex-1 border-t border-dashed border-slate-300" />
                  </div>
                )}

                {block.type === 'banner' && block.bannerConfig && (
                  <div
                    className="rounded-xl p-7 my-2 relative overflow-hidden"
                    style={{
                      backgroundColor: block.bannerConfig.bg,
                      color: block.bannerConfig.textColor,
                    }}
                  >
                    <input
                      value={block.bannerConfig.title}
                      onChange={(e) =>
                        updateBlock(block.id, {
                          bannerConfig: { ...block.bannerConfig!, title: e.target.value },
                        })
                      }
                      className="w-full bg-transparent text-2xl font-display font-bold outline-none"
                    />
                    <input
                      value={block.bannerConfig.subtitle}
                      onChange={(e) =>
                        updateBlock(block.id, {
                          bannerConfig: { ...block.bannerConfig!, subtitle: e.target.value },
                        })
                      }
                      className="w-full bg-transparent text-sm opacity-80 mt-1 outline-none"
                    />
                    <div className="flex items-center gap-2 mt-3">
                      <span className="text-[11px] opacity-70">Banner Color:</span>
                      <input
                        type="color"
                        value={block.bannerConfig.bg}
                        onChange={(e) =>
                          updateBlock(block.id, {
                            bannerConfig: { ...block.bannerConfig!, bg: e.target.value },
                          })
                        }
                        className="w-6 h-6 rounded cursor-pointer border border-white/20"
                      />
                    </div>
                  </div>
                )}

                {block.type === 'callout' && (
                  <div
                    className="p-4 rounded-xl border border-slate-200 flex items-start gap-3"
                    style={{ backgroundColor: block.calloutColor || '#EFF6FF' }}
                  >
                    <Sparkles className="w-4 h-4 text-indigo-600 mt-1 shrink-0" />
                    <textarea
                      value={block.content}
                      rows={2}
                      onChange={(e) => updateBlock(block.id, { content: e.target.value })}
                      className="flex-1 bg-transparent text-sm text-slate-800 outline-none resize-none"
                    />
                  </div>
                )}

                {block.type === 'table' && block.tableRows && (
                  <div className="my-3 space-y-2">
                    <div className="flex items-center gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          const cols = block.tableRows![0]?.length || 3;
                          updateBlock(
                            block.id,
                            { tableRows: [...block.tableRows!, Array(cols).fill('Cell')] },
                            true
                          );
                        }}
                        className="px-2 py-1 border border-slate-200 rounded hover:bg-slate-50"
                      >
                        + Row
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (block.tableRows!.length <= 1) return;
                          updateBlock(block.id, { tableRows: block.tableRows!.slice(0, -1) }, true);
                        }}
                        className="px-2 py-1 border border-slate-200 rounded hover:bg-slate-50"
                      >
                        - Row
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateBlock(
                            block.id,
                            { tableRows: block.tableRows!.map((r) => [...r, 'Col']) },
                            true
                          )
                        }
                        className="px-2 py-1 border border-slate-200 rounded hover:bg-slate-50"
                      >
                        + Col
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if ((block.tableRows![0]?.length || 1) <= 1) return;
                          updateBlock(
                            block.id,
                            { tableRows: block.tableRows!.map((r) => r.slice(0, -1)) },
                            true
                          );
                        }}
                        className="px-2 py-1 border border-slate-200 rounded hover:bg-slate-50"
                      >
                        - Col
                      </button>
                    </div>
                    <div className="overflow-x-auto ds-scroll rounded-lg border border-slate-200">
                      <table className="w-full min-w-[480px] border-collapse">
                        <tbody>
                        {block.tableRows.map((row, rIdx) => (
                          <tr key={rIdx}>
                            {row.map((cell, cIdx) => {
                              const key = `${rIdx}-${cIdx}`;
                              const customBg = block.tableCellColors?.[key];
                              return (
                                <td
                                  key={cIdx}
                                  style={{
                                    backgroundColor:
                                      customBg || (rIdx === 0 ? '#F8FAFC' : '#FFFFFF'),
                                  }}
                                  className="border border-slate-200 p-2 relative group/cell"
                                >
                                  <input
                                    value={cell}
                                    onChange={(e) => {
                                      const next = block.tableRows!.map((r, ri) =>
                                        ri === rIdx
                                          ? r.map((c, ci) => (ci === cIdx ? e.target.value : c))
                                          : r
                                      );
                                      updateBlock(block.id, { tableRows: next });
                                    }}
                                    className={`w-full bg-transparent outline-none text-sm ${
                                      rIdx === 0 ? 'font-semibold text-slate-900' : 'text-slate-700'
                                    }`}
                                  />
                                  <input
                                    type="color"
                                    title="Cell fill color"
                                    value={customBg || '#FFFFFF'}
                                    onChange={(e) =>
                                      updateBlock(block.id, {
                                        tableCellColors: {
                                          ...(block.tableCellColors || {}),
                                          [key]: e.target.value,
                                        },
                                      })
                                    }
                                    className="w-3.5 h-3.5 opacity-0 group-hover/cell:opacity-100 absolute right-1 top-1 cursor-pointer"
                                  />
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {block.type === 'image' && (
                  <div className="my-3 space-y-2">
                    <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
                      {block.imageSrc ? (
                        <img
                          src={block.imageSrc}
                          alt={block.imageCaption || 'Document image'}
                          referrerPolicy="no-referrer"
                          className="w-full max-h-[380px] object-cover"
                        />
                      ) : (
                        <div className="h-40 flex items-center justify-center text-xs text-slate-400">
                          No image selected
                        </div>
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <input
                        value={block.imageCaption || ''}
                        onChange={(e) => updateBlock(block.id, { imageCaption: e.target.value })}
                        placeholder="Image caption..."
                        className="text-xs text-slate-500 bg-transparent outline-none flex-1"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          targetImageBlockRef.current = block.id;
                          imgInputRef.current?.click();
                        }}
                        className="text-xs font-medium text-indigo-600 hover:underline"
                      >
                        Replace Image
                      </button>
                    </div>
                  </div>
                )}

                {block.type === 'chart' && block.chartConfig && (
                  <div className="my-3 space-y-2">
                    <div className="h-64">
                      <ChartVisual
                        element={
                          {
                            id: block.id,
                            name: block.chartConfig.title,
                            type: 'chart',
                            x: 0,
                            y: 0,
                            width: 600,
                            height: 260,
                            rotation: 0,
                            opacity: 1,
                            locked: false,
                            visible: true,
                            chartType: block.chartConfig.chartType,
                            title: block.chartConfig.title,
                            data: block.chartConfig.data,
                            showLegend: true,
                            showValues: true,
                            fontFamily: 'Plus Jakarta Sans',
                            backgroundColor: '#FFFFFF',
                          } as ChartElement
                        }
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setEditingChartBlockId(
                            editingChartBlockId === block.id ? null : block.id
                          )
                        }
                        className="text-xs font-medium text-indigo-600 hover:underline"
                      >
                        {editingChartBlockId === block.id ? 'Done editing data' : 'Edit chart data'}
                      </button>
                    </div>
                    {editingChartBlockId === block.id && (
                      <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2 text-xs">
                        <div className="flex items-center gap-2">
                          <select
                            value={block.chartConfig.chartType}
                            onChange={(e) =>
                              updateBlock(block.id, {
                                chartConfig: {
                                  ...block.chartConfig!,
                                  chartType: e.target.value as ChartElement['chartType'],
                                },
                              })
                            }
                            className="border border-slate-200 rounded px-2 py-1 bg-white"
                          >
                            <option value="bar">Bar</option>
                            <option value="line">Line</option>
                            <option value="pie">Pie</option>
                            <option value="donut">Donut</option>
                            <option value="progress">Progress</option>
                          </select>
                          <input
                            value={block.chartConfig.title}
                            onChange={(e) =>
                              updateBlock(block.id, {
                                chartConfig: { ...block.chartConfig!, title: e.target.value },
                              })
                            }
                            className="border border-slate-200 rounded px-2 py-1 bg-white flex-1"
                          />
                        </div>
                        {block.chartConfig.data.map((d, di) => (
                          <div key={di} className="flex items-center gap-2">
                            <input
                              value={d.label}
                              onChange={(e) => {
                                const next = block.chartConfig!.data.map((item, idx) =>
                                  idx === di ? { ...item, label: e.target.value } : item
                                );
                                updateBlock(block.id, {
                                  chartConfig: { ...block.chartConfig!, data: next },
                                });
                              }}
                              className="border border-slate-200 rounded px-2 py-1 bg-white flex-1"
                            />
                            <input
                              type="number"
                              value={d.value}
                              onChange={(e) => {
                                const next = block.chartConfig!.data.map((item, idx) =>
                                  idx === di ? { ...item, value: Number(e.target.value) } : item
                                );
                                updateBlock(block.id, {
                                  chartConfig: { ...block.chartConfig!, data: next },
                                });
                              }}
                              className="border border-slate-200 rounded px-2 py-1 bg-white w-20 tabular-nums"
                            />
                            <input
                              type="color"
                              value={d.color}
                              onChange={(e) => {
                                const next = block.chartConfig!.data.map((item, idx) =>
                                  idx === di ? { ...item, color: e.target.value } : item
                                );
                                updateBlock(block.id, {
                                  chartConfig: { ...block.chartConfig!, data: next },
                                });
                              }}
                              className="w-6 h-6"
                            />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Text-based Blocks */}
                {(block.type === 'title' ||
                  block.type === 'subtitle' ||
                  block.type === 'h1' ||
                  block.type === 'h2' ||
                  block.type === 'h3' ||
                  block.type === 'paragraph' ||
                  block.type === 'checklist' ||
                  block.type === 'bullet' ||
                  block.type === 'number' ||
                  block.type === 'quote') && (
                  <div
                    className={`flex items-start gap-2.5 py-1 ${
                      block.type === 'quote'
                        ? 'px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg italic'
                        : ''
                    }`}
                  >
                    {block.type === 'checklist' && (
                      <input
                        type="checkbox"
                        checked={Boolean(block.checked)}
                        onChange={(e) => updateBlock(block.id, { checked: e.target.checked }, true)}
                        className="mt-1.5 w-4 h-4 accent-indigo-600 rounded cursor-pointer"
                      />
                    )}
                    {block.type === 'bullet' && (
                      <span className="mt-1 text-slate-500 font-bold">•</span>
                    )}
                    {block.type === 'number' && (
                      <span className="mt-0.5 text-sm font-mono-tabular text-slate-500">
                        {listNum}.
                      </span>
                    )}
                    <textarea
                      value={block.content}
                      rows={Math.max(1, Math.ceil((block.content.length || 1) / 72))}
                      placeholder={
                        block.type === 'paragraph'
                          ? "Type text, or press '/' for commands..."
                          : `Type ${block.type}...`
                      }
                      onChange={(e) => {
                        const val = e.target.value;
                        updateBlock(block.id, { content: val });
                        if (val === '/') {
                          setSlashMenuBlockId(block.id);
                        } else if (slashMenuBlockId === block.id) {
                          setSlashMenuBlockId(null);
                        }
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          const nextType: DocBlockType =
                            block.type === 'checklist' ||
                            block.type === 'bullet' ||
                            block.type === 'number'
                              ? block.type
                              : 'paragraph';
                          insertBlockAfter(block.id, nextType);
                        }
                      }}
                      className="w-full bg-transparent outline-none resize-none overflow-hidden"
                      style={{
                        fontFamily: block.fontFamily || 'Plus Jakarta Sans',
                        fontSize: `${block.fontSize || 16}px`,
                        color: block.color || '#0F172A',
                        backgroundColor: block.highlightColor,
                        fontWeight: block.bold ? 700 : 400,
                        fontStyle: block.italic || block.type === 'quote' ? 'italic' : 'normal',
                        textDecoration: [
                          block.underline ? 'underline' : '',
                          block.strikethrough || block.checked ? 'line-through' : '',
                        ]
                          .filter(Boolean)
                          .join(' '),
                        textAlign: block.align || 'left',
                        lineHeight: block.lineHeight || 1.65,
                        opacity: block.checked ? 0.55 : 1,
                      }}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom Status Bar */}
      <div className="h-10 bg-white border-t border-slate-200 px-3 md:px-6 flex items-center justify-between gap-3 text-xs text-slate-500 shrink-0 overflow-x-auto whitespace-nowrap ds-scroll">
        <div className="flex items-center gap-2 md:gap-4 tabular-nums shrink-0">
          <span>{stats.words} words</span>
          <span>·</span>
          <span>{stats.chars} characters</span>
          <span>·</span>
          <span>{stats.mins} min read</span>
        </div>

        <button
          type="button"
          onClick={onTogglePageBreak}
          className={`px-2.5 py-1 rounded-md border flex items-center gap-1.5 transition-colors ${
            project.docPageBreak
              ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
              : 'border-slate-200 text-slate-600 hover:bg-slate-50'
          }`}
        >
          <SquareSplitVertical className="w-3.5 h-3.5" />
          Page View: {project.docPageBreak ? 'A4/Letter' : 'Continuous'}
        </button>
      </div>
    </div>
  );
};
