import narration from '../narration.json';
import offsets from './clip-offsets.json';
import timings from './narration-timings.json';

export const FPS = 30;
export const WIDTH = 1920;
export const HEIGHT = 1080;
/** Cross-fade between scenes, in frames. */
export const TRANSITION = 24;
/** Narration starts this many seconds into its scene. */
export const LEAD = narration.lead;
/** Quiet seconds after the narration before the next scene fades in. */
export const TAIL = narration.tail;
/** Extra seconds for the closing title card. */
export const OUTRO_HOLD = 3;

export type Caption = { text: string; startMs: number; endMs: number };

export type Zoom = { from: number; to: number; x: number; y: number; scale: number };

export type SceneData = {
  id: string;
  chapter: string;
  title?: string;
  accent: string;
  captions: Caption[];
  narration: number;
  trim: number;
  frames: number;
  zoom?: Zoom;
};

/** Accent of each scene = the accent of its tab ("chapter") in the app. */
const ACCENT: Record<string, string> = {
  intro: '#a04e37',
  cua: '#a04e37',
  'hanh-lang': '#a04e37',
  'tong-quan': '#8a3f2c',
  'kham-pha': '#4f5a33',
  'chi-tiet': '#4f5a33',
  'thu-vien': '#34505c',
  'phong-doc': '#74531c',
  'nhat-ky': '#7a4f2a',
  'muc-tieu': '#743c52',
  'thong-ke': '#38517a',
  ket: '#a04e37',
};

/** A point in the narration: fraction `f` of sentence `i`. */
type Cue = [i: number, f: number];

/** Moments worth a closer look, tied to the sentence that describes them (x/y = focus in %). */
const ZOOM: Record<string, { from: Cue; to: Cue; x: number; y: number; scale: number }> = {
  'chi-tiet': { from: [1, 0], to: [1, 1], x: 20, y: 34, scale: 1.4 },
  'phong-doc': { from: [1, 0.6], to: [2, 1], x: 60, y: 40, scale: 1.35 },
  'thong-ke': { from: [1, 0.45], to: [1, 1], x: 50, y: 40, scale: 1.15 },
};

type Timing = { duration: number; captions: Caption[] };
type Offset = { trim: number; length: number; action: number };

/** Seconds from the scene start to a cue in its narration. */
export const cueTime = (captions: Caption[], [i, f]: Cue) => {
  const c = captions[Math.min(i, captions.length - 1)];
  return LEAD + (c.startMs + f * (c.endMs - c.startMs)) / 1000;
};

export const scenes: SceneData[] = narration.scenes.map((s) => {
  const t = (timings as Record<string, Timing>)[s.id];
  const o = (offsets as Record<string, Offset>)[s.id];
  // Clips play in real time: the recorder already paces each action to its sentence.
  const available = o.length - o.trim - 0.15;
  const wanted = Math.max(LEAD + t.duration + TAIL, o.action + 0.8) + (s.id === 'ket' ? OUTRO_HOLD : 0);
  const seconds = Math.min(wanted, available);
  const z = ZOOM[s.id];
  return {
    id: s.id,
    chapter: s.chapter,
    title: 'title' in s ? (s.title as string) : undefined,
    accent: ACCENT[s.id] ?? '#a04e37',
    captions: t.captions,
    narration: t.duration,
    trim: o.trim,
    frames: Math.round(seconds * FPS),
    zoom: z && { from: cueTime(t.captions, z.from), to: cueTime(t.captions, z.to) + 0.4, x: z.x, y: z.y, scale: z.scale },
  };
});

export const TOTAL_FRAMES = scenes.reduce((sum, s) => sum + s.frames, 0) - TRANSITION * (scenes.length - 1);
