export type ProjectType = 'design' | 'presentation' | 'doc' | 'whiteboard' | 'video';

export type UnitType = 'px' | 'in' | 'mm' | 'cm';

export type AnimationPreset =
  | 'none'
  | 'fade'
  | 'rise'
  | 'pan'
  | 'pop'
  | 'typewriter'
  | 'wipe'
  | 'breathe';

export type PageTransitionType = 'none' | 'fade' | 'slide' | 'zoom' | 'wipe';

export type TextEffectType =
  | 'none'
  | 'shadow'
  | 'lift'
  | 'hollow'
  | 'splice'
  | 'echo'
  | 'neon'
  | 'pill'
  | 'curved';

export type ShapeType =
  | 'rect'
  | 'circle'
  | 'triangle'
  | 'diamond'
  | 'star'
  | 'hexagon'
  | 'pill'
  | 'arrow-right'
  | 'bubble'
  | 'line'
  | 'arrow-line'
  | 'elbow-connector'
  | 'badge-burst'
  | 'badge-ribbon';

export type ImageFrameShape =
  | 'none'
  | 'circle'
  | 'star'
  | 'hexagon'
  | 'laptop'
  | 'phone'
  | 'tablet'
  | 'poster'
  | 'brush';

export interface ImageFilters {
  brightness: number; // 0 to 200 (100 default)
  contrast: number; // 0 to 200 (100 default)
  saturate: number; // 0 to 200 (100 default)
  hueRotate: number; // -180 to 180 (0 default)
  blur: number; // 0 to 20 (0 default)
  vignette: number; // 0 to 100 (0 default)
  grayscale: number; // 0 to 100 (0 default)
  sepia: number; // 0 to 100 (0 default)
}

export interface ElementAnimation {
  preset: AnimationPreset;
  speed: 'slow' | 'normal' | 'fast';
  direction: 'left' | 'right' | 'up' | 'down';
}

export interface BaseElement {
  id: string;
  name: string;
  type: 'text' | 'shape' | 'image' | 'video' | 'sticky' | 'path' | 'chart' | 'table' | 'qr';
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  opacity: number;
  locked: boolean;
  visible: boolean;
  groupId?: string;
  animation?: ElementAnimation;
}

export interface TextElement extends BaseElement {
  type: 'text';
  text: string;
  fontFamily: string;
  fontSize: number;
  fill: string;
  highlightColor: string;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strikethrough: boolean;
  uppercase: boolean;
  align: 'left' | 'center' | 'right' | 'justify';
  listType: 'none' | 'bullet' | 'number';
  lineHeight: number;
  letterSpacing: number;
  effect: TextEffectType;
  effectColor: string;
  curveRadius: number;
}

export interface ShapeElement extends BaseElement {
  type: 'shape';
  shapeType: ShapeType;
  fillType: 'solid' | 'linear' | 'radial';
  fill: string;
  gradientColor2: string;
  gradientAngle: number;
  stroke: string;
  strokeWidth: number;
  strokeStyle: 'solid' | 'dashed' | 'dotted';
  cornerRadius: number;
  startArrow: boolean;
  endArrow: boolean;
  connectedFromId?: string;
  connectedToId?: string;
  iconPath?: string; // Optional SVG path data for icons/stickers
  iconViewBox?: string;
}

export interface ImageElement extends BaseElement {
  type: 'image';
  src: string;
  flipX: boolean;
  flipY: boolean;
  borderRadius: number;
  stroke: string;
  strokeWidth: number;
  frameShape: ImageFrameShape;
  crop: {
    x: number; // percentage 0-100 offset
    y: number;
    w: number; // percentage 10-100
    h: number;
  };
  filters: ImageFilters;
}

export interface VideoElement extends BaseElement {
  type: 'video';
  src: string;
  duration: number;
  trimStart: number;
  trimEnd: number;
  playbackRate: number;
  muted: boolean;
  volume: number;
  flipX: boolean;
  flipY: boolean;
  borderRadius: number;
  filters: ImageFilters;
}

export interface StickyElement extends BaseElement {
  type: 'sticky';
  text: string;
  color: string;
  textColor: string;
  fontSize: number;
  author: string;
}

export interface PathElement extends BaseElement {
  type: 'path';
  points: { x: number; y: number }[]; // normalized relative to x, y, width, height
  stroke: string;
  strokeWidth: number;
  drawTool: 'pen' | 'marker' | 'highlighter';
}

export interface ChartDatum {
  label: string;
  value: number;
  color: string;
}

export interface ChartElement extends BaseElement {
  type: 'chart';
  chartType: 'bar' | 'line' | 'pie' | 'donut' | 'progress';
  title: string;
  data: ChartDatum[];
  showLegend: boolean;
  showValues: boolean;
  fontFamily: string;
  backgroundColor: string;
}

