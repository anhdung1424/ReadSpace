import { Audio, Video } from '@remotion/media';
import { AbsoluteFill, Easing, interpolate, Sequence, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';

import type { Caption, SceneData } from './data';
import { cueTime, LEAD } from './data';
import { sans, serif, serifItalic } from './fonts';

// The screen recording sits like a page on the desk: 84% size, rounded, with a shadow.
const FRAME = { left: 153, top: 34, width: 1614, height: 908 };
const BAND_TOP = FRAME.top + FRAME.height;

const ease = Easing.bezier(0.22, 1, 0.36, 1);

// Recordings are laid out at 1440×810 inside a 1920×1080 canvas (top-left); scale that region to fill.
const CROP = { width: `${(1920 / 1440) * 100}%`, height: `${(1080 / 810) * 100}%`, objectFit: 'fill' as const, display: 'block' };

/** Slow drift (Ken Burns) plus an optional push-in on a detail. */
const ScreenClip = ({ scene }: { scene: SceneData }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const z = scene.zoom;
  const drift = interpolate(frame, [0, scene.frames], [1, 1.035], { extrapolateRight: 'clamp' });
  const push = z
    ? interpolate(frame, [z.from * fps, (z.from + 0.9) * fps, (z.to - 0.9) * fps, z.to * fps], [1, z.scale, z.scale, 1], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
        easing: ease,
      })
    : 1;
  return (
    <div
      style={{
        position: 'absolute',
        ...FRAME,
        borderRadius: 18,
        overflow: 'hidden',
        background: '#f4efe6',
        boxShadow: '0 2px 4px rgba(41,47,39,.12), 0 40px 80px -30px rgba(41,47,39,.55)',
        outline: '1px solid rgba(41,47,39,.08)',
      }}
    >
      <div style={{ width: '100%', height: '100%', overflow: 'hidden', scale: drift * push, transformOrigin: z ? `${z.x}% ${z.y}%` : '50% 50%' }}>
        <Video
          name={`Clip ${scene.id}`}
          src={staticFile(`clips/${scene.id}.webm`)}
          trimBefore={Math.round(scene.trim * fps)}
          muted
          style={CROP}
        />
      </div>
    </div>
  );
};

/** The chapter of the app this scene shows, in that tab's accent colour. */
const ChapterTag = ({ scene }: { scene: SceneData }) => {
  const frame = useCurrentFrame();
  if (!scene.chapter) return null;
  return (
    <div
      style={{
        position: 'absolute',
        left: FRAME.left,
        top: BAND_TOP + 34,
        display: 'flex',
        alignItems: 'center',
        gap: 14,
        height: 60,
        padding: '0 26px 0 20px',
        borderRadius: 999,
        background: scene.accent,
        color: '#fffaf0',
        fontFamily: sans,
        fontWeight: 600,
        fontSize: 28,
        letterSpacing: '0.02em',
        opacity: interpolate(frame, [6, 18], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }),
        translate: interpolate(frame, [6, 22], ['-24px 0px', '0px 0px'], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: ease }),
      }}
    >
      <span style={{ width: 10, height: 10, borderRadius: 999, background: '#f3c98b' }} />
      {scene.chapter}
    </div>
  );
};

/** One sentence at a time, synchronised with the narration (times relative to the narration start). */
const Captions = ({ captions, left, style }: { captions: Caption[]; left: number; style?: React.CSSProperties }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const ms = (frame / fps) * 1000;
  const active = captions.find((c, i) => ms >= c.startMs - 150 && ms < (captions[i + 1]?.startMs ?? c.endMs + 600) - 150);
  if (!active) return null;
  const appear = ((active.startMs - 150) / 1000) * fps;
  return (
    <div
      style={{
        position: 'absolute',
        left,
        right: FRAME.left,
        top: BAND_TOP + 22,
        height: 96,
        display: 'flex',
        alignItems: 'center',
        fontFamily: sans,
        fontSize: 34,
        lineHeight: 1.38,
        fontWeight: 500,
        color: '#292f27',
        opacity: interpolate(frame, [appear, appear + 6], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }),
        translate: interpolate(frame, [appear, appear + 8], ['0px 10px', '0px 0px'], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: ease }),
        ...style,
      }}
    >
      {active.text}
    </div>
  );
};

export const Scene = ({ scene }: { scene: SceneData }) => {
  const { fps } = useVideoConfig();
  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(ellipse 70% 60% at 50% 30%, color-mix(in srgb, ${scene.accent} 16%, #f4efe6), #efe7da 70%)`,
      }}
    >
      <ScreenClip scene={scene} />
      <ChapterTag scene={scene} />
      <Sequence name="Narration" from={Math.round(LEAD * fps)} layout="none">
        <Audio name={`Voice ${scene.id}`} src={staticFile(`voice/${scene.id}.wav`)} />
        <Captions captions={scene.captions} left={scene.chapter ? FRAME.left + 380 : FRAME.left} />
      </Sequence>
    </AbsoluteFill>
  );
};

/** The core loop, named after the app's tabs. */
const LOOP = ['Khám phá', 'Thư viện', 'Phòng đọc', 'Nhật ký', 'Thống kê'];

