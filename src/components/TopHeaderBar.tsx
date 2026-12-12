import React, { useState } from 'react';
import {
  Check,
  Download,
  FileDown,
  FilePlus,
  History,
  Home,
  Lock,
  Maximize2,
  Minus,
  MoreHorizontal,
  Play,
  Plus,
  Redo2,
  Ruler,
  Save,
  Undo2,
  X,
} from 'lucide-react';
import { MembershipTier, Project, ProjectVersion } from '../types/studio';
import { hasTierAccess } from '../utils/membership';

interface TopHeaderBarProps {
  project: Project;
  activePageIndex: number;
  canUndo: boolean;
  canRedo: boolean;
  zoom?: number;
  showRulers: boolean;
  showMargins: boolean;
  showBleed: boolean;
  snapToGrid: boolean;
  savedNotice: boolean;
  membershipTier: MembershipTier;
  onRequireUpgrade: (notice: string, suggestedTier: Exclude<MembershipTier, 'starter'>) => void;
  onGoHome: () => void;
  onRename: (title: string) => void;
  onUndo: () => void;
  onRedo: () => void;
  onZoomChange?: (nextZoom: number) => void;
  onFitCanvas?: () => void;
  onSaveNow: () => void;
  onSaveSnapshot: (label: string) => void;
  onRestoreVersion: (ver: ProjectVersion) => void;
  onCreateNewFromEditor: () => void;
  onResizeProject: (w: number, h: number) => void;
  onToggleRulers: () => void;
  onToggleMargins: () => void;
  onToggleBleed: () => void;
  onToggleSnap: () => void;
  onPresent: () => void;
  onOpenExport: () => void;
}

