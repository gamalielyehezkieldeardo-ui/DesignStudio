// Generates a self-contained animated HTML5 Canvas video stream (WebM Blob URL)
// so users can test real <video> playback and timeline scrubbing without external network dependencies.

let cachedVideoPromise: Promise<{ src: string; duration: number }> | null = null;
let cachedResult: { src: string; duration: number } | null = null;

export function getCachedSampleVideo(): { src: string; duration: number } | null {
  return cachedResult;
}

export function generateSampleVideoClip(durationSec = 3): Promise<{ src: string; duration: number }> {
  if (cachedResult) return Promise.resolve(cachedResult);
  if (cachedVideoPromise) return cachedVideoPromise;

  cachedVideoPromise = new Promise((resolve) => {
    if (typeof document === 'undefined' || typeof MediaRecorder === 'undefined') {
      resolve({ src: '', duration: durationSec });
      return;
    }

    const width = 640;
    const height = 360;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      resolve({ src: '', duration: durationSec });
      return;
    }

    const stream = canvas.captureStream(30);
    const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp8')
      ? 'video/webm;codecs=vp8'
      : 'video/webm';

    let recorder: MediaRecorder;
    try {
      recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 1_800_000 });
    } catch {
      resolve({ src: '', duration: durationSec });
      return;
    }

    const chunks: BlobPart[] = [];
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };

    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: mimeType });
      const url = URL.createObjectURL(blob);
      cachedResult = { src: url, duration: durationSec };
      resolve(cachedResult);
    };

    const startMs = performance.now();
    const totalMs = durationSec * 1000;

    const drawFrame = (nowMs: number) => {
      const elapsed = nowMs - startMs;
      const progress = Math.min(1, elapsed / totalMs);
      const t = elapsed / 1000;

      // Deep slate background with subtle animated radial glow
      const grad = ctx.createLinearGradient(0, 0, width, height);
      grad.addColorStop(0, '#0F172A');
      grad.addColorStop(0.5 + 0.25 * Math.sin(t * 1.4), '#1E293B');
      grad.addColorStop(1, '#1D4ED8');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      // Orbiting geometric rings
      ctx.save();
      ctx.translate(width * 0.72, height * 0.5);
      ctx.rotate(t * 0.9);
      ctx.strokeStyle = 'rgba(96, 165, 250, 0.35)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 92, 0, Math.PI * 1.4);
      ctx.stroke();

      ctx.rotate(-t * 1.6);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 58, 0, Math.PI * 1.2);
      ctx.stroke();
      ctx.restore();

      // Kinetic bar wave on bottom
      for (let i = 0; i < 18; i++) {
        const barH = 16 + Math.abs(Math.sin(t * 3.2 + i * 0.45)) * 44;
        ctx.fillStyle = i % 3 === 0 ? '#60A5FA' : 'rgba(226, 232, 240, 0.35)';
        ctx.fillRect(42 + i * 16, height - 34 - barH, 8, barH);
      }

      // Studio Motion Typography
      ctx.fillStyle = '#60A5FA';
      ctx.font = '600 13px sans-serif';
      ctx.fillText('DESIGNSTUDIO · MOTION SAMPLE', 42, 76);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 36px sans-serif';
      ctx.fillText('Kinetic Visual Reel', 42, 126);

      ctx.fillStyle = '#CBD5E1';
      ctx.font = '500 16px monospace';
      ctx.fillText(`TIMECODE  00:0${Math.floor(t)}.${Math.floor((t % 1) * 10)} / 00:0${Math.floor(durationSec)}.${Math.floor((durationSec % 1) * 10)}`, 42, 170);

      // Animated progress bar
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.fillRect(42, 200, 260, 5);
      ctx.fillStyle = '#3B82F6';
      ctx.fillRect(42, 200, 260 * progress, 5);

      if (elapsed < totalMs) {
        requestAnimationFrame(drawFrame);
      } else {
        try {
          recorder.stop();
        } catch {
          resolve({ src: '', duration: durationSec });
        }
      }
    };

    recorder.start(100);
    requestAnimationFrame(drawFrame);
  });

  return cachedVideoPromise;
}
