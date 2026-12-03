# ReadSpace demo video

A ~3½-minute narrated walkthrough of ReadSpace for the course-project presentation, edited in Remotion.

Narration: VieNeu-TTS voice "Hải Đăng" at ×0.88, run locally. Every sentence is checked by a local
Whisper model (`openai/whisper-large-v3-turbo`) and the closest take is kept. Nothing is sent to an online service.
Screen recordings: Playwright (MS Edge) at 1440×810. Each action waits for the sentence that describes it.
The recordings are framed into a 1920×1080 edit with chapter tags, captions, push-ins on key moments,
cross-fades, an opening title and a closing card.

## Regenerate

From the repository root, with the Django and Vite dev servers running:

```bash
# 1. demo data (clearly labelled, isolated demo account; resets only that account)
cd backend && uv run python manage.py seed_demo && cd ..

# 2. narration (edit narration.json first if needed), then check out/tts-report.json
D:\tools\vieneu-venv\Scripts\python.exe demo-video/tools/tts.py          # all scenes, or pass scene ids

# 3. screen recordings (one clip per scene, paced to the narration timings from step 2)
node demo-video/tools/record.mjs                                          # all scenes, or pass scene ids

# 4. preview / render
cd demo-video
npx remotion studio                                                       # interactive preview
npx remotion render ReadSpaceDemo out/readspace-demo.mp4 --codec=h264 --crf=18
```

Re-record a scene whenever its narration changes, because its actions are timed to the sentences.

Generated media (`public/clips`, `public/voice`, `out/`) is git-ignored.

## Writing the narration

- `caption` is both what appears on screen and what is spoken. Add a `tts` field only when the spoken
  form must differ. It must have the same number of sentences.
- Write English names in plain English (`ReadSpace`, `light novel`, `TypeScript`). The phonemiser
  reads them with English phonemes. Vietnamese respellings such as "Rít-xpết" break: the "x" is
  read as a letter name. List every such name in `terms` so the checker insists on hearing it.
- If a name keeps failing, add a phoneme override to `PHONEME_FIXES` in `tools/tts.py`
  (see the existing fix for "light novel").
- Keep each sentence to about two caption lines (≈120 characters).
- A take is accepted at a character error rate ≤ 0.03, which still lets a tone slip through
  ("chú" for "chủ"). Run with `TTS_GOOD_ENOUGH=0` to keep sampling (up to `candidates`) for an exact match.

Pacing knobs in `narration.json`: `speed` (voice tempo), `gap` (silence between sentences),
`lead` / `tail` (quiet before and after the narration in each scene), `temperature` and
`candidates` (takes per sentence).

## Files

- `narration.json`: scenes, captions/narration, voice and pacing settings.
- `tools/tts.py`: sentence-by-sentence synthesis + Whisper check → `public/voice/<scene>.wav`,
  `src/narration-timings.json`, `out/tts-report.json` (what Whisper heard for each sentence).
- `tools/record.mjs`: scripted browser tour with a visible cursor, cued to the narration →
  `public/clips/<scene>.webm` + `src/clip-offsets.json`.
- `src/data.ts`: scene timing (narration + lead/tail, or the on-screen action if longer), accents, zooms.
- `src/Scene.tsx`, `src/DemoVideo.tsx`: the edit.