export const TopHeaderBar: React.FC<TopHeaderBarProps> = ({
  project,
  activePageIndex,
  canUndo,
  canRedo,
  zoom,
  showRulers,
  showMargins,
  showBleed,
  snapToGrid,
  savedNotice,
  membershipTier,
  onRequireUpgrade,
  onGoHome,
  onRename,
  onUndo,
  onRedo,
  onZoomChange,
  onFitCanvas,
  onSaveNow,
  onSaveSnapshot,
  onRestoreVersion,
  onCreateNewFromEditor,
  onResizeProject,
  onToggleRulers,
  onToggleMargins,
  onToggleBleed,
  onToggleSnap,
  onPresent,
  onOpenExport,
}) => {
  const canCustomDimensions = hasTierAccess(membershipTier, 'intermediate');
  const [fileMenuOpen, setFileMenuOpen] = useState(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const [resizeOpen, setResizeOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [resizeW, setResizeW] = useState(project.width);
  const [resizeH, setResizeH] = useState(project.height);
  const [snapshotLabel, setSnapshotLabel] = useState('');

  const totalVideoSec = project.pages.reduce((s, p) => s + (p.durationSec || 4), 0);
  const statusLabel =
    project.type === 'doc'
      ? 'Document'
      : project.type === 'whiteboard'
        ? 'Whiteboard'
        : project.type === 'video'
          ? `Scene ${activePageIndex + 1}/${project.pages.length} · ${totalVideoSec.toFixed(1)}s`
          : `Page ${activePageIndex + 1} / ${project.pages.length}`;

  return (
    <>
      <header className="h-14 bg-slate-900 text-white px-2 md:px-3 flex items-center justify-between gap-1.5 md:gap-4 shrink-0 border-b border-slate-800 select-none z-40">
        {/* Left Zone: Home, File (Desktop), Undo/Redo */}
        <div className="flex items-center gap-0.5 md:gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onGoHome}
            className="p-2 md:px-2.5 md:py-1.5 rounded-lg hover:bg-slate-800 text-slate-200 hover:text-white flex items-center gap-1.5 text-xs font-medium whitespace-nowrap"
            title="Back to Home Dashboard"
          >
            <Home className="w-4 h-4" />
            <span className="hidden md:inline">Home</span>
          </button>

          <div className="relative hidden md:block">
            <button
              type="button"
              onClick={() => setFileMenuOpen(!fileMenuOpen)}
              className="px-2.5 py-1.5 rounded-lg hover:bg-slate-800 text-slate-200 hover:text-white text-xs font-medium whitespace-nowrap"
            >
              File
            </button>

            {fileMenuOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setFileMenuOpen(false)} />
                <div className="absolute left-0 top-full mt-1.5 w-64 bg-white text-slate-900 border border-slate-200 rounded-xl shadow-2xl z-50 p-1.5 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setFileMenuOpen(false);
                      if (!canCustomDimensions) {
                        onRequireUpgrade(
                          'Creating custom-dimension designs requires Intermediate ($50/month) or Pro ($100/month).',
                          'intermediate'
                        );
                        return;
                      }
                      onCreateNewFromEditor();
                    }}
                    className="w-full px-3 py-2 rounded-lg hover:bg-slate-100 flex items-center justify-between gap-2 text-left"
                  >
                    <span className="flex items-center gap-2.5">
                      <FilePlus className="w-4 h-4 text-slate-500" />
                      <span>Create New Design</span>
                    </span>
                    {!canCustomDimensions && <Lock className="w-3.5 h-3.5 text-amber-600 shrink-0" />}
                  </button>

                  {project.type !== 'doc' && project.type !== 'whiteboard' && (
                    <button
                      type="button"
                      onClick={() => {
                        setFileMenuOpen(false);
                        if (!canCustomDimensions) {
                          onRequireUpgrade(
                            'Custom canvas dimensions & page resize require Intermediate ($50/month) or Pro ($100/month).',
                            'intermediate'
                          );
                          return;
                        }
                        setResizeW(project.width);
                        setResizeH(project.height);
                        setResizeOpen(true);
                      }}
                      className="w-full px-3 py-2 rounded-lg hover:bg-slate-100 flex items-center justify-between gap-2 text-left"
                    >
                      <span className="flex items-center gap-2.5">
                        <Maximize2 className="w-4 h-4 text-slate-500" />
                        <span>Resize / Page Setup</span>
                      </span>
                      {!canCustomDimensions && <Lock className="w-3.5 h-3.5 text-amber-600 shrink-0" />}
                    </button>
                  )}

                  <div className="my-1 border-t border-slate-100" />

                  <button
                    type="button"
                    onClick={onToggleRulers}
                    className="w-full px-3 py-2 rounded-lg hover:bg-slate-100 flex items-center justify-between text-left"
                  >
                    <span className="flex items-center gap-2.5">
                      <Ruler className="w-4 h-4 text-slate-500" />
                      Show Rulers & Guides
                    </span>
                    {showRulers && <Check className="w-3.5 h-3.5 text-indigo-600" />}
                  </button>

                  <button
                    type="button"
                    onClick={onToggleMargins}
                    className="w-full px-3 py-2 rounded-lg hover:bg-slate-100 flex items-center justify-between text-left"
                  >
                    <span>Show Margins</span>
                    {showMargins && <Check className="w-3.5 h-3.5 text-indigo-600" />}
                  </button>

                  <button
                    type="button"
                    onClick={onToggleBleed}
                    className="w-full px-3 py-2 rounded-lg hover:bg-slate-100 flex items-center justify-between text-left"
                  >
                    <span>Show Print Bleed</span>
                    {showBleed && <Check className="w-3.5 h-3.5 text-indigo-600" />}
                  </button>

                  <button
                    type="button"
                    onClick={onToggleSnap}
                    className="w-full px-3 py-2 rounded-lg hover:bg-slate-100 flex items-center justify-between text-left"
                  >
                    <span>Snap to Grid</span>
                    {snapToGrid && <Check className="w-3.5 h-3.5 text-indigo-600" />}
                  </button>

                  <div className="my-1 border-t border-slate-100" />

                  <button
                    type="button"
                    onClick={() => {
                      onSaveNow();
                      setFileMenuOpen(false);
                    }}
                    className="w-full px-3 py-2 rounded-lg hover:bg-slate-100 flex items-center gap-2.5 text-left"
                  >
                    <Save className="w-4 h-4 text-slate-500" />
                    <span>Save Project</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setFileMenuOpen(false);
                      setHistoryOpen(true);
                    }}
                    className="w-full px-3 py-2 rounded-lg hover:bg-slate-100 flex items-center gap-2.5 text-left"
                  >
                    <History className="w-4 h-4 text-slate-500" />
                    <span>Version History ({project.versions?.length || 0})</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setFileMenuOpen(false);
                      onOpenExport();
                    }}
                    className="w-full px-3 py-2 rounded-lg hover:bg-slate-100 flex items-center gap-2.5 text-left"
                  >
                    <FileDown className="w-4 h-4 text-slate-500" />
                    <span>Export / Download</span>
                  </button>
                </div>
              </>
            )}
          </div>

          <div className="hidden md:block h-5 w-px bg-slate-700 mx-1" />

          <button
            type="button"
            disabled={!canUndo}
            onClick={onUndo}
            title="Undo (Ctrl+Z)"
            className="p-2 md:p-1.5 rounded-lg hover:bg-slate-800 disabled:opacity-35 disabled:pointer-events-none text-slate-200"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={!canRedo}
            onClick={onRedo}
            title="Redo (Ctrl+Y)"
            className="p-2 md:p-1.5 rounded-lg hover:bg-slate-800 disabled:opacity-35 disabled:pointer-events-none text-slate-200"
          >
            <Redo2 className="w-4 h-4" />
          </button>
        </div>

        {/* Center Zone: Editable Title + Page/Duration Indicator */}
        <div className="flex items-center gap-2 md:gap-3 min-w-0 flex-1 justify-center">
          <input
            type="text"
            value={project.title}
            onChange={(e) => onRename(e.target.value)}
            aria-label="Project title"
            className="w-full bg-transparent hover:bg-slate-800 focus:bg-slate-800 px-1.5 md:px-2.5 py-1 rounded-md text-xs sm:text-sm font-medium text-white outline-none text-center max-w-[140px] sm:max-w-[200px] md:max-w-[260px] truncate"
          />

          <span className="text-xs text-slate-400 font-mono-tabular whitespace-nowrap hidden md:inline">
            {statusLabel}
          </span>

          {savedNotice && (
            <span className="text-[11px] text-emerald-400 whitespace-nowrap hidden sm:inline">
              Saved
            </span>
          )}
        </div>

        {/* Right Zone: Present, Export & Mobile More Menu */}
        <div className="flex items-center gap-1 md:gap-2 shrink-0">
          {project.type !== 'doc' && project.type !== 'whiteboard' && (
            <button
              type="button"
              onClick={onPresent}
              title="Present / Preview"
              className="p-2 md:px-3.5 md:py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-medium flex items-center gap-1.5 whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Present</span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenExport}
            title="Export / Download"
            className="px-2.5 py-2 md:px-3.5 md:py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] sm:text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export</span>
          </button>

          {/* Mobile "..." More Dropdown */}
          <div className="relative md:hidden">
            <button
              type="button"
              onClick={() => setMobileMoreOpen(!mobileMoreOpen)}
              title="More options"
              aria-label="More options"
              className="p-2 rounded-lg hover:bg-slate-800 text-slate-200 hover:text-white flex items-center justify-center"
            >
              <MoreHorizontal className="w-4 h-4" />
            </button>

            {mobileMoreOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setMobileMoreOpen(false)} />
                <div className="fixed right-2 top-14 w-64 max-h-[75vh] overflow-y-auto bg-white text-slate-900 border border-slate-200 rounded-xl shadow-2xl z-50 p-1.5 text-xs">
                  <div className="px-3 py-1.5 text-[11px] font-medium text-slate-500 border-b border-slate-100 mb-1 flex items-center justify-between">
                    <span>{statusLabel}</span>
                    {savedNotice && <span className="text-emerald-600">Saved</span>}
                  </div>

                  {project.type !== 'doc' &&
                    project.type !== 'whiteboard' &&
                    typeof zoom === 'number' &&
                    onZoomChange && (
                      <div className="px-3 py-2 flex items-center justify-between gap-2 border-b border-slate-100 mb-1">
                        <span className="font-medium text-slate-700">Zoom</span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              onZoomChange(Math.max(0.05, Number((zoom - 0.1).toFixed(2))))
                            }
                            className="p-1.5 rounded border border-slate-200 hover:bg-slate-100"
                            aria-label="Zoom out"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="font-mono-tabular w-10 text-center">
                            {Math.round(zoom * 100)}%
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              onZoomChange(Math.min(2, Number((zoom + 0.1).toFixed(2))))
                            }
                            className="p-1.5 rounded border border-slate-200 hover:bg-slate-100"
                            aria-label="Zoom in"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                          {onFitCanvas && (
                            <button
                              type="button"
                              onClick={() => {
                                onFitCanvas();
                                setMobileMoreOpen(false);
                              }}
                              className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 font-medium text-slate-700 ml-1"
                            >
                              Fit
                            </button>
                          )}
                        </div>
                      </div>
                    )}

                  <button
                    type="button"
                    onClick={() => {
                      setMobileMoreOpen(false);
                      if (!canCustomDimensions) {
                        onRequireUpgrade(
                          'Creating custom-dimension designs requires Intermediate ($50/month) or Pro ($100/month).',
                          'intermediate'
                        );
                        return;
                      }
                      onCreateNewFromEditor();
                    }}
                    className="w-full px-3 py-2.5 rounded-lg hover:bg-slate-100 flex items-center justify-between gap-2 text-left"
                  >
                    <span className="flex items-center gap-2.5">
                      <FilePlus className="w-4 h-4 text-slate-500" />
                      <span>Create New Design</span>
                    </span>
                    {!canCustomDimensions && <Lock className="w-3.5 h-3.5 text-amber-600 shrink-0" />}
                  </button>

                  {project.type !== 'doc' && project.type !== 'whiteboard' && (
                    <button
                      type="button"
                      onClick={() => {
                        setMobileMoreOpen(false);
                        if (!canCustomDimensions) {
                          onRequireUpgrade(
                            'Custom canvas dimensions & page resize require Intermediate ($50/month) or Pro ($100/month).',
                            'intermediate'
                          );
                          return;
                        }
                        setResizeW(project.width);
                        setResizeH(project.height);
                        setResizeOpen(true);
                      }}
                      className="w-full px-3 py-2.5 rounded-lg hover:bg-slate-100 flex items-center justify-between gap-2 text-left"
                    >
                      <span className="flex items-center gap-2.5">
                        <Maximize2 className="w-4 h-4 text-slate-500" />
                        <span>Resize / Page Setup</span>
                      </span>
                      {!canCustomDimensions && <Lock className="w-3.5 h-3.5 text-amber-600 shrink-0" />}
                    </button>
                  )}

                  <div className="my-1 border-t border-slate-100" />

                  <button
                    type="button"
                    onClick={onToggleRulers}
                    className="w-full px-3 py-2.5 rounded-lg hover:bg-slate-100 flex items-center justify-between text-left"
                  >
                    <span className="flex items-center gap-2.5">
                      <Ruler className="w-4 h-4 text-slate-500" />
                      Show Rulers & Guides
                    </span>
                    {showRulers && <Check className="w-3.5 h-3.5 text-indigo-600" />}
                  </button>

                  <button
                    type="button"
                    onClick={onToggleMargins}
                    className="w-full px-3 py-2.5 rounded-lg hover:bg-slate-100 flex items-center justify-between text-left"
                  >
                    <span>Show Margins</span>
                    {showMargins && <Check className="w-3.5 h-3.5 text-indigo-600" />}
                  </button>

                  <button
                    type="button"
                    onClick={onToggleBleed}
                    className="w-full px-3 py-2.5 rounded-lg hover:bg-slate-100 flex items-center justify-between text-left"
                  >
                    <span>Show Print Bleed</span>
                    {showBleed && <Check className="w-3.5 h-3.5 text-indigo-600" />}
                  </button>

                  <button
                    type="button"
                    onClick={onToggleSnap}
                    className="w-full px-3 py-2.5 rounded-lg hover:bg-slate-100 flex items-center justify-between text-left"
                  >
                    <span>Snap to Grid</span>
                    {snapToGrid && <Check className="w-3.5 h-3.5 text-indigo-600" />}
                  </button>

                  <div className="my-1 border-t border-slate-100" />

                  <button
                    type="button"
                    onClick={() => {
                      onSaveNow();
                      setMobileMoreOpen(false);
                    }}
                    className="w-full px-3 py-2.5 rounded-lg hover:bg-slate-100 flex items-center gap-2.5 text-left"
                  >
                    <Save className="w-4 h-4 text-slate-500" />
                    <span>Save Project</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setMobileMoreOpen(false);
                      setHistoryOpen(true);
                    }}
                    className="w-full px-3 py-2.5 rounded-lg hover:bg-slate-100 flex items-center gap-2.5 text-left"
                  >
                    <History className="w-4 h-4 text-slate-500" />
                    <span>Version History ({project.versions?.length || 0})</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setMobileMoreOpen(false);
                      onOpenExport();
                    }}
                    className="w-full px-3 py-2.5 rounded-lg hover:bg-slate-100 flex items-center gap-2.5 text-left"
                  >
                    <FileDown className="w-4 h-4 text-slate-500" />
                    <span>Export / Download</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Resize / Page Setup Modal */}
      {resizeOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-2 sm:p-4">
          <div className="w-[95vw] max-w-lg max-h-[90vh] overflow-y-auto ds-scroll bg-white rounded-xl border border-slate-200 shadow-2xl p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">Resize Canvas</h3>
              <button
                type="button"
                onClick={() => setResizeOpen(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-600 mb-1">Width (px)</label>
                <input
                  type="number"
                  min={100}
                  max={8000}
                  value={resizeW}
                  onChange={(e) => setResizeW(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">Height (px)</label>
                <input
                  type="number"
                  min={100}
                  max={8000}
                  value={resizeH}
                  onChange={(e) => setResizeH(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setResizeOpen(false)}
                className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onResizeProject(Math.max(100, resizeW), Math.max(100, resizeH));
                  setResizeOpen(false);
                }}
                className="px-4 py-1.5 text-xs font-medium bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"
              >
                Apply Size
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Version History Modal */}
      {historyOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-2 sm:p-4">
          <div className="w-[95vw] max-w-lg max-h-[90vh] overflow-y-auto ds-scroll bg-white rounded-xl border border-slate-200 shadow-2xl">
            <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-b border-slate-200 flex items-center justify-between sticky top-0 bg-white z-10">
              <h3 className="text-sm font-semibold text-slate-900">Version History</h3>
              <button
                type="button"
                onClick={() => setHistoryOpen(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 sm:p-5 space-y-4">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  onSaveSnapshot(snapshotLabel.trim() || `Snapshot ${(project.versions?.length || 0) + 1}`);
                  setSnapshotLabel('');
                }}
                className="flex flex-wrap sm:flex-nowrap gap-2"
              >
                <input
                  value={snapshotLabel}
                  onChange={(e) => setSnapshotLabel(e.target.value)}
                  placeholder="Snapshot label..."
                  className="flex-1 min-w-[160px] px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 text-xs font-medium bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 whitespace-nowrap"
                >
                  Save Snapshot
                </button>
              </form>

              <div className="max-h-64 overflow-y-auto ds-scroll space-y-2">
                {(project.versions || []).length === 0 ? (
                  <p className="text-xs text-slate-500 py-4 text-center">
                    No snapshots saved yet. Save a snapshot to restore earlier layouts anytime.
                  </p>
                ) : (
                  [...(project.versions || [])].reverse().map((v) => (
                    <div
                      key={v.id}
                      className="p-3 rounded-lg border border-slate-200 flex items-center justify-between gap-2"
                    >
                      <div>
                        <div className="text-xs font-semibold text-slate-900">{v.label}</div>
                        <div className="text-[11px] text-slate-500 tabular-nums">
                          {new Date(v.timestamp).toLocaleString()}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onRestoreVersion(v);
                          setHistoryOpen(false);
                        }}
                        className="px-2.5 py-1 text-xs font-medium text-indigo-600 hover:bg-indigo-50 rounded-md"
                      >
                        Restore
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
