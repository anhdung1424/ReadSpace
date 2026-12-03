"""Narration for the demo video with the VieNeu-TTS voice "Hải Đăng" (local model, no network).

Run with the VieNeu virtualenv:
    D:\\tools\\vieneu-venv\\Scripts\\python.exe demo-video/tools/tts.py [sceneId...]

Each sentence is synthesised separately (so caption timings are exact). Sampling is random,
so a sentence can come out with a slurred English term ("ReadSpace", "light novel") or a
wrong tone. To catch that, every take is transcribed by a local Whisper model and compared
with the script: up to `candidates` takes are generated and the closest one is kept, and the
English names listed in `terms` must be heard as written. Pass --no-verify to skip the check.

The kept takes are trimmed, joined with `gap` seconds of silence, slowed to `speed` with
ffmpeg atempo (pitch preserved) and written to public/voice/<scene>.wav. Caption timings go
to src/narration-timings.json, and what Whisper heard for each sentence to out/tts-report.json.

Brand and genre names are written in plain English in narration.json: the phonemiser
(sea-g2p) reads them with English phonemes. Vietnamese-style respellings break: "Rít-xpết"
is split into "rít" + the letter "x" + "pết". The model still swallows the final /t/ of
"light" before "novel" ("line novel"), so PHONEME_FIXES swaps in the Vietnamese final t̪,
which it does pronounce.
"""

import json
import os
import re
import subprocess
import sys
import unicodedata

import numpy as np
import soundfile as sf

sys.stdout.reconfigure(encoding="utf-8")
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FFMPEG = os.environ.get(
    "FFMPEG",
    r"C:\Users\ASUS\AppData\Local\Programs\Python\Python313\Lib\site-packages\imageio_ffmpeg\binaries\ffmpeg-win-x86_64-v7.1.exe",
)
ASR_MODEL = "openai/whisper-large-v3-turbo"
# Character error rate at which a take is accepted without trying more. A tone slip ("chú" for
# "chủ") costs about 0.02, so set TTS_GOOD_ENOUGH=0 to keep sampling for an exact match.
GOOD_ENOUGH = float(os.environ.get("TTS_GOOD_ENOUGH", "0.03"))
HARD_TRIES = 20  # keep trying up to this many takes while an English term is not recognised
PHONEME_FIXES = {"lˈaɪt nˈɑːvəl": "lˈaɪt̪ nˈɑːvəl"}


def install_phoneme_fixes() -> None:
    import vieneu.v3turbo as v3

    phonemize = v3.phonemize_text_with_emotions

    def fixed(text: str) -> str:
        ph = phonemize(text)
        for a, b in PHONEME_FIXES.items():
            ph = ph.replace(a, b)
        return ph

    v3.phonemize_text_with_emotions = fixed


def sentences(text: str) -> list[str]:
    parts = re.split(r"(?<=[.!?…])\s+", text.strip())
    return [p for p in parts if p]


def squash(text: str) -> str:
    """Lowercase letters and digits only, so 'Read Space,' and 'ReadSpace' compare equal."""
    text = unicodedata.normalize("NFC", text.lower())
    return "".join(ch for ch in text if ch.isalnum())


def cer(ref: str, hyp: str, spell=lambda t: t) -> float:
    a, b = squash(spell(ref)), squash(spell(hyp))
    if not a:
        return 0.0
    prev = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        cur = [i]
        for j, cb in enumerate(b, 1):
            cur.append(min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (ca != cb)))
        prev = cur
    return prev[-1] / len(a)


class Checker:
    """Whisper on the GPU (fp16) when available, else on the CPU."""

    def __init__(self, terms: list[str]) -> None:
        import torch
        import torchaudio
        from transformers import pipeline

        from sea_g2p import Normalizer

        self.terms = terms  # English names that must be heard as written
        self.spell = Normalizer(lang="vi").normalize  # "12 tháng" -> "mười hai tháng" on both sides
        cuda = torch.cuda.is_available()
        self.torch, self.torchaudio = torch, torchaudio
        self.asr = pipeline(
            "automatic-speech-recognition",
            model=ASR_MODEL,
            dtype=torch.float16 if cuda else torch.float32,
            device="cuda" if cuda else "cpu",
        )

    def hear(self, y: np.ndarray, sr: int) -> str:
        y16 = self.torchaudio.functional.resample(self.torch.from_numpy(y.astype(np.float32)), sr, 16000).numpy()
        out = self.asr({"raw": y16, "sampling_rate": 16000}, generate_kwargs={"language": "vi", "task": "transcribe"})
        return out["text"].strip()

    def score(self, say: str, heard: str) -> tuple[float, list[str]]:
        missing = [t for t in self.terms if t.lower() in say.lower() and squash(t) not in squash(heard)]
        return cer(say, heard, self.spell) + 0.5 * len(missing), missing


