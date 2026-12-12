import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  AppWindow,
  BarChart3,
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  Eye,
  EyeOff,
  Film,
  FolderOpen,
  Layers,
  LayoutTemplate,
  Lock,
  Palette,
  PenTool,
  Play,
  Plus,
  QrCode,
  Search,
  Shapes,
  Trash2,
  Type,
  Unlock,
  Upload,
  X,
} from 'lucide-react';
import {
  BrandKit,
  ChartDatum,
  ChartElement,
  DEFAULT_FILTERS,
  DesignElement,
  ImageElement,
  ImageFrameShape,
  LeftTabId,
  MembershipTier,
  PageData,
  Project,
  QrElement,
  ShapeElement,
  ShapeType,
  TableElement,
  TemplateDefinition,
  TextElement,
  UploadedAsset,
  VideoElement,
} from '../types/studio';
import { TEMPLATES, uid } from '../data/templates';
import { DrawToolState } from './CanvasEditor';
import { loadGoogleFont } from '../utils/googleFonts';
import { generateSampleVideoClip, getCachedSampleVideo } from '../utils/sampleVideo';
import { getRequiredTierForTemplate, hasTierAccess } from '../utils/membership';

interface LeftRailAndDrawerProps {
  project: Project;
  activePage: PageData;
  selectedElements: DesignElement[];
  allProjects: Project[];
  brandKits: BrandKit[];
  uploads: UploadedAsset[];
  drawState: DrawToolState;
  membershipTier: MembershipTier;
  onRequireUpgrade: (notice: string, suggestedTier: Exclude<MembershipTier, 'starter'>) => void;
  onChangeDrawState: (next: DrawToolState) => void;
  onAddElement: (el: DesignElement) => void;
  onAddElementsBatch: (els: DesignElement[]) => void;
  onUpdateElement: (id: string, updater: (el: DesignElement) => DesignElement, recordHistory?: boolean) => void;
  onReorderLayer: (fromIdx: number, toIdx: number) => void;
  onSelectIds: (ids: string[]) => void;
  onApplyTemplate: (tpl: TemplateDefinition) => void;
  onSwitchProject: (id: string) => void;
  onAddUpload: (asset: UploadedAsset) => void;
  onAddAudioTrackFromUpload: (asset: UploadedAsset) => void;
  onSetCanvasBg: (color: string) => void;
}

const RAIL_TABS: { id: LeftTabId; label: string; Icon: React.ElementType }[] = [
  { id: 'templates', label: 'Templates', Icon: LayoutTemplate },
  { id: 'elements', label: 'Elements', Icon: Shapes },
  { id: 'text', label: 'Text', Icon: Type },
  { id: 'brand', label: 'Brand Kit', Icon: Palette },
  { id: 'uploads', label: 'Uploads', Icon: Upload },
  { id: 'draw', label: 'Draw', Icon: PenTool },
  { id: 'charts', label: 'Charts', Icon: BarChart3 },
  { id: 'apps', label: 'Apps', Icon: AppWindow },
  { id: 'layers', label: 'Layers', Icon: Layers },
  { id: 'projects', label: 'Projects', Icon: FolderOpen },
];

const SVG_ICONS: { name: string; path: string }[] = [
  { name: 'Spark', path: 'M12 2L14.8 9.2L22 12L14.8 14.8L12 22L9.2 14.8L2 12L9.2 9.2L12 2Z' },
  { name: 'Heart', path: 'M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z' },
  { name: 'Bolt', path: 'M13 2L3 14h9l-1 8 10-12h-9l1-8z' },
  { name: 'Check', path: 'M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z' },
  { name: 'Compass', path: 'M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm3.6 6.4l-2 5.2-5.2 2 2-5.2z' },
  { name: 'Globe', path: 'M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm6.9 6h-3a15 15 0 0 0-1.4-3.6A8 8 0 0 1 18.9 8zM12 4.1a13 13 0 0 1 1.9 3.9h-3.8A13 13 0 0 1 12 4.1zM4.2 14a8 8 0 0 1 0-4h3.4a16 16 0 0 0 0 4zm.9 2h3a15 15 0 0 0 1.4 3.6A8 8 0 0 1 5.1 16zm3-8h-3a8 8 0 0 1 4.4-3.6A15 15 0 0 0 8.1 8zm3.9 11.9a13 13 0 0 1-1.9-3.9h3.8a13 13 0 0 1-1.9 3.9zm2.3-5.9H9.7a14 14 0 0 1 0-4h4.6a14 14 0 0 1 0 4zm.2 5.6A15 15 0 0 0 15.9 16h3a8 8 0 0 1-4.4 3.6zm1.9-5.6a16 16 0 0 0 0-4h3.4a8 8 0 0 1 0 4z' },
];