/** Opening: the landing page, softened, under the title; the core loop appears with the third sentence. */
export const IntroScene = ({ scene }: { scene: SceneData }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = (a: number, b: number, from: number | string, to: number | string) =>
    interpolate(frame, [a * fps, b * fps], [from, to] as never, { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: ease });
  const loopAt = cueTime(scene.captions, [2, 0]);
  return (
    <AbsoluteFill style={{ background: '#2a2620' }}>
      <AbsoluteFill style={{ scale: interpolate(frame, [0, scene.frames], [1.08, 1.0]), filter: 'blur(14px) brightness(0.55) saturate(1.1)' }}>
        <Video src={staticFile(`clips/${scene.id}.webm`)} trimBefore={Math.round(scene.trim * fps)} muted style={CROP} />
      </AbsoluteFill>
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse 60% 55% at 50% 45%, rgba(160,78,55,.35), transparent 70%)' }} />
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', color: '#f4efe6', textAlign: 'center', paddingBottom: 90 }}>
        <div style={{ opacity: t(0.2, 1.2, 0, 1), translate: t(0.2, 1.5, '0px 30px', '0px 0px') }}>
          <div style={{ fontFamily: sans, fontWeight: 600, fontSize: 30, letterSpacing: '0.32em', color: '#f3c98b', textTransform: 'uppercase' }}>
            Đồ án SE347
          </div>
          <div style={{ fontFamily: serif, fontSize: 176, lineHeight: 1, marginTop: 26, letterSpacing: '-0.03em' }}>ReadSpace</div>
        </div>
        <div
          style={{
            fontFamily: serifItalic,
            fontSize: 58,
            marginTop: 26,
            color: '#e8b79f',
            opacity: t(1.3, 2.3, 0, 1),
            translate: t(1.3, 2.5, '0px 20px', '0px 0px'),
          }}
        >
          Không gian đọc sách cá nhân
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 22, marginTop: 64, fontFamily: sans, fontWeight: 500, fontSize: 28, color: '#f4efe6' }}>
          {LOOP.map((step, i) => {
            const a = loopAt + i * 0.55;
            return (
              <div key={step} style={{ display: 'flex', alignItems: 'center', gap: 22, opacity: t(a, a + 0.6, 0, 1), translate: t(a, a + 0.7, '0px 12px', '0px 0px') }}>
                {i > 0 && <span style={{ width: 28, height: 1.5, background: '#e8b79f' }} />}
                <span>{step}</span>
              </div>
            );
          })}
        </div>
      </AbsoluteFill>
      <Sequence name="Narration" from={Math.round(LEAD * fps)} layout="none">
        <Audio name="Voice intro" src={staticFile(`voice/${scene.id}.wav`)} />
        <Captions
          captions={scene.captions}
          left={FRAME.left}
          style={{ top: 930, justifyContent: 'center', textAlign: 'center', color: 'rgba(244,239,230,.88)', fontSize: 32, fontWeight: 400 }}
        />
      </Sequence>
    </AbsoluteFill>
  );
};

/** Closing: the library card scene, then a card that follows the last three sentences. */
export const OutroScene = ({ scene }: { scene: SceneData }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const at = (i: number) => cueTime(scene.captions, [i, 0]);
  const k = (s: number) => interpolate(frame, [s * fps, (s + 0.8) * fps], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: ease });
  const card = k(at(1) - 0.5);
  const tagline = k(at(2) - 0.3);
  const thanks = k(at(3) - 0.2);
  const rise = (v: number) => `0px ${(1 - v) * 24}px`;
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ filter: `blur(${card * 16}px)`, scale: 1 + card * 0.03 }}>
        <Scene scene={scene} />
      </AbsoluteFill>
      <AbsoluteFill style={{ background: 'rgba(31,27,23,.9)', opacity: card, alignItems: 'center', justifyContent: 'center', textAlign: 'center', color: '#f4efe6' }}>
        <div style={{ fontFamily: sans, fontWeight: 600, fontSize: 28, letterSpacing: '0.3em', color: '#f3c98b', textTransform: 'uppercase' }}>
          ReadSpace · Đồ án SE347
        </div>
        <div style={{ marginTop: 40, fontFamily: serifItalic, fontSize: 92, lineHeight: 1.12, opacity: tagline, translate: rise(tagline) }}>
          Một không gian nhỏ
          <br />
          <span style={{ color: '#e8b79f' }}>cho mỗi câu chuyện.</span>
        </div>
        <div style={{ marginTop: 56, display: 'flex', gap: 14, fontFamily: sans, fontWeight: 500, fontSize: 26, opacity: k(at(1) - 0.1), translate: rise(k(at(1) - 0.1)) }}>
          {['React', 'TypeScript', 'Django REST Framework', 'PostgreSQL'].map((tech) => (
            <span key={tech} style={{ padding: '10px 22px', borderRadius: 999, border: '1.5px solid rgba(232,183,159,.45)', color: '#f4efe6' }}>
              {tech}
            </span>
          ))}
        </div>
        <div style={{ marginTop: 64, fontFamily: serif, fontSize: 40, color: 'rgba(244,239,230,.9)', opacity: thanks, translate: rise(thanks) }}>
          Cảm ơn thầy cô và các bạn đã theo dõi.
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
