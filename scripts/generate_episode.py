import asyncio
import json
import os
import re
import subprocess
import time
import urllib.request
import wave
from pathlib import Path
import numpy as np
import edge_tts

ROOT = Path(__file__).resolve().parent.parent
PROMPT_MASTER = (ROOT / "PROMPT_MASTER.md").read_text(encoding="utf-8")
INDEX_PATH = ROOT / "episodes_index.json"
STUDIO_DIR = ROOT / "studio"

def parse_kv(path: Path) -> dict:
    out = {}
    if not path.exists():
        return out
    for line in path.read_text(encoding="utf-8").splitlines():
        s = line.strip()
        if not s or s.startswith("#") or ":" not in s:
            continue
        k, v = s.split(":", 1)
        out[k.strip().upper()] = v.strip()
    return out

def pick_ollama_model() -> str:
    m = os.environ.get("OLLAMA_MODEL", "qwen2.5-coder:14b").strip()
    print(f"[AI] Modello Ollama locale: {m}")
    return m

def call_ollama(model: str, prompt: str, json_mode: bool = False) -> str:
    url = "http://127.0.0.1:11434/api/generate"
    body = {
        "model": model,
        "prompt": prompt,
        "stream": False,
        "options": {"temperature": 0.65, "num_predict": 6144, "num_ctx": 8192},
    }
    if json_mode:
        body["format"] = "json"
    req = urllib.request.Request(
        url,
        data=json.dumps(body).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=1800) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            return data.get("response", "")
        except Exception as e:
            if attempt == 2:
                raise
            print(f"[Ollama] Retry {attempt+1}: {e}")
            time.sleep(10)
    raise RuntimeError("Ollama call failed")

def extract_json(raw: str):
    txt = raw.strip()
    txt = re.sub(r"^```(?:json)?\s*", "", txt)
    txt = re.sub(r"\s*```$", "", txt)
    try:
        return json.loads(txt)
    except Exception:
        m = re.search(r"(\{[\s\S]*\}|\[[\s\S]*\])", txt)
        if not m:
            raise
        return json.loads(m.group(1))

def strip_code_fences(raw: str) -> str:
    txt = raw.strip()
    txt = re.sub(r"^```(?:tsx|typescript|ts)?\s*", "", txt)
    txt = re.sub(r"\s*```$", "", txt)
    return txt.strip()

async def synth_tts(text: str, out_mp3: Path):
    voice = "en-US-AndrewMultilingualNeural"
    comm = edge_tts.Communicate(text, voice, rate="+4%", pitch="-1Hz")
    words = []
    sentences = []
    audio_bytes = bytearray()
    async for chunk in comm.stream():
        ctype = chunk.get("type")
        if ctype == "audio":
            audio_bytes.extend(chunk["data"])
        elif ctype == "WordBoundary":
            st = chunk["offset"] / 10_000_000.0
            dur = chunk["duration"] / 10_000_000.0
            words.append({"word": chunk["text"], "start": round(st, 3), "end": round(st + max(0.08, dur), 3)})
        elif ctype == "SentenceBoundary":
            st = chunk["offset"] / 10_000_000.0
            dur = chunk["duration"] / 10_000_000.0
            sentences.append((chunk["text"], st, dur))
    out_mp3.write_bytes(bytes(audio_bytes))
    if len(words) < 10 and sentences:
        for stxt, st, dur in sentences:
            toks = stxt.split()
            if not toks:
                continue
            step = max(0.05, dur / len(toks))
            for i, tk in enumerate(toks):
                words.append({"word": tk, "start": round(st + i * step, 3), "end": round(st + (i + 1) * step, 3)})
    return words

def get_audio_duration(path: Path) -> float:
    out = subprocess.check_output([
        "ffprobe", "-v", "error", "-show_entries", "format=duration",
        "-of", "default=noprint_wrappers=1:nokey=1", str(path)
    ]).decode().strip()
    return float(out)

