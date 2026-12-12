import React, { useMemo, useRef, useState } from 'react';
import {
  Copy,
  Crown,
  FileText,
  Film,
  Folder as FolderIcon,
  FolderPlus,
  Home,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  Lock,
  Menu,
  Monitor,
  Palette,
  PenTool,
  Plus,
  Presentation,
  Printer,
  RotateCcw,
  Ruler,
  Search,
  Share2,
  Smartphone,
  Tablet,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  BrandKit,
  DEFAULT_FILTERS,
  Folder,
  ImageFrameShape,
  MembershipState,
  MembershipTier,
  Project,
  ProjectType,
  TemplateDefinition,
  UnitType,
  UploadedAsset,
} from '../types/studio';
import { TEMPLATES, uid } from '../data/templates';
import { STUDIO_FONTS, loadGoogleFont } from '../utils/googleFonts';
import { CustomSizeModal } from './CustomSizeModal';
import {
  formatShortDate,
  getMembershipExpiry,
  getRemainingDays,
  getRequiredTierForTemplate,
  hasTierAccess,
} from '../utils/membership';

export type HomeSection = 'home' | 'projects' | 'templates' | 'brand' | 'mockups' | 'trash';

interface HomeDashboardProps {
  projects: Project[];
  folders: Folder[];
  brandKits: BrandKit[];
  uploads: UploadedAsset[];
  membership: MembershipState;
  onOpenMembership: (notice?: string, suggestedTier?: Exclude<MembershipTier, 'starter'>) => void;
  onOpenProject: (id: string) => void;
  onCreateBlank: (opts: {
    title: string;
    type: ProjectType;
    categoryLabel: string;
    width: number;
    height: number;
    unit?: UnitType;
  }) => void;
  onCreateFromTemplate: (tpl: TemplateDefinition) => void;
  onDuplicateProject: (id: string) => void;
  onRenameProject: (id: string, title: string) => void;
  onMoveToFolder: (id: string, folderId: string | null) => void;
  onTrashProject: (id: string, trashed: boolean) => void;
  onDeletePermanent: (id: string) => void;
  onCreateFolder: (name: string) => void;
  onUpdateBrandKits: (kits: BrandKit[]) => void;
  onAddUpload: (asset: UploadedAsset) => void;
  onCreateMockupProject: (frame: ImageFrameShape, imageSrc: string, bgColor: string) => void;
}

interface PresetOption {
  label: string;
  sizeLabel: string;
  type: ProjectType;
  width: number;
  height: number;
}

const SOCIAL_PRESETS: PresetOption[] = [
  { label: 'Instagram Post', sizeLabel: '1080 × 1080 px', type: 'design', width: 1080, height: 1080 },
  { label: 'Story / Reel', sizeLabel: '1080 × 1920 px', type: 'design', width: 1080, height: 1920 },
  { label: 'Facebook Cover', sizeLabel: '820 × 312 px', type: 'design', width: 820, height: 312 },
];

const VIDEO_PRESETS: PresetOption[] = [
  { label: 'Widescreen Video (16:9)', sizeLabel: '1920 × 1080 px', type: 'video', width: 1920, height: 1080 },
  { label: 'Vertical Reel (9:16)', sizeLabel: '1080 × 1920 px', type: 'video', width: 1080, height: 1920 },
];

const PRINT_PRESETS: PresetOption[] = [
  { label: 'A4 Flyer', sizeLabel: '1240 × 1754 px', type: 'design', width: 1240, height: 1754 },
  { label: 'Poster', sizeLabel: '1587 × 2245 px', type: 'design', width: 1587, height: 2245 },
  { label: 'Business Card', sizeLabel: '1050 × 600 px', type: 'design', width: 1050, height: 600 },
  { label: 'Resume', sizeLabel: '1240 × 1754 px', type: 'design', width: 1240, height: 1754 },
  { label: 'Brochure', sizeLabel: '1754 × 1240 px', type: 'design', width: 1754, height: 1240 },
  { label: 'Logo', sizeLabel: '1000 × 1000 px', type: 'design', width: 1000, height: 1000 },
];

function formatRelativeTime(ts: number): string {
  const diffMin = Math.max(1, Math.floor((Date.now() - ts) / 60000));
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return `${Math.floor(diffHr / 24)}d ago`;
}

