import React, { useEffect, useState } from 'react';
import { Crown, Download, Loader2, Lock, Presentation, X } from 'lucide-react';
import { MembershipTier, Project } from '../types/studio';
import { hasTierAccess } from '../utils/membership';
import {
  exportJpg,
  exportPdf,
  exportPng,
  exportPptx,
  exportSvg,
  exportVideoWebM,
} from '../utils/canvasExport';

interface ExportModalProps {
  open: boolean;
  project: Project;
  activePageIndex: number;
  docElementRef: React.RefObject<HTMLDivElement | null>;
  membershipTier: MembershipTier;
  onRequireUpgrade: (notice: string, suggestedTier: Exclude<MembershipTier, 'starter'>) => void;
  onClose: () => void;
}

type ExportFormat = 'png' | 'jpg' | 'pdf' | 'pptx' | 'svg' | 'video';

export const ExportModal: React.FC<ExportModalProps> = ({
  open,
  project,
  activePageIndex,
  docElementRef,
  membershipTier,
  onRequireUpgrade,
  onClose,
}) => {
  const canIntermediate = hasTierAccess(membershipTier, 'intermediate');
  const canPro = hasTierAccess(membershipTier, 'pro');

  const getDefaultFormat = (): ExportFormat => {
    if (project.type === 'presentation' && canIntermediate) return 'pptx';
    if (project.type === 'video' && canPro) return 'video';
    if (project.type === 'doc') return canIntermediate ? 'pdf' : 'pdf';
    return 'png';
  };

  const [format, setFormat] = useState<ExportFormat>(getDefaultFormat);
  const [pngScale, setPngScale] = useState<1 | 2 | 3>(1);
  const [pngTransparent, setPngTransparent] = useState(false);
  const [jpgQuality, setJpgQuality] = useState(92);
  const [jpgScale, setJpgScale] = useState<1 | 3>(1);
  const [printReadyPdf, setPrintReadyPdf] = useState(false);
  const [cropMarksPdf, setCropMarksPdf] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [videoProgress, setVideoProgress] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setFormat(getDefaultFormat());
      setPngScale(1);
      setJpgScale(1);
      setPrintReadyPdf(false);
      setErrorMsg(null);
      setVideoProgress(0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, project.id, project.type, membershipTier]);

  if (!open) return null;

  const activePage = project.pages[activePageIndex] || project.pages[0];

  const getRequiredTierForFormat = (fmt: ExportFormat): MembershipTier => {
    if (fmt === 'video') return 'pro';
    if (fmt === 'pdf' || fmt === 'pptx' || fmt === 'svg') return 'intermediate';
    return 'starter';
  };

  const handleSelectFormat = (fmt: ExportFormat) => {
    const req = getRequiredTierForFormat(fmt);
    if (!hasTierAccess(membershipTier, req)) {
      if (req === 'pro') {
        onRequireUpgrade(
          'HD 1080p video timeline export requires the Pro ($100/month) membership.',
          'pro'
        );
      } else {
        const label =
          fmt === 'pptx'
            ? 'Editable PowerPoint (.pptx) decks'
            : fmt === 'pdf'
              ? 'Multi-page PDF exports'
              : 'SVG vector artwork exports';
        onRequireUpgrade(`${label} require Intermediate ($50/month) or Pro ($100/month).`, 'intermediate');
      }
      return;
    }
    setFormat(fmt);
  };

  const handleExport = async () => {
    const req = getRequiredTierForFormat(format);
    if (!hasTierAccess(membershipTier, req)) {
      handleSelectFormat(format);
      return;
    }
    if ((format === 'png' && pngScale > 1) || (format === 'jpg' && jpgScale > 1) || (format === 'pdf' && printReadyPdf)) {
      if (!canPro) {
        onRequireUpgrade(
          'High-resolution (2×/3×) and print-ready 300 DPI exports with crop marks require Pro ($100/month).',
          'pro'
        );
        return;
      }
    }

    setErrorMsg(null);
    setExporting(true);
    setVideoProgress(0);
    try {
      const safeName =
        (project.title || 'designstudio-export').replace(/[^\w\- ]+/g, '').trim() ||
        'designstudio-export';
      if (format === 'png' && activePage) {
        await exportPng(
          activePage,
          project.width,
          project.height,
          safeName,
          pngScale,
          pngTransparent
        );
      } else if (format === 'jpg' && activePage) {
        await exportJpg(
          activePage,
          project.width,
          project.height,
          safeName,
          jpgQuality / 100,
          jpgScale
        );
      } else if (format === 'pdf') {
        await exportPdf(project, docElementRef.current, {
          printReady: printReadyPdf,
          cropMarks: printReadyPdf && cropMarksPdf,
        });
      } else if (format === 'pptx') {
        await exportPptx(project, safeName);
      } else if (format === 'svg' && activePage) {
        exportSvg(activePage, project.width, project.height, safeName);
      } else if (format === 'video') {
        await exportVideoWebM(project, project.audioTracks, setVideoProgress);
      }
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Export failed. Try another format.');
    } finally {
      setExporting(false);
    }
  };

  const formatOptions: [ExportFormat, string, boolean][] = [
    ['pptx', 'PPTX', project.type !== 'doc'],
    ['pdf', 'PDF', true],
    ['png', 'PNG', project.type !== 'doc'],
    ['jpg', 'JPG', project.type !== 'doc'],
    ['svg', 'SVG', project.type !== 'doc'],
    ['video', 'HD Video', project.type === 'video' || project.type === 'presentation'],
  ];

  const enabledFormats = formatOptions.filter(([, , enabled]) => enabled);
  const activeReqTier = getRequiredTierForFormat(format);
  const activeFormatLocked = !hasTierAccess(membershipTier, activeReqTier);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4">
      <div className="w-[95vw] max-w-lg max-h-[90vh] overflow-y-auto ds-scroll bg-white rounded-xl border border-slate-200 shadow-2xl">
        <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-b border-slate-200 flex items-center justify-between sticky top-0 bg-white z-10">
          <h2 className="text-base font-semibold text-slate-900">Export &amp; Download</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-700 rounded-lg"
            aria-label="Close export modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-sm">
          {project.type === 'presentation' && (
            <button
              type="button"
              onClick={() => handleSelectFormat('pptx')}
              className={`w-full p-3 rounded-xl border text-left flex items-center justify-between gap-3 transition-colors ${
                format === 'pptx'
                  ? 'border-indigo-600 bg-indigo-50/70'
                  : 'border-slate-200 hover:border-slate-300 bg-slate-50'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-orange-600 text-white flex items-center justify-center shrink-0">
                  <Presentation className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-900 flex flex-wrap items-center gap-1.5">
                    <span>PowerPoint (.pptx)</span>
                    {!canIntermediate && (
                      <span className="text-[10px] font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 px-1.5 py-0.5 rounded whitespace-nowrap">
                        Intermediate $50/mo
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-600 truncate">
                    Editable slides, typography, shapes, charts, images &amp; speaker notes
                  </div>
                </div>
              </div>
              <span
                className={`text-[11px] font-semibold shrink-0 ${
                  format === 'pptx' ? 'text-indigo-700' : 'text-slate-500'
                }`}
              >
                {!canIntermediate ? 'Upgrade' : format === 'pptx' ? 'Selected' : 'Select'}
              </span>
            </button>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">File Type</label>
            <div className="flex flex-wrap gap-1 p-1 bg-slate-100 rounded-lg">
              {enabledFormats.map(([fmt, label]) => {
                const req = getRequiredTierForFormat(fmt);
                const locked = !hasTierAccess(membershipTier, req);
                return (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => handleSelectFormat(fmt)}
                    className={`flex-1 min-w-[64px] py-1.5 px-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap flex items-center justify-center gap-1 ${
                      format === fmt
                        ? 'bg-white text-slate-900 shadow-xs'
                        : locked
                          ? 'text-slate-400 hover:text-slate-700'
                          : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {locked && <Lock className="w-3 h-3 shrink-0 text-amber-600" />}
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {activeFormatLocked && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between gap-3">
              <div className="text-xs text-amber-900 leading-snug">
                {activeReqTier === 'pro'
                  ? 'This export requires Pro ($100/month).'
                  : 'This format requires Intermediate ($50/month) or Pro ($100/month).'}
              </div>
              <button
                type="button"
                onClick={() =>
                  onRequireUpgrade(
                    activeReqTier === 'pro'
                      ? 'HD 1080p video exports require Pro ($100/month).'
                      : 'Multi-page PDF, PPTX decks, and SVG vector exports require Intermediate ($50/month).',
                    activeReqTier === 'pro' ? 'pro' : 'intermediate'
                  )
                }
                className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 flex items-center gap-1"
              >
                <Crown className="w-3.5 h-3.5" />
                <span>Upgrade</span>
              </button>
            </div>
          )}

          {format === 'pptx' && !activeFormatLocked && (
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5 text-xs text-slate-700">
              <div className="font-semibold text-slate-900">
                PowerPoint (.pptx) — Editable Deck Export
              </div>
              <p className="text-slate-600 leading-relaxed">
                Exports all {project.pages.length} slide(s) in 16:9 widescreen with editable text boxes, fonts, colors, alignment, shapes, images, tables, charts, and speaker notes.
              </p>
            </div>
          )}

          {format === 'png' && (
            <div className="space-y-3 pt-1">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-medium text-slate-600">Resolution Scale</label>
                  {!canPro && (
                    <span className="text-[11px] text-indigo-600 font-medium">
                      2× / 3× Print Scale requires Pro ($100/mo)
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {([1, 2, 3] as const).map((s) => {
                    const scaleLocked = s > 1 && !canPro;
                    return (
                      <button
                        key={s}
                        type="button"
                        onClick={() => {
                          if (scaleLocked) {
                            onRequireUpgrade(
                              'High-resolution 2× and 3× print-ready PNG exports require Pro ($100/month).',
                              'pro'
                            );
                            return;
                          }
                          setPngScale(s);
                        }}
                        className={`py-2 px-2 rounded-lg border text-xs font-medium tabular-nums flex items-center justify-center gap-1 ${
                          pngScale === s
                            ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                            : scaleLocked
                              ? 'border-slate-200 bg-slate-50 text-slate-400 hover:border-indigo-300'
                              : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                        }`}
                      >
                        {scaleLocked && <Lock className="w-3 h-3 text-amber-600 shrink-0" />}
                        <span>
                          {s}× ({project.width * s}×{project.height * s})
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={pngTransparent}
                  onChange={(e) => setPngTransparent(e.target.checked)}
                  className="w-4 h-4 accent-indigo-600 rounded"
                />
                Transparent Background
              </label>
            </div>
          )}

          {format === 'jpg' && (
            <div className="space-y-3">
              <div>
                <div className="flex justify-between text-xs text-slate-600 mb-1">
                  <span>JPG Quality</span>
                  <span className="tabular-nums font-medium">{jpgQuality}%</span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={100}
                  value={jpgQuality}
                  onChange={(e) => setJpgQuality(Number(e.target.value))}
                  className="w-full"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setJpgScale(1)}
                  className={`py-2 px-2 rounded-lg border text-xs font-medium ${
                    jpgScale === 1
                      ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                      : 'border-slate-200 text-slate-700'
                  }`}
                >
                  Standard 1×
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!canPro) {
                      onRequireUpgrade(
                        'Print-ready 3× high-DPI JPG export requires Pro ($100/month).',
                        'pro'
                      );
                      return;
                    }
                    setJpgScale(3);
                  }}
                  className={`py-2 px-2 rounded-lg border text-xs font-medium flex items-center justify-center gap-1 ${
                    jpgScale === 3
                      ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                      : !canPro
                        ? 'border-slate-200 bg-slate-50 text-slate-400'
                        : 'border-slate-200 text-slate-700'
                  }`}
                >
                  {!canPro && <Lock className="w-3 h-3 text-amber-600 shrink-0" />}
                  <span>Print-Ready 3×</span>
                </button>
              </div>
            </div>
          )}

          {format === 'pdf' && !activeFormatLocked && (
            <div className="space-y-3">
              <p className="text-xs text-slate-600 leading-relaxed">
                {project.type === 'doc'
                  ? 'Exports the formatted document layout as a crisp multi-page PDF.'
                  : `Exports all ${project.pages.length} page(s) in sequence into a multi-page PDF document.`}
              </p>

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2">
                <label className="flex items-center justify-between gap-2 text-xs font-medium text-slate-800 cursor-pointer">
                  <span className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={printReadyPdf}
                      onChange={(e) => {
                        if (!canPro) {
                          onRequireUpgrade(
                            'Print-ready 300 DPI PDF exports with bleed & crop marks require Pro ($100/month).',
                            'pro'
                          );
                          return;
                        }
                        setPrintReadyPdf(e.target.checked);
                      }}
                      className="w-4 h-4 accent-indigo-600 rounded"
                    />
                    <span>Print-Ready 300 DPI Export (3× Lossless)</span>
                  </span>
                  {!canPro && (
                    <span className="text-[10px] font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 px-1.5 py-0.5 rounded">
                      Pro $100/mo
                    </span>
                  )}
                </label>

                {printReadyPdf && canPro && project.type !== 'doc' && (
                  <label className="flex items-center gap-2 pl-6 text-xs text-slate-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={cropMarksPdf}
                      onChange={(e) => setCropMarksPdf(e.target.checked)}
                      className="w-3.5 h-3.5 accent-indigo-600 rounded"
                    />
                    <span>Include Print Bleed Margin &amp; Corner Crop Marks</span>
                  </label>
                )}
              </div>
            </div>
          )}

          {format === 'svg' && !activeFormatLocked && (
            <p className="text-xs text-slate-600 leading-relaxed">
              Exports shapes, typography, and paths from the active page as scalable SVG vector artwork.
            </p>
          )}

          {format === 'video' && !activeFormatLocked && (
            <div className="space-y-2">
              <p className="text-xs text-slate-600 leading-relaxed">
                Renders animated scenes, transitions, and timeline audio tracks into a Full HD (up to 1080p) WebM video file.
              </p>
              {exporting && (
                <div className="space-y-1">
                  <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-indigo-600 transition-all"
                      style={{ width: `${videoProgress}%` }}
                    />
                  </div>
                  <div className="text-xs text-slate-500 tabular-nums text-right">
                    Rendering {videoProgress}%
                  </div>
                </div>
              )}
            </div>
          )}

          {errorMsg && (
            <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
              {errorMsg}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={exporting}
              className="px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={exporting}
              onClick={handleExport}
              className="px-4 py-2 text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white rounded-lg flex items-center gap-1.5"
            >
              {exporting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Exporting...
                </>
              ) : activeFormatLocked ? (
                <>
                  <Crown className="w-3.5 h-3.5" />
                  Unlock {format === 'pptx' ? 'PPTX' : format.toUpperCase()}
                </>
              ) : (
                <>
                  <Download className="w-3.5 h-3.5" />
                  Download {format === 'pptx' ? 'PowerPoint (.pptx)' : format.toUpperCase()}
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
