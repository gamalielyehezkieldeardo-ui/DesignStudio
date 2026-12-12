import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas-pro';
import PptxGenJS from 'pptxgenjs';
import {
  AudioTrackItem,
  ChartElement,
  DesignElement,
  ImageElement,
  PageData,
  PathElement,
  Project,
  QrElement,
  ShapeElement,
  StickyElement,
  TableElement,
  TextElement,
  VideoElement,
} from '../types/studio';
import { buildCssFilter } from '../components/ElementRenderer';

function loadImg(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function drawPolygon(ctx: CanvasRenderingContext2D, pts: [number, number][]) {
  ctx.beginPath();
  pts.forEach(([px, py], i) => {
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
}

async function drawElementToCtx(
  ctx: CanvasRenderingContext2D,
  el: DesignElement,
  allElements: DesignElement[],
  videoDomMap?: Map<string, HTMLVideoElement>,
  animProgress = 1
) {
  if (!el.visible) return;
  ctx.save();

  // Compute optional entrance animation transform
  let animAlpha = 1;
  let animDx = 0;
  let animDy = 0;
  let animScale = 1;
  if (animProgress < 1 && el.animation && el.animation.preset !== 'none') {
    const t = animProgress;
    const ease = 1 - Math.pow(1 - t, 3);
    if (el.animation.preset === 'fade') animAlpha = ease;
    else if (el.animation.preset === 'rise') {
      animAlpha = ease;
      animDy = (1 - ease) * 36;
    } else if (el.animation.preset === 'pan') {
      animAlpha = ease;
      animDx = (1 - ease) * -48;
    } else if (el.animation.preset === 'pop') {
      animAlpha = ease;
      animScale = 0.72 + ease * 0.28;
    }
  }

  ctx.globalAlpha = el.opacity * animAlpha;
  const cx = el.x + el.width / 2 + animDx;
  const cy = el.y + el.height / 2 + animDy;
  ctx.translate(cx, cy);
  ctx.rotate((el.rotation * Math.PI) / 180);
  if (animScale !== 1) ctx.scale(animScale, animScale);
  ctx.translate(-el.width / 2, -el.height / 2);

  if (el.type === 'shape') {
    await drawShapeToCtx(ctx, el, allElements);
  } else if (el.type === 'text') {
    drawTextToCtx(ctx, el);
  } else if (el.type === 'image') {
    await drawImageToCtx(ctx, el);
  } else if (el.type === 'video') {
    drawVideoToCtx(ctx, el, videoDomMap);
  } else if (el.type === 'sticky') {
    drawStickyToCtx(ctx, el);
  } else if (el.type === 'path') {
    drawPathToCtx(ctx, el);
  } else if (el.type === 'chart') {
    drawChartToCtx(ctx, el);
  } else if (el.type === 'table') {
    drawTableToCtx(ctx, el);
  } else if (el.type === 'qr') {
    await drawQrToCtx(ctx, el);
  }

  ctx.restore();
}

async function drawShapeToCtx(
  ctx: CanvasRenderingContext2D,
  el: ShapeElement,
  allElements: DesignElement[]
) {
  const w = el.width;
  const h = el.height;

  if (el.shapeType === 'line' || el.shapeType === 'arrow-line' || el.shapeType === 'elbow-connector') {
    let lx1 = 0;
    let ly1 = h / 2;
    let lx2 = w;
    let ly2 = h / 2;
    if (el.connectedFromId && el.connectedToId) {
      const f = allElements.find((a) => a.id === el.connectedFromId);
      const t = allElements.find((a) => a.id === el.connectedToId);
      if (f && t) {
        lx1 = f.x + f.width / 2 - el.x;
        ly1 = f.y + f.height / 2 - el.y;
        lx2 = t.x + t.width / 2 - el.x;
        ly2 = t.y + t.height / 2 - el.y;
      }
    }
    ctx.strokeStyle = el.stroke || '#0F172A';
    ctx.lineWidth = Math.max(1, el.strokeWidth || 3);
    if (el.strokeStyle === 'dashed') ctx.setLineDash([12, 8]);
    else if (el.strokeStyle === 'dotted') ctx.setLineDash([3, 6]);
    ctx.beginPath();
    ctx.moveTo(lx1, ly1);
    if (el.shapeType === 'elbow-connector') {
      const midX = (lx1 + lx2) / 2;
      ctx.lineTo(midX, ly1);
      ctx.lineTo(midX, ly2);
    }
    ctx.lineTo(lx2, ly2);
    ctx.stroke();

    if (el.endArrow || el.shapeType === 'arrow-line') {
      const angle = el.shapeType === 'elbow-connector' ? (lx2 >= lx1 ? 0 : Math.PI) : Math.atan2(ly2 - ly1, lx2 - lx1);
      const head = 14;
      ctx.fillStyle = el.stroke || '#0F172A';
      ctx.beginPath();
      ctx.moveTo(lx2, ly2);
      ctx.lineTo(lx2 - head * Math.cos(angle - Math.PI / 6), ly2 - head * Math.sin(angle - Math.PI / 6));
      ctx.lineTo(lx2 - head * Math.cos(angle + Math.PI / 6), ly2 - head * Math.sin(angle + Math.PI / 6));
      ctx.closePath();
      ctx.fill();
    }
    return;
  }

  let fillStyle: string | CanvasGradient = el.fill;
  if (el.fillType === 'linear') {
    const rad = (el.gradientAngle * Math.PI) / 180;
    const grad = ctx.createLinearGradient(
      w / 2 - (Math.cos(rad) * w) / 2,
      h / 2 - (Math.sin(rad) * h) / 2,
      w / 2 + (Math.cos(rad) * w) / 2,
      h / 2 + (Math.sin(rad) * h) / 2
    );
    grad.addColorStop(0, el.fill);
    grad.addColorStop(1, el.gradientColor2);
    fillStyle = grad;
  } else if (el.fillType === 'radial') {
    const grad = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.max(w, h) / 2);
    grad.addColorStop(0, el.fill);
    grad.addColorStop(1, el.gradientColor2);
    fillStyle = grad;
  }

  if (el.iconPath) {
    const path = new Path2D(el.iconPath);
    const scale = Math.min(w, h) / 24;
    ctx.save();
    ctx.translate((w - 24 * scale) / 2, (h - 24 * scale) / 2);
    ctx.scale(scale, scale);
    ctx.fillStyle = fillStyle;
    ctx.fill(path);
    ctx.restore();
    return;
  }

  if (el.shapeType === 'rect' || el.shapeType === 'pill') {
    const rad = el.shapeType === 'pill' ? Math.min(w, h) / 2 : el.cornerRadius;
    drawRoundedRectPath(ctx, 0, 0, w, h, rad);
  } else if (el.shapeType === 'circle') {
    ctx.beginPath();
    ctx.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
  } else if (el.shapeType === 'triangle') {
    drawPolygon(ctx, [
      [w / 2, 0],
      [w, h],
      [0, h],
    ]);
  } else if (el.shapeType === 'diamond') {
    drawPolygon(ctx, [
      [w / 2, 0],
      [w, h / 2],
      [w / 2, h],
      [0, h / 2],
    ]);
  } else if (el.shapeType === 'hexagon') {
    drawPolygon(ctx, [
      [w * 0.25, 0],
      [w * 0.75, 0],
      [w, h * 0.5],
      [w * 0.75, h],
      [w * 0.25, h],
      [0, h * 0.5],
    ]);
  } else if (el.shapeType === 'star') {
    drawPolygon(ctx, [
      [w * 0.5, 0],
      [w * 0.61, h * 0.35],
      [w, h * 0.35],
      [w * 0.68, h * 0.57],
      [w * 0.79, h * 0.91],
      [w * 0.5, h * 0.7],
      [w * 0.21, h * 0.91],
      [w * 0.32, h * 0.57],
      [0, h * 0.35],
      [w * 0.39, h * 0.35],
    ]);
  } else {
    drawRoundedRectPath(ctx, 0, 0, w, h, el.cornerRadius);
  }

  if (el.fill && el.fill !== 'transparent') {
    ctx.fillStyle = fillStyle;
    ctx.fill();
  }
  if (el.strokeWidth > 0 && el.stroke !== 'transparent') {
    ctx.strokeStyle = el.stroke;
    ctx.lineWidth = el.strokeWidth;
    if (el.strokeStyle === 'dashed') ctx.setLineDash([12, 8]);
    else if (el.strokeStyle === 'dotted') ctx.setLineDash([3, 6]);
    ctx.stroke();
  }
}

function drawTextToCtx(ctx: CanvasRenderingContext2D, el: TextElement) {
  const fontWeight = el.bold ? '700' : '400';
  const fontStyle = el.italic ? 'italic' : 'normal';
  ctx.font = `${fontStyle} ${fontWeight} ${el.fontSize}px "${el.fontFamily}", sans-serif`;
  ctx.textBaseline = 'top';

  const rawText = el.uppercase ? el.text.toUpperCase() : el.text;
  const paragraphs = rawText.split('\n');
  const wrappedLines: string[] = [];

  paragraphs.forEach((p, idx) => {
    const prefix =
      el.listType === 'bullet' ? '• ' : el.listType === 'number' ? `${idx + 1}. ` : '';
    const words = (prefix + p).split(' ');
    let current = '';
    for (const w of words) {
      const test = current ? `${current} ${w}` : w;
      if (ctx.measureText(test).width > el.width && current) {
        wrappedLines.push(current);
        current = w;
      } else {
        current = test;
      }
    }
    wrappedLines.push(current);
  });

  if (el.effect === 'pill') {
    ctx.fillStyle = el.effectColor || '#0F172A';
    drawRoundedRectPath(ctx, 0, 0, el.width, el.height, Math.round(el.fontSize * 0.32));
    ctx.fill();
  } else if (el.highlightColor && el.highlightColor !== 'transparent') {
    ctx.fillStyle = el.highlightColor;
    ctx.fillRect(0, 0, el.width, el.height);
  }

  if (el.effect === 'shadow' || el.effect === 'lift') {
    ctx.shadowColor = el.effect === 'lift' ? 'rgba(15,23,42,0.45)' : `${el.effectColor}88`;
    ctx.shadowBlur = el.effect === 'lift' ? 22 : 12;
    ctx.shadowOffsetX = el.effect === 'lift' ? 0 : 4;
    ctx.shadowOffsetY = el.effect === 'lift' ? 10 : 6;
  } else if (el.effect === 'neon') {
    ctx.shadowColor = el.effectColor || el.fill;
    ctx.shadowBlur = 22;
  }

  const lineH = el.fontSize * (el.lineHeight || 1.25);
  wrappedLines.forEach((line, i) => {
    const y = i * lineH;
    let x = 0;
    if (el.align === 'center') {
      ctx.textAlign = 'center';
      x = el.width / 2;
    } else if (el.align === 'right') {
      ctx.textAlign = 'right';
      x = el.width;
    } else {
      ctx.textAlign = 'left';
      x = 0;
    }

    if (el.effect === 'hollow') {
      ctx.strokeStyle = el.fill;
      ctx.lineWidth = Math.max(1.5, el.fontSize * 0.035);
      ctx.strokeText(line, x, y);
    } else {
      ctx.fillStyle = el.fill;
      ctx.fillText(line, x, y);
    }
  });
}

async function drawImageToCtx(ctx: CanvasRenderingContext2D, el: ImageElement) {
  const img = await loadImg(el.src);
  if (!img) return;
  ctx.save();
  if (el.frameShape === 'circle') {
    ctx.beginPath();
    ctx.ellipse(el.width / 2, el.height / 2, el.width / 2, el.height / 2, 0, 0, Math.PI * 2);
    ctx.clip();
  } else if (el.borderRadius > 0) {
    drawRoundedRectPath(ctx, 0, 0, el.width, el.height, el.borderRadius);
    ctx.clip();
  }

  ctx.filter = buildCssFilter(el.filters);
  const sx = (el.crop.x / 100) * img.naturalWidth;
  const sy = (el.crop.y / 100) * img.naturalHeight;
  const sw = (el.crop.w / 100) * img.naturalWidth;
  const sh = (el.crop.h / 100) * img.naturalHeight;

  // Cover-fit calculation
  const targetRatio = el.width / el.height;
  const srcRatio = sw / sh;
  let drawSw = sw;
  let drawSh = sh;
  let drawSx = sx;
  let drawSy = sy;
  if (srcRatio > targetRatio) {
    drawSw = sh * targetRatio;
    drawSx = sx + (sw - drawSw) / 2;
  } else {
    drawSh = sw / targetRatio;
    drawSy = sy + (sh - drawSh) / 2;
  }

  ctx.translate(el.flipX ? el.width : 0, el.flipY ? el.height : 0);
  ctx.scale(el.flipX ? -1 : 1, el.flipY ? -1 : 1);
  ctx.drawImage(img, drawSx, drawSy, drawSw, drawSh, 0, 0, el.width, el.height);
  ctx.restore();

  if (el.strokeWidth > 0 && el.stroke !== 'transparent') {
    ctx.strokeStyle = el.stroke;
    ctx.lineWidth = el.strokeWidth;
    drawRoundedRectPath(ctx, 0, 0, el.width, el.height, el.borderRadius);
    ctx.stroke();
  }
}

function drawVideoToCtx(
  ctx: CanvasRenderingContext2D,
  el: VideoElement,
  videoDomMap?: Map<string, HTMLVideoElement>
) {
  const videoEl = videoDomMap?.get(el.id);
  ctx.save();
  if (el.borderRadius > 0) {
    drawRoundedRectPath(ctx, 0, 0, el.width, el.height, el.borderRadius);
    ctx.clip();
  }
  if (videoEl && videoEl.readyState >= 2) {
    ctx.filter = buildCssFilter(el.filters);
    ctx.drawImage(videoEl, 0, 0, el.width, el.height);
  } else {
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0, 0, el.width, el.height);
  }
  ctx.restore();
}

function drawStickyToCtx(ctx: CanvasRenderingContext2D, el: StickyElement) {
  ctx.fillStyle = el.color;
  drawRoundedRectPath(ctx, 0, 0, el.width, el.height, 8);
  ctx.fill();
  ctx.fillStyle = el.textColor;
  ctx.font = `500 ${el.fontSize}px "Plus Jakarta Sans", sans-serif`;
  ctx.textBaseline = 'top';
  el.text.split('\n').forEach((line, i) => {
    ctx.fillText(line, 16, 16 + i * el.fontSize * 1.35, el.width - 32);
  });
}

function drawPathToCtx(ctx: CanvasRenderingContext2D, el: PathElement) {
  if (el.points.length < 2) return;
  ctx.strokeStyle = el.stroke;
  ctx.lineWidth = el.strokeWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (el.drawTool === 'highlighter') ctx.globalAlpha *= 0.45;
  ctx.beginPath();
  el.points.forEach((pt, i) => {
    const px = pt.x * el.width;
    const py = pt.y * el.height;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.stroke();
}

function drawChartToCtx(ctx: CanvasRenderingContext2D, el: ChartElement) {
  drawRoundedRectPath(ctx, 0, 0, el.width, el.height, 12);
  ctx.fillStyle = el.backgroundColor || '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 2;
  ctx.stroke();

  if (el.title) {
    ctx.fillStyle = '#0F172A';
    ctx.font = `600 24px "${el.fontFamily}", sans-serif`;
    ctx.textBaseline = 'top';
    ctx.fillText(el.title, 28, 24);
  }

  const maxVal = Math.max(1, ...el.data.map((d) => d.value));
  const areaTop = 80;
  const areaH = el.height - 150;
  const areaW = el.width - 80;

  if (el.chartType === 'bar') {
    const barSlot = areaW / Math.max(1, el.data.length);
    const barW = Math.min(80, barSlot * 0.55);
    el.data.forEach((d, i) => {
      const bh = (d.value / maxVal) * areaH;
      const bx = 40 + i * barSlot + (barSlot - barW) / 2;
      const by = areaTop + (areaH - bh);
      ctx.fillStyle = d.color;
      drawRoundedRectPath(ctx, bx, by, barW, bh, 6);
      ctx.fill();
      ctx.fillStyle = '#475569';
      ctx.font = `500 18px "${el.fontFamily}", sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(d.label, bx + barW / 2, areaTop + areaH + 14);
      if (el.showValues) {
        ctx.fillStyle = '#0F172A';
        ctx.fillText(String(d.value), bx + barW / 2, by - 26);
      }
    });
  } else {
    // Pie / Donut / Line / Progress clean fallback
    const total = Math.max(1, el.data.reduce((s, d) => s + d.value, 0));
    let start = -Math.PI / 2;
    const radius = Math.min(areaW, areaH) * 0.4;
    const cx = el.width / 2;
    const cy = areaTop + areaH / 2;
    el.data.forEach((d) => {
      const slice = (d.value / total) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, radius, start, start + slice);
      ctx.closePath();
      ctx.fillStyle = d.color;
      ctx.fill();
      start += slice;
    });
    if (el.chartType === 'donut') {
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 0.52, 0, Math.PI * 2);
      ctx.fillStyle = el.backgroundColor || '#FFFFFF';
      ctx.fill();
    }
  }
}

function drawTableToCtx(ctx: CanvasRenderingContext2D, el: TableElement) {
  const rows = el.rows.length;
  const cols = el.rows[0]?.length || 1;
  const cellW = el.width / cols;
  const cellH = el.height / rows;
  ctx.font = `400 ${el.fontSize}px "${el.fontFamily}", sans-serif`;
  ctx.textBaseline = 'middle';

  el.rows.forEach((row, r) => {
    row.forEach((val, c) => {
      const isHeader = r === 0;
      const customBg = el.cellColors[`${r}-${c}`];
      ctx.fillStyle = customBg || (isHeader ? el.headerBg : '#FFFFFF');
      ctx.fillRect(c * cellW, r * cellH, cellW, cellH);
      ctx.strokeStyle = el.borderColor;
      ctx.lineWidth = 1;
      ctx.strokeRect(c * cellW, r * cellH, cellW, cellH);
      ctx.fillStyle = isHeader && !customBg ? el.headerColor : '#0F172A';
      ctx.fillText(val, c * cellW + 10, r * cellH + cellH / 2, cellW - 20);
    });
  });
}

async function drawQrToCtx(ctx: CanvasRenderingContext2D, el: QrElement) {
  ctx.fillStyle = el.bgColor;
  drawRoundedRectPath(ctx, 0, 0, el.width, el.height, 8);
  ctx.fill();
  const img = await loadImg(el.dataUrl);
  if (img) ctx.drawImage(img, 8, 8, el.width - 16, el.height - 16);
}

export async function renderPageToCanvas(
  page: PageData,
  width: number,
  height: number,
  options?: {
    scale?: number;
    transparent?: boolean;
    videoDomMap?: Map<string, HTMLVideoElement>;
    animProgress?: number;
  }
): Promise<HTMLCanvasElement> {
  const scale = options?.scale ?? 1;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(scale, scale);

  if (!options?.transparent) {
    if (page.backgroundGradient?.enabled) {
      const rad = (page.backgroundGradient.angle * Math.PI) / 180;
      const grad = ctx.createLinearGradient(
        width / 2 - (Math.cos(rad) * width) / 2,
        height / 2 - (Math.sin(rad) * height) / 2,
        width / 2 + (Math.cos(rad) * width) / 2,
        height / 2 + (Math.sin(rad) * height) / 2
      );
      grad.addColorStop(0, page.backgroundGradient.color1);
      grad.addColorStop(1, page.backgroundGradient.color2);
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = page.background || '#FFFFFF';
    }
    ctx.fillRect(0, 0, width, height);
  }

  for (const el of page.elements) {
    await drawElementToCtx(ctx, el, page.elements, options?.videoDomMap, options?.animProgress ?? 1);
  }
  return canvas;
}

export function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function exportPng(
  page: PageData,
  width: number,
  height: number,
  filename: string,
  scale = 1,
  transparent = false
) {
  const canvas = await renderPageToCanvas(page, width, height, { scale, transparent });
  canvas.toBlob((blob) => {
    if (blob) triggerDownload(blob, `${filename}.png`);
  }, 'image/png');
}

export async function exportJpg(
  page: PageData,
  width: number,
  height: number,
  filename: string,
  quality = 0.92,
  scale = 1
) {
  const canvas = await renderPageToCanvas(page, width, height, { scale, transparent: false });
  canvas.toBlob(
    (blob) => {
      if (blob) triggerDownload(blob, `${filename}.jpg`);
    },
    'image/jpeg',
    quality
  );
}

export interface PdfExportOptions {
  printReady?: boolean;
  cropMarks?: boolean;
}

export async function exportPdf(
  project: Project,
  docElement?: HTMLElement | null,
  options?: PdfExportOptions
) {
  const printScale = options?.printReady ? 3 : 1;

  if (project.type === 'doc' && docElement) {
    const captured = await html2canvas(docElement, {
      scale: options?.printReady ? 3 : 2,
      backgroundColor: '#FFFFFF',
      useCORS: true,
    });
    const divisor = options?.printReady ? 3 : 2;
    const imgData = captured.toDataURL('image/png');
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'px',
      format: [captured.width / divisor, captured.height / divisor],
    });
    pdf.addImage(imgData, 'PNG', 0, 0, captured.width / divisor, captured.height / divisor);
    pdf.save(`${project.title || 'document'}${options?.printReady ? '-print-ready' : ''}.pdf`);
    return;
  }

  const bleedPx = options?.printReady && options?.cropMarks ? 36 : 0;
  const pageW = project.width + bleedPx * 2;
  const pageH = project.height + bleedPx * 2;
  const orientation = pageW >= pageH ? 'landscape' : 'portrait';

  const pdf = new jsPDF({
    orientation,
    unit: 'px',
    format: [pageW, pageH],
    hotfixes: ['px_scaling'],
  });

  for (let i = 0; i < project.pages.length; i++) {
    const page = project.pages[i];
    if (i > 0) {
      pdf.addPage([pageW, pageH], orientation);
    }
    const canvas = await renderPageToCanvas(page, project.width, project.height, {
      scale: printScale,
    });
    if (options?.printReady) {
      const dataUrl = canvas.toDataURL('image/png');
      pdf.addImage(dataUrl, 'PNG', bleedPx, bleedPx, project.width, project.height);
    } else {
      const dataUrl = canvas.toDataURL('image/jpeg', 0.95);
      pdf.addImage(dataUrl, 'JPEG', bleedPx, bleedPx, project.width, project.height);
    }

    if (bleedPx > 0) {
      // Draw crisp trim & crop marks around the bleed margin
      pdf.setDrawColor(15, 23, 42);
      pdf.setLineWidth(1);
      const mark = 18;
      const gap = 6;
      const x1 = bleedPx;
      const y1 = bleedPx;
      const x2 = bleedPx + project.width;
      const y2 = bleedPx + project.height;

      // Top-left
      pdf.line(x1 - gap - mark, y1, x1 - gap, y1);
      pdf.line(x1, y1 - gap - mark, x1, y1 - gap);
      // Top-right
      pdf.line(x2 + gap, y1, x2 + gap + mark, y1);
      pdf.line(x2, y1 - gap - mark, x2, y1 - gap);
      // Bottom-left
      pdf.line(x1 - gap - mark, y2, x1 - gap, y2);
      pdf.line(x1, y2 + gap, x1, y2 + gap + mark);
      // Bottom-right
      pdf.line(x2 + gap, y2, x2 + gap + mark, y2);
      pdf.line(x2, y2 + gap, x2, y2 + gap + mark);
    }
  }
  pdf.save(`${project.title || 'design'}${options?.printReady ? '-print-ready' : ''}.pdf`);
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function exportSvg(page: PageData, width: number, height: number, filename: string) {
  const items = page.elements
    .filter((e) => e.visible)
    .map((el) => {
      const transform = `translate(${el.x + el.width / 2}, ${el.y + el.height / 2}) rotate(${el.rotation}) translate(${-el.width / 2}, ${-el.height / 2})`;
      if (el.type === 'shape') {
        if (el.shapeType === 'circle') {
          return `<ellipse cx="${el.width / 2}" cy="${el.height / 2}" rx="${el.width / 2}" ry="${el.height / 2}" fill="${el.fill}" stroke="${el.stroke}" stroke-width="${el.strokeWidth}" opacity="${el.opacity}" transform="${transform}" />`;
        }
        return `<rect width="${el.width}" height="${el.height}" rx="${el.cornerRadius}" fill="${el.fill}" stroke="${el.stroke}" stroke-width="${el.strokeWidth}" opacity="${el.opacity}" transform="${transform}" />`;
      }
      if (el.type === 'text') {
        const lines = el.text.split('\n');
        const tspans = lines
          .map(
            (l, idx) =>
              `<tspan x="0" dy="${idx === 0 ? el.fontSize : el.fontSize * el.lineHeight}">${escapeXml(l)}</tspan>`
          )
          .join('');
        return `<text font-family="${escapeXml(el.fontFamily)}" font-size="${el.fontSize}" font-weight="${el.bold ? '700' : '400'}" fill="${el.fill}" opacity="${el.opacity}" transform="${transform}">${tspans}</text>`;
      }
      if (el.type === 'image') {
        return `<image href="${escapeXml(el.src)}" width="${el.width}" height="${el.height}" preserveAspectRatio="xMidYMid slice" opacity="${el.opacity}" transform="${transform}" />`;
      }
      return '';
    })
    .join('\n  ');

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <rect width="${width}" height="${height}" fill="${page.background || '#FFFFFF'}" />
  ${items}
</svg>`;

  triggerDownload(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }), `${filename}.svg`);
}

export async function exportVideoWebM(
  project: Project,
  audioTracks: AudioTrackItem[],
  onProgress: (pct: number) => void
): Promise<void> {
  // Render up to Full HD 1920px max dimension for HD timeline exports
  const scale = Math.min(1, 1920 / Math.max(project.width, project.height));
  const outW = Math.round(project.width * scale);
  const outH = Math.round(project.height * scale);

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d')!;

  const stream = canvas.captureStream(30);

  // Mix Audio Tracks via Web Audio API if present
  let audioCtx: AudioContext | null = null;
  const audioSources: AudioBufferSourceNode[] = [];

  if (audioTracks.length > 0 && typeof AudioContext !== 'undefined') {
    try {
      audioCtx = new AudioContext();
      const dest = audioCtx.createMediaStreamDestination();
      for (const track of audioTracks) {
        const resp = await fetch(track.src);
        const arr = await resp.arrayBuffer();
        const decoded = await audioCtx.decodeAudioData(arr);
        const srcNode = audioCtx.createBufferSource();
        srcNode.buffer = decoded;
        const gain = audioCtx.createGain();
        gain.gain.value = track.volume;
        srcNode.connect(gain);
        gain.connect(dest);
        srcNode.start(audioCtx.currentTime + track.startSec, track.trimStartSec, Math.max(0.1, track.trimEndSec - track.trimStartSec));
        audioSources.push(srcNode);
      }
      dest.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
    } catch {
      // Proceed with video-only stream if audio decode fails
    }
  }

  const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
    ? 'video/webm;codecs=vp9'
    : 'video/webm';

  const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 6_000_000 });
  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };

  const totalDur = Math.max(1, project.pages.reduce((s, p) => s + (p.durationSec || 4), 0));
  const fps = 30;
  const totalFrames = Math.ceil(totalDur * fps);

  const finished = new Promise<Blob>((resolve) => {
    recorder.onstop = () => {
      audioSources.forEach((s) => {
        try {
          s.stop();
        } catch {
          // ignore
        }
      });
      audioCtx?.close().catch(() => {});
      resolve(new Blob(chunks, { type: mimeType }));
    };
  });

  recorder.start(100);

  for (let frame = 0; frame < totalFrames; frame++) {
    const tSec = frame / fps;
    let accum = 0;
    let activePage = project.pages[0];
    let localT = 0;
    for (const p of project.pages) {
      const d = p.durationSec || 4;
      if (tSec <= accum + d || p === project.pages[project.pages.length - 1]) {
        activePage = p;
        localT = tSec - accum;
        break;
      }
      accum += d;
    }

    const animProgress = Math.min(1, localT / 0.7);
    const frameCanvas = await renderPageToCanvas(activePage, project.width, project.height, {
      scale,
      animProgress,
    });
    ctx.clearRect(0, 0, outW, outH);
    ctx.drawImage(frameCanvas, 0, 0);

    onProgress(Math.round(((frame + 1) / totalFrames) * 100));
    await new Promise((r) => setTimeout(r, 1000 / fps));
  }

  recorder.stop();
  const blob = await finished;
  triggerDownload(blob, `${project.title || 'video-project'}.webm`);
}

function toPptxHex(color?: string, fallback = '0F172A'): string {
  if (!color || color === 'transparent') return fallback;
  const trimmed = color.trim();
  if (trimmed.startsWith('#')) {
    const hex = trimmed.slice(1);
    if (hex.length === 3) {
      return hex
        .split('')
        .map((c) => c + c)
        .join('')
        .toUpperCase();
    }
    if (hex.length >= 6) {
      return hex.slice(0, 6).toUpperCase();
    }
  }
  const rgbMatch = trimmed.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
  if (rgbMatch) {
    return [rgbMatch[1], rgbMatch[2], rgbMatch[3]]
      .map((n) => Math.max(0, Math.min(255, Number(n))).toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase();
  }
  return fallback;
}

async function imageElementToDataUrl(el: ImageElement): Promise<string | null> {
  const img = await loadImg(el.src);
  if (!img) return null;
  const canvas = document.createElement('canvas');
  const outW = Math.max(1, Math.round(el.width));
  const outH = Math.max(1, Math.round(el.height));
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const hasClip = el.frameShape === 'circle' || el.borderRadius > 0;
  if (el.frameShape === 'circle') {
    ctx.beginPath();
    ctx.ellipse(outW / 2, outH / 2, outW / 2, outH / 2, 0, 0, Math.PI * 2);
    ctx.clip();
  } else if (el.borderRadius > 0) {
    drawRoundedRectPath(ctx, 0, 0, outW, outH, el.borderRadius);
    ctx.clip();
  }

  ctx.filter = buildCssFilter(el.filters);
  const sx = (el.crop.x / 100) * img.naturalWidth;
  const sy = (el.crop.y / 100) * img.naturalHeight;
  const sw = (el.crop.w / 100) * img.naturalWidth;
  const sh = (el.crop.h / 100) * img.naturalHeight;

  const targetRatio = outW / outH;
  const srcRatio = sw / sh;
  let drawSw = sw;
  let drawSh = sh;
  let drawSx = sx;
  let drawSy = sy;
  if (srcRatio > targetRatio) {
    drawSw = sh * targetRatio;
    drawSx = sx + (sw - drawSw) / 2;
  } else {
    drawSh = sw / targetRatio;
    drawSy = sy + (sh - drawSh) / 2;
  }

  ctx.translate(el.flipX ? outW : 0, el.flipY ? outH : 0);
  ctx.scale(el.flipX ? -1 : 1, el.flipY ? -1 : 1);
  ctx.drawImage(img, drawSx, drawSy, drawSw, drawSh, 0, 0, outW, outH);

  return hasClip ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.92);
}

async function pathElementToDataUrl(el: PathElement): Promise<string | null> {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(2, Math.round(el.width));
  canvas.height = Math.max(2, Math.round(el.height));
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  drawPathToCtx(ctx, el);
  return canvas.toDataURL('image/png');
}

export async function exportPptx(project: Project, filename: string): Promise<void> {
  const pptx = new PptxGenJS();
  pptx.title = project.title || 'DesignStudio Presentation';
  pptx.author = 'DesignStudio';

  const aspect = project.width / Math.max(1, project.height);
  const isWidescreen16x9 = Math.abs(aspect - 16 / 9) < 0.06;
  const slideW = 13.333333;
  const slideH = isWidescreen16x9 ? 7.5 : Number((slideW / aspect).toFixed(4));

  if (isWidescreen16x9) {
    pptx.layout = 'LAYOUT_WIDE';
  } else {
    pptx.defineLayout({ name: 'DESIGNSTUDIO_CUSTOM', width: slideW, height: slideH });
    pptx.layout = 'DESIGNSTUDIO_CUSTOM';
  }

  const pxToInX = (px: number) => (px / project.width) * slideW;
  const pxToInY = (px: number) => (px / project.height) * slideH;
  const pxToPt = (px: number) => Math.max(6, Math.round(px * ((slideH * 72) / project.height)));

  for (const page of project.pages) {
    const slide = pptx.addSlide();
    const bgHex = page.backgroundGradient?.enabled
      ? toPptxHex(page.backgroundGradient.color1, 'FFFFFF')
      : toPptxHex(page.background, 'FFFFFF');
    slide.background = { color: bgHex };

    if (page.notes?.trim()) {
      slide.addNotes(page.notes.trim());
    }

    for (const el of page.elements) {
      if (!el.visible) continue;
      const x = pxToInX(el.x);
      const y = pxToInY(el.y);
      const w = Math.max(0.05, pxToInX(el.width));
      const h = Math.max(0.05, pxToInY(el.height));
      const transparency = Math.round((1 - Math.min(1, Math.max(0, el.opacity))) * 100);

      if (el.type === 'text') {
        const raw = el.uppercase ? el.text.toUpperCase() : el.text;
        const lines = raw.split('\n');
        const fillColor =
          el.effect === 'pill'
            ? toPptxHex(el.effectColor, '0F172A')
            : el.highlightColor && el.highlightColor !== 'transparent'
              ? toPptxHex(el.highlightColor, 'FEF08A')
              : undefined;

        const textItems = lines.map((line, idx) => ({
          text: line,
          options: {
            breakLine: idx < lines.length - 1,
            bullet:
              el.listType === 'bullet'
                ? true
                : el.listType === 'number'
                  ? { type: 'number' as const }
                  : undefined,
          },
        }));

        slide.addText(textItems, {
          x,
          y,
          w,
          h,
          rotate: el.rotation || 0,
          fontFace: el.fontFamily || 'Plus Jakarta Sans',
          fontSize: pxToPt(el.fontSize),
          color: toPptxHex(el.fill, '0F172A'),
          bold: el.bold,
          italic: el.italic,
          underline: el.underline ? { style: 'sng' } : undefined,
          strike: el.strikethrough,
          align: el.align,
          valign: 'top',
          margin: 0,
          wrap: true,
          lineSpacingMultiple: el.lineHeight || 1.2,
          charSpacing: el.letterSpacing ? Math.round(el.letterSpacing * 0.5) : undefined,
          fill: fillColor ? { color: fillColor, transparency } : undefined,
        });
      } else if (el.type === 'shape') {
        const isLine =
          el.shapeType === 'line' ||
          el.shapeType === 'arrow-line' ||
          el.shapeType === 'elbow-connector';

        if (isLine) {
          slide.addShape(pptx.ShapeType.line, {
            x,
            y: y + h / 2,
            w,
            h: 0,
            rotate: el.rotation || 0,
            line: {
              color: toPptxHex(el.stroke, '0F172A'),
              width: Math.max(1, pxToPt(el.strokeWidth || 3)),
              dashType:
                el.strokeStyle === 'dashed'
                  ? 'dash'
                  : el.strokeStyle === 'dotted'
                    ? 'sysDot'
                    : 'solid',
              beginArrowType: el.startArrow ? 'triangle' : 'none',
              endArrowType: el.endArrow || el.shapeType === 'arrow-line' ? 'triangle' : 'none',
              transparency,
            },
          });
        } else {
          let shapeName = pptx.ShapeType.rect;
          if (el.shapeType === 'rect' && el.cornerRadius > 0) shapeName = pptx.ShapeType.roundRect;
          else if (el.shapeType === 'pill') shapeName = pptx.ShapeType.roundRect;
          else if (el.shapeType === 'circle') shapeName = pptx.ShapeType.ellipse;
          else if (el.shapeType === 'triangle') shapeName = pptx.ShapeType.triangle;
          else if (el.shapeType === 'diamond') shapeName = pptx.ShapeType.diamond;
          else if (el.shapeType === 'star') shapeName = pptx.ShapeType.star5;
          else if (el.shapeType === 'hexagon') shapeName = pptx.ShapeType.hexagon;
          else if (el.shapeType === 'arrow-right') shapeName = pptx.ShapeType.rightArrow;
          else if (el.shapeType === 'bubble') shapeName = pptx.ShapeType.wedgeRoundRectCallout;

          const hasFill = el.fill && el.fill !== 'transparent';
          const hasLine = el.strokeWidth > 0 && el.stroke && el.stroke !== 'transparent';

          slide.addShape(shapeName, {
            x,
            y,
            w,
            h,
            rotate: el.rotation || 0,
            rectRadius: el.shapeType === 'pill' ? 0.5 : el.cornerRadius > 0 ? 0.08 : undefined,
            fill: hasFill ? { color: toPptxHex(el.fill, '2563EB'), transparency } : undefined,
            line: hasLine
              ? {
                  color: toPptxHex(el.stroke, '0F172A'),
                  width: Math.max(0.75, pxToPt(el.strokeWidth)),
                  dashType:
                    el.strokeStyle === 'dashed'
                      ? 'dash'
                      : el.strokeStyle === 'dotted'
                        ? 'sysDot'
                        : 'solid',
                  transparency,
                }
              : { type: 'none' },
          });
        }
      } else if (el.type === 'image') {
        const dataUrl = await imageElementToDataUrl(el);
        if (dataUrl) {
          slide.addImage({
            data: dataUrl,
            x,
            y,
            w,
            h,
            rotate: el.rotation || 0,
            transparency,
          });
        }
      } else if (el.type === 'qr') {
        slide.addImage({
          data: el.dataUrl,
          x,
          y,
          w,
          h,
          rotate: el.rotation || 0,
          transparency,
        });
      } else if (el.type === 'path') {
        const dataUrl = await pathElementToDataUrl(el);
        if (dataUrl) {
          slide.addImage({
            data: dataUrl,
            x,
            y,
            w,
            h,
            rotate: el.rotation || 0,
            transparency,
          });
        }
      } else if (el.type === 'sticky') {
        slide.addText(el.text, {
          x,
          y,
          w,
          h,
          rotate: el.rotation || 0,
          fontFace: 'Plus Jakarta Sans',
          fontSize: pxToPt(el.fontSize),
          color: toPptxHex(el.textColor, '0F172A'),
          fill: { color: toPptxHex(el.color, 'FEF08A'), transparency },
          valign: 'top',
          margin: 8,
          shape: pptx.ShapeType.roundRect,
        });
      } else if (el.type === 'table') {
        const rows = el.rows.map((r, rIdx) =>
          r.map((cell, cIdx) => {
            const isHeader = rIdx === 0;
            const customBg = el.cellColors[`${rIdx}-${cIdx}`];
            const fillHex = customBg
              ? toPptxHex(customBg)
              : isHeader
                ? toPptxHex(el.headerBg, '0F172A')
                : 'FFFFFF';
            const textHex =
              isHeader && !customBg ? toPptxHex(el.headerColor, 'FFFFFF') : '0F172A';
            return {
              text: cell,
              options: {
                fill: { color: fillHex },
                color: textHex,
                bold: isHeader,
                fontFace: el.fontFamily || 'Plus Jakarta Sans',
                fontSize: pxToPt(el.fontSize),
                border: {
                  pt: 1,
                  color: toPptxHex(el.borderColor, 'CBD5E1'),
                },
              },
            };
          })
        );
        slide.addTable(rows, { x, y, w, h });
      } else if (el.type === 'chart') {
        if (el.chartType === 'progress') {
          const lines = el.data.map((d) => `${d.label}: ${d.value}%`).join('\n');
          slide.addText(`${el.title ? `${el.title}\n\n` : ''}${lines}`, {
            x,
            y,
            w,
            h,
            fontFace: el.fontFamily || 'Plus Jakarta Sans',
            fontSize: 13,
            color: '0F172A',
            fill: { color: toPptxHex(el.backgroundColor, 'FFFFFF') },
            margin: 12,
          });
        } else {
          const chartKind =
            el.chartType === 'line'
              ? pptx.ChartType.line
              : el.chartType === 'pie'
                ? pptx.ChartType.pie
                : el.chartType === 'donut'
                  ? pptx.ChartType.doughnut
                  : pptx.ChartType.bar;

          const labels = el.data.map((d) => d.label);
          const values = el.data.map((d) => d.value);
          const colors = el.data.map((d) => toPptxHex(d.color, '2563EB'));

          slide.addChart(
            chartKind,
            [
              {
                name: el.title || 'Series 1',
                labels,
                values,
              },
            ],
            {
              x,
              y,
              w,
              h,
              showTitle: Boolean(el.title),
              title: el.title || '',
              showLegend: el.showLegend,
              showValue: el.showValues,
              chartColors: colors,
              barDir: 'col',
            }
          );
        }
      }
    }
  }

  await pptx.writeFile({ fileName: `${filename || 'presentation'}.pptx` });
}