def build_ambient_wav(out_wav: Path, duration: float, sr: int = 24000):
    t = np.linspace(0, duration, int(sr * duration), endpoint=False, dtype=np.float32)
    lfo = 0.5 + 0.5 * np.sin(2 * np.pi * 0.08 * t)
    sig = (
        0.35 * np.sin(2 * np.pi * 55.0 * t)
        + 0.25 * np.sin(2 * np.pi * 82.5 * t) * lfo
        + 0.18 * np.sin(2 * np.pi * 110.0 * t)
        + 0.12 * np.sin(2 * np.pi * 164.81 * t) * (1.0 - 0.5 * lfo)
    )
    fade = min(int(sr * 2.0), len(sig) // 4)
    if fade > 0:
        sig[:fade] *= np.linspace(0, 1, fade, dtype=np.float32)
        sig[-fade:] *= np.linspace(1, 0, fade, dtype=np.float32)
    sig = np.clip(sig * 0.45, -1.0, 1.0)
    pcm = (sig * 32767).astype(np.int16)
    with wave.open(str(out_wav), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm.tobytes())

def mix_master(vo_mp3: Path, bg_wav: Path, out_mp3: Path):
    subprocess.run([
        "ffmpeg", "-y", "-i", str(vo_mp3), "-i", str(bg_wav),
        "-filter_complex",
        "[1:a]volume=0.06[bg];[0:a]volume=1.0[vo];[vo][bg]amix=inputs=2:duration=first:dropout_transition=2,loudnorm=I=-14:TP=-1.5:LRA=11[out]",
        "-map", "[out]", "-c:a", "libmp3lame", "-b:a", "192k", str(out_mp3)
    ], check=True)

def fmt_ts(sec: float) -> str:
    s = int(max(0, sec))
    return f"{s//3600:02d}:{(s%3600)//60:02d}:{s%60:02d}"

def validate_hero_tsx(tsx_code: str, out_file: Path) -> tuple[bool, str]:
    if any(bad in tsx_code for bad in ("useFrame", "Date.now", "http://", "https://", "TextureLoader", "GLTFLoader")):
        return False, "Forbidden runtime call detected."
    active = STUDIO_DIR / "src" / "episodes" / "ActiveHero.tsx"
    backup = active.read_text(encoding="utf-8")
    out_file.write_text(tsx_code, encoding="utf-8")
    active.write_text(tsx_code, encoding="utf-8")
    res = subprocess.run(["npx", "tsc", "--noEmit"], cwd=str(STUDIO_DIR), capture_output=True, text=True)
    active.write_text(backup, encoding="utf-8")
    if res.returncode == 0:
        return True, ""
    return False, (res.stdout + "\n" + res.stderr)[:1800]

def generate_hero_model(model: str, topic: str, visual_brief: str, out_file: Path):
    cad_api = (STUDIO_DIR / "src" / "components" / "CadPrimitives.tsx").read_text(encoding="utf-8")[:2600]
    base_prompt = f"""Write a single React Three Fiber TypeScript component file `HeroModel.tsx` visualizing:
TOPIC: {topic}
VISUAL BRIEF: {visual_brief}

STRICT TECHNICAL RULES:
- Default export `const HeroModel: React.FC<HeroProps>` where `HeroProps` is imported from `../components/CadPrimitives`.
- Target 4,000 to 18,000 triangles of procedural CAD geometry using THREE.LatheGeometry, THREE.ExtrudeGeometry, THREE.TubeGeometry, and THREE.InstancedMesh.
- Animate ONLY from `progress` (0..1) and `explode` (0..1). Never use useFrame, Date.now, or external URLs.
- Output ONLY raw TypeScript code.

CAD HELPERS REFERENCE:
{cad_api}
"""
    err = ""
    for attempt in range(3):
        p = base_prompt if attempt == 0 else base_prompt + f"\nFIX ERRORS:\n{err}\n"
        try:
            code = strip_code_fences(call_ollama(model, p, json_mode=False))
            ok, err = validate_hero_tsx(code, out_file)
            if ok:
                print(f"[3D] HeroModel validato al tentativo {attempt+1}!")
                return True
        except Exception as e:
            err = str(e)
    fallback = """import React from 'react';
import {ExplodedCadFallback, HeroProps} from '../components/CadPrimitives';
const HeroModel: React.FC<HeroProps> = (props) => <ExplodedCadFallback {...props} />;
export default HeroModel;
"""
    out_file.write_text(fallback, encoding="utf-8")
    return False

def main():
    cfg = parse_kv(ROOT / "NEXT_BATCH.md")
    batch_count = int(os.environ.get("BATCH_COUNT") or cfg.get("BATCH_COUNT", "5"))
    target_minutes = float(os.environ.get("TARGET_MINUTES") or cfg.get("TARGET_MINUTES", "10"))
    fps = int(os.environ.get("FPS") or cfg.get("FPS", "24"))
    custom_topics = (os.environ.get("CUSTOM_TOPICS") or cfg.get("TOPICS", "AUTO")).strip()
    extra_notes = cfg.get("EXTRA_NOTES", "")

    model = pick_ollama_model()
    index_data = json.loads(INDEX_PATH.read_text(encoding="utf-8")) if INDEX_PATH.exists() else {"completed": []}
    done_titles = [x.get("title", "") for x in index_data.get("completed", [])]
    start_num = len(done_titles) + 1

    slate_prompt = f"""{PROMPT_MASTER}

Generate a JSON object with key "episodes" containing EXACTLY {batch_count} brand-new episode ideas.
Already published: {json.dumps(done_titles)}
Topics: {custom_topics}
Notes: {extra_notes}

Schema:
{{"episodes":[{{"title":"","alt_titles":["",""],"slug":"","angle":"","visual_brief":"","thumbnail_text":"","thumbnail_sub":"","accent":"#00E5FF","accent_alt":"#FFAB00","highlight":"#FF3D71"}}]}}"""
    slate = extract_json(call_ollama(model, slate_prompt, json_mode=True))
    episodes = slate["episodes"][:batch_count]
    target_words = int(target_minutes * 148)
    created_ids = []

    for i, ep in enumerate(episodes):
        ep_id = f"ep{start_num + i:02d}"
        ep_dir = ROOT / "episodes" / ep_id
        ep_dir.mkdir(parents=True, exist_ok=True)
        print(f"=== Elaborazione {ep_id}: {ep['title']} ===")

        script_prompt = f"""{PROMPT_MASTER}

Write the complete production JSON for:
TITLE: {ep['title']}
ANGLE: {ep['angle']}
VISUAL BRIEF: {ep['visual_brief']}
TARGET LENGTH: {target_minutes} minutes (~{target_words} spoken words across 5 chapters).

Return ONLY valid JSON with keys: chapters, description, tags, pinned_comment, shorts_hooks."""
        script_data = extract_json(call_ollama(model, script_prompt, json_mode=True))
        if isinstance(script_data, list):
            script_data = {"chapters": script_data}
        raw_chapters = script_data.get("chapters") or script_data.get("sections") or []
        if isinstance(raw_chapters, dict):
            raw_chapters = list(raw_chapters.values())
        chapters = []
        for idx, item in enumerate(raw_chapters):
            if isinstance(item, str):
                chapters.append({
                    "chapter": f"{idx+1:02d}",
                    "badge": "TECH",
                    "title": f"Part {idx+1}",
                    "stat_label": "METRIC",
                    "stat_value": "—",
                    "narration": item.strip(),
                })
            elif isinstance(item, dict):
                narr = (
                    item.get("narration")
                    or item.get("script")
                    or item.get("text")
                    or item.get("voiceover")
                    or item.get("content")
                    or item.get("body")
                    or ""
                )
                if isinstance(narr, list):
                    narr = " ".join(str(x) for x in narr)
                chapters.append({
                    "chapter": str(item.get("chapter") or f"{idx+1:02d}"),
                    "badge": str(item.get("badge") or item.get("tag") or "TECH"),
                    "title": str(item.get("title") or item.get("heading") or f"Chapter {idx+1}"),
                    "stat_label": str(item.get("stat_label") or "METRIC"),
                    "stat_value": str(item.get("stat_value") or "—"),
                    "narration": str(narr).strip(),
                })
        chapters = [c for c in chapters if c["narration"]]
        if not chapters:
            fallback_txt = str(script_data.get("narration") or script_data.get("script") or ep.get("angle") or ep["title"]).strip()
            chapters = [{
                "chapter": "01",
                "badge": "TECH",
                "title": ep["title"],
                "stat_label": "ANALYSIS",
                "stat_value": "3D",
                "narration": fallback_txt,
            }]
        full_text = " ".join(c["narration"] for c in chapters)

        vo_mp3 = ep_dir / "vo_raw.mp3"
        bg_wav = ep_dir / "bg_pad.wav"
        master_mp3 = ep_dir / "master.mp3"
        words = asyncio.run(synth_tts(full_text, vo_mp3))
        total_dur = get_audio_duration(vo_mp3)
        build_ambient_wav(bg_wav, total_dur + 1.0)
        mix_master(vo_mp3, bg_wav, master_mp3)
        vo_mp3.unlink(missing_ok=True)
        bg_wav.unlink(missing_ok=True)

        total_chars = max(1, sum(len(c["narration"]) for c in chapters))
        scenes = []
        cursor = 0.0
        ch_lines = []
        palette = [ep.get("accent", "#00E5FF"), ep.get("accent_alt", "#FFAB00"), ep.get("highlight", "#FF3D71")]
        for ci, c in enumerate(chapters):
            frac = len(c["narration"]) / total_chars
            dur = frac * total_dur
            ch_lines.append(f"{fmt_ts(cursor)} {c['title']}")
            scenes.append({
                "startSec": round(cursor, 2),
                "endSec": round(cursor + dur, 2),
                "chapter": c.get("chapter", f"{ci+1:02d}"),
                "badge": c.get("badge", "TECH"),
                "title": c["title"],
                "statLabel": c.get("stat_label", "METRIC"),
                "statValue": c.get("stat_value", "—"),
                "cameraPreset": ci,
                "explodeFactor": 0.25 + (ci % 3) * 0.28,
                "accentHex": palette[ci % len(palette)],
            })
            cursor += dur

        generate_hero_model(model, ep["title"], ep["visual_brief"], ep_dir / "HeroModel.tsx")

        shorts_meta = []
        raw_shorts = script_data.get("shorts_hooks") or script_data.get("shorts") or []
        if isinstance(raw_shorts, dict):
            raw_shorts = list(raw_shorts.values())
        for si, sh in enumerate(raw_shorts[:3]):
            if isinstance(sh, dict):
                title_sh = str(sh.get("title") or sh.get("hook") or f"Short {si+1}").strip()
                raw_idx = sh.get("chapter_index", sh.get("chapter", si))
                try:
                    cidx = int(raw_idx)
                except Exception:
                    cidx = si
            else:
                title_sh = str(sh).strip() or f"Short {si+1}"
                cidx = si
            cidx = min(len(scenes) - 1, max(0, cidx))
            st = scenes[cidx]["startSec"]
            en = min(scenes[cidx]["endSec"], st + 48.0)
            if en - st < 20:
                en = min(total_dur, st + 45.0)
            shorts_meta.append({"title": title_sh, "startSec": round(st, 2), "endSec": round(en, 2)})

        ep_payload = {
            "episodeId": ep_id,
            "title": ep["title"],
            "channelName": "Obsidian CAD Studio",
            "thumbnailText": ep.get("thumbnail_text", "HIDDEN TRAP"),
            "thumbnailSub": ep.get("thumbnail_sub", "3D TEARDOWN"),
            "fps": fps,
            "durationSec": round(total_dur, 2),
            "durationInFrames": int(total_dur * fps),
            "accent": palette[0],
            "accentAlt": palette[1],
            "highlight": palette[2],
            "scenes": scenes,
            "words": words,
            "shorts": shorts_meta,
        }
        (ep_dir / "episode.json").write_text(json.dumps(ep_payload, indent=2), encoding="utf-8")

        upload_txt = "\n".join([
            f"=== {ep_id} ===",
            f"PRIMARY TITLE: {ep['title']}",
            "",
            "--- DESCRIPTION ---",
            script_data.get("description", ""),
            "",
            "CHAPTERS:",
            *ch_lines,
            "",
            f"TAGS: {', '.join(script_data.get('tags', []))}",
            f"PINNED COMMENT: {script_data.get('pinned_comment', '')}",
        ])
        (ep_dir / "upload_ready.txt").write_text(upload_txt, encoding="utf-8")

        index_data["completed"].append({"id": ep_id, "title": ep["title"], "slug": ep.get("slug", ep_id)})
        INDEX_PATH.write_text(json.dumps(index_data, indent=2), encoding="utf-8")
        created_ids.append(ep_id)

    gh_out = os.environ.get("GITHUB_OUTPUT")
    if gh_out:
        with open(gh_out, "a", encoding="utf-8") as fh:
            fh.write(f"episodes={json.dumps(created_ids)}\n")

if __name__ == "__main__":
    main()
