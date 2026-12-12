import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AudioTrackItem,
  BrandKit,
  DEFAULT_FILTERS,
  DesignElement,
  DocBlock,
  Folder,
  ImageElement,
  ImageFrameShape,
  MembershipState,
  MembershipTier,
  PageData,
  Project,
  ProjectType,
  ProjectVersion,
  TemplateDefinition,
  UnitType,
  UploadedAsset,
  VideoElement,
} from './types/studio';
import { cloneDocBlocks, clonePages, uid } from './data/templates';
import { DEFAULT_MEMBERSHIP, loadWorkspace, saveWorkspace } from './utils/storage';
import { normalizeMembership } from './utils/membership';
import { loadAllStudioFonts, loadGoogleFont } from './utils/googleFonts';
import { generateSampleVideoClip, getCachedSampleVideo } from './utils/sampleVideo';
import { HomeDashboard } from './components/HomeDashboard';
import { TopHeaderBar } from './components/TopHeaderBar';
import { LeftRailAndDrawer } from './components/LeftRailAndDrawer';
import { ContextualToolbar } from './components/ContextualToolbar';
import { CanvasEditor, DrawToolState } from './components/CanvasEditor';
import { VideoTimeline } from './components/VideoTimeline';
import { DocsEditor } from './components/DocsEditor';
import { WhiteboardEditor } from './components/WhiteboardEditor';
import { PresentationModal } from './components/PresentationModal';
import { ExportModal } from './components/ExportModal';
import { CustomSizeModal } from './components/CustomSizeModal';
import { MembershipModal } from './components/MembershipModal';

interface HistorySnapshot {
  pages: PageData[];
  docBlocks: DocBlock[];
}