export const LeftRailAndDrawer: React.FC<LeftRailAndDrawerProps> = ({
  project,
  activePage,
  selectedElements,
  allProjects,
  brandKits,
  uploads,
  drawState,
  membershipTier,
  onRequireUpgrade,
  onChangeDrawState,
  onAddElement,
  onAddElementsBatch,
  onUpdateElement,
  onReorderLayer,
  onSelectIds,
  onApplyTemplate,
  onSwitchProject,
  onAddUpload,
  onAddAudioTrackFromUpload,
  onSetCanvasBg,
}) => {
  const canIntermediate = hasTierAccess(membershipTier, 'intermediate');
  const canPro = hasTierAccess(membershipTier, 'pro');
  const [activeTab, setActiveTab] = useState<LeftTabId | null>(() =>
    typeof window !== 'undefined' && window.innerWidth >= 768 ? 'elements' : null
  );
  const [search, setSearch] = useState('');
  const [preparingSampleVideo, setPreparingSampleVideo] = useState(false);
  const [selectedBrandId, setSelectedBrandId] = useState<string>(brandKits[0]?.id || '');
  const uploadInputRef = useRef<HTMLInputElement | null>(null);

  // Chart Builder state
  const selectedChart =
    selectedElements.length === 1 && selectedElements[0].type === 'chart'
      ? (selectedElements[0] as ChartElement)
      : null;

  const [chartType, setChartType] = useState<ChartElement['chartType']>('bar');
  const [chartTitle, setChartTitle] = useState('Quarterly Revenue');
  const [chartRows, setChartRows] = useState<ChartDatum[]>([
    { label: 'Q1', value: 45, color: '#94A3B8' },
    { label: 'Q2', value: 72, color: '#60A5FA' },
    { label: 'Q3', value: 94, color: '#2563EB' },
    { label: 'Q4', value: 118, color: '#1E3A8A' },
  ]);

  // QR Code Generator state
  const [qrText, setQrText] = useState('https://designstudio.example');
  const [qrFg, setQrFg] = useState('#0F172A');
  const [qrBg, setQrBg] = useState('#FFFFFF');
  const [qrPreviewUrl, setQrPreviewUrl] = useState('');

  // Layers rename state
  const [renamingLayerId, setRenamingLayerId] = useState<string | null>(null);
  const [dragLayerIdx, setDragLayerIdx] = useState<number | null>(null);

  useEffect(() => {
    QRCode.toDataURL(qrText || 'https://designstudio.example', {
      width: 400,
      margin: 2,
      color: { dark: qrFg, light: qrBg },
    })
      .then((url) => setQrPreviewUrl(url))
      .catch(() => {});
  }, [qrText, qrFg, qrBg]);

  useEffect(() => {
    if (selectedChart) {
      setChartType(selectedChart.chartType);
      setChartTitle(selectedChart.title);
      setChartRows(selectedChart.data);
    }
  }, [selectedChart]);

  const handleTabClick = (id: LeftTabId) => {
    if (activeTab === id) {
      setActiveTab(null);
      if (id === 'draw') onChangeDrawState({ ...drawState, active: false });
    } else {
      setActiveTab(id);
      onChangeDrawState({ ...drawState, active: id === 'draw' });
    }
  };

  const cx = Math.round(project.width / 2);
  const cy = Math.round(project.height / 2);
  const baseUnit = Math.min(project.width, project.height);

  const addShape = (shapeType: ShapeType, label: string, iconPath?: string) => {
    const isLine =
      shapeType === 'line' || shapeType === 'arrow-line' || shapeType === 'elbow-connector';
    const w = isLine ? Math.round(baseUnit * 0.4) : Math.round(baseUnit * 0.28);
    const h = isLine ? 40 : Math.round(baseUnit * 0.28);
    const el: ShapeElement = {
      id: uid('shape'),
      name: label,
      type: 'shape',
      shapeType,
      x: Math.round(cx - w / 2),
      y: Math.round(cy - h / 2),
      width: w,
      height: h,
      rotation: 0,
      opacity: 1,
      locked: false,
      visible: true,
      fillType: 'solid',
      fill: isLine ? 'transparent' : '#2563EB',
      gradientColor2: '#60A5FA',
      gradientAngle: 135,
      stroke: isLine ? '#0F172A' : 'transparent',
      strokeWidth: isLine ? 5 : 0,
      strokeStyle: 'solid',
      cornerRadius: shapeType === 'rect' ? 16 : 0,
      startArrow: false,
      endArrow: shapeType === 'arrow-line' || shapeType === 'elbow-connector',
      iconPath,
    };
    onAddElement(el);
  };

  const addImageFrame = (frameShape: ImageFrameShape, label: string) => {
    const sample = uploads.find((u) => u.type === 'image')?.src || '';
    const w = Math.round(baseUnit * 0.42);
    const h = frameShape === 'phone' ? Math.round(w * 1.8) : Math.round(baseUnit * 0.42);
    const img: ImageElement = {
      id: uid('frame'),
      name: `${label} Frame`,
      type: 'image',
      x: Math.round(cx - w / 2),
      y: Math.round(cy - h / 2),
      width: w,
      height: h,
      rotation: 0,
      opacity: 1,
      locked: false,
      visible: true,
      src: sample,
      flipX: false,
      flipY: false,
      borderRadius: 0,
      stroke: '#0F172A',
      strokeWidth: 0,
      frameShape,
      crop: { x: 0, y: 0, w: 100, h: 100 },
      filters: { ...DEFAULT_FILTERS },
    };
    onAddElement(img);
  };

  const addCollageGrid = (count: 2 | 3 | 4) => {
    const imgs = uploads.filter((u) => u.type === 'image');
    const pad = Math.round(project.width * 0.06);
    const gap = 20;
    const totalW = project.width - pad * 2;
    const totalH = project.height - pad * 2;
    const batch: ImageElement[] = [];

    if (count === 2) {
      const w = (totalW - gap) / 2;
      for (let i = 0; i < 2; i++) {
        batch.push({
          id: uid('grid'),
          name: `Grid Photo ${i + 1}`,
          type: 'image',
          x: Math.round(pad + i * (w + gap)),
          y: pad,
          width: Math.round(w),
          height: totalH,
          rotation: 0,
          opacity: 1,
          locked: false,
          visible: true,
          src: imgs[i % imgs.length]?.src || '',
          flipX: false,
          flipY: false,
          borderRadius: 12,
          stroke: 'transparent',
          strokeWidth: 0,
          frameShape: 'none',
          crop: { x: 0, y: 0, w: 100, h: 100 },
          filters: { ...DEFAULT_FILTERS },
        });
      }
    } else if (count === 3) {
      const w = (totalW - gap * 2) / 3;
      for (let i = 0; i < 3; i++) {
        batch.push({
          id: uid('grid'),
          name: `Grid Photo ${i + 1}`,
          type: 'image',
          x: Math.round(pad + i * (w + gap)),
          y: pad,
          width: Math.round(w),
          height: totalH,
          rotation: 0,
          opacity: 1,
          locked: false,
          visible: true,
          src: imgs[i % imgs.length]?.src || '',
          flipX: false,
          flipY: false,
          borderRadius: 12,
          stroke: 'transparent',
          strokeWidth: 0,
          frameShape: 'none',
          crop: { x: 0, y: 0, w: 100, h: 100 },
          filters: { ...DEFAULT_FILTERS },
        });
      }
    } else {
      const w = (totalW - gap) / 2;
      const h = (totalH - gap) / 2;
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 2; c++) {
          const i = r * 2 + c;
          batch.push({
            id: uid('grid'),
            name: `Grid Photo ${i + 1}`,
            type: 'image',
            x: Math.round(pad + c * (w + gap)),
            y: Math.round(pad + r * (h + gap)),
            width: Math.round(w),
            height: Math.round(h),
            rotation: 0,
            opacity: 1,
            locked: false,
            visible: true,
            src: imgs[i % imgs.length]?.src || '',
            flipX: false,
            flipY: false,
            borderRadius: 12,
            stroke: 'transparent',
            strokeWidth: 0,
            frameShape: 'none',
            crop: { x: 0, y: 0, w: 100, h: 100 },
            filters: { ...DEFAULT_FILTERS },
          });
        }
      }
    }
    onAddElementsBatch(batch);
  };

  const addTextBox = (
    text: string,
    fontSize: number,
    fontFamily: string,
    bold: boolean,
    color = '#0F172A'
  ) => {
    loadGoogleFont(fontFamily);
    const w = Math.round(project.width * 0.6);
    const h = Math.round(fontSize * 2.1);
    const el: TextElement = {
      id: uid('txt'),
      name: text.slice(0, 20),
      type: 'text',
      x: Math.round(cx - w / 2),
      y: Math.round(cy - h / 2),
      width: w,
      height: h,
      rotation: 0,
      opacity: 1,
      locked: false,
      visible: true,
      text,
      fontFamily,
      fontSize,
      fill: color,
      highlightColor: 'transparent',
      bold,
      italic: false,
      underline: false,
      strikethrough: false,
      uppercase: false,
      align: 'center',
      listType: 'none',
      lineHeight: 1.2,
      letterSpacing: 0,
      effect: 'none',
      effectColor: '#2563EB',
      curveRadius: 0,
    };
    onAddElement(el);
  };

  const handleFileUpload = (files: FileList | null) => {
    if (!files) return;
    Array.from(files).forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        const src = String(reader.result);
        const type: UploadedAsset['type'] = file.type.startsWith('video/')
          ? 'video'
          : file.type.startsWith('audio/')
            ? 'audio'
            : 'image';

        if (type === 'video') {
          const v = document.createElement('video');
          v.src = src;
          v.onloadedmetadata = () => {
            onAddUpload({
              id: uid('up'),
              name: file.name,
              type: 'video',
              src,
              duration: v.duration || 8,
              createdAt: Date.now(),
            });
          };
        } else {
          onAddUpload({
            id: uid('up'),
            name: file.name,
            type,
            src,
            createdAt: Date.now(),
          });
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const addMediaToCanvas = (asset: UploadedAsset) => {
    if (asset.type === 'audio') {
      onAddAudioTrackFromUpload(asset);
      return;
    }
    const w = Math.round(baseUnit * (asset.type === 'video' ? 0.78 : 0.5));
    const h = asset.type === 'video' ? Math.round((w * 9) / 16) : Math.round(w * 0.72);
    if (asset.type === 'video') {
      const vel: VideoElement = {
        id: uid('vid'),
        name: asset.name,
        type: 'video',
        x: Math.round(cx - w / 2),
        y: Math.round(cy - h / 2),
        width: w,
        height: h,
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: true,
        src: asset.src,
        duration: asset.duration || 8,
        trimStart: 0,
        trimEnd: asset.duration || 8,
        playbackRate: 1,
        muted: false,
        volume: 1,
        flipX: false,
        flipY: false,
        borderRadius: 12,
        filters: { ...DEFAULT_FILTERS },
      };
      onAddElement(vel);
      return;
    }

    const iel: ImageElement = {
      id: uid('img'),
      name: asset.name,
      type: 'image',
      x: Math.round(cx - w / 2),
      y: Math.round(cy - h / 2),
      width: w,
      height: h,
      rotation: 0,
      opacity: 1,
      locked: false,
      visible: true,
      src: asset.src,
      flipX: false,
      flipY: false,
      borderRadius: 12,
      stroke: 'transparent',
      strokeWidth: 0,
      frameShape: 'none',
      crop: { x: 0, y: 0, w: 100, h: 100 },
      filters: { ...DEFAULT_FILTERS },
    };
    onAddElement(iel);
  };

  const commitChartData = (nextRows: ChartDatum[], nextType = chartType, nextTitle = chartTitle) => {
    setChartRows(nextRows);
    setChartType(nextType);
    setChartTitle(nextTitle);
    if (selectedChart) {
      onUpdateElement(selectedChart.id, (el) =>
        el.type === 'chart'
          ? { ...el, data: nextRows, chartType: nextType, title: nextTitle }
          : el
      );
    }
  };

  const insertChart = () => {
    const w = Math.round(baseUnit * 0.62);
    const h = Math.round(w * 0.65);
    const el: ChartElement = {
      id: uid('chart'),
      name: chartTitle || 'Data Chart',
      type: 'chart',
      x: Math.round(cx - w / 2),
      y: Math.round(cy - h / 2),
      width: w,
      height: h,
      rotation: 0,
      opacity: 1,
      locked: false,
      visible: true,
      chartType,
      title: chartTitle,
      data: chartRows,
      showLegend: true,
      showValues: true,
      fontFamily: 'Plus Jakarta Sans',
      backgroundColor: '#FFFFFF',
    };
    onAddElement(el);
  };

  const insertTable = () => {
    const w = Math.round(baseUnit * 0.6);
    const h = Math.round(w * 0.45);
    const el: TableElement = {
      id: uid('table'),
      name: 'Data Table',
      type: 'table',
      x: Math.round(cx - w / 2),
      y: Math.round(cy - h / 2),
      width: w,
      height: h,
      rotation: 0,
      opacity: 1,
      locked: false,
      visible: true,
      rows: [
        ['Item', 'Status', 'Value'],
        ['Concept A', 'Approved', '$2,400'],
        ['Concept B', 'In Review', '$1,850'],
      ],
      cellColors: {},
      headerBg: '#0F172A',
      headerColor: '#FFFFFF',
      borderColor: '#CBD5E1',
      fontSize: Math.max(16, Math.round(baseUnit * 0.02)),
      fontFamily: 'Plus Jakarta Sans',
    };
    onAddElement(el);
  };

  const insertQrCode = () => {
    if (!qrPreviewUrl) return;
    const size = Math.round(baseUnit * 0.3);
    const el: QrElement = {
      id: uid('qr'),
      name: 'QR Code',
      type: 'qr',
      x: Math.round(cx - size / 2),
      y: Math.round(cy - size / 2),
      width: size,
      height: size,
      rotation: 0,
      opacity: 1,
      locked: false,
      visible: true,
      value: qrText,
      fgColor: qrFg,
      bgColor: qrBg,
      dataUrl: qrPreviewUrl,
    };
    onAddElement(el);
  };

  const availableBrandKits = canPro ? brandKits : brandKits.slice(0, 1);
  const activeBrand =
    availableBrandKits.find((b) => b.id === selectedBrandId) || availableBrandKits[0];
  const reversedLayers = [...activePage.elements].map((el, idx) => ({ el, idx })).reverse();

  return (
    <div className="shrink-0 select-none z-40 md:flex md:h-full">
      {/* Navigation Rail: Fixed Bottom Tab Bar on Mobile, Narrow Vertical Rail on Desktop */}
      <nav className="fixed bottom-0 inset-x-0 h-[58px] z-40 bg-slate-900 text-slate-400 border-t border-slate-800 flex flex-row items-center gap-1 overflow-x-auto ds-scroll px-2 md:static md:inset-auto md:h-full md:w-[72px] md:flex-col md:overflow-x-hidden md:overflow-y-auto md:py-2 md:px-0 md:border-t-0 md:border-r">
        {RAIL_TABS.map(({ id, label, Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => handleTabClick(id)}
              className={`shrink-0 min-w-[60px] h-[44px] md:min-w-0 md:w-14 md:h-auto md:py-2 rounded-lg flex flex-col items-center justify-center gap-1 transition-colors ${
                active
                  ? 'bg-slate-800 text-white'
                  : 'hover:text-slate-200 hover:bg-slate-800/50'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="text-[10px] font-medium leading-none whitespace-nowrap">{label}</span>
            </button>
          );
        })}
      </nav>

      {/* Mobile Backdrop behind Bottom Sheet */}
      {activeTab && (
        <div
          className="fixed inset-0 bottom-[58px] bg-slate-950/25 z-30 md:hidden"
          onClick={() => {
            setActiveTab(null);
            if (activeTab === 'draw') onChangeDrawState({ ...drawState, active: false });
          }}
        />
      )}

      {/* Expandable Drawer: Slide-up Bottom Sheet on Mobile, Side Drawer on Desktop */}
      {activeTab && (
        <aside className="fixed inset-x-0 bottom-[58px] max-h-[45vh] z-40 bg-white border-t border-slate-200 rounded-t-2xl shadow-2xl flex flex-col overflow-hidden transition-transform duration-200 md:static md:inset-auto md:w-[296px] md:max-h-none md:h-full md:rounded-none md:shadow-none md:border-t-0 md:border-r">
          <div className="h-11 px-4 border-b border-slate-200 flex items-center justify-between shrink-0">
            <span className="text-xs font-semibold text-slate-900 uppercase tracking-wider">
              {RAIL_TABS.find((t) => t.id === activeTab)?.label}
            </span>
            <button
              type="button"
              onClick={() => {
                setActiveTab(null);
                if (activeTab === 'draw') onChangeDrawState({ ...drawState, active: false });
              }}
              className="p-1.5 min-h-[32px] min-w-[32px] text-slate-400 hover:text-slate-700 rounded flex items-center justify-center"
              title="Close drawer"
            >
              <X className="w-4 h-4 md:hidden" />
              <ChevronLeft className="w-4 h-4 hidden md:block" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto ds-scroll p-4 space-y-5">
            {/* TEMPLATES TAB */}
            {activeTab === 'templates' && (
              <>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search templates..."
                    className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-slate-50"
                  />
                </div>
                <div className="space-y-3">
                  {TEMPLATES.filter((t) =>
                    t.title.toLowerCase().includes(search.toLowerCase()) ||
                    t.category.toLowerCase().includes(search.toLowerCase())
                  ).map((tpl) => {
                    const reqTier = getRequiredTierForTemplate(tpl);
                    const locked = !hasTierAccess(membershipTier, reqTier);
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => {
                          if (locked) {
                            onRequireUpgrade(
                              reqTier === 'pro'
                                ? `"${tpl.title}" uses HD video timeline tools and requires Pro ($100/month).`
                                : `"${tpl.title}" is part of the full template gallery unlocked in Intermediate ($50/month).`,
                              reqTier === 'pro' ? 'pro' : 'intermediate'
                            );
                            return;
                          }
                          onApplyTemplate(tpl);
                        }}
                        className="w-full text-left rounded-xl border border-slate-200 hover:border-indigo-500 overflow-hidden transition-colors"
                      >
                        <div
                          className="h-24 p-3 flex items-end justify-between relative"
                          style={{ backgroundColor: tpl.pages[0]?.background || '#0F172A' }}
                        >
                          <span className="text-xs font-semibold text-white bg-black/40 px-2 py-0.5 rounded">
                            {tpl.category}
                          </span>
                          {locked && (
                            <span className="text-[10px] font-semibold text-amber-100 bg-slate-950/80 border border-amber-400/50 px-2 py-0.5 rounded flex items-center gap-1">
                              <Lock className="w-3 h-3 text-amber-400" />
                              {reqTier === 'pro' ? 'Pro' : 'Intermediate'}
                            </span>
                          )}
                        </div>
                        <div className="p-2.5">
                          <div className="text-xs font-semibold text-slate-900">{tpl.title}</div>
                          <div className="text-[11px] text-slate-500 tabular-nums">
                            {tpl.width} × {tpl.height} px
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            {/* ELEMENTS TAB */}
            {activeTab === 'elements' && (
              <>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Filter shapes, frames, icons..."
                    className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-slate-50"
                  />
                </div>

                <div>
                  <div className="text-xs font-semibold text-slate-700 mb-2">Shapes & Lines</div>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        ['rect', 'Rectangle'],
                        ['circle', 'Circle'],
                        ['triangle', 'Triangle'],
                        ['diamond', 'Diamond'],
                        ['star', 'Star'],
                        ['hexagon', 'Hexagon'],
                        ['pill', 'Pill'],
                        ['arrow-right', 'Block Arrow'],
                        ['bubble', 'Callout'],
                        ['line', 'Line'],
                        ['arrow-line', 'Arrow Line'],
                        ['elbow-connector', 'Connector'],
                      ] as [ShapeType, string][]
                    )
                      .filter(([, lbl]) => lbl.toLowerCase().includes(search.toLowerCase()))
                      .map(([st, lbl]) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => addShape(st, lbl)}
                          className="p-2 rounded-lg border border-slate-200 hover:border-indigo-500 hover:bg-indigo-50/40 text-[11px] font-medium text-slate-700 text-center"
                        >
                          {lbl}
                        </button>
                      ))}
                  </div>
                </div>

                <div>
                  <div className="text-xs font-semibold text-slate-700 mb-2">
                    Image Frames (Drop Photo Inside)
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        ['circle', 'Circle'],
                        ['star', 'Star'],
                        ['hexagon', 'Hexagon'],
                        ['brush', 'Brush'],
                        ['laptop', 'Laptop'],
                        ['phone', 'Phone'],
                      ] as [ImageFrameShape, string][]
                    ).map(([fs, lbl]) => {
                      const isDeviceFrame = fs === 'laptop' || fs === 'phone';
                      const locked = isDeviceFrame && !canPro;
                      return (
                        <button
                          key={fs}
                          type="button"
                          onClick={() => {
                            if (locked) {
                              onRequireUpgrade(
                                'Device mockup frames (Laptop, Phone, Tablet, Poster) require Pro ($100/month).',
                                'pro'
                              );
                              return;
                            }
                            addImageFrame(fs, lbl);
                          }}
                          className={`p-2 rounded-lg border text-[11px] font-medium flex items-center justify-center gap-1 ${
                            locked
                              ? 'border-slate-200 bg-slate-50 text-slate-400 hover:border-indigo-300'
                              : 'border-slate-200 hover:border-indigo-500 bg-sky-50/40 text-slate-700'
                          }`}
                        >
                          {locked && <Lock className="w-3 h-3 text-amber-600 shrink-0" />}
                          <span>{lbl}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="text-xs font-semibold text-slate-700 mb-2">Photo Grids</div>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => addCollageGrid(2)}
                      className="p-2 rounded-lg border border-slate-200 hover:border-indigo-500 text-[11px] font-medium"
                    >
                      2-Column
                    </button>
                    <button
                      type="button"
                      onClick={() => addCollageGrid(3)}
                      className="p-2 rounded-lg border border-slate-200 hover:border-indigo-500 text-[11px] font-medium"
                    >
                      3-Column
                    </button>
                    <button
                      type="button"
                      onClick={() => addCollageGrid(4)}
                      className="p-2 rounded-lg border border-slate-200 hover:border-indigo-500 text-[11px] font-medium"
                    >
                      2×2 Grid
                    </button>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold text-slate-700">
                      Vector Packs &amp; SVG Badges
                    </span>
                    {!canIntermediate && (
                      <span className="text-[10px] font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 px-1.5 py-0.5 rounded">
                        Intermediate
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (!canIntermediate) {
                          onRequireUpgrade(
                            'Vector packs & SVG badges require Intermediate ($50/month) or Pro ($100/month).',
                            'intermediate'
                          );
                          return;
                        }
                        addShape('badge-burst', 'Seal Burst');
                      }}
                      className={`p-2 rounded-lg border text-[11px] font-medium flex items-center justify-center gap-1 ${
                        !canIntermediate
                          ? 'border-slate-200 bg-slate-50 text-slate-400'
                          : 'border-slate-200 hover:border-indigo-500'
                      }`}
                    >
                      {!canIntermediate && <Lock className="w-2.5 h-2.5 text-amber-600 shrink-0" />}
                      <span>Burst</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!canIntermediate) {
                          onRequireUpgrade(
                            'Vector packs & SVG badges require Intermediate ($50/month) or Pro ($100/month).',
                            'intermediate'
                          );
                          return;
                        }
                        addShape('badge-ribbon', 'Ribbon');
                      }}
                      className={`p-2 rounded-lg border text-[11px] font-medium flex items-center justify-center gap-1 ${
                        !canIntermediate
                          ? 'border-slate-200 bg-slate-50 text-slate-400'
                          : 'border-slate-200 hover:border-indigo-500'
                      }`}
                    >
                      {!canIntermediate && <Lock className="w-2.5 h-2.5 text-amber-600 shrink-0" />}
                      <span>Ribbon</span>
                    </button>
                    {SVG_ICONS.map((ic) => (
                      <button
                        key={ic.name}
                        type="button"
                        onClick={() => {
                          if (!canIntermediate) {
                            onRequireUpgrade(
                              'Vector icon packs require Intermediate ($50/month) or Pro ($100/month).',
                              'intermediate'
                            );
                            return;
                          }
                          addShape('rect', ic.name, ic.path);
                        }}
                        title={ic.name}
                        className={`p-2 rounded-lg border flex items-center justify-center relative ${
                          !canIntermediate
                            ? 'border-slate-200 bg-slate-50 opacity-65'
                            : 'border-slate-200 hover:border-indigo-500'
                        }`}
                      >
                        <svg viewBox="0 0 24 24" className="w-5 h-5 fill-slate-700">
                          <path d={ic.path} />
                        </svg>
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            {/* TEXT TAB */}
            {activeTab === 'text' && (
              <div className="space-y-4">
                <button
                  type="button"
                  onClick={() => addTextBox('Add a heading', Math.round(baseUnit * 0.08), 'Outfit', true)}
                  className="w-full p-3.5 text-left rounded-xl border border-slate-200 hover:border-indigo-500 bg-slate-50 hover:bg-white transition-colors"
                >
                  <div className="text-xl font-display font-bold text-slate-900">Add a heading</div>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    addTextBox('Add a subheading', Math.round(baseUnit * 0.048), 'Plus Jakarta Sans', true)
                  }
                  className="w-full p-3 text-left rounded-xl border border-slate-200 hover:border-indigo-500 bg-slate-50 hover:bg-white transition-colors"
                >
                  <div className="text-base font-semibold text-slate-800">Add a subheading</div>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    addTextBox(
                      'Add body copy to describe your layout, product details, or story.',
                      Math.round(baseUnit * 0.03),
                      'DM Sans',
                      false,
                      '#334155'
                    )
                  }
                  className="w-full p-3 text-left rounded-xl border border-slate-200 hover:border-indigo-500 bg-slate-50 hover:bg-white transition-colors"
                >
                  <div className="text-xs text-slate-600">Add a little bit of body text</div>
                </button>

                <div className="pt-2 border-t border-slate-100 space-y-2">
                  <div className="text-xs font-semibold text-slate-700">Curated Font Pairings</div>
                  {[
                    { title: 'Editorial Monograph', font: 'Playfair Display', size: Math.round(baseUnit * 0.075) },
                    { title: 'STUDIO LAUNCH', font: 'Oswald', size: Math.round(baseUnit * 0.085) },
                    { title: 'SYSTEM SPEC 01', font: 'JetBrains Mono', size: Math.round(baseUnit * 0.05) },
                  ].map((pair) => (
                    <button
                      key={pair.title}
                      type="button"
                      onClick={() => addTextBox(pair.title, pair.size, pair.font, true)}
                      className="w-full p-3 rounded-lg border border-slate-200 hover:border-indigo-500 text-left"
                      style={{ fontFamily: pair.font }}
                    >
                      <div className="text-sm font-bold text-slate-900">{pair.title}</div>
                      <div className="text-[11px] font-sans text-slate-500 mt-0.5">{pair.font}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* BRAND KIT TAB */}
            {activeTab === 'brand' && activeBrand && (
              <div className="space-y-5">
                {availableBrandKits.length > 1 && (
                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">
                      Active Brand Kit
                    </label>
                    <select
                      value={activeBrand.id}
                      onChange={(e) => setSelectedBrandId(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white font-medium text-slate-900"
                    >
                      {availableBrandKits.map((bk) => (
                        <option key={bk.id} value={bk.id}>
                          {bk.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {!canIntermediate && (
                  <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-900 space-y-2">
                    <div>
                      Applying saved brand palettes &amp; typography requires Intermediate ($50/month).
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onRequireUpgrade(
                          'Brand palettes & typography kits require Intermediate ($50/month) or Pro ($100/month).',
                          'intermediate'
                        )
                      }
                      className="px-2.5 py-1 bg-indigo-600 text-white font-semibold rounded-md"
                    >
                      Upgrade ($50/mo)
                    </button>
                  </div>
                )}

                <div>
                  <div className="text-xs font-semibold text-slate-900 mb-2">
                    {activeBrand.name} · Colors
                  </div>
                  <p className="text-[11px] text-slate-500 mb-2">
                    Click a swatch to style the selected object, or background if nothing is selected.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {activeBrand.colors.map((hex, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => {
                          if (!canIntermediate) {
                            onRequireUpgrade(
                              'Brand palettes require Intermediate ($50/month) or Pro ($100/month).',
                              'intermediate'
                            );
                            return;
                          }
                          if (selectedElements.length > 0) {
                            selectedElements.forEach((el) => {
                              onUpdateElement(el.id, (item) => {
                                if (item.type === 'text' || item.type === 'shape') {
                                  return { ...item, fill: hex };
                                }
                                return item;
                              });
                            });
                          } else {
                            onSetCanvasBg(hex);
                          }
                        }}
                        title={hex}
                        className="w-9 h-9 rounded-lg border border-slate-300 shadow-xs"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                </div>

                <div className="space-y-2 pt-3 border-t border-slate-100">
                  <div className="text-xs font-semibold text-slate-900">Brand Typography</div>
                  {(['heading', 'subheading', 'body'] as const).map((role) => (
                    <button
                      key={role}
                      type="button"
                      onClick={() => {
                        if (!canIntermediate) {
                          onRequireUpgrade(
                            'Brand typography kits require Intermediate ($50/month) or Pro ($100/month).',
                            'intermediate'
                          );
                          return;
                        }
                        addTextBox(
                          `Brand ${role}`,
                          role === 'heading' ? 72 : role === 'subheading' ? 42 : 28,
                          activeBrand.fonts[role],
                          role !== 'body'
                        );
                      }}
                      className="w-full p-2.5 rounded-lg border border-slate-200 hover:border-indigo-500 text-left"
                    >
                      <div className="text-[11px] uppercase text-slate-400">{role}</div>
                      <div
                        className="text-sm font-semibold text-slate-900"
                        style={{ fontFamily: activeBrand.fonts[role] }}
                      >
                        {activeBrand.fonts[role]}
                      </div>
                    </button>
                  ))}
                </div>

                {activeBrand.logos.length > 0 && (
                  <div className="space-y-2 pt-3 border-t border-slate-100">
                    <div className="text-xs font-semibold text-slate-900">Brand Logos</div>
                    <div className="grid grid-cols-2 gap-2">
                      {activeBrand.logos.map((logo, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => {
                            if (!canIntermediate) {
                              onRequireUpgrade(
                                'Brand kit logos require Intermediate ($50/month) or Pro ($100/month).',
                                'intermediate'
                              );
                              return;
                            }
                            addMediaToCanvas({
                              id: uid('logo'),
                              name: `Brand Logo ${i + 1}`,
                              type: 'image',
                              src: logo,
                              createdAt: Date.now(),
                            });
                          }}
                          className="h-20 rounded-lg border border-slate-200 p-2 bg-checkerboard hover:border-indigo-500"
                        >
                          <img src={logo} alt="Logo" className="w-full h-full object-contain" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* UPLOADS TAB */}
            {activeTab === 'uploads' && (
              <div className="space-y-4">
                <input
                  ref={uploadInputRef}
                  type="file"
                  multiple
                  accept="image/*,video/*,audio/*"
                  onChange={(e) => handleFileUpload(e.target.files)}
                  className="hidden"
                />
                <div
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    handleFileUpload(e.dataTransfer.files);
                  }}
                  onClick={() => uploadInputRef.current?.click()}
                  className="border-2 border-dashed border-slate-300 hover:border-indigo-500 rounded-xl p-5 text-center cursor-pointer transition-colors bg-slate-50"
                >
                  <Upload className="w-5 h-5 text-indigo-600 mx-auto mb-1.5" />
                  <div className="text-xs font-semibold text-slate-800">Upload Media Files</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    PNG, JPG, SVG, MP4, WebM, MP3, WAV
                  </div>
                </div>

                <button
                  type="button"
                  disabled={preparingSampleVideo}
                  onClick={async () => {
                    const existing = uploads.find((u) => u.id === 'sample-motion-video');
                    if (existing?.src) {
                      addMediaToCanvas(existing);
                      return;
                    }
                    setPreparingSampleVideo(true);
                    try {
                      const cached = getCachedSampleVideo() || (await generateSampleVideoClip(3));
                      if (cached.src) {
                        const sampleAsset: UploadedAsset = {
                          id: 'sample-motion-video',
                          name: 'Kinetic Motion Reel (Sample Video)',
                          type: 'video',
                          src: cached.src,
                          duration: cached.duration,
                          createdAt: Date.now(),
                        };
                        if (!uploads.some((u) => u.id === 'sample-motion-video')) {
                          onAddUpload(sampleAsset);
                        }
                        addMediaToCanvas(sampleAsset);
                      }
                    } finally {
                      setPreparingSampleVideo(false);
                    }
                  }}
                  className="w-full p-2.5 rounded-xl border border-indigo-200 bg-indigo-50/70 hover:bg-indigo-50 hover:border-indigo-400 text-left flex items-center gap-3 transition-colors disabled:opacity-60"
                >
                  <div className="w-9 h-9 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0">
                    <Film className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-slate-900 truncate">
                      {preparingSampleVideo ? 'Preparing Sample Video...' : 'Insert Built-in Sample Video'}
                    </div>
                    <div className="text-[11px] text-slate-600 tabular-nums">
                      Kinetic Motion Reel · 3.0s WebM
                    </div>
                  </div>
                </button>

                <div className="grid grid-cols-2 gap-2">
                  {uploads.map((u) => (
                    <div
                      key={u.id}
                      draggable={u.type === 'image'}
                      onDragStart={(e) => {
                        if (u.type === 'image') {
                          e.dataTransfer.setData('application/x-ds-image', u.src);
                        }
                      }}
                      onClick={() => addMediaToCanvas(u)}
                      className="rounded-lg border border-slate-200 hover:border-indigo-500 overflow-hidden cursor-pointer bg-slate-50 flex flex-col"
                    >
                      {u.type === 'image' ? (
                        <img
                          src={u.src}
                          alt={u.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-24 object-cover"
                        />
                      ) : u.type === 'video' ? (
                        <div className="relative h-24 bg-slate-900 overflow-hidden">
                          <video
                            src={u.src}
                            muted
                            playsInline
                            preload="metadata"
                            className="w-full h-full object-cover"
                          />
                          <div className="absolute inset-0 bg-slate-950/25 flex items-center justify-center">
                            <div className="w-7 h-7 rounded-full bg-white/90 text-slate-900 flex items-center justify-center shadow">
                              <Play className="w-3.5 h-3.5 ml-0.5" />
                            </div>
                          </div>
                          {u.duration && (
                            <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-slate-950/80 text-white text-[10px] font-mono-tabular">
                              {u.duration.toFixed(1)}s
                            </span>
                          )}
                        </div>
                      ) : (
                        <div className="h-24 flex items-center justify-center bg-slate-900 text-white text-[11px] font-medium px-2 text-center">
                          {u.type.toUpperCase()} · {u.name}
                        </div>
                      )}
                      <div className="px-2 py-1 text-[10px] text-slate-600 truncate">{u.name}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* DRAW TAB */}
            {activeTab === 'draw' && (
              <div className="space-y-4 text-xs">
                <div className="p-2.5 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-800">
                  Draw mode is active. Click and drag directly on the canvas to sketch.
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      ['pen', 'Fine Pen'],
                      ['marker', 'Marker'],
                      ['highlighter', 'Highlighter'],
                      ['eraser', 'Eraser'],
                    ] as const
                  ).map(([t, label]) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => onChangeDrawState({ ...drawState, active: true, tool: t })}
                      className={`py-2 px-3 rounded-lg border font-medium ${
                        drawState.tool === t
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                          : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div>
                  <div className="flex justify-between mb-1">
                    <span className="font-medium text-slate-700">Stroke Size</span>
                    <span className="tabular-nums text-slate-500">{drawState.size}px</span>
                  </div>
                  <input
                    type="range"
                    min={2}
                    max={48}
                    value={drawState.size}
                    onChange={(e) =>
                      onChangeDrawState({ ...drawState, size: Number(e.target.value) })
                    }
                    className="w-full"
                  />
                </div>

                <div>
                  <div className="font-medium text-slate-700 mb-2">Ink Color</div>
                  <div className="flex items-center gap-2 flex-wrap">
                    {['#0F172A', '#2563EB', '#DC2626', '#16A34A', '#D97706', '#FEF08A'].map(
                      (c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => onChangeDrawState({ ...drawState, color: c })}
                          className={`w-7 h-7 rounded-full border ${
                            drawState.color === c ? 'ring-2 ring-indigo-600 ring-offset-1' : 'border-slate-300'
                          }`}
                          style={{ backgroundColor: c }}
                        />
                      )
                    )}
                    <input
                      type="color"
                      value={drawState.color}
                      onChange={(e) => onChangeDrawState({ ...drawState, color: e.target.value })}
                      className="w-7 h-7 rounded cursor-pointer"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* CHARTS & TABLES TAB */}
            {activeTab === 'charts' && (
              <div className="space-y-4 text-xs">
                <div className="space-y-2">
                  <div className="font-semibold text-slate-900">
                    {selectedChart ? 'Edit Selected Chart' : 'Chart Builder'}
                  </div>
                  <select
                    value={chartType}
                    onChange={(e) =>
                      commitChartData(chartRows, e.target.value as ChartElement['chartType'], chartTitle)
                    }
                    className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="bar">Bar Chart</option>
                    <option value="line">Line Chart</option>
                    <option value="pie">Pie Chart</option>
                    <option value="donut">Donut Chart</option>
                    <option value="progress">Progress Bars</option>
                  </select>

                  <input
                    value={chartTitle}
                    onChange={(e) => commitChartData(chartRows, chartType, e.target.value)}
                    placeholder="Chart title..."
                    className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg"
                  />

                  <div className="space-y-1.5">
                    {chartRows.map((row, idx) => (
                      <div key={idx} className="flex items-center gap-1.5">
                        <input
                          value={row.label}
                          onChange={(e) =>
                            commitChartData(
                              chartRows.map((r, i) => (i === idx ? { ...r, label: e.target.value } : r))
                            )
                          }
                          className="w-20 px-2 py-1 border border-slate-200 rounded"
                        />
                        <input
                          type="number"
                          value={row.value}
                          onChange={(e) =>
                            commitChartData(
                              chartRows.map((r, i) =>
                                i === idx ? { ...r, value: Number(e.target.value) } : r
                              )
                            )
                          }
                          className="w-16 px-2 py-1 border border-slate-200 rounded tabular-nums"
                        />
                        <input
                          type="color"
                          value={row.color}
                          onChange={(e) =>
                            commitChartData(
                              chartRows.map((r, i) => (i === idx ? { ...r, color: e.target.value } : r))
                            )
                          }
                          className="w-6 h-6 rounded cursor-pointer"
                        />
                        {chartRows.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              commitChartData(chartRows.filter((_, i) => i !== idx))
                            }
                            className="text-slate-400 hover:text-rose-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() =>
                        commitChartData([
                          ...chartRows,
                          { label: `Item ${chartRows.length + 1}`, value: 50, color: '#3B82F6' },
                        ])
                      }
                      className="text-indigo-600 font-medium flex items-center gap-1 hover:underline"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Data Row
                    </button>
                  </div>

                  {!selectedChart && (
                    <button
                      type="button"
                      onClick={insertChart}
                      className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-medium rounded-lg"
                    >
                      Insert Chart to Canvas
                    </button>
                  )}
                </div>

                <div className="pt-4 border-t border-slate-200 space-y-2">
                  <div className="font-semibold text-slate-900">Editable Tables</div>
                  <button
                    type="button"
                    onClick={insertTable}
                    className="w-full py-2 border border-slate-300 hover:bg-slate-50 font-medium rounded-lg text-slate-800"
                  >
                    Insert 3×3 Editable Table
                  </button>
                </div>
              </div>
            )}

            {/* APPS TAB (QR Generator & Device Mockups) */}
            {activeTab === 'apps' && (
              <div className="space-y-5 text-xs">
                <div className="space-y-3">
                  <div className="flex items-center gap-2 font-semibold text-slate-900">
                    <QrCode className="w-4 h-4 text-indigo-600" />
                    QR Code Generator
                  </div>
                  <input
                    value={qrText}
                    onChange={(e) => setQrText(e.target.value)}
                    placeholder="Enter URL or text..."
                    className="w-full px-2.5 py-2 border border-slate-200 rounded-lg"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <label className="flex items-center justify-between border border-slate-200 rounded-lg px-2.5 py-1.5">
                      <span>Foreground</span>
                      <input
                        type="color"
                        value={qrFg}
                        onChange={(e) => setQrFg(e.target.value)}
                        className="w-5 h-5 cursor-pointer"
                      />
                    </label>
                    <label className="flex items-center justify-between border border-slate-200 rounded-lg px-2.5 py-1.5">
                      <span>Background</span>
                      <input
                        type="color"
                        value={qrBg}
                        onChange={(e) => setQrBg(e.target.value)}
                        className="w-5 h-5 cursor-pointer"
                      />
                    </label>
                  </div>
                  {qrPreviewUrl && (
                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex justify-center">
                      <img src={qrPreviewUrl} alt="QR preview" className="w-32 h-32" />
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={insertQrCode}
                    className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-medium rounded-lg"
                  >
                    Add QR Code to Canvas
                  </button>
                </div>

                <div className="pt-4 border-t border-slate-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-900">Device Mockup Frames</span>
                    {!canPro && (
                      <span className="text-[10px] font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 px-1.5 py-0.5 rounded">
                        Pro $100/mo
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        ['laptop', 'Laptop Frame'],
                        ['phone', 'Phone Frame'],
                        ['tablet', 'Tablet Frame'],
                        ['poster', 'Poster Frame'],
                      ] as [ImageFrameShape, string][]
                    ).map(([f, lbl]) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => {
                          if (!canPro) {
                            onRequireUpgrade(
                              'Device mockup frames (Laptop, Phone, Tablet, Poster) require Pro ($100/month).',
                              'pro'
                            );
                            return;
                          }
                          addImageFrame(f, lbl);
                        }}
                        className={`p-2.5 border rounded-lg font-medium flex items-center justify-center gap-1 ${
                          !canPro
                            ? 'border-slate-200 bg-slate-50 text-slate-400'
                            : 'border-slate-200 hover:border-indigo-500 text-slate-700'
                        }`}
                      >
                        {!canPro && <Lock className="w-3 h-3 text-amber-600 shrink-0" />}
                        <span>{lbl}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* LAYERS TAB */}
            {activeTab === 'layers' && (
              <div className="space-y-1.5">
                {reversedLayers.length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-6">
                    Canvas has no layers yet.
                  </p>
                ) : (
                  reversedLayers.map(({ el, idx }) => {
                    const isSel = selectedElements.some((s) => s.id === el.id);
                    return (
                      <div
                        key={el.id}
                        draggable
                        onDragStart={() => setDragLayerIdx(idx)}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={() => {
                          if (dragLayerIdx !== null && dragLayerIdx !== idx) {
                            onReorderLayer(dragLayerIdx, idx);
                          }
                          setDragLayerIdx(null);
                        }}
                        onClick={() => onSelectIds([el.id])}
                        onDoubleClick={() => setRenamingLayerId(el.id)}
                        className={`p-2 rounded-lg border flex items-center justify-between gap-2 cursor-pointer text-xs ${
                          isSel
                            ? 'border-indigo-600 bg-indigo-50/70'
                            : 'border-slate-200 bg-white hover:bg-slate-50'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          {renamingLayerId === el.id ? (
                            <input
                              autoFocus
                              value={el.name}
                              onChange={(e) =>
                                onUpdateElement(
                                  el.id,
                                  (item) => ({ ...item, name: e.target.value }),
                                  false
                                )
                              }
                              onBlur={() => setRenamingLayerId(null)}
                              onKeyDown={(e) => e.key === 'Enter' && setRenamingLayerId(null)}
                              className="w-full px-1 py-0.5 border border-indigo-500 rounded bg-white"
                            />
                          ) : (
                            <div className="font-medium text-slate-800 truncate">{el.name}</div>
                          )}
                          <div className="text-[10px] text-slate-400 capitalize">{el.type}</div>
                        </div>

                        <div className="flex items-center gap-0.5 shrink-0">
                          {idx < activePage.elements.length - 1 && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onReorderLayer(idx, idx + 1);
                              }}
                              title="Bring Forward"
                              className="p-1 text-slate-400 hover:text-slate-700"
                            >
                              <ChevronUp className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {idx > 0 && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onReorderLayer(idx, idx - 1);
                              }}
                              title="Send Backward"
                              className="p-1 text-slate-400 hover:text-slate-700"
                            >
                              <ChevronDown className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onUpdateElement(el.id, (item) => ({ ...item, visible: !item.visible }));
                            }}
                            className="p-1 text-slate-400 hover:text-slate-700"
                          >
                            {el.visible ? (
                              <Eye className="w-3.5 h-3.5" />
                            ) : (
                              <EyeOff className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onUpdateElement(el.id, (item) => ({ ...item, locked: !item.locked }));
                            }}
                            className="p-1 text-slate-400 hover:text-slate-700"
                          >
                            {el.locked ? (
                              <Lock className="w-3.5 h-3.5 text-amber-600" />
                            ) : (
                              <Unlock className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {/* PROJECTS SWITCHER TAB */}
            {activeTab === 'projects' && (
              <div className="space-y-2">
                {allProjects
                  .filter((p) => !p.trashed)
                  .map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onSwitchProject(p.id)}
                      className={`w-full p-2.5 rounded-lg border text-left transition-colors ${
                        p.id === project.id
                          ? 'border-indigo-600 bg-indigo-50/70'
                          : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="text-xs font-semibold text-slate-900 truncate">{p.title}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">{p.categoryLabel}</div>
                    </button>
                  ))}
              </div>
            )}
          </div>
        </aside>
      )}
    </div>
  );
};