export const HomeDashboard: React.FC<HomeDashboardProps> = ({
  projects,
  folders,
  brandKits,
  uploads,
  membership,
  onOpenMembership,
  onOpenProject,
  onCreateBlank,
  onCreateFromTemplate,
  onDuplicateProject,
  onRenameProject,
  onMoveToFolder,
  onTrashProject,
  onDeletePermanent,
  onCreateFolder,
  onUpdateBrandKits,
  onAddUpload,
  onCreateMockupProject,
}) => {
  const canIntermediate = hasTierAccess(membership.tier, 'intermediate');
  const canPro = hasTierAccess(membership.tier, 'pro');
  const [section, setSection] = useState<HomeSection>('home');
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | ProjectType | 'trash'>('all');
  const [folderFilter, setFolderFilter] = useState<string>('all');
  const [newFolderName, setNewFolderName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [customModalOpen, setCustomModalOpen] = useState(false);
  const [activePresetMenu, setActivePresetMenu] = useState<'social' | 'video' | 'print' | null>(null);
  const [tplCategoryFilter, setTplCategoryFilter] = useState<string>('All');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [selectedBrandId, setSelectedBrandId] = useState<string>(brandKits[0]?.id || '');

  React.useEffect(() => {
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    const handleInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleInstalled);
    if (window.matchMedia('(display-mode: standalone)').matches) {
      setIsInstalled(true);
    }
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) {
      window.alert('To install, open your browser menu and select "Install App" or "Add to Home Screen".');
      return;
    }
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
    }
  };

  // Brand kit state
  const [newHex, setNewHex] = useState('#2563EB');
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  // Mockup Studio state
  const [mockupFrame, setMockupFrame] = useState<ImageFrameShape>('laptop');
  const [mockupImage, setMockupImage] = useState<string>(
    uploads.find((u) => u.type === 'image')?.src || ''
  );
  const [mockupBg, setMockupBg] = useState('#E2E8F0');
  const mockupUploadRef = useRef<HTMLInputElement | null>(null);

  const activeProjects = useMemo(
    () =>
      projects
        .filter((p) => (typeFilter === 'trash' ? p.trashed : !p.trashed))
        .filter((p) => (typeFilter !== 'all' && typeFilter !== 'trash' ? p.type === typeFilter : true))
        .filter((p) => (folderFilter !== 'all' ? p.folderId === folderFilter : true))
        .filter((p) => p.title.toLowerCase().includes(searchQuery.toLowerCase()))
        .sort((a, b) => b.updatedAt - a.updatedAt),
    [projects, typeFilter, folderFilter, searchQuery]
  );

  const filteredTemplates = useMemo(
    () =>
      TEMPLATES.filter((t) =>
        tplCategoryFilter === 'All' ? true : t.category === tplCategoryFilter
      ).filter((t) => t.title.toLowerCase().includes(searchQuery.toLowerCase())),
    [tplCategoryFilter, searchQuery]
  );

  const visibleBrandKits = canPro ? brandKits : brandKits.slice(0, 1);
  const activeBrand =
    visibleBrandKits.find((b) => b.id === selectedBrandId) || visibleBrandKits[0] || brandKits[0];
  const membershipExpiry = getMembershipExpiry(membership);
  const remainingDays = getRemainingDays(membership);

  const openCustomSizeOrUpgrade = () => {
    if (!canIntermediate) {
      onOpenMembership(
        'Custom dimensions (px, in, mm, cm) require Intermediate ($50/month) or Pro ($100/month).',
        'intermediate'
      );
      return;
    }
    setCustomModalOpen(true);
  };

  const handleOpenProjectGuarded = (p: Project) => {
    if (p.type === 'video' && !canPro) {
      onOpenMembership(
        'HD video timeline editor & video projects require Pro ($100/month).',
        'pro'
      );
      return;
    }
    onOpenProject(p.id);
  };

  const handleUploadLogo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeBrand) return;
    const reader = new FileReader();
    reader.onload = () => {
      const src = String(reader.result);
      const updated = brandKits.map((bk) =>
        bk.id === activeBrand.id ? { ...bk, logos: [...bk.logos, src] } : bk
      );
      onUpdateBrandKits(updated);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleMockupFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const src = String(reader.result);
      onAddUpload({
        id: uid('up'),
        name: file.name,
        type: 'image',
        src,
        createdAt: Date.now(),
      });
      setMockupImage(src);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const renderProjectThumbnail = (p: Project) => {
    const firstPage = p.pages[0];
    if (p.type === 'doc') {
      return (
        <div className="w-full h-full bg-white p-4 flex flex-col gap-2 text-left overflow-hidden">
          <div className="h-3 w-2/3 bg-slate-900 rounded-xs" />
          <div className="h-2 w-full bg-slate-200 rounded-xs" />
          <div className="h-2 w-5/6 bg-slate-200 rounded-xs" />
          <div className="h-14 w-full bg-slate-100 rounded border border-slate-200 mt-1" />
          <div className="h-2 w-4/5 bg-slate-200 rounded-xs" />
        </div>
      );
    }

    const bg = firstPage?.background || '#FFFFFF';
    const previewImg = firstPage?.elements.find((e) => e.type === 'image') as
      | { src: string }
      | undefined;
    const previewTitle = firstPage?.elements.find((e) => e.type === 'text') as
      | { text: string; fill: string }
      | undefined;

    return (
      <div className="w-full h-full bg-slate-100 flex items-center justify-center p-2.5 overflow-hidden">
        <div
          className="relative flex items-center justify-center p-3 overflow-hidden rounded-md shadow-xs border border-black/10 max-w-full max-h-full"
          style={{
            backgroundColor: bg,
            aspectRatio: `${p.width} / ${p.height}`,
            height: p.height >= p.width ? '100%' : 'auto',
            width: p.width > p.height ? '100%' : 'auto',
          }}
        >
          {previewImg && (
            <img
              src={previewImg.src}
              alt={p.title}
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover opacity-55"
            />
          )}
          <div className="relative z-10 text-center px-2 py-1 rounded bg-black/35 backdrop-blur-[2px]">
            <span className="text-[11px] font-semibold text-white line-clamp-2">
              {previewTitle?.text || p.title}
            </span>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden overflow-x-hidden bg-slate-50 text-slate-900">
      {/* Mobile Sidebar Backdrop */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/40 md:hidden"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      {/* Left Home Sidebar (Slide-over Drawer on Mobile, Static Rail on Desktop) */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-[260px] bg-white border-r border-slate-200 flex flex-col justify-between p-4 overflow-y-auto ds-scroll transition-transform duration-200 md:static md:w-[248px] md:translate-x-0 md:shrink-0 ${
          mobileNavOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'
        }`}
      >
        <div className="space-y-6">
          <div className="flex items-center justify-between px-2 pt-1">
            <button
              type="button"
              onClick={() => {
                setSection('home');
                setMobileNavOpen(false);
              }}
              className="flex items-center gap-2.5 text-left group hover:opacity-95 transition-opacity"
              title="Go to Home"
            >
              <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center font-display font-bold text-sm shadow-xs">
                DS
              </div>
              <span className="text-lg font-display font-bold tracking-tight text-slate-900 whitespace-nowrap">
                DesignStudio
              </span>
            </button>
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 md:hidden"
              aria-label="Close navigation"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-2">
            <button
              type="button"
              onClick={() => {
                setMobileNavOpen(false);
                if (canIntermediate) {
                  setCustomModalOpen(true);
                } else {
                  onCreateBlank({
                    title: 'Untitled Design',
                    type: 'design',
                    categoryLabel: 'Canvas (1080×1080)',
                    width: 1080,
                    height: 1080,
                  });
                }
              }}
              className="w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-lg flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Create Design
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileNavOpen(false);
                onCreateBlank({
                  title: 'Untitled Presentation',
                  type: 'presentation',
                  categoryLabel: 'Presentation (16:9)',
                  width: 1920,
                  height: 1080,
                });
              }}
              className="w-full py-2.5 px-4 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-sm font-medium rounded-lg flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
            >
              <Presentation className="w-4 h-4 text-amber-600" />
              New Deck
            </button>
          </div>

          <nav className="space-y-1">
            {(
              [
                ['home', 'Home', Home],
                ['projects', 'Projects', FolderIcon],
                ['templates', 'Templates Gallery', LayoutGrid],
                ['brand', 'Brand Kit', Palette],
                ['mockups', 'Mockup Studio', Monitor],
                ['trash', 'Trash', Trash2],
              ] as [HomeSection, string, React.ElementType][]
            ).map(([id, label, Icon]) => {
              const active =
                section === id ||
                (section === 'projects' && id === 'projects' && typeFilter !== 'trash') ||
                (id === 'trash' && typeFilter === 'trash');
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    if (id === 'trash') {
                      setSection('projects');
                      setTypeFilter('trash');
                      setFolderFilter('all');
                    } else if (id === 'projects') {
                      setSection('projects');
                      setTypeFilter('all');
                    } else {
                      setSection(id);
                    }
                    setMobileNavOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-slate-100 text-slate-900 font-semibold'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{label}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => {
                setMobileNavOpen(false);
                onOpenMembership();
              }}
              className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-sm font-medium text-indigo-700 bg-indigo-50/70 hover:bg-indigo-100/80 transition-colors whitespace-nowrap mt-1"
            >
              <span className="flex items-center gap-3">
                <Crown className="w-4 h-4 shrink-0 text-indigo-600" />
                <span>Membership</span>
              </span>
              <span className="text-[11px] font-semibold text-indigo-600">
                {membership.tier === 'pro'
                  ? '$100/mo'
                  : membership.tier === 'intermediate'
                    ? '$50/mo'
                    : '$0/mo'}
              </span>
            </button>
          </nav>
        </div>

        <div className="pt-4 border-t border-slate-200 px-2 space-y-3">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between text-xs gap-x-2 gap-y-1">
              <span className="text-slate-500 shrink-0">Plan</span>
              <span className="font-semibold text-slate-900 text-right">
                {membership.tier === 'pro'
                  ? 'Pro ($100/mo)'
                  : membership.tier === 'intermediate'
                    ? 'Intermediate ($50/mo)'
                    : 'Starter ($0/mo)'}
              </span>
            </div>
            {membership.tier !== 'starter' && membershipExpiry && (
              <div className="text-[11px] text-emerald-700 font-medium">
                Renews {formatShortDate(membershipExpiry)} ({remainingDays}d left)
              </div>
            )}
            {membership.tier !== 'pro' ? (
              <button
                type="button"
                onClick={() => {
                  setMobileNavOpen(false);
                  onOpenMembership();
                }}
                className="w-full py-2 px-3 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Crown className="w-3.5 h-3.5 shrink-0" />
                <span>{membership.tier === 'starter' ? 'Membership' : 'Upgrade Plan'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMobileNavOpen(false);
                  onOpenMembership();
                }}
                className="w-full py-2 px-3 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-medium rounded-lg flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Crown className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                <span>Membership</span>
              </button>
            )}
          </div>
          <div className="text-xs text-slate-500 tabular-nums">
            {projects.filter((p) => !p.trashed).length} active projects · Local storage ready
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top Search Header */}
        <header className="h-14 md:h-16 shrink-0 bg-white border-b border-slate-200 px-3 sm:px-6 md:px-8 flex items-center justify-between gap-2.5 sm:gap-4 md:gap-6">
          <button
            type="button"
            onClick={() => setMobileNavOpen(true)}
            className="p-2 rounded-lg text-slate-700 hover:bg-slate-100 md:hidden shrink-0"
            aria-label="Open menu"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="relative flex-1 min-w-0 max-w-xl">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search projects, templates, or dimensions..."
              className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:ring-2 focus:ring-indigo-600"
            />
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 md:gap-3 shrink-0">
            {membership.tier === 'starter' ? (
              <button
                type="button"
                onClick={() => onOpenMembership()}
                className="inline-flex px-2.5 sm:px-3.5 md:px-4 py-2 text-[11px] sm:text-xs font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 hover:bg-indigo-100 rounded-lg whitespace-nowrap items-center gap-1.5 shrink-0"
              >
                <Crown className="w-3.5 h-3.5 shrink-0" />
                <span>Membership</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onOpenMembership()}
                className="inline-flex px-2.5 sm:px-3.5 md:px-4 py-2 text-[11px] sm:text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap items-center gap-1.5 shrink-0"
              >
                <Crown className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                <span className="hidden lg:inline">
                  {membership.tier === 'pro' ? 'Pro ($100/mo)' : 'Intermediate ($50/mo)'}
                </span>
                <span className="lg:hidden">
                  {membership.tier === 'pro' ? 'Pro' : 'Intermediate'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={openCustomSizeOrUpgrade}
              className="px-2.5 sm:px-3 md:px-4 py-2 text-[11px] sm:text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg whitespace-nowrap flex items-center gap-1 shrink-0"
            >
              {!canIntermediate ? (
                <Lock className="w-3 h-3 text-amber-400 shrink-0" />
              ) : (
                <Plus className="w-3.5 h-3.5 sm:hidden" />
              )}
              <span>Custom Size</span>
            </button>
            {deferredPrompt && !isInstalled && (
              <button
                type="button"
                onClick={handleInstallClick}
                className="px-3 md:px-4 py-2 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg whitespace-nowrap flex items-center gap-1.5 shrink-0 shadow-xs"
              >
                <Upload className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Install App</span>
                <span className="sm:hidden">Install</span>
              </button>
            )}
          </div>
        </header>

        <div className="flex-1 overflow-y-auto overflow-x-hidden ds-scroll p-4 sm:p-6 md:p-8 space-y-8 md:space-y-10">
          {section === 'home' && (
            <>
              {/* Hero Quick-Create Banner */}
              <section className="rounded-xl bg-slate-900 text-white p-5 sm:p-6 md:p-8 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-5 md:gap-6">
                <div className="max-w-2xl space-y-2">
                  <h1 className="text-2xl sm:text-3xl font-display font-bold tracking-tight text-balance">
                    What will you design today?
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                    Launch a multi-slide presentation, rich page-flow document, infinite whiteboard, social campaign graphic, print layout, or timeline video directly in your browser.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setSection('templates')}
                    className="px-4 py-2.5 text-xs sm:text-sm font-medium bg-white text-slate-900 hover:bg-slate-100 rounded-lg whitespace-nowrap"
                  >
                    Browse Templates
                  </button>
                  <button
                    type="button"
                    onClick={openCustomSizeOrUpgrade}
                    className="px-4 py-2.5 text-xs sm:text-sm font-medium bg-indigo-600 text-white hover:bg-indigo-500 rounded-lg whitespace-nowrap flex items-center gap-1.5"
                  >
                    {!canIntermediate && <Lock className="w-3.5 h-3.5 text-amber-300 shrink-0" />}
                    <span>Custom Dimensions</span>
                  </button>
                  {membership.tier === 'starter' && (
                    <button
                      type="button"
                      onClick={() => onOpenMembership()}
                      className="px-4 py-2.5 text-xs sm:text-sm font-medium bg-slate-800 border border-slate-700 text-white hover:bg-slate-700 rounded-lg whitespace-nowrap flex items-center gap-1.5"
                    >
                      <Crown className="w-4 h-4 text-amber-400 shrink-0" />
                      <span>Membership</span>
                    </button>
                  )}
                </div>
              </section>

              {/* Category Quick-Create Strip */}
              <section className="space-y-4">
                {activePresetMenu && (
                  <div
                    className="fixed inset-0 z-20 bg-slate-950/15 sm:bg-transparent"
                    onClick={() => setActivePresetMenu(null)}
                  />
                )}
                <h2 className="text-base font-semibold text-slate-900">Start From Format</h2>
                <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-3">
                  {/* Docs */}
                  <button
                    type="button"
                    onClick={() =>
                      onCreateBlank({
                        title: 'Untitled Document',
                        type: 'doc',
                        categoryLabel: 'Document',
                        width: 816,
                        height: 1056,
                      })
                    }
                    className="group p-4 bg-white border border-slate-200 hover:border-indigo-500 rounded-xl text-left transition-colors flex flex-col justify-between gap-4"
                  >
                    <div className="w-10 h-10 rounded-lg bg-sky-50 text-sky-600 flex items-center justify-center">
                      <FileText className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-slate-900">Docs</div>
                      <div className="text-xs text-slate-500 mt-0.5">Page-flow editor</div>
                    </div>
                  </button>

                  {/* Whiteboard */}
                  <button
                    type="button"
                    onClick={() =>
                      onCreateBlank({
                        title: 'Untitled Whiteboard',
                        type: 'whiteboard',
                        categoryLabel: 'Whiteboard',
                        width: 3000,
                        height: 2000,
                      })
                    }
                    className="group p-4 bg-white border border-slate-200 hover:border-indigo-500 rounded-xl text-left transition-colors flex flex-col justify-between gap-4"
                  >
                    <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                      <PenTool className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-slate-900">Whiteboard</div>
                      <div className="text-xs text-slate-500 mt-0.5">Infinite canvas</div>
                    </div>
                  </button>

                  {/* Presentation */}
                  <button
                    type="button"
                    onClick={() =>
                      onCreateBlank({
                        title: 'Untitled Presentation',
                        type: 'presentation',
                        categoryLabel: 'Presentation (16:9)',
                        width: 1920,
                        height: 1080,
                      })
                    }
                    className="group p-4 bg-white border border-slate-200 hover:border-indigo-500 rounded-xl text-left transition-colors flex flex-col justify-between gap-4"
                  >
                    <div className="w-10 h-10 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
                      <Presentation className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-slate-900">Presentation</div>
                      <div className="text-xs text-slate-500 mt-0.5 tabular-nums">1920 × 1080</div>
                    </div>
                  </button>

                  {/* Social Media */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() =>
                        setActivePresetMenu(activePresetMenu === 'social' ? null : 'social')
                      }
                      className="w-full h-full p-4 bg-white border border-slate-200 hover:border-indigo-500 rounded-xl text-left transition-colors flex flex-col justify-between gap-4"
                    >
                      <div className="w-10 h-10 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center">
                        <Share2 className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="text-sm font-semibold text-slate-900">Social Media</div>
                        <div className="text-xs text-slate-500 mt-0.5">Post · Story · Cover</div>
                      </div>
                    </button>
                    {activePresetMenu === 'social' && (
                      <div className="fixed left-4 right-4 bottom-4 sm:bottom-auto sm:absolute sm:left-0 sm:right-auto sm:top-full sm:mt-2 sm:w-60 bg-white border border-slate-200 rounded-xl shadow-2xl sm:shadow-xl z-30 p-1.5">
                        {SOCIAL_PRESETS.map((opt) => (
                          <button
                            key={opt.label}
                            type="button"
                            onClick={() => {
                              setActivePresetMenu(null);
                              onCreateBlank({
                                title: `Untitled ${opt.label}`,
                                type: opt.type,
                                categoryLabel: opt.label,
                                width: opt.width,
                                height: opt.height,
                              });
                            }}
                            className="w-full px-3 py-2 text-left rounded-lg hover:bg-slate-50 flex items-center justify-between text-xs"
                          >
                            <span className="font-medium text-slate-900">{opt.label}</span>
                            <span className="text-slate-500 tabular-nums">{opt.sizeLabel}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Video */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => {
                        if (!canPro) {
                          onOpenMembership(
                            'HD Video Timeline projects require Pro ($100/month).',
                            'pro'
                          );
                          return;
                        }
                        setActivePresetMenu(activePresetMenu === 'video' ? null : 'video');
                      }}
                      className="w-full h-full p-4 bg-white border border-slate-200 hover:border-indigo-500 rounded-xl text-left transition-colors flex flex-col justify-between gap-4"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="w-10 h-10 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                          <Film className="w-5 h-5" />
                        </div>
                        {!canPro && (
                          <span className="text-[10px] font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 px-1.5 py-0.5 rounded flex items-center gap-0.5">
                            <Lock className="w-2.5 h-2.5" />
                            Pro
                          </span>
                        )}
                      </div>
                      <div>
                        <div className="text-sm font-semibold text-slate-900">Video</div>
                        <div className="text-xs text-slate-500 mt-0.5">HD timeline scenes</div>
                      </div>
                    </button>
                    {activePresetMenu === 'video' && (
                      <div className="fixed left-4 right-4 bottom-4 sm:bottom-auto sm:absolute sm:left-0 sm:right-auto sm:top-full sm:mt-2 sm:w-64 bg-white border border-slate-200 rounded-xl shadow-2xl sm:shadow-xl z-30 p-1.5">
                        {VIDEO_PRESETS.map((opt) => (
                          <button
                            key={opt.label}
                            type="button"
                            onClick={() => {
                              setActivePresetMenu(null);
                              onCreateBlank({
                                title: `Untitled ${opt.label}`,
                                type: opt.type,
                                categoryLabel: opt.label,
                                width: opt.width,
                                height: opt.height,
                              });
                            }}
                            className="w-full px-3 py-2 text-left rounded-lg hover:bg-slate-50 flex items-center justify-between text-xs"
                          >
                            <span className="font-medium text-slate-900">{opt.label}</span>
                            <span className="text-slate-500 tabular-nums">{opt.sizeLabel}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Print & Marketing */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() =>
                        setActivePresetMenu(activePresetMenu === 'print' ? null : 'print')
                      }
                      className="w-full h-full p-4 bg-white border border-slate-200 hover:border-indigo-500 rounded-xl text-left transition-colors flex flex-col justify-between gap-4"
                    >
                      <div className="w-10 h-10 rounded-lg bg-violet-50 text-violet-600 flex items-center justify-center">
                        <Printer className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="text-sm font-semibold text-slate-900">Print &amp; Marketing</div>
                        <div className="text-xs text-slate-500 mt-0.5">Flyer · Card · Resume</div>
                      </div>
                    </button>
                    {activePresetMenu === 'print' && (
                      <div className="fixed left-4 right-4 bottom-4 sm:bottom-auto sm:absolute sm:left-auto sm:right-0 sm:top-full sm:mt-2 sm:w-64 bg-white border border-slate-200 rounded-xl shadow-2xl sm:shadow-xl z-30 p-1.5">
                        {PRINT_PRESETS.map((opt) => (
                          <button
                            key={opt.label}
                            type="button"
                            onClick={() => {
                              setActivePresetMenu(null);
                              onCreateBlank({
                                title: `Untitled ${opt.label}`,
                                type: opt.type,
                                categoryLabel: opt.label,
                                width: opt.width,
                                height: opt.height,
                              });
                            }}
                            className="w-full px-3 py-2 text-left rounded-lg hover:bg-slate-50 flex items-center justify-between text-xs"
                          >
                            <span className="font-medium text-slate-900">{opt.label}</span>
                            <span className="text-slate-500 tabular-nums">{opt.sizeLabel}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Custom Size */}
                  <button
                    type="button"
                    onClick={openCustomSizeOrUpgrade}
                    className="group p-4 bg-white border border-slate-200 hover:border-indigo-500 rounded-xl text-left transition-colors flex flex-col justify-between gap-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="w-10 h-10 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                        <Ruler className="w-5 h-5" />
                      </div>
                      {!canIntermediate && (
                        <span className="text-[10px] font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 px-1.5 py-0.5 rounded flex items-center gap-0.5 whitespace-nowrap">
                          <Lock className="w-2.5 h-2.5 shrink-0" />
                          <span>Intermediate</span>
                        </span>
                      )}
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-slate-900">Custom Size</div>
                      <div className="text-xs text-slate-500 mt-0.5">px · in · mm · cm</div>
                    </div>
                  </button>
                </div>
              </section>

              {/* Recent Designs */}
              <section className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold text-slate-900">Recent Designs</h2>
                  <button
                    type="button"
                    onClick={() => setSection('projects')}
                    className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
                  >
                    Manage all projects
                  </button>
                </div>

                {activeProjects.length === 0 ? (
                  <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
                    <p className="text-sm font-medium text-slate-900">No projects match your filter</p>
                    <p className="text-xs text-slate-500">
                      Create a new design above or explore pre-built templates.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-5">
                    {activeProjects.slice(0, 8).map((p) => (
                      <div
                        key={p.id}
                        className="group bg-white border border-slate-200 hover:border-slate-300 rounded-xl overflow-hidden transition-colors flex flex-col"
                      >
                        <button
                          type="button"
                          onClick={() => handleOpenProjectGuarded(p)}
                          className="h-44 w-full bg-slate-100 border-b border-slate-200 overflow-hidden relative text-left"
                        >
                          {renderProjectThumbnail(p)}
                          {p.type === 'video' && !canPro && (
                            <span className="absolute top-2 right-2 px-2 py-0.5 rounded bg-slate-950/80 text-amber-200 text-[10px] font-semibold flex items-center gap-1">
                              <Lock className="w-3 h-3 text-amber-400" />
                              Pro
                            </span>
                          )}
                        </button>
                        <div className="p-3.5 flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={() => handleOpenProjectGuarded(p)}
                              className="text-sm font-semibold text-slate-900 hover:text-indigo-600 truncate block text-left w-full"
                            >
                              {p.title}
                            </button>
                            <div className="text-xs text-slate-500 mt-1 tabular-nums truncate">
                              {p.categoryLabel} · Edited {formatRelativeTime(p.updatedAt)}
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => onDuplicateProject(p.id)}
                              title="Duplicate"
                              className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md hover:bg-slate-100"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onTrashProject(p.id, true)}
                              title="Move to Trash"
                              className="p-1.5 text-slate-400 hover:text-rose-600 rounded-md hover:bg-rose-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </>
          )}

          {section === 'projects' && (
            <section className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-display font-bold text-slate-900">Projects</h1>
                  <p className="text-xs text-slate-500 mt-1">
                    Organize designs into folders, filter by format, duplicate, or recover from trash.
                  </p>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (newFolderName.trim()) {
                      onCreateFolder(newFolderName.trim());
                      setNewFolderName('');
                    }
                  }}
                  className="w-full sm:w-auto flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={newFolderName}
                    onChange={(e) => setNewFolderName(e.target.value)}
                    placeholder="New folder name..."
                    className="flex-1 min-w-0 sm:flex-none px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 text-xs font-medium bg-slate-900 text-white rounded-lg flex items-center gap-1.5 hover:bg-slate-800 whitespace-nowrap shrink-0"
                  >
                    <FolderPlus className="w-3.5 h-3.5" />
                    Add Folder
                  </button>
                </form>
              </div>

              {/* Filter Bars */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
                  {(
                    [
                      ['all', 'All'],
                      ['design', 'Graphics'],
                      ['presentation', 'Presentations'],
                      ['doc', 'Docs'],
                      ['whiteboard', 'Whiteboards'],
                      ['video', 'Videos'],
                      ['trash', 'Trash'],
                    ] as ['all' | ProjectType | 'trash', string][]
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setTypeFilter(val)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                        typeFilter === val
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-500">Folder:</span>
                  <select
                    value={folderFilter}
                    onChange={(e) => setFolderFilter(e.target.value)}
                    className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                  >
                    <option value="all">All Folders</option>
                    {folders.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {typeFilter === 'trash' && activeProjects.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-3 bg-rose-50/70 border border-rose-200 rounded-xl px-4 py-2.5">
                  <span className="text-xs font-medium text-rose-800">
                    {activeProjects.length} {activeProjects.length === 1 ? 'project' : 'projects'} in Trash
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm('Are you sure you want to permanently delete all items in trash?')) {
                        activeProjects.forEach((p) => onDeletePermanent(p.id));
                      }
                    }}
                    className="px-3 py-1.5 text-xs font-medium text-rose-700 bg-white hover:bg-rose-100 border border-rose-200 rounded-lg flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors shadow-xs"
                  >
                    <Trash2 className="w-3.5 h-3.5 shrink-0" />
                    <span>Empty Trash</span>
                  </button>
                </div>
              )}

              {activeProjects.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
                  <p className="text-sm font-medium text-slate-900">
                    {typeFilter === 'trash' ? 'Trash is empty' : 'No projects found'}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    {typeFilter === 'trash'
                      ? 'Deleted designs appear here until permanently removed.'
                      : 'Create a design or adjust your active folder/type filter.'}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-5">
                  {activeProjects.map((p) => (
                    <div
                      key={p.id}
                      className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col"
                    >
                      <button
                        type="button"
                        onClick={() => !p.trashed && handleOpenProjectGuarded(p)}
                        className="h-40 w-full bg-slate-100 border-b border-slate-200 overflow-hidden shrink-0 relative"
                      >
                        {renderProjectThumbnail(p)}
                        {p.type === 'video' && !canPro && !p.trashed && (
                          <span className="absolute top-2 right-2 px-2 py-0.5 rounded bg-slate-950/80 text-amber-200 text-[10px] font-semibold flex items-center gap-1">
                            <Lock className="w-3 h-3 text-amber-400" />
                            Pro
                          </span>
                        )}
                      </button>
                      <div className="p-3.5 flex-1 flex flex-col justify-between gap-3">
                        <div className="space-y-1.5">
                        {editingId === p.id ? (
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              if (editingTitle.trim()) onRenameProject(p.id, editingTitle.trim());
                              setEditingId(null);
                            }}
                          >
                            <input
                              autoFocus
                              value={editingTitle}
                              onChange={(e) => setEditingTitle(e.target.value)}
                              onBlur={() => {
                                if (editingTitle.trim()) onRenameProject(p.id, editingTitle.trim());
                                setEditingId(null);
                              }}
                              className="w-full px-2 py-1 text-sm border border-indigo-500 rounded"
                            />
                          </form>
                        ) : (
                          <div className="flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => !p.trashed && handleOpenProjectGuarded(p)}
                              className="text-sm font-semibold text-slate-900 truncate text-left hover:text-indigo-600"
                            >
                              {p.title}
                            </button>
                            {!p.trashed && (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingId(p.id);
                                  setEditingTitle(p.title);
                                }}
                                className="text-[11px] text-slate-500 hover:text-slate-900 shrink-0"
                              >
                                Rename
                              </button>
                            )}
                          </div>
                        )}

                        <div className="text-xs text-slate-500 tabular-nums truncate">
                          {p.categoryLabel} · {p.width}×{p.height} {p.unit}
                        </div>
                        </div>

                        <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                          {p.trashed ? (
                            <div className="grid grid-cols-2 gap-2 w-full">
                              <button
                                type="button"
                                onClick={() => onTrashProject(p.id, false)}
                                className="min-w-0 h-9 px-2.5 text-xs font-medium text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-lg border border-indigo-200 flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors shadow-xs"
                                title="Restore project"
                              >
                                <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                                <span className="truncate">Restore</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeletePermanent(p.id)}
                                className="min-w-0 h-9 px-2.5 text-xs font-medium text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-lg border border-rose-200 flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors shadow-xs"
                                title="Delete permanently"
                              >
                                <Trash2 className="w-3.5 h-3.5 shrink-0" />
                                <span className="truncate">Delete</span>
                              </button>
                            </div>
                          ) : (
                            <>
                              <select
                                value={p.folderId || ''}
                                onChange={(e) => onMoveToFolder(p.id, e.target.value || null)}
                                className="min-w-0 flex-1 max-w-[140px] text-[11px] text-slate-600 bg-slate-50 border border-slate-200 rounded px-2 py-1"
                              >
                                <option value="">No Folder</option>
                                {folders.map((f) => (
                                  <option key={f.id} value={f.id}>
                                    {f.name}
                                  </option>
                                ))}
                              </select>

                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => onDuplicateProject(p.id)}
                                  title="Duplicate"
                                  className="p-1.5 text-slate-500 hover:text-slate-900 rounded hover:bg-slate-100"
                                >
                                  <Copy className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onTrashProject(p.id, true)}
                                  title="Move to trash"
                                  className="p-1.5 text-slate-500 hover:text-rose-600 rounded hover:bg-rose-50"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {section === 'templates' && (
            <section className="space-y-6">
              <div>
                <h1 className="text-2xl font-display font-bold text-slate-900">Templates Gallery</h1>
                <p className="text-xs text-slate-500 mt-1">
                  Start with fully editable layouts across presentations, documents, posters, social media, resumes, and video.
                </p>
              </div>

              <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg max-w-full overflow-x-auto ds-scroll">
                {['All', 'Presentation', 'Social Media', 'Poster & Print', 'Resume', 'Video', 'Document', 'Whiteboard'].map(
                  (cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setTplCategoryFilter(cat)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        tplCategoryFilter === cat
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {cat}
                    </button>
                  )
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-5">
                {filteredTemplates.map((tpl) => {
                  const firstImg = tpl.pages[0]?.elements.find((e) => e.type === 'image') as
                    | { src: string }
                    | undefined;
                  const reqTier = getRequiredTierForTemplate(tpl);
                  const locked = !hasTierAccess(membership.tier, reqTier);
                  return (
                    <div
                      key={tpl.id}
                      className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col"
                    >
                      <div
                        className="h-48 relative flex items-center justify-center p-6 border-b border-slate-200"
                        style={{ backgroundColor: tpl.pages[0]?.background || '#F8FAFC' }}
                      >
                        {firstImg && (
                          <img
                            src={firstImg.src}
                            alt={tpl.title}
                            referrerPolicy="no-referrer"
                            className="absolute inset-0 w-full h-full object-cover opacity-50"
                          />
                        )}
                        {reqTier !== 'starter' && (
                          <span className="absolute top-3 right-3 z-10 text-[10px] font-semibold text-white bg-slate-950/75 border border-white/20 px-2 py-0.5 rounded flex items-center gap-1">
                            {locked && <Lock className="w-3 h-3 text-amber-400" />}
                            {reqTier === 'pro' ? 'Pro' : 'Intermediate'}
                          </span>
                        )}
                        <div className="relative z-10 text-center bg-slate-950/60 px-4 py-2 rounded-lg text-white">
                          <div className="text-sm font-semibold">{tpl.title}</div>
                        </div>
                      </div>
                      <div className="p-4 flex items-center justify-between gap-3">
                        <div>
                          <div className="text-sm font-semibold text-slate-900">{tpl.title}</div>
                          <div className="text-xs text-slate-500 mt-0.5 tabular-nums">
                            {tpl.category} · {tpl.width}×{tpl.height} px
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            if (locked) {
                              onOpenMembership(
                                reqTier === 'pro'
                                  ? `"${tpl.title}" uses HD video timeline tools and requires Pro ($100/month).`
                                  : `"${tpl.title}" is part of the full template gallery unlocked in Intermediate ($50/month).`,
                                reqTier === 'pro' ? 'pro' : 'intermediate'
                              );
                              return;
                            }
                            onCreateFromTemplate(tpl);
                          }}
                          className={`px-3.5 py-2 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                            locked
                              ? 'bg-slate-900 hover:bg-slate-800 text-white'
                              : 'bg-indigo-600 hover:bg-indigo-700 text-white'
                          }`}
                        >
                          {locked && <Lock className="w-3 h-3 text-amber-400" />}
                          <span>{locked ? 'Unlock' : 'Use Template'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {section === 'brand' && activeBrand && (
            <section className="max-w-4xl space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-display font-bold text-slate-900">Brand Kit</h1>
                  <p className="text-xs text-slate-500 mt-1">
                    Save reusable color palettes, typography pairings, and brand logos accessible inside every editor.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (!canPro) {
                      onOpenMembership(
                        'Creating multiple unlimited Brand Kits requires Pro ($100/month). Intermediate ($50/month) includes 1 editable Brand Kit.',
                        'pro'
                      );
                      return;
                    }
                    const newKit: BrandKit = {
                      id: uid('brand'),
                      name: `Brand Kit ${brandKits.length + 1}`,
                      colors: ['#0F172A', '#4F46E5', '#10B981', '#F8FAFC'],
                      fonts: {
                        heading: 'Outfit',
                        subheading: 'Plus Jakarta Sans',
                        body: 'DM Sans',
                      },
                      logos: [],
                    };
                    onUpdateBrandKits([...brandKits, newKit]);
                    setSelectedBrandId(newKit.id);
                  }}
                  className="px-3.5 py-2 text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  {!canPro ? <Lock className="w-3.5 h-3.5 text-amber-300" /> : <Plus className="w-3.5 h-3.5" />}
                  <span>New Brand Kit</span>
                </button>
              </div>

              {!canIntermediate && (
                <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs text-amber-900">
                    Customizing brand color palettes, typography, and logos requires{' '}
                    <span className="font-semibold">Intermediate ($50/month)</span>. Creating unlimited Brand Kits requires{' '}
                    <span className="font-semibold">Pro ($100/month)</span>.
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenMembership(
                        'Custom brand palettes & typography require Intermediate ($50/month) or Pro ($100/month).',
                        'intermediate'
                      )
                    }
                    className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-lg whitespace-nowrap"
                  >
                    Upgrade ($50/mo)
                  </button>
                </div>
              )}

              {/* Brand Kit Switcher */}
              <div className="flex flex-wrap items-center gap-2">
                {visibleBrandKits.map((bk) => (
                  <button
                    key={bk.id}
                    type="button"
                    onClick={() => setSelectedBrandId(bk.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                      bk.id === activeBrand.id
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-700 font-semibold'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {bk.name}
                  </button>
                ))}
                {!canPro && brandKits.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      onOpenMembership(
                        'Unlimited Brand Kits require Pro ($100/month).',
                        'pro'
                      )
                    }
                    className="px-3 py-1.5 text-xs font-medium rounded-lg border border-dashed border-slate-300 text-slate-500 hover:border-indigo-400 flex items-center gap-1"
                  >
                    <Lock className="w-3 h-3 text-amber-600" />
                    <span>+{brandKits.length - 1} more in Pro</span>
                  </button>
                )}
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-6">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div className="flex-1 min-w-[200px]">
                    <label className="block text-xs font-medium text-slate-600 mb-1.5">Brand Kit Name</label>
                    <input
                      type="text"
                      value={activeBrand.name}
                      onChange={(e) => {
                        if (!canIntermediate) {
                          onOpenMembership(
                            'Editing brand palettes requires Intermediate ($50/month) or Pro ($100/month).',
                            'intermediate'
                          );
                          return;
                        }
                        onUpdateBrandKits(
                          brandKits.map((bk) =>
                            bk.id === activeBrand.id ? { ...bk, name: e.target.value } : bk
                          )
                        );
                      }}
                      className="px-3 py-2 text-sm border border-slate-300 rounded-lg w-full max-w-sm"
                    />
                  </div>
                  {canPro && brandKits.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        const next = brandKits.filter((bk) => bk.id !== activeBrand.id);
                        onUpdateBrandKits(next);
                        setSelectedBrandId(next[0]?.id || '');
                      }}
                      className="px-3 py-2 text-xs font-medium text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-lg border border-rose-200 flex items-center gap-1.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete Kit</span>
                    </button>
                  )}
                </div>

                {/* Colors */}
                <div className="space-y-3">
                  <div className="text-sm font-semibold text-slate-900">Brand Color Palette</div>
                  <div className="flex flex-wrap items-center gap-3">
                    {activeBrand.colors.map((hex, i) => (
                      <div key={i} className="flex items-center gap-2 border border-slate-200 rounded-lg p-1.5 bg-slate-50">
                        <span
                          className="w-7 h-7 rounded border border-black/10"
                          style={{ backgroundColor: hex }}
                        />
                        <span className="text-xs font-mono-tabular text-slate-700">{hex}</span>
                        <button
                          type="button"
                          onClick={() => {
                            if (!canIntermediate) {
                              onOpenMembership(
                                'Editing brand palettes requires Intermediate ($50/month) or Pro ($100/month).',
                                'intermediate'
                              );
                              return;
                            }
                            onUpdateBrandKits(
                              brandKits.map((bk) =>
                                bk.id === activeBrand.id
                                  ? { ...bk, colors: bk.colors.filter((_, idx) => idx !== i) }
                                  : bk
                              )
                            );
                          }}
                          className="text-xs text-slate-400 hover:text-rose-600 px-1"
                        >
                          ×
                        </button>
                      </div>
                    ))}

                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="color"
                        value={newHex}
                        onChange={(e) => setNewHex(e.target.value)}
                        className="w-9 h-9 rounded cursor-pointer border border-slate-300 shrink-0"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!canIntermediate) {
                            onOpenMembership(
                              'Editing brand palettes requires Intermediate ($50/month) or Pro ($100/month).',
                              'intermediate'
                            );
                            return;
                          }
                          onUpdateBrandKits(
                            brandKits.map((bk) =>
                              bk.id === activeBrand.id
                                ? { ...bk, colors: [...bk.colors, newHex.toUpperCase()] }
                                : bk
                            )
                          );
                        }}
                        className="px-3 py-2 text-xs font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 whitespace-nowrap"
                      >
                        Add Swatch
                      </button>
                    </div>
                  </div>
                </div>

                {/* Brand Fonts */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t border-slate-100">
                  {(['heading', 'subheading', 'body'] as const).map((role) => (
                    <div key={role}>
                      <label className="block text-xs font-medium text-slate-600 capitalize mb-1.5">
                        {role} Font
                      </label>
                      <select
                        value={activeBrand.fonts[role]}
                        onChange={(e) => {
                          if (!canIntermediate) {
                            onOpenMembership(
                              'Customizing brand typography requires Intermediate ($50/month) or Pro ($100/month).',
                              'intermediate'
                            );
                            return;
                          }
                          const font = e.target.value;
                          loadGoogleFont(font);
                          onUpdateBrandKits(
                            brandKits.map((bk) =>
                              bk.id === activeBrand.id
                                ? { ...bk, fonts: { ...bk.fonts, [role]: font } }
                                : bk
                            )
                          );
                        }}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                      >
                        {STUDIO_FONTS.map((f) => (
                          <option key={f.name} value={f.name}>
                            {f.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>

                {/* Brand Logos */}
                <div className="space-y-3 pt-4 border-t border-slate-100">
                  <div className="flex items-center justify-between">
                    <div className="text-sm font-semibold text-slate-900">Brand Logos</div>
                    <input
                      ref={logoInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleUploadLogo}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!canIntermediate) {
                          onOpenMembership(
                            'Uploading brand logos requires Intermediate ($50/month) or Pro ($100/month).',
                            'intermediate'
                          );
                          return;
                        }
                        logoInputRef.current?.click();
                      }}
                      className="px-3 py-1.5 text-xs font-medium bg-slate-900 text-white rounded-lg flex items-center gap-1.5"
                    >
                      {!canIntermediate ? <Lock className="w-3.5 h-3.5 text-amber-400" /> : <Upload className="w-3.5 h-3.5" />}
                      Upload Logo
                    </button>
                  </div>
                  {activeBrand.logos.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      No logos uploaded yet. Upload PNG or SVG logos to insert them onto any canvas in one click.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-3">
                      {activeBrand.logos.map((logo, idx) => (
                        <div key={idx} className="w-24 h-24 rounded-lg border border-slate-200 p-2 bg-checkerboard relative">
                          <img src={logo} alt="Brand logo" className="w-full h-full object-contain" />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </section>
          )}

          {section === 'mockups' && (
            <section className="max-w-5xl space-y-6">
              <div>
                <h1 className="text-2xl font-display font-bold text-slate-900">Mockup Studio</h1>
                <p className="text-xs text-slate-500 mt-1">
                  Wrap any screenshot, product photo, or artwork inside calibrated device frames and send it straight to the editor.
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-6 items-stretch">
                <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-5">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-2">Device Frame</label>
                    <div className="grid grid-cols-2 gap-2">
                      {(
                        [
                          ['laptop', 'Laptop', Monitor],
                          ['phone', 'Smartphone', Smartphone],
                          ['tablet', 'Tablet', Tablet],
                          ['poster', 'Poster Frame', ImageIcon],
                        ] as [ImageFrameShape, string, React.ElementType][]
                      ).map(([id, label, Icon]) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setMockupFrame(id)}
                          className={`p-2.5 rounded-lg border text-xs font-medium flex items-center gap-2 transition-colors ${
                            mockupFrame === id
                              ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                              : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                          <span>{label}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-xs font-medium text-slate-600">Artwork / Photo</label>
                      <input
                        ref={mockupUploadRef}
                        type="file"
                        accept="image/*"
                        onChange={handleMockupFileUpload}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => mockupUploadRef.current?.click()}
                        className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
                      >
                        Upload image
                      </button>
                    </div>
                    <div className="grid grid-cols-4 gap-2">
                      {uploads
                        .filter((u) => u.type === 'image')
                        .slice(0, 8)
                        .map((u) => (
                          <button
                            key={u.id}
                            type="button"
                            onClick={() => setMockupImage(u.src)}
                            className={`h-14 rounded-lg overflow-hidden border-2 ${
                              mockupImage === u.src ? 'border-indigo-600' : 'border-transparent'
                            }`}
                          >
                            <img
                              src={u.src}
                              alt={u.name}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          </button>
                        ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-2">Backdrop Surface</label>
                    <div className="flex items-center gap-2">
                      {['#E2E8F0', '#0F172A', '#F8FAFC', '#FEF3C7', '#DBEAFE'].map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setMockupBg(c)}
                          className={`w-7 h-7 rounded-full border ${
                            mockupBg === c ? 'ring-2 ring-indigo-600 ring-offset-2' : 'border-slate-300'
                          }`}
                          style={{ backgroundColor: c }}
                        />
                      ))}
                      <input
                        type="color"
                        value={mockupBg}
                        onChange={(e) => setMockupBg(e.target.value)}
                        className="w-8 h-8 rounded border border-slate-300 cursor-pointer"
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      if (!canPro) {
                        onOpenMembership(
                          'Creating & exporting device mockups requires Pro ($100/month).',
                          'pro'
                        );
                        return;
                      }
                      onCreateMockupProject(mockupFrame, mockupImage, mockupBg);
                    }}
                    className="w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-lg flex items-center justify-center gap-2"
                  >
                    {!canPro ? (
                      <Lock className="w-4 h-4 text-amber-300" />
                    ) : (
                      <Layers className="w-4 h-4" />
                    )}
                    <span>{canPro ? 'Open in Canvas Editor' : 'Unlock Mockup Studio (Pro $100/mo)'}</span>
                  </button>
                </div>

                {/* Live Mockup Preview */}
                <div
                  className="rounded-xl border border-slate-200 flex items-center justify-center p-5 sm:p-10 min-h-[280px] sm:min-h-[420px] overflow-hidden"
                  style={{ backgroundColor: mockupBg }}
                >
                  {mockupFrame === 'laptop' && (
                    <div className="w-full max-w-lg flex flex-col items-center">
                      <div className="w-[88%] aspect-16/10 bg-slate-900 rounded-t-2xl p-2 sm:p-3 border-2 border-slate-700 shadow-2xl">
                        <img
                          src={mockupImage}
                          alt="Laptop mockup"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover rounded-md"
                        />
                      </div>
                      <div className="w-full h-4 bg-gradient-to-b from-slate-300 to-slate-400 rounded-b-xl border-t border-slate-500" />
                    </div>
                  )}
                  {mockupFrame === 'phone' && (
                    <div className="w-full max-w-[224px] aspect-9/19 bg-slate-900 rounded-[36px] p-3 border-4 border-slate-700 shadow-2xl flex flex-col items-center">
                      <div className="w-16 h-3 bg-black rounded-full mb-2.5" />
                      <img
                        src={mockupImage}
                        alt="Phone mockup"
                        referrerPolicy="no-referrer"
                        className="w-full flex-1 object-cover rounded-[24px]"
                      />
                    </div>
                  )}
                  {mockupFrame === 'tablet' && (
                    <div className="w-full max-w-sm aspect-4/3 bg-slate-900 rounded-[24px] p-3 sm:p-3.5 border-2 border-slate-700 shadow-2xl">
                      <img
                        src={mockupImage}
                        alt="Tablet mockup"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover rounded-[14px]"
                      />
                    </div>
                  )}
                  {mockupFrame === 'poster' && (
                    <div className="w-full max-w-[280px] aspect-3/4 bg-white p-3 sm:p-4 border-[8px] sm:border-[10px] border-slate-900 shadow-2xl">
                      <img
                        src={mockupImage}
                        alt="Poster mockup"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}
                </div>
              </div>
            </section>
          )}
        </div>
      </main>

      <CustomSizeModal
        open={customModalOpen}
        membershipTier={membership.tier}
        onRequireUpgrade={(notice, tier) => onOpenMembership(notice, tier)}
        onClose={() => setCustomModalOpen(false)}
        onCreate={(width, height, unit, type, title) =>
          onCreateBlank({
            title,
            type,
            categoryLabel: `Custom (${width}×${height})`,
            width,
            height,
            unit,
          })
        }
      />
    </div>
  );
};
