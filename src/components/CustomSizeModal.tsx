import React, { useState } from 'react';
import { Lock, Unlock, X } from 'lucide-react';
import { MembershipTier, ProjectType, UnitType } from '../types/studio';
import { hasTierAccess } from '../utils/membership';

interface CustomSizeModalProps {
  open: boolean;
  membershipTier?: MembershipTier;
  onRequireUpgrade?: (notice: string, suggestedTier: Exclude<MembershipTier, 'starter'>) => void;
  onClose: () => void;
  onCreate: (widthPx: number, heightPx: number, unit: UnitType, type: ProjectType, title: string) => void;
}

const UNIT_FACTORS: Record<UnitType, number> = {
  px: 1,
  in: 96,
  mm: 96 / 25.4,
  cm: 96 / 2.54,
};

export const CustomSizeModal: React.FC<CustomSizeModalProps> = ({
  open,
  membershipTier = 'pro',
  onRequireUpgrade,
  onClose,
  onCreate,
}) => {
  const [title, setTitle] = useState('Untitled Custom Design');
  const [unit, setUnit] = useState<UnitType>('px');
  const [widthVal, setWidthVal] = useState<number>(1080);
  const [heightVal, setHeightVal] = useState<number>(1080);
  const [locked, setLocked] = useState(false);
  const [ratio, setRatio] = useState(1);
  const [projectType, setProjectType] = useState<ProjectType>('design');

  if (!open) return null;

  const canIntermediate = hasTierAccess(membershipTier, 'intermediate');
  const canPro = hasTierAccess(membershipTier, 'pro');

  const handleUnitChange = (nextUnit: UnitType) => {
    const pxW = widthVal * UNIT_FACTORS[unit];
    const pxH = heightVal * UNIT_FACTORS[unit];
    setUnit(nextUnit);
    setWidthVal(Number((pxW / UNIT_FACTORS[nextUnit]).toFixed(nextUnit === 'px' ? 0 : 2)));
    setHeightVal(Number((pxH / UNIT_FACTORS[nextUnit]).toFixed(nextUnit === 'px' ? 0 : 2)));
  };

  const handleWidthChange = (val: number) => {
    const safe = Math.max(1, val);
    setWidthVal(safe);
    if (locked) {
      setHeightVal(Number((safe / ratio).toFixed(unit === 'px' ? 0 : 2)));
    }
  };

  const handleHeightChange = (val: number) => {
    const safe = Math.max(1, val);
    setHeightVal(safe);
    if (locked) {
      setWidthVal(Number((safe * ratio).toFixed(unit === 'px' ? 0 : 2)));
    }
  };

  const toggleLock = () => {
    if (!locked && heightVal > 0) {
      setRatio(widthVal / heightVal);
    }
    setLocked(!locked);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canIntermediate && onRequireUpgrade) {
      onClose();
      onRequireUpgrade(
        'Custom dimensions require Intermediate ($50/month) or Pro ($100/month).',
        'intermediate'
      );
      return;
    }
    if (projectType === 'video' && !canPro && onRequireUpgrade) {
      onClose();
      onRequireUpgrade('HD video timeline workspaces require Pro ($100/month).', 'pro');
      return;
    }
    const wPx = Math.max(100, Math.min(8000, Math.round(widthVal * UNIT_FACTORS[unit])));
    const hPx = Math.max(100, Math.min(8000, Math.round(heightVal * UNIT_FACTORS[unit])));
    onCreate(wPx, hPx, unit, projectType, title.trim() || 'Custom Design');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-2 sm:p-4">
      <div className="w-[95vw] max-w-lg max-h-[90vh] overflow-y-auto ds-scroll bg-white rounded-xl border border-slate-200 shadow-2xl">
        <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 sm:py-4 border-b border-slate-200 sticky top-0 bg-white z-10">
          <h2 className="text-base font-semibold text-slate-900">Custom Size</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 sm:p-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">Project Name</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">Workspace Mode</label>
            <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-lg">
              {(
                [
                  ['design', 'Graphic'],
                  ['presentation', 'Slides'],
                  ['video', 'Video'],
                ] as [ProjectType, string][]
              ).map(([t, label]) => {
                const videoLocked = t === 'video' && !canPro;
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => {
                      if (videoLocked && onRequireUpgrade) {
                        onClose();
                        onRequireUpgrade(
                          'HD video timeline workspaces require Pro ($100/month).',
                          'pro'
                        );
                        return;
                      }
                      setProjectType(t);
                      if (t === 'presentation' || t === 'video') {
                        setUnit('px');
                        if (t === 'presentation') {
                          setWidthVal(1920);
                          setHeightVal(1080);
                        }
                      }
                    }}
                    className={`py-1.5 text-xs font-medium rounded-md transition-colors flex items-center justify-center gap-1 ${
                      projectType === t
                        ? 'bg-white text-slate-900 shadow-xs'
                        : videoLocked
                          ? 'text-slate-400 hover:text-slate-700'
                          : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {videoLocked && <Lock className="w-3 h-3 text-amber-600 shrink-0" />}
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">Quick Presets</label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setUnit('px');
                  setWidthVal(1920);
                  setHeightVal(1080);
                }}
                className="px-2 py-2 sm:py-1.5 text-[11px] font-medium border border-slate-200 hover:border-indigo-500 rounded-lg text-slate-700"
              >
                16:9 · 1920×1080
              </button>
              <button
                type="button"
                onClick={() => {
                  setUnit('px');
                  setWidthVal(1080);
                  setHeightVal(1920);
                }}
                className="px-2 py-2 sm:py-1.5 text-[11px] font-medium border border-slate-200 hover:border-indigo-500 rounded-lg text-slate-700"
              >
                9:16 · 1080×1920
              </button>
              <button
                type="button"
                onClick={() => {
                  setUnit('px');
                  setWidthVal(1080);
                  setHeightVal(1080);
                }}
                className="px-2 py-2 sm:py-1.5 text-[11px] font-medium border border-slate-200 hover:border-indigo-500 rounded-lg text-slate-700"
              >
                1:1 · 1080×1080
              </button>
            </div>
          </div>

          <div className="grid grid-cols-[1fr_auto_1fr] sm:grid-cols-[1fr_auto_1fr_92px] items-end gap-2">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">Width</label>
              <input
                type="number"
                step="any"
                min="1"
                value={widthVal}
                onChange={(e) => handleWidthChange(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
            </div>

            <button
              type="button"
              onClick={toggleLock}
              title={locked ? 'Unlock aspect ratio' : 'Lock aspect ratio'}
              className={`h-[38px] px-2.5 rounded-lg border transition-colors ${
                locked
                  ? 'border-indigo-600 bg-indigo-50 text-indigo-600'
                  : 'border-slate-300 text-slate-500 hover:bg-slate-50'
              }`}
            >
              {locked ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
            </button>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">Height</label>
              <input
                type="number"
                step="any"
                min="1"
                value={heightVal}
                onChange={(e) => handleHeightChange(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
            </div>

            <div className="col-span-3 sm:col-span-1">
              <label className="block text-xs font-medium text-slate-600 mb-1.5">Unit</label>
              <select
                value={unit}
                onChange={(e) => handleUnitChange(e.target.value as UnitType)}
                className="w-full h-[38px] px-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600"
              >
                <option value="px">px</option>
                <option value="in">in</option>
                <option value="mm">mm</option>
                <option value="cm">cm</option>
              </select>
            </div>
          </div>

          <div className="text-xs text-slate-500 tabular-nums">
            Output resolution: {Math.round(widthVal * UNIT_FACTORS[unit])} ×{' '}
            {Math.round(heightVal * UNIT_FACTORS[unit])} px
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg"
            >
              Create Design
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
