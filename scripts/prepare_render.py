import argparse
import json
import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
STUDIO = ROOT / "studio"

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--episode", required=True)
    args = ap.parse_args()
    ep_id = args.episode
    ep_dir = ROOT / "episodes" / ep_id
    out_props = ROOT / "render_props"
    out_props.mkdir(parents=True, exist_ok=True)
    pub_audio = STUDIO / "public" / "audio"
    pub_audio.mkdir(parents=True, exist_ok=True)

    data = json.loads((ep_dir / "episode.json").read_text(encoding="utf-8"))
    shutil.copy2(ep_dir / "HeroModel.tsx", STUDIO / "src" / "episodes" / "ActiveHero.tsx")
    shutil.copy2(ep_dir / "master.mp3", pub_audio / "master.mp3")

    long_props = {
        "episodeId": data["episodeId"],
        "title": data["title"],
        "channelName": data["channelName"],
        "thumbnailText": data["thumbnailText"],
        "thumbnailSub": data["thumbnailSub"],
        "fps": data["fps"],
        "durationInFrames": data["durationInFrames"],
        "audioFile": "audio/master.mp3",
        "accent": data["accent"],
        "accentAlt": data["accentAlt"],
        "highlight": data["highlight"],
        "scenes": data["scenes"],
        "words": data["words"],
        "shortMode": False,
    }
    (out_props / "long.json").write_text(json.dumps(long_props), encoding="utf-8")

    shorts_manifest = []
    for idx, sh in enumerate(data.get("shorts", []), start=1):
        st = float(sh["startSec"])
        en = float(sh["endSec"])
        dur = max(12.0, en - st)
        aud_name = f"short_{idx:02d}.mp3"
        subprocess.run([
            "ffmpeg", "-y", "-ss", f"{st:.2f}", "-t", f"{dur:.2f}",
            "-i", str(ep_dir / "master.mp3"), "-c:a", "libmp3lame", "-b:a", "192k",
            str(pub_audio / aud_name)
        ], check=True)
        shifted_scenes = []
        for s in data["scenes"]:
            if s["endSec"] >= st and s["startSec"] <= en:
                shifted_scenes.append({
                    **s,
                    "startSec": max(0.0, s["startSec"] - st),
                    "endSec": max(1.0, s["endSec"] - st),
                })
        shifted_words = [
            {"word": w["word"], "start": round(w["start"] - st, 3), "end": round(w["end"] - st, 3)}
            for w in data["words"] if w["end"] >= st and w["start"] <= en
        ]
        sp = {
            **long_props,
            "durationInFrames": int(dur * data["fps"]),
            "audioFile": f"audio/{aud_name}",
            "scenes": shifted_scenes or long_props["scenes"][:1],
            "words": shifted_words,
            "shortMode": True,
            "ctaText": "FULL 3D BREAKDOWN IN RELATED VIDEO",
        }
        pfile = out_props / f"short_{idx:02d}.json"
        pfile.write_text(json.dumps(sp), encoding="utf-8")
        shorts_manifest.append({"idx": idx, "props": str(pfile)})

    (out_props / "shorts_manifest.json").write_text(json.dumps(shorts_manifest), encoding="utf-8")
    print(f"Preparato render per {ep_id} ({len(shorts_manifest)} shorts)")

if __name__ == "__main__":
    main()