export default function App() {
  const [loaded, setLoaded] = useState(false);
  const [projects, setProjects] = useState<Project[]>([]);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [brandKits, setBrandKits] = useState<BrandKit[]>([]);
  const [uploads, setUploads] = useState<UploadedAsset[]>([]);
  const [membership, setMembership] = useState<MembershipState>({ ...DEFAULT_MEMBERSHIP });

  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [activePageIndex, setActivePageIndex] = useState(0);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [zoom, setZoom] = useState(0.5);

  // Canvas guides & overlays
  const [showRulers, setShowRulers] = useState(true);
  const [showMargins, setShowMargins] = useState(false);
  const [showBleed, setShowBleed] = useState(false);
  const [snapToGrid, setSnapToGrid] = useState(false);

  // Undo / Redo stacks
  const [past, setPast] = useState<HistorySnapshot[]>([]);
  const [future, setFuture] = useState<HistorySnapshot[]>([]);

  // Tool modes
  const [drawState, setDrawState] = useState<DrawToolState>({
    active: false,
    tool: 'pen',
    color: '#0F172A',
    size: 6,
  });
  const [copiedStyle, setCopiedStyle] = useState<Partial<DesignElement> | null>(null);
  const [croppingId, setCroppingId] = useState<string | null>(null);

  // Modals & Notices
  const [presentOpen, setPresentOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [newDesignModalOpen, setNewDesignModalOpen] = useState(false);
  const [membershipModalOpen, setMembershipModalOpen] = useState(false);
  const [membershipNotice, setMembershipNotice] = useState<string | null>(null);
  const [membershipSuggestedTier, setMembershipSuggestedTier] = useState<
    Exclude<MembershipTier, 'starter'> | null
  >(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const [fitRequestKey, setFitRequestKey] = useState(0);

  const openMembershipModal = useCallback(
    (notice?: string, suggestedTier?: Exclude<MembershipTier, 'starter'>) => {
      setMembershipNotice(notice || null);
      setMembershipSuggestedTier(suggestedTier || null);
      setMembershipModalOpen(true);
    },
    []
  );

  // Video Timeline Playback
  const [isPlaying, setIsPlaying] = useState(false);
  const [playheadTime, setPlayheadTime] = useState(0);
  const playheadRef = useRef(0);
  playheadRef.current = playheadTime;
  const audioPlayersRef = useRef<Map<string, HTMLAudioElement>>(new Map());
  const videoDomMapRef = useRef<Map<string, HTMLVideoElement>>(new Map());
  const docContainerRef = useRef<HTMLDivElement | null>(null);

  // Load workspace from IndexedDB / LocalStorage and generate built-in sample video
  useEffect(() => {
    let active = true;
    loadWorkspace().then((ws) => {
      if (!active) return;
      const cleanUploads = (ws.uploads || []).filter((u) => u.id !== 'sample-motion-video');
      setProjects(ws.projects);
      setFolders(ws.folders);
      setBrandKits(ws.brandKits);
      setUploads(cleanUploads);
      setMembership(normalizeMembership(ws.membership));
      setLoaded(true);

      generateSampleVideoClip(3).then(({ src, duration }) => {
        if (!active || !src) return;
        const sampleAsset: UploadedAsset = {
          id: 'sample-motion-video',
          name: 'Kinetic Motion Reel (Sample Video)',
          type: 'video',
          src,
          duration,
          createdAt: 1700000005000,
        };
        setUploads((prev) => [
          sampleAsset,
          ...prev.filter((u) => u.id !== 'sample-motion-video'),
        ]);
        // Refresh any saved project referencing the built-in sample video across reloads
        setProjects((prev) =>
          prev.map((proj) => {
            let changed = false;
            const nextPages = proj.pages.map((pg) => ({
              ...pg,
              elements: pg.elements.map((el) => {
                if (
                  el.type === 'video' &&
                  el.name === 'Kinetic Motion Reel (Sample Video)' &&
                  (!el.src || el.src.startsWith('blob:'))
                ) {
                  changed = true;
                  return { ...el, src, duration, trimEnd: el.trimEnd || duration };
                }
                return el;
              }),
            }));
            return changed ? { ...proj, pages: nextPages } : proj;
          })
        );
      });
    });
    loadAllStudioFonts();
    return () => {
      active = false;
    };
  }, []);

  // Persist workspace automatically when state updates (strip ephemeral blob sample entry)
  useEffect(() => {
    if (!loaded) return;
    const timer = setTimeout(() => {
      saveWorkspace({
        projects,
        folders,
        brandKits,
        uploads: uploads.filter((u) => u.id !== 'sample-motion-video'),
        membership,
      });
    }, 350);
    return () => clearTimeout(timer);
  }, [loaded, projects, folders, brandKits, uploads, membership]);

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) || null,
    [projects, activeProjectId]
  );

  // Load fonts used by active project
  useEffect(() => {
    if (!activeProject) return;
    activeProject.pages.forEach((pg) =>
      pg.elements.forEach((el) => {
        if (el.type === 'text' || el.type === 'chart' || el.type === 'table') {
          loadGoogleFont(el.fontFamily);
        }
      })
    );
  }, [activeProject]);

  const activePage = activeProject?.pages[activePageIndex] || activeProject?.pages[0];

  const selectedElements = useMemo(() => {
    if (!activePage) return [];
    return activePage.elements.filter((e) => selectedIds.includes(e.id));
  }, [activePage, selectedIds]);

  const pushHistory = useCallback((proj: Project) => {
    setPast((prev) => [
      ...prev.slice(-34),
      { pages: clonePages(proj.pages), docBlocks: cloneDocBlocks(proj.docBlocks) },
    ]);
    setFuture([]);
  }, []);

  const updateActiveProject = useCallback(
    (updater: (p: Project) => Project, recordHistory = true) => {
      setProjects((prev) =>
        prev.map((p) => {
          if (p.id !== activeProjectId) return p;
          if (recordHistory) pushHistory(p);
          return { ...updater(p), updatedAt: Date.now() };
        })
      );
    },
    [activeProjectId, pushHistory]
  );

  const openProject = (id: string) => {
    setActiveProjectId(id);
    setActivePageIndex(0);
    setSelectedIds([]);
    setPast([]);
    setFuture([]);
    setIsPlaying(false);
    setPlayheadTime(0);
    setCroppingId(null);
    setCopiedStyle(null);
    setDrawState((d) => ({ ...d, active: false }));
  };

  const handleUndo = useCallback(() => {
    if (!activeProject || past.length === 0) return;
    const last = past[past.length - 1];
    setPast((p) => p.slice(0, -1));
    setFuture((f) => [
      { pages: clonePages(activeProject.pages), docBlocks: cloneDocBlocks(activeProject.docBlocks) },
      ...f,
    ]);
    setProjects((prev) =>
      prev.map((p) =>
        p.id === activeProject.id
          ? { ...p, pages: last.pages, docBlocks: last.docBlocks, updatedAt: Date.now() }
          : p
      )
    );
    setSelectedIds([]);
  }, [activeProject, past]);

  const handleRedo = useCallback(() => {
    if (!activeProject || future.length === 0) return;
    const nextSnap = future[0];
    setFuture((f) => f.slice(1));
    setPast((p) => [
      ...p,
      { pages: clonePages(activeProject.pages), docBlocks: cloneDocBlocks(activeProject.docBlocks) },
    ]);
    setProjects((prev) =>
      prev.map((p) =>
        p.id === activeProject.id
          ? { ...p, pages: nextSnap.pages, docBlocks: nextSnap.docBlocks, updatedAt: Date.now() }
          : p
      )
    );
    setSelectedIds([]);
  }, [activeProject, future]);

  const createBlankProject = (opts: {
    title: string;
    type: ProjectType;
    categoryLabel: string;
    width: number;
    height: number;
    unit?: UnitType;
  }) => {
    const now = Date.now();
    const projId = uid('proj');
    const cachedSample = opts.type === 'video' ? getCachedSampleVideo() : null;
    const isPortrait = opts.height > opts.width;

    const buildVideoPages = (): PageData[] => {
      const sampleSrc = cachedSample?.src || '';
      const sampleDur = cachedSample?.duration || 3;
      const vidW = Math.round(opts.width * (isPortrait ? 0.86 : 0.56));
      const vidH = Math.round((vidW * 9) / 16);
      const vidX = Math.round((opts.width - vidW) / 2);
      const vidY = isPortrait
        ? Math.round((opts.height - vidH) / 2)
        : Math.round(opts.height * 0.26);

      return [
        {
          id: uid('scene'),
          name: 'Scene 1 — Intro',
          background: '#0F172A',
          elements: [
            {
              id: uid('txt'),
              name: 'Scene Title',
              type: 'text',
              x: Math.round(opts.width * 0.08),
              y: Math.round(opts.height * (isPortrait ? 0.1 : 0.08)),
              width: Math.round(opts.width * 0.84),
              height: Math.round(opts.height * 0.14),
              rotation: 0,
              opacity: 1,
              locked: false,
              visible: true,
              text: isPortrait ? 'Vertical Story Reel' : 'Widescreen Showcase',
              fontFamily: 'Outfit',
              fontSize: Math.round(Math.min(opts.width, opts.height) * 0.068),
              fill: '#F8FAFC',
              highlightColor: 'transparent',
              bold: true,
              italic: false,
              underline: false,
              strikethrough: false,
              uppercase: false,
              align: 'center',
              listType: 'none',
              lineHeight: 1.12,
              letterSpacing: -1,
              effect: 'none',
              effectColor: '#000000',
              curveRadius: 0,
              animation: { preset: 'rise', speed: 'normal', direction: 'up' },
            },
            {
              id: 'v1-sample-vid',
              name: 'Kinetic Motion Reel (Sample Video)',
              type: 'video',
              x: vidX,
              y: vidY,
              width: vidW,
              height: vidH,
              rotation: 0,
              opacity: 1,
              locked: false,
              visible: true,
              src: sampleSrc,
              duration: sampleDur,
              trimStart: 0,
              trimEnd: sampleDur,
              playbackRate: 1,
              muted: false,
              volume: 1,
              flipX: false,
              flipY: false,
              borderRadius: 24,
              filters: { ...DEFAULT_FILTERS },
            } as VideoElement,
            {
              id: uid('txt'),
              name: 'Format Badge',
              type: 'text',
              x: Math.round(opts.width * 0.1),
              y: Math.round(vidY + vidH + opts.height * 0.045),
              width: Math.round(opts.width * 0.8),
              height: 60,
              rotation: 0,
              opacity: 0.85,
              locked: false,
              visible: true,
              text: `${opts.width} × ${opts.height} PX · ${isPortrait ? '9:16 PORTRAIT' : '16:9 WIDESCREEN'}`,
              fontFamily: 'JetBrains Mono',
              fontSize: Math.round(Math.min(opts.width, opts.height) * 0.024),
              fill: '#93C5FD',
              highlightColor: 'transparent',
              bold: true,
              italic: false,
              underline: false,
              strikethrough: false,
              uppercase: true,
              align: 'center',
              listType: 'none',
              lineHeight: 1.3,
              letterSpacing: 2,
              effect: 'none',
              effectColor: '#000000',
              curveRadius: 0,
              animation: { preset: 'fade', speed: 'normal', direction: 'up' },
            },
          ],
          notes: '',
          durationSec: 3.5,
          transition: 'fade',
        },
        {
          id: uid('scene'),
          name: 'Scene 2 — Outro',
          background: '#1E293B',
          elements: [
            {
              id: uid('txt'),
              name: 'Outro Headline',
              type: 'text',
              x: Math.round(opts.width * 0.1),
              y: Math.round(opts.height * 0.38),
              width: Math.round(opts.width * 0.8),
              height: Math.round(opts.height * 0.24),
              rotation: 0,
              opacity: 1,
              locked: false,
              visible: true,
              text: 'Crafted in DesignStudio',
              fontFamily: 'Outfit',
              fontSize: Math.round(Math.min(opts.width, opts.height) * 0.068),
              fill: '#FFFFFF',
              highlightColor: 'transparent',
              bold: true,
              italic: false,
              underline: false,
              strikethrough: false,
              uppercase: false,
              align: 'center',
              listType: 'none',
              lineHeight: 1.15,
              letterSpacing: -1,
              effect: 'none',
              effectColor: '#000000',
              curveRadius: 0,
              animation: { preset: 'pop', speed: 'normal', direction: 'up' },
            },
          ],
          notes: '',
          durationSec: 3,
          transition: 'slide',
        },
      ];
    };

    const newProj: Project = {
      id: projId,
      title: opts.title,
      type: opts.type,
      categoryLabel: opts.categoryLabel,
      folderId: null,
      width: opts.width,
      height: opts.height,
      unit: opts.unit || 'px',
      pages:
        opts.type === 'doc'
          ? []
          : opts.type === 'video'
            ? buildVideoPages()
            : [
                {
                  id: uid('page'),
                  name: opts.type === 'presentation' ? 'Slide 1' : 'Page 1',
                  background: '#FFFFFF',
                  elements: [],
                  notes: '',
                  durationSec: 4,
                  transition: 'fade',
                },
              ],
      docBlocks:
        opts.type === 'doc'
          ? [
              {
                id: uid('db'),
                type: 'title',
                content: opts.title,
                fontFamily: 'Outfit',
                fontSize: 34,
                color: '#0F172A',
                bold: true,
              },
              {
                id: uid('db'),
                type: 'paragraph',
                content: 'Start writing or type "/" to insert headings, tables, charts, images, and banners.',
                fontFamily: 'Plus Jakarta Sans',
                fontSize: 16,
                color: '#334155',
                lineHeight: 1.65,
              },
            ]
          : [],
      docPageBreak: true,
      audioTracks: [],
      whiteboard: { panX: 0, panY: 0, zoom: 1 },
      versions: [],
      createdAt: now,
      updatedAt: now,
      trashed: false,
    };

    setProjects((prev) => [newProj, ...prev]);
    openProject(projId);

    if (opts.type === 'video' && !cachedSample) {
      generateSampleVideoClip(3).then(({ src, duration }) => {
        if (!src) return;
        setProjects((prev) =>
          prev.map((p) =>
            p.id === projId
              ? {
                  ...p,
                  pages: p.pages.map((pg) => ({
                    ...pg,
                    elements: pg.elements.map((el) =>
                      el.id === 'v1-sample-vid' && el.type === 'video'
                        ? { ...el, src, duration, trimEnd: duration }
                        : el
                    ),
                  })),
                }
              : p
          )
        );
      });
    }
  };

  const prepareTemplatePages = useCallback((tpl: TemplateDefinition): PageData[] => {
    const pages = clonePages(tpl.pages);
    if ((tpl.id === 'tpl-video-reel' || tpl.id === 'tpl-vertical-reel') && pages[0]) {
      const cached = getCachedSampleVideo();
      const sampleSrc = cached?.src || '';
      const sampleDur = cached?.duration || 3;
      const isPortrait = tpl.height > tpl.width;
      const vidW = isPortrait ? 920 : 1080;
      const vidH = Math.round((vidW * 9) / 16);
      pages[0] = {
        ...pages[0],
        elements: [
          ...pages[0].elements.map((el) => {
            if (el.id === 'v1-bg-img') return { ...el, opacity: 0.25 };
            if (el.id === 'v1-title' && el.type === 'text') {
              return { ...el, y: 80, height: 120, fontSize: 72 };
            }
            return el;
          }),
          {
            id: 'v1-sample-vid',
            name: 'Kinetic Motion Reel (Sample Video)',
            type: 'video',
            x: Math.round((tpl.width - vidW) / 2),
            y: isPortrait ? Math.round((tpl.height - vidH) / 2) : 250,
            width: vidW,
            height: vidH,
            rotation: 0,
            opacity: 1,
            locked: false,
            visible: true,
            src: sampleSrc,
            duration: sampleDur,
            trimStart: 0,
            trimEnd: sampleDur,
            playbackRate: 1,
            muted: false,
            volume: 1,
            flipX: false,
            flipY: false,
            borderRadius: 24,
            filters: { ...DEFAULT_FILTERS },
          } as VideoElement,
        ],
      };
    }
    return pages;
  }, []);

  const createFromTemplate = (tpl: TemplateDefinition) => {
    const now = Date.now();
    const projId = uid('proj');
    const newProj: Project = {
      id: projId,
      title: tpl.title,
      type: tpl.projectType,
      categoryLabel: tpl.category,
      folderId: null,
      width: tpl.width,
      height: tpl.height,
      unit: tpl.unit,
      pages: prepareTemplatePages(tpl),
      docBlocks: cloneDocBlocks(tpl.docBlocks || []),
      docPageBreak: true,
      audioTracks: [],
      whiteboard: { panX: 0, panY: 0, zoom: 1 },
      versions: [],
      createdAt: now,
      updatedAt: now,
      trashed: false,
    };
    setProjects((prev) => [newProj, ...prev]);
    openProject(projId);

    if ((tpl.id === 'tpl-video-reel' || tpl.id === 'tpl-vertical-reel') && !getCachedSampleVideo()) {
      generateSampleVideoClip(3).then(({ src, duration }) => {
        if (!src) return;
        setProjects((prev) =>
          prev.map((p) =>
            p.id === projId
              ? {
                  ...p,
                  pages: p.pages.map((pg) => ({
                    ...pg,
                    elements: pg.elements.map((el) =>
                      el.id === 'v1-sample-vid' && el.type === 'video'
                        ? { ...el, src, duration, trimEnd: duration }
                        : el
                    ),
                  })),
                }
              : p
          )
        );
      });
    }
  };

  const createMockupProject = (frame: ImageFrameShape, imageSrc: string, bgColor: string) => {
    const now = Date.now();
    const frameW = frame === 'phone' ? 460 : 1120;
    const frameH = frame === 'phone' ? 880 : 760;
    const el: ImageElement = {
      id: uid('mockup'),
      name: `${frame} Mockup`,
      type: 'image',
      x: Math.round((1920 - frameW) / 2),
      y: Math.round((1080 - frameH) / 2),
      width: frameW,
      height: frameH,
      rotation: 0,
      opacity: 1,
      locked: false,
      visible: true,
      src: imageSrc,
      flipX: false,
      flipY: false,
      borderRadius: 0,
      stroke: 'transparent',
      strokeWidth: 0,
      frameShape: frame,
      crop: { x: 0, y: 0, w: 100, h: 100 },
      filters: { ...DEFAULT_FILTERS },
    };
    const newProj: Project = {
      id: uid('proj'),
      title: `Device Mockup (${frame})`,
      type: 'design',
      categoryLabel: 'Device Mockup (1920×1080)',
      folderId: null,
      width: 1920,
      height: 1080,
      unit: 'px',
      pages: [
        {
          id: uid('page'),
          name: 'Mockup Scene',
          background: bgColor,
          elements: [el],
          notes: '',
          durationSec: 4,
          transition: 'none',
        },
      ],
      docBlocks: [],
      docPageBreak: true,
      audioTracks: [],
      whiteboard: { panX: 0, panY: 0, zoom: 1 },
      versions: [],
      createdAt: now,
      updatedAt: now,
      trashed: false,
    };
    setProjects((prev) => [newProj, ...prev]);
    openProject(newProj.id);
  };

  // Element manipulation helpers
  const updatePage = useCallback(
    (pageIdx: number, updater: (p: PageData) => PageData, recordHistory = true) => {
      updateActiveProject(
        (proj) => ({
          ...proj,
          pages: proj.pages.map((pg, idx) => (idx === pageIdx ? updater(pg) : pg)),
        }),
        recordHistory
      );
    },
    [updateActiveProject]
  );

  const updateElement = useCallback(
    (elId: string, updater: (el: DesignElement) => DesignElement, recordHistory = true) => {
      updatePage(
        activePageIndex,
        (pg) => ({
          ...pg,
          elements: pg.elements.map((el) => (el.id === elId ? updater(el) : el)),
        }),
        recordHistory
      );
    },
    [activePageIndex, updatePage]
  );

  const addElement = useCallback(
    (el: DesignElement) => {
      updatePage(activePageIndex, (pg) => ({ ...pg, elements: [...pg.elements, el] }), true);
      setSelectedIds([el.id]);
    },
    [activePageIndex, updatePage]
  );

  const addElementsBatch = useCallback(
    (els: DesignElement[]) => {
      updatePage(activePageIndex, (pg) => ({ ...pg, elements: [...pg.elements, ...els] }), true);
      setSelectedIds(els.map((e) => e.id));
    },
    [activePageIndex, updatePage]
  );

  const deleteSelected = useCallback(() => {
    if (selectedIds.length === 0) return;
    updatePage(
      activePageIndex,
      (pg) => ({
        ...pg,
        elements: pg.elements.filter((el) => !selectedIds.includes(el.id)),
      }),
      true
    );
    setSelectedIds([]);
  }, [activePageIndex, selectedIds, updatePage]);

  const duplicateSelected = useCallback(() => {
    if (!activePage || selectedIds.length === 0) return;
    const clones = activePage.elements
      .filter((el) => selectedIds.includes(el.id))
      .map((el) => ({
        ...JSON.parse(JSON.stringify(el)),
        id: uid('el'),
        x: el.x + 28,
        y: el.y + 28,
      })) as DesignElement[];
    addElementsBatch(clones);
  }, [activePage, selectedIds, addElementsBatch]);

  const handleGroupToggle = useCallback(() => {
    if (!activePage || selectedIds.length === 0) return;
    const allGrouped = selectedElements.every((e) => Boolean(e.groupId));
    if (allGrouped) {
      updatePage(activePageIndex, (pg) => ({
        ...pg,
        elements: pg.elements.map((e) =>
          selectedIds.includes(e.id) ? { ...e, groupId: undefined } : e
        ),
      }));
    } else if (selectedIds.length > 1) {
      const gid = uid('grp');
      updatePage(activePageIndex, (pg) => ({
        ...pg,
        elements: pg.elements.map((e) =>
          selectedIds.includes(e.id) ? { ...e, groupId: gid } : e
        ),
      }));
    }
  }, [activePage, activePageIndex, selectedElements, selectedIds, updatePage]);

  // Global Keyboard Shortcuts inside Editor
  useEffect(() => {
    if (!activeProject || activeProject.type === 'doc') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const targetEl = e.target as HTMLElement | null;
      const tag = targetEl?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || targetEl?.isContentEditable) {
        return;
      }

      if (e.code === 'Space' && activeProject.type === 'video') {
        e.preventDefault();
        setIsPlaying((p) => !p);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        duplicateSelected();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'g') {
        e.preventDefault();
        handleGroupToggle();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedIds.length > 0) {
          e.preventDefault();
          deleteSelected();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeProject,
    deleteSelected,
    duplicateSelected,
    handleGroupToggle,
    handleRedo,
    handleUndo,
    selectedIds.length,
  ]);

  // Video Timeline Playback Loop + Audio Sync
  const sceneBounds = useMemo(() => {
    if (!activeProject) return [];
    return activeProject.pages.reduce<{ start: number; end: number }[]>((acc, p) => {
      const start = acc.length > 0 ? acc[acc.length - 1].end : 0;
      acc.push({ start, end: start + (p.durationSec || 4) });
      return acc;
    }, []);
  }, [activeProject]);

  const totalVideoDuration =
    sceneBounds.length > 0 ? sceneBounds[sceneBounds.length - 1].end : 4;

  // Sync activePageIndex to playheadTime during video editing/playback
  useEffect(() => {
    if (!activeProject || activeProject.type !== 'video') return;
    const idx = sceneBounds.findIndex(
      (b, i) => playheadTime >= b.start && (playheadTime < b.end || i === sceneBounds.length - 1)
    );
    if (idx >= 0 && idx !== activePageIndex) {
      setActivePageIndex(idx);
    }
  }, [activeProject, playheadTime, sceneBounds, activePageIndex]);

  const syncAudioAtTime = useCallback(
    (timeSec: number, shouldPlay: boolean, forceSeek = false) => {
      if (!activeProject || activeProject.type !== 'video') return;
      activeProject.audioTracks.forEach((track) => {
        let audio = audioPlayersRef.current.get(track.id);
        if (!audio || audio.src !== track.src) {
          audio = new Audio(track.src);
          audioPlayersRef.current.set(track.id, audio);
        }
        audio.volume = track.volume;
        const trackLen = Math.max(0.1, track.trimEndSec - track.trimStartSec);
        const inWindow = timeSec >= track.startSec && timeSec <= track.startSec + trackLen;
        if (shouldPlay && inWindow) {
          const target = track.trimStartSec + (timeSec - track.startSec);
          if (forceSeek || Math.abs(audio.currentTime - target) > 0.35) {
            try {
              audio.currentTime = target;
            } catch {
              // Ignore seek errors before audio metadata loads
            }
          }
          if (audio.paused) {
            audio.play().catch(() => {});
          }
        } else if (!audio.paused) {
          audio.pause();
        }
      });
    },
    [activeProject]
  );

  useEffect(() => {
    if (!isPlaying || !activeProject || activeProject.type !== 'video') {
      audioPlayersRef.current.forEach((a) => a.pause());
      return;
    }

    let rafId = 0;
    let lastTs = performance.now();

    syncAudioAtTime(playheadRef.current, true, true);

    const tick = (now: number) => {
      const dt = Math.min(0.1, Math.max(0, (now - lastTs) / 1000));
      lastTs = now;
      const next = playheadRef.current + dt;
      if (next >= totalVideoDuration) {
        playheadRef.current = 0;
        setPlayheadTime(0);
        setIsPlaying(false);
        syncAudioAtTime(0, false, true);
        return;
      }
      playheadRef.current = next;
      setPlayheadTime(next);
      syncAudioAtTime(next, true, false);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      audioPlayersRef.current.forEach((a) => a.pause());
    };
  }, [isPlaying, activeProject?.id, totalVideoDuration, syncAudioAtTime]);

  const handleSplitSceneAtPlayhead = () => {
    if (!activeProject || activeProject.type !== 'video') return;
    const bound = sceneBounds[activePageIndex];
    if (!bound) return;
    const offset = playheadTime - bound.start;
    const currentDur = activeProject.pages[activePageIndex].durationSec || 4;
    if (offset < 0.5 || currentDur - offset < 0.5) return;

    const firstHalf = clonePages([activeProject.pages[activePageIndex]])[0];
    const secondHalf = clonePages([activeProject.pages[activePageIndex]])[0];
    firstHalf.durationSec = Number(offset.toFixed(1));
    secondHalf.id = uid('scene');
    secondHalf.name = `${firstHalf.name} (Part 2)`;
    secondHalf.durationSec = Number((currentDur - offset).toFixed(1));
    secondHalf.elements = secondHalf.elements.map((el) => {
      const cloned = { ...el, id: uid('el') };
      if (cloned.type === 'video') {
        cloned.trimStart = Math.min(cloned.duration - 0.5, cloned.trimStart + offset);
      }
      return cloned;
    });

    updateActiveProject((proj) => {
      const nextPages = [...proj.pages];
      nextPages.splice(activePageIndex, 1, firstHalf, secondHalf);
      return { ...proj, pages: nextPages };
    });
  };

  const handleLayerAction = (action: 'forward' | 'backward' | 'front' | 'back') => {
    if (!activePage || selectedIds.length !== 1) return;
    const idx = activePage.elements.findIndex((e) => e.id === selectedIds[0]);
    if (idx < 0) return;
    const next = [...activePage.elements];
    const [item] = next.splice(idx, 1);
    if (action === 'forward') next.splice(Math.min(next.length, idx + 1), 0, item);
    else if (action === 'backward') next.splice(Math.max(0, idx - 1), 0, item);
    else if (action === 'front') next.push(item);
    else next.unshift(item);

    updatePage(activePageIndex, (pg) => ({ ...pg, elements: next }), true);
  };

  const handleAlignToPage = (align: 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom') => {
    if (!activeProject || selectedIds.length === 0) return;
    updatePage(activePageIndex, (pg) => ({
      ...pg,
      elements: pg.elements.map((el) => {
        if (!selectedIds.includes(el.id)) return el;
        if (align === 'left') return { ...el, x: 0 };
        if (align === 'center') return { ...el, x: Math.round((activeProject.width - el.width) / 2) };
        if (align === 'right') return { ...el, x: Math.round(activeProject.width - el.width) };
        if (align === 'top') return { ...el, y: 0 };
        if (align === 'middle') return { ...el, y: Math.round((activeProject.height - el.height) / 2) };
        return { ...el, y: Math.round(activeProject.height - el.height) };
      }),
    }));
  };

  const handleToggleCopyStyle = () => {
    if (copiedStyle) {
      setCopiedStyle(null);
      return;
    }
    if (selectedElements.length === 1) {
      const src = selectedElements[0];
      if (src.type === 'text') {
        setCopiedStyle({
          type: 'text',
          fontFamily: src.fontFamily,
          fontSize: src.fontSize,
          fill: src.fill,
          bold: src.bold,
          italic: src.italic,
          effect: src.effect,
          effectColor: src.effectColor,
        });
      } else if (src.type === 'shape') {
        setCopiedStyle({
          type: 'shape',
          fill: src.fill,
          fillType: src.fillType,
          gradientColor2: src.gradientColor2,
          stroke: src.stroke,
          strokeWidth: src.strokeWidth,
          strokeStyle: src.strokeStyle,
          cornerRadius: src.cornerRadius,
        });
      } else if (src.type === 'image') {
        setCopiedStyle({
          type: 'image',
          filters: { ...src.filters },
          borderRadius: src.borderRadius,
          stroke: src.stroke,
          strokeWidth: src.strokeWidth,
        });
      }
    }
  };

  const applyCopiedStyleTo = (targetId: string) => {
    if (!copiedStyle) return;
    updateElement(targetId, (el) => {
      if (el.type === copiedStyle.type) {
        return { ...el, ...copiedStyle } as DesignElement;
      }
      return el;
    });
    setCopiedStyle(null);
  };

  if (!loaded) {
    return (
      <div className="h-screen w-screen overflow-x-hidden flex items-center justify-center bg-slate-50 text-slate-600 text-sm">
        Loading DesignStudio...
      </div>
    );
  }

  // HOME DASHBOARD VIEW
  if (!activeProject) {
    return (
      <>
        <HomeDashboard
          projects={projects}
          folders={folders}
          brandKits={brandKits}
          uploads={uploads}
          membership={membership}
          onOpenMembership={openMembershipModal}
          onOpenProject={openProject}
          onCreateBlank={createBlankProject}
          onCreateFromTemplate={createFromTemplate}
          onDuplicateProject={(id) => {
            const orig = projects.find((p) => p.id === id);
            if (!orig) return;
            const copy: Project = {
              ...JSON.parse(JSON.stringify(orig)),
              id: uid('proj'),
              title: `${orig.title} (Copy)`,
              updatedAt: Date.now(),
              createdAt: Date.now(),
            };
            setProjects((prev) => [copy, ...prev]);
          }}
          onRenameProject={(id, title) =>
            setProjects((prev) =>
              prev.map((p) => (p.id === id ? { ...p, title, updatedAt: Date.now() } : p))
            )
          }
          onMoveToFolder={(id, folderId) =>
            setProjects((prev) =>
              prev.map((p) => (p.id === id ? { ...p, folderId, updatedAt: Date.now() } : p))
            )
          }
          onTrashProject={(id, trashed) =>
            setProjects((prev) =>
              prev.map((p) => (p.id === id ? { ...p, trashed, updatedAt: Date.now() } : p))
            )
          }
          onDeletePermanent={(id) =>
            setProjects((prev) => prev.filter((p) => p.id !== id))
          }
          onCreateFolder={(name) =>
            setFolders((prev) => [...prev, { id: uid('fld'), name }])
          }
          onUpdateBrandKits={setBrandKits}
          onAddUpload={(asset) => setUploads((prev) => [asset, ...prev])}
          onCreateMockupProject={createMockupProject}
        />

        <MembershipModal
          open={membershipModalOpen}
          membership={membership}
          featureNotice={membershipNotice}
          suggestedTier={membershipSuggestedTier}
          onClose={() => setMembershipModalOpen(false)}
          onUpdateMembership={setMembership}
        />
      </>
    );
  }

  // WORKSPACE EDITOR VIEW
  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden overflow-x-hidden bg-slate-100 text-slate-900">
      <TopHeaderBar
        project={activeProject}
        activePageIndex={activePageIndex}
        canUndo={past.length > 0}
        canRedo={future.length > 0}
        zoom={zoom}
        showRulers={showRulers}
        showMargins={showMargins}
        showBleed={showBleed}
        snapToGrid={snapToGrid}
        savedNotice={savedNotice}
        membershipTier={membership.tier}
        onRequireUpgrade={openMembershipModal}
        onGoHome={() => {
          setIsPlaying(false);
          setActiveProjectId(null);
        }}
        onRename={(title) =>
          updateActiveProject((p) => ({ ...p, title }), false)
        }
        onUndo={handleUndo}
        onRedo={handleRedo}
        onZoomChange={setZoom}
        onFitCanvas={() => setFitRequestKey((k) => k + 1)}
        onSaveNow={() => {
          saveWorkspace({
            projects,
            folders,
            brandKits,
            uploads: uploads.filter((u) => u.id !== 'sample-motion-video'),
            membership,
          });
          setSavedNotice(true);
          setTimeout(() => setSavedNotice(false), 1800);
        }}
        onSaveSnapshot={(label) => {
          const snap: ProjectVersion = {
            id: uid('ver'),
            timestamp: Date.now(),
            label,
            pages: clonePages(activeProject.pages),
            docBlocks: cloneDocBlocks(activeProject.docBlocks),
          };
          updateActiveProject(
            (p) => ({ ...p, versions: [...(p.versions || []), snap] }),
            false
          );
        }}
        onRestoreVersion={(ver) => {
          updateActiveProject((p) => ({
            ...p,
            pages: clonePages(ver.pages),
            docBlocks: cloneDocBlocks(ver.docBlocks || []),
          }));
          setActivePageIndex(0);
          setSelectedIds([]);
        }}
        onCreateNewFromEditor={() => setNewDesignModalOpen(true)}
        onResizeProject={(w, h) =>
          updateActiveProject((p) => ({ ...p, width: w, height: h }))
        }
        onToggleRulers={() => setShowRulers((v) => !v)}
        onToggleMargins={() => setShowMargins((v) => !v)}
        onToggleBleed={() => setShowBleed((v) => !v)}
        onToggleSnap={() => setSnapToGrid((v) => !v)}
        onPresent={() => {
          setIsPlaying(false);
          setPresentOpen(true);
        }}
        onOpenExport={() => setExportOpen(true)}
      />

      <div className="flex-1 flex min-h-0 overflow-hidden">
        {activeProject.type !== 'doc' && activePage && (
          <LeftRailAndDrawer
            project={activeProject}
            activePage={activePage}
            selectedElements={selectedElements}
            allProjects={projects}
            brandKits={brandKits}
            uploads={uploads}
            drawState={drawState}
            membershipTier={membership.tier}
            onRequireUpgrade={openMembershipModal}
            onChangeDrawState={setDrawState}
            onAddElement={addElement}
            onAddElementsBatch={addElementsBatch}
            onUpdateElement={updateElement}
            onReorderLayer={(fromIdx, toIdx) =>
              updatePage(activePageIndex, (pg) => {
                const next = [...pg.elements];
                const [moved] = next.splice(fromIdx, 1);
                next.splice(toIdx, 0, moved);
                return { ...pg, elements: next };
              })
            }
            onSelectIds={setSelectedIds}
            onApplyTemplate={(tpl) => {
              const targetProjId = activeProject.id;
              updateActiveProject((p) => ({
                ...p,
                width: tpl.width,
                height: tpl.height,
                pages: prepareTemplatePages(tpl),
              }));
              setActivePageIndex(0);
              setPlayheadTime(0);
              setSelectedIds([]);
              if (
                (tpl.id === 'tpl-video-reel' || tpl.id === 'tpl-vertical-reel') &&
                !getCachedSampleVideo()
              ) {
                generateSampleVideoClip(3).then(({ src, duration }) => {
                  if (!src) return;
                  setProjects((prev) =>
                    prev.map((p) =>
                      p.id === targetProjId
                        ? {
                            ...p,
                            pages: p.pages.map((pg) => ({
                              ...pg,
                              elements: pg.elements.map((el) =>
                                el.id === 'v1-sample-vid' && el.type === 'video'
                                  ? { ...el, src, duration, trimEnd: duration }
                                  : el
                              ),
                            })),
                          }
                        : p
                    )
                  );
                });
              }
            }}
            onSwitchProject={openProject}
            onAddUpload={(asset) => setUploads((prev) => [asset, ...prev])}
            onAddAudioTrackFromUpload={(asset) => {
              const item: AudioTrackItem = {
                id: uid('aud'),
                name: asset.name,
                src: asset.src,
                startSec: 0,
                durationSec: asset.duration || 10,
                trimStartSec: 0,
                trimEndSec: asset.duration || 10,
                volume: 0.8,
              };
              updateActiveProject((p) => ({
                ...p,
                audioTracks: [...p.audioTracks, item],
              }));
            }}
            onSetCanvasBg={(color) =>
              updatePage(activePageIndex, (pg) => ({ ...pg, background: color }))
            }
          />
        )}

        <div
          className={`flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden ${
            activeProject.type !== 'doc' ? 'pb-[58px] md:pb-0' : ''
          }`}
        >
          {activeProject.type !== 'doc' && activePage && (
            <ContextualToolbar
              page={activePage}
              selectedElements={selectedElements}
              styleCopyActive={Boolean(copiedStyle)}
              onUpdatePage={(updater, rec = true) => updatePage(activePageIndex, updater, rec)}
              onUpdateSelected={(updater, rec = true) => {
                updatePage(
                  activePageIndex,
                  (pg) => ({
                    ...pg,
                    elements: pg.elements.map((el) =>
                      selectedIds.includes(el.id) ? updater(el) : el
                    ),
                  }),
                  rec
                );
              }}
              onLayerAction={handleLayerAction}
              onAlignToPage={handleAlignToPage}
              onGroupToggle={handleGroupToggle}
              onToggleCopyStyle={handleToggleCopyStyle}
              onDuplicateSelected={duplicateSelected}
              onDeleteSelected={deleteSelected}
              onStartCrop={(id) => setCroppingId(id)}
              onSplitVideoElement={
                activeProject.type === 'video' ? () => handleSplitSceneAtPlayhead() : undefined
              }
            />
          )}

          {/* Mode-Specific Editor Workspace */}
          {activeProject.type === 'doc' && (
            <DocsEditor
              project={activeProject}
              uploads={uploads}
              docContainerRef={docContainerRef}
              onUpdateBlocks={(blocks, rec = false) =>
                updateActiveProject((p) => ({ ...p, docBlocks: blocks }), rec)
              }
              onTogglePageBreak={() =>
                updateActiveProject((p) => ({ ...p, docPageBreak: !p.docPageBreak }))
              }
            />
          )}

          {activeProject.type === 'whiteboard' && activePage && (
            <WhiteboardEditor
              project={activeProject}
              selectedIds={selectedIds}
              onSelectIds={setSelectedIds}
              onUpdatePage={updatePage}
              onUpdateElement={updateElement}
              onAddElement={addElement}
              onUpdateWhiteboard={(wb) =>
                updateActiveProject((p) => ({ ...p, whiteboard: wb }), false)
              }
            />
          )}

          {(activeProject.type === 'design' ||
            activeProject.type === 'presentation' ||
            activeProject.type === 'video') &&
            activePage && (
              <CanvasEditor
                project={activeProject}
                activePageIndex={activePageIndex}
                selectedIds={selectedIds}
                zoom={zoom}
                fitRequestKey={fitRequestKey}
                showRulers={showRulers}
                showMargins={showMargins}
                showBleed={showBleed}
                snapToGrid={snapToGrid}
                drawState={drawState}
                styleCopyActive={Boolean(copiedStyle)}
                croppingId={croppingId}
                isPlaying={isPlaying}
                playheadTime={playheadTime}
                sceneStartSec={sceneBounds[activePageIndex]?.start || 0}
                onSelectPage={(idx) => {
                  setActivePageIndex(idx);
                  setSelectedIds([]);
                }}
                onSelectIds={setSelectedIds}
                onUpdatePage={updatePage}
                onUpdateElement={updateElement}
                onAddElement={addElement}
                onDeleteElement={(id) =>
                  updatePage(activePageIndex, (pg) => ({
                    ...pg,
                    elements: pg.elements.filter((e) => e.id !== id),
                  }))
                }
                onAddPage={() => {
                  const newPg: PageData = {
                    id: uid('page'),
                    name: `${activeProject.type === 'video' ? 'Scene' : 'Page'} ${activeProject.pages.length + 1}`,
                    background: '#FFFFFF',
                    elements: [],
                    notes: '',
                    durationSec: 4,
                    transition: 'fade',
                  };
                  updateActiveProject((p) => ({ ...p, pages: [...p.pages, newPg] }));
                  setActivePageIndex(activeProject.pages.length);
                  setSelectedIds([]);
                }}
                onDuplicatePage={(idx) => {
                  const copy: PageData = {
                    ...clonePages([activeProject.pages[idx]])[0],
                    id: uid('page'),
                    name: `${activeProject.pages[idx].name} (Copy)`,
                  };
                  updateActiveProject((p) => {
                    const next = [...p.pages];
                    next.splice(idx + 1, 0, copy);
                    return { ...p, pages: next };
                  });
                  setActivePageIndex(idx + 1);
                }}
                onDeletePage={(idx) => {
                  if (activeProject.pages.length <= 1) return;
                  updateActiveProject((p) => ({
                    ...p,
                    pages: p.pages.filter((_, i) => i !== idx),
                  }));
                  setActivePageIndex(Math.max(0, idx - 1));
                  setSelectedIds([]);
                }}
                onMovePage={(fromIdx, toIdx) => {
                  updateActiveProject((p) => {
                    const next = [...p.pages];
                    const [moved] = next.splice(fromIdx, 1);
                    next.splice(toIdx, 0, moved);
                    return { ...p, pages: next };
                  });
                  setActivePageIndex(toIdx);
                }}
                onApplyCopiedStyle={applyCopiedStyleTo}
                onZoomChange={setZoom}
                onFinishCrop={() => setCroppingId(null)}
                videoRefCallback={(id, el) => {
                  if (el) videoDomMapRef.current.set(id, el);
                  else videoDomMapRef.current.delete(id);
                }}
              />
            )}

          {activeProject.type === 'video' && (
            <VideoTimeline
              project={activeProject}
              activePageIndex={activePageIndex}
              isPlaying={isPlaying}
              playheadTime={playheadTime}
              onTogglePlay={() => setIsPlaying((p) => !p)}
              onSeek={(t) => {
                setPlayheadTime(t);
                if (isPlaying) {
                  syncAudioAtTime(t, true, true);
                }
              }}
              onSelectPage={(idx) => {
                setActivePageIndex(idx);
                setSelectedIds([]);
              }}
              onUpdatePage={(idx, updater) => updatePage(idx, updater, true)}
              onAddScene={() => {
                const targetIdx = activeProject.pages.length;
                const targetStart = totalVideoDuration;
                const newPg: PageData = {
                  id: uid('scene'),
                  name: `Scene ${targetIdx + 1}`,
                  background: '#0F172A',
                  elements: [],
                  notes: '',
                  durationSec: 4,
                  transition: 'fade',
                };
                updateActiveProject((p) => ({ ...p, pages: [...p.pages, newPg] }));
                setActivePageIndex(targetIdx);
                setPlayheadTime(targetStart);
                setSelectedIds([]);
              }}
              onDuplicateScene={(idx) => {
                const copy: PageData = {
                  ...clonePages([activeProject.pages[idx]])[0],
                  id: uid('scene'),
                  name: `${activeProject.pages[idx].name} (Copy)`,
                };
                updateActiveProject((p) => {
                  const next = [...p.pages];
                  next.splice(idx + 1, 0, copy);
                  return { ...p, pages: next };
                });
                setActivePageIndex(idx + 1);
                setPlayheadTime(sceneBounds[idx]?.end || 0);
              }}
              onDeleteScene={(idx) => {
                if (activeProject.pages.length <= 1) return;
                const nextIdx = Math.max(0, idx - 1);
                updateActiveProject((p) => ({
                  ...p,
                  pages: p.pages.filter((_, i) => i !== idx),
                }));
                setActivePageIndex(nextIdx);
                setPlayheadTime(sceneBounds[nextIdx]?.start || 0);
              }}
              onSplitSceneAtPlayhead={handleSplitSceneAtPlayhead}
              onUpdateAudioTracks={(tracks) =>
                updateActiveProject((p) => ({ ...p, audioTracks: tracks }))
              }
              zoom={zoom}
              onZoomChange={setZoom}
            />
          )}
        </div>
      </div>

      {/* Fullscreen Presentation Mode */}
      {presentOpen && (
        <PresentationModal
          project={activeProject}
          initialIndex={activePageIndex}
          onClose={() => setPresentOpen(false)}
        />
      )}

      {/* Multi-Format Export Modal */}
      <ExportModal
        open={exportOpen}
        project={activeProject}
        activePageIndex={activePageIndex}
        docElementRef={docContainerRef}
        membershipTier={membership.tier}
        onRequireUpgrade={openMembershipModal}
        onClose={() => setExportOpen(false)}
      />

      {/* Create New From Editor Modal */}
      <CustomSizeModal
        open={newDesignModalOpen}
        membershipTier={membership.tier}
        onRequireUpgrade={openMembershipModal}
        onClose={() => setNewDesignModalOpen(false)}
        onCreate={(width, height, unit, type, title) =>
          createBlankProject({
            title,
            type,
            categoryLabel: `Custom (${width}×${height})`,
            width,
            height,
            unit,
          })
        }
      />

      {/* Unified Monthly Membership Modal */}
      <MembershipModal
        open={membershipModalOpen}
        membership={membership}
        featureNotice={membershipNotice}
        suggestedTier={membershipSuggestedTier}
        onClose={() => setMembershipModalOpen(false)}
        onUpdateMembership={setMembership}
      />
    </div>
  );
}
