import React, { useEffect, useState } from 'react';
import { Download, Loader2, Presentation, X } from 'lucide-react';
import { Project } from '../types/studio';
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
  onClose: () => void;
}

type ExportFormat = 'png' | 'jpg' | 'pdf' | 'pptx' | 'svg' | 'video';

export const ExportModal: React.FC<ExportModalProps> = ({
  open,
  project,
  activePageIndex,
  docElementRef,
  onClose,
}) => {
  const getDefaultFormat = (): ExportFormat => {
    if (project.type === 'presentation') return 'pptx';
    if (project.type === 'video') return 'video';
    if (project.type === 'doc') return 'pdf';
    return 'png';
  };

  const [format, setFormat] = useState<ExportFormat>(getDefaultFormat);
  const [pngScale, setPngScale] = useState<1 | 2 | 3>(1);
  const [pngTransparent, setPngTransparent] = useState(false);
  const [jpgQuality, setJpgQuality] = useState(92);
  const [exporting, setExporting] = useState(false);
  const [videoProgress, setVideoProgress] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setFormat(getDefaultFormat());
      setErrorMsg(null);
      setVideoProgress(0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, project.id, project.type]);

  if (!open) return null;

  const activePage = project.pages[activePageIndex] || project.pages[0];

  const handleExport = async () => {
    setErrorMsg(null);
    setExporting(true);
    setVideoProgress(0);
    try {
      const safeName = (project.title || 'designstudio-export').replace(/[^\w\- ]+/g, '').trim() || 'designstudio-export';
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
          1
        );
      } else if (format === 'pdf') {
        await exportPdf(project, docElementRef.current);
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
    ['video', 'WebM', project.type === 'video' || project.type === 'presentation'],
  ];

  const enabledFormats = formatOptions.filter(([, , enabled]) => enabled);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4">
      <div className="w-[95vw] max-w-lg max-h-[90vh] overflow-y-auto ds-scroll bg-white rounded-xl border border-slate-200 shadow-2xl">
        <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-b border-slate-200 flex items-center justify-between sticky top-0 bg-white z-10">
          <h2 className="text-base font-semibold text-slate-900">Export & Download</h2>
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
              onClick={() => setFormat('pptx')}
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
                  <div className="text-xs font-semibold text-slate-900">
                    PowerPoint (.pptx) · Recommended for Presentations
                  </div>
                  <div className="text-[11px] text-slate-600 truncate">
                    Editable slides, typography, shapes, charts, images & speaker notes
                  </div>
                </div>
              </div>
              <span
                className={`text-[11px] font-semibold shrink-0 ${
                  format === 'pptx' ? 'text-indigo-700' : 'text-slate-500'
                }`}
              >
                {format === 'pptx' ? 'Selected' : 'Select'}
              </span>
            </button>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">File Type</label>
            <div className="flex flex-wrap gap-1 p-1 bg-slate-100 rounded-lg">
              {enabledFormats.map(([fmt, label]) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => setFormat(fmt)}
                  className={`flex-1 min-w-[60px] py-1.5 px-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    format === fmt
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {fmt === 'pptx' ? 'PPTX' : label}
                </button>
              ))}
            </div>
          </div>

          {format === 'pptx' && (
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5 text-xs text-slate-700">
              <div className="font-semibold text-slate-900">
                PowerPoint (.pptx) — Editable Deck Export
              </div>
              <p className="text-slate-600 leading-relaxed">
                Exports all {project.pages.length} slide(s) in 16:9 widescreen with editable text boxes, fonts, colors, alignment, shapes, images, tables, charts, and speaker notes compatible with Microsoft PowerPoint and Google Slides.
              </p>
            </div>
          )}

          {format === 'png' && (
            <div className="space-y-3 pt-1">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1.5">
                  Resolution Scale
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {([1, 2, 3] as const).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setPngScale(s)}
                      className={`py-2 px-2 rounded-lg border text-xs font-medium tabular-nums ${
                        pngScale === s
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                          : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      {s}× ({project.width * s}×{project.height * s})
                    </button>
                  ))}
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
          )}

          {format === 'pdf' && (
            <p className="text-xs text-slate-600 leading-relaxed">
              {project.type === 'doc'
                ? 'Exports the formatted document layout as a crisp print-ready PDF.'
                : `Exports all ${project.pages.length} page(s) in sequence into a multi-page PDF document.`}
            </p>
          )}

          {format === 'svg' && (
            <p className="text-xs text-slate-600 leading-relaxed">
              Exports shapes, typography, and paths from the active page as scalable SVG vector artwork.
            </p>
          )}

          {format === 'video' && (
            <div className="space-y-2">
              <p className="text-xs text-slate-600 leading-relaxed">
                Renders animated scenes, transitions, and timeline audio tracks into a downloadable WebM video file.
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
