// Deterministic browser-native WAV synthesizer for built-in royalty-free video soundtracks
export interface SynthPreset {
  id: string;
  name: string;
  bpm: number;
  durationSec: number;
  mood: string;
  notes: number[];
  waveform: 'sine' | 'triangle' | 'warm';
}

export const SYNTH_PRESETS: SynthPreset[] = [
  {
    id: 'rhodes-ambient',
    name: 'Warm Studio Rhodes',
    bpm: 78,
    durationSec: 16,
    mood: 'Calm & Editorial',
    notes: [261.63, 329.63, 392.0, 493.88, 293.66, 349.23, 440.0, 523.25],
    waveform: 'warm',
  },
  {
    id: 'minimal-pulse',
    name: 'Minimal Design Pulse',
    bpm: 108,
    durationSec: 16,
    mood: 'Upbeat & Modern',
    notes: [220.0, 261.63, 329.63, 440.0, 246.94, 293.66, 392.0, 493.88],
    waveform: 'triangle',
  },
  {
    id: 'coastal-chill',
    name: 'Acoustic Horizon Loop',
    bpm: 90,
    durationSec: 16,
    mood: 'Atmospheric',
    notes: [196.0, 246.94, 293.66, 392.0, 174.61, 220.0, 261.63, 349.23],
    waveform: 'sine',
  },
];

const cachedPresetUrls = new Map<string, string>();

function encodeWav(samples: Float32Array, sampleRate: number): Blob {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, samples.length * 2, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

export function getSynthPresetAudioUrl(presetId: string): string {
  const existing = cachedPresetUrls.get(presetId);
  if (existing) return existing;

  const preset = SYNTH_PRESETS.find((p) => p.id === presetId) ?? SYNTH_PRESETS[0];
  const sampleRate = 22050;
  const totalSamples = Math.floor(sampleRate * preset.durationSec);
  const samples = new Float32Array(totalSamples);

  const stepSec = 60 / preset.bpm / 2;
  const stepSamples = Math.floor(stepSec * sampleRate);

  for (let i = 0; i < totalSamples; i++) {
    const t = i / sampleRate;
    const stepIndex = Math.floor(i / stepSamples);
    const localStepTime = (i % stepSamples) / sampleRate;
    const noteFreq = preset.notes[stepIndex % preset.notes.length];

    // Smooth ADSR envelope per note
    const attack = Math.min(1, localStepTime / 0.04);
    const decay = Math.exp(-localStepTime * 2.8);
    const env = attack * decay;

    // Warm chord pad underneath
    const padFreq = preset.notes[Math.floor(stepIndex / 4) % preset.notes.length] * 0.5;
    let tone = 0;
    if (preset.waveform === 'warm') {
      tone =
        Math.sin(2 * Math.PI * noteFreq * t) * 0.35 +
        Math.sin(2 * Math.PI * noteFreq * 2 * t) * 0.08 +
        Math.sin(2 * Math.PI * padFreq * t) * 0.2;
    } else if (preset.waveform === 'triangle') {
      const p = (t * noteFreq) % 1;
      const tri = 4 * Math.abs(p - 0.5) - 1;
      tone = tri * 0.28 + Math.sin(2 * Math.PI * padFreq * t) * 0.18;
    } else {
      tone =
        Math.sin(2 * Math.PI * noteFreq * t) * 0.3 +
        Math.sin(2 * Math.PI * (noteFreq * 1.5) * t) * 0.1 +
        Math.sin(2 * Math.PI * padFreq * t) * 0.22;
    }

    // Gentle fade in/out at loop boundaries
    const fadeEdge = Math.min(1, t / 0.3, (preset.durationSec - t) / 0.4);
    samples[i] = tone * env * fadeEdge * 0.55;
  }

  const blob = encodeWav(samples, sampleRate);
  const url = URL.createObjectURL(blob);
  cachedPresetUrls.set(presetId, url);
  return url;
}