export interface TableElement extends BaseElement {
  type: 'table';
  rows: string[][];
  cellColors: Record<string, string>; // key: "r-c"
  headerBg: string;
  headerColor: string;
  borderColor: string;
  fontSize: number;
  fontFamily: string;
}

export interface QrElement extends BaseElement {
  type: 'qr';
  value: string;
  fgColor: string;
  bgColor: string;
  dataUrl: string;
}

export type DesignElement =
  | TextElement
  | ShapeElement
  | ImageElement
  | VideoElement
  | StickyElement
  | PathElement
  | ChartElement
  | TableElement
  | QrElement;

export interface GuideLine {
  id: string;
  orientation: 'h' | 'v';
  position: number;
}

export interface PageData {
  id: string;
  name: string;
  background: string;
  backgroundGradient?: {
    enabled: boolean;
    color1: string;
    color2: string;
    angle: number;
  };
  elements: DesignElement[];
  notes: string;
  durationSec: number;
  transition: PageTransitionType;
  guides?: GuideLine[];
}

export interface AudioTrackItem {
  id: string;
  name: string;
  src: string;
  startSec: number;
  durationSec: number;
  trimStartSec: number;
  trimEndSec: number;
  volume: number;
  isSynthPreset?: boolean;
  presetId?: string;
}

export type DocBlockType =
  | 'title'
  | 'subtitle'
  | 'h1'
  | 'h2'
  | 'h3'
  | 'paragraph'
  | 'checklist'
  | 'bullet'
  | 'number'
  | 'quote'
  | 'divider'
  | 'callout'
  | 'table'
  | 'image'
  | 'chart'
  | 'banner'
  | 'pagebreak';

export interface DocBlock {
  id: string;
  type: DocBlockType;
  content: string;
  checked?: boolean;
  fontFamily?: string;
  fontSize?: number;
  color?: string;
  highlightColor?: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strikethrough?: boolean;
  align?: 'left' | 'center' | 'right' | 'justify';
  lineHeight?: number;
  calloutColor?: string;
  imageSrc?: string;
  imageCaption?: string;
  tableRows?: string[][];
  tableCellColors?: Record<string, string>;
  chartConfig?: {
    chartType: 'bar' | 'line' | 'pie' | 'donut' | 'progress';
    title: string;
    data: ChartDatum[];
  };
  bannerConfig?: {
    title: string;
    subtitle: string;
    bg: string;
    accent: string;
    textColor: string;
  };
}

export interface WhiteboardState {
  panX: number;
  panY: number;
  zoom: number;
}

export interface ProjectVersion {
  id: string;
  timestamp: number;
  label: string;
  pages: PageData[];
  docBlocks?: DocBlock[];
}

export interface Project {
  id: string;
  title: string;
  type: ProjectType;
  categoryLabel: string;
  folderId: string | null;
  width: number;
  height: number;
  unit: UnitType;
  pages: PageData[];
  docBlocks: DocBlock[];
  docPageBreak: boolean;
  audioTracks: AudioTrackItem[];
  whiteboard: WhiteboardState;
  versions: ProjectVersion[];
  createdAt: number;
  updatedAt: number;
  trashed: boolean;
}

export interface BrandKit {
  id: string;
  name: string;
  colors: string[];
  fonts: {
    heading: string;
    subheading: string;
    body: string;
  };
  logos: string[];
}

export interface UploadedAsset {
  id: string;
  name: string;
  type: 'image' | 'video' | 'audio';
  src: string;
  duration?: number;
  createdAt: number;
}

export interface Folder {
  id: string;
  name: string;
}

export interface TemplateDefinition {
  id: string;
  title: string;
  category: 'Presentation' | 'Social Media' | 'Poster & Print' | 'Video' | 'Document' | 'Whiteboard' | 'Resume';
  projectType: ProjectType;
  width: number;
  height: number;
  unit: UnitType;
  accentColor: string;
  pages: PageData[];
  docBlocks?: DocBlock[];
}

export type LeftTabId =
  | 'templates'
  | 'elements'
  | 'text'
  | 'brand'
  | 'uploads'
  | 'draw'
  | 'projects'
  | 'charts'
  | 'apps'
  | 'layers';

export const DEFAULT_FILTERS: ImageFilters = {
  brightness: 100,
  contrast: 100,
  saturate: 100,
  hueRotate: 0,
  blur: 0,
  vignette: 0,
  grayscale: 0,
  sepia: 0,
};

export type MembershipTier = 'starter' | 'intermediate' | 'pro';

export interface MembershipState {
  tier: MembershipTier;
  pendingTier: Exclude<MembershipTier, 'starter'> | null;
  paymentSubmittedAt: number | null;
  activatedAt: number | null;
  expiresAt: number | null;
}