def trim(y: np.ndarray, sr: int) -> np.ndarray:
    nz = np.where(np.abs(y) > 0.01)[0]
    return y[max(0, nz[0] - int(0.03 * sr)) : nz[-1] + int(0.1 * sr)] if len(nz) else y


def main() -> None:
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    verify = "--no-verify" not in sys.argv
    cfg = json.load(open(os.path.join(ROOT, "narration.json"), encoding="utf-8"))
    only = set(args)
    from vieneu import Vieneu

    install_phoneme_fixes()
    tts = Vieneu()
    checker = Checker(cfg.get("terms", [])) if verify else None
    sr = getattr(tts, "sample_rate", 48000)
    out_dir = os.path.join(ROOT, "public", "voice")
    os.makedirs(out_dir, exist_ok=True)
    os.makedirs(os.path.join(ROOT, "out"), exist_ok=True)
    timings_path = os.path.join(ROOT, "src", "narration-timings.json")
    report_path = os.path.join(ROOT, "out", "tts-report.json")
    timings = json.load(open(timings_path, encoding="utf-8")) if os.path.exists(timings_path) else {}
    report = json.load(open(report_path, encoding="utf-8")) if os.path.exists(report_path) else {}
    speed = float(cfg.get("speed", 1.0))
    gap = float(cfg.get("gap", 0.6))
    temperature = float(cfg.get("temperature", 0.8))
    tries = int(cfg.get("candidates", 1)) if verify else 1

    for scene in cfg["scenes"]:
        if only and scene["id"] not in only:
            continue
        shown = sentences(scene["caption"])
        spoken = sentences(scene.get("tts", scene["caption"]))
        if len(spoken) != len(shown):
            raise SystemExit(f"{scene['id']}: tts and caption need the same number of sentences")
        parts, marks, notes, t = [], [], [], 0.0
        for say, show in zip(spoken, shown):
            best = None
            k = 0
            while k < tries or (best and best[3] and k < HARD_TRIES):
                y = trim(np.asarray(tts.infer(say, voice=cfg["voice"], temperature=temperature), dtype=np.float32).squeeze(), sr)
                if not checker:
                    best = (0.0, y, "", [], 1)
                    break
                heard = checker.hear(y, sr)
                s, missing = checker.score(say, heard)
                k += 1
                if best is None or s < best[0]:
                    best = (s, y, heard, missing, k)
                if not missing and s <= GOOD_ENOUGH:
                    break
            s, y, heard, missing, take = best
            flag = "  <-- kiểm tra lại" if missing or s > 0.08 else ""
            if checker:
                print(f"  [{take}/{k}] {s:.3f} {heard}{flag}", flush=True)
            notes.append({"text": say, "heard": heard, "score": round(s, 3), "take": take, "missing": missing})
            dur = len(y) / sr
            marks.append({"text": show, "start": t, "end": t + dur})
            parts += [y, np.zeros(int(gap * sr), np.float32)]
            t += dur + gap
        y = np.concatenate(parts[:-1])
        y = y / (float(np.max(np.abs(y))) or 1.0) * 0.89
        raw = os.path.join(out_dir, f"{scene['id']}_raw.wav")
        final = os.path.join(out_dir, f"{scene['id']}.wav")
        sf.write(raw, y, sr, subtype="PCM_16")
        subprocess.run([FFMPEG, "-y", "-loglevel", "error", "-i", raw, "-filter:a", f"atempo={speed}", final], check=True)
        os.remove(raw)
        total = (len(y) / sr) / speed
        timings[scene["id"]] = {
            "duration": round(total, 3),
            "captions": [
                {"text": m["text"], "startMs": round(m["start"] / speed * 1000), "endMs": round(m["end"] / speed * 1000)}
                for m in marks
            ],
        }
        report[scene["id"]] = notes
        json.dump(timings, open(timings_path, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        json.dump(report, open(report_path, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        print(f"{scene['id']}: {total:.1f}s, {len(marks)} câu", flush=True)
    print("done")


if __name__ == "__main__":
    main()
