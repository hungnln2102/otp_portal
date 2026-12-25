"""
Generates 3-tier compositing masks (Sky / Midground / Foreground) for selected
holiday themes using Depth-Anything-V2-Small.
Output values:
  0.00 - 0.35 : Sky / far background (stars, shooting stars, fireworks visible)
  0.35 - 0.75 : Midground architecture (volumetric light rays visible, sky FX occluded)
  0.75 - 1.00 : Foreground characters / foliage (occludes sky & midground FX)
"""

import argparse
from pathlib import Path
import cv2
import numpy as np
from PIL import Image
import torch
from transformers import pipeline

ROOT_DIR = Path(__file__).resolve().parent.parent
DESKTOP_DIR = ROOT_DIR / "public" / "assets" / "holidays"
MOBILE_DIR = DESKTOP_DIR / "mobile"


def build_three_tier_mask(depth_np: np.ndarray, target_w: int, target_h: int) -> Image.Image:
    # Sky pixels sit in the lowest ~22% of depth values; push architecture/trees/characters
    # cleanly toward 1.0 so sky FX never bleed through roofs or foliage.
    sky_floor = float(np.percentile(depth_np, 12))
    fg_ceil = float(np.percentile(depth_np, 68))
    span = max(fg_ceil - sky_floor, 1e-5)
    norm = np.clip((depth_np - sky_floor) / span, 0.0, 1.0)

    curved = np.power(norm, 0.85)
    u8 = (curved * 255.0).clip(0, 255).astype(np.uint8)

    resized = cv2.resize(u8, (target_w, target_h), interpolation=cv2.INTER_AREA)
    smooth = cv2.GaussianBlur(resized, (0, 0), sigmaX=1.2, sigmaY=1.2)
    return Image.fromarray(smooth, mode="L")


def generate_masks(themes: list[str]) -> None:
    device = 0 if torch.cuda.is_available() else -1
    print(f"[MaskGen] Loading Depth-Anything-V2-Small-hf (device={'CUDA' if device == 0 else 'CPU'})...")
    estimator = pipeline(
        task="depth-estimation",
        model="depth-anything/Depth-Anything-V2-Small-hf",
        device=device,
    )

    targets = [
        (DESKTOP_DIR, DESKTOP_DIR / "masks", 640),
        (MOBILE_DIR, MOBILE_DIR / "masks", 360),
    ]

    for src_dir, out_dir, target_w in targets:
        if not src_dir.exists():
            continue
        out_dir.mkdir(parents=True, exist_ok=True)
        for slug in themes:
            src_path = src_dir / f"{slug}.webp"
            if not src_path.exists():
                print(f"  [Skip] Missing {src_path}")
                continue
            out_path = out_dir / f"{slug}.webp"
            with Image.open(src_path) as img:
                rgb = img.convert("RGB")
                orig_w, orig_h = rgb.size
                target_h = max(1, int(round(orig_h * (target_w / float(orig_w)))))
                result = estimator(rgb)
                depth_np = np.array(result["depth"], dtype=np.float32)

            mask_img = build_three_tier_mask(depth_np, target_w, target_h)
            mask_img.save(out_path, format="WEBP", quality=85, method=6)
            size_kb = out_path.stat().st_size / 1024.0
            print(f"  [OK] {out_dir.parent.name}/masks/{out_path.name} ({target_w}x{target_h}, {size_kb:.1f} KB)")

    print("[MaskGen] Done.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--themes", nargs="+", default=["03", "15"])
    args = parser.parse_args()
    generate_masks(args.themes)
