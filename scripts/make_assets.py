"""Draw the Blip icons and splash screens from code.

Run this before a build, because the PNG files are generated, not committed:

    python scripts/make_assets.py

It needs Pillow (`pip install pillow`). It writes:
  - public/icon-192.png and public/icon-512.png (PWA icons)
  - Android launcher icons and splash screens under android/app/src/main/res
"""

from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
RES = ROOT / "android" / "app" / "src" / "main" / "res"
BG = "#102a25"
LIME = "#d8ff63"
SS = 4  # draw large, then shrink for smooth edges

LAUNCHER_SIZES = {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}
FOREGROUND_SIZES = {"mdpi": 108, "hdpi": 162, "xhdpi": 216, "xxhdpi": 324, "xxxhdpi": 432}
SPLASH_PORT = {
    "mdpi": (320, 480),
    "hdpi": (480, 800),
    "xhdpi": (720, 1280),
    "xxhdpi": (960, 1600),
    "xxxhdpi": (1280, 1920),
}


def hex_to_rgb(value: str) -> tuple[int, int, int]:
    value = value.lstrip("#")
    return tuple(int(value[i : i + 2], 16) for i in (0, 2, 4))  # type: ignore[return-value]


def blend(fg: str, bg: str, alpha: float) -> tuple[int, int, int]:
    f = hex_to_rgb(fg)
    b = hex_to_rgb(bg)
    return tuple(round(b[i] + (f[i] - b[i]) * alpha) for i in range(3))  # type: ignore[return-value]


def logo(size: int) -> Image.Image:
    """Draw the Blip mark: rounded square, radar rings, and two nearby dots."""
    s = size * SS
    k = s / 512
    img = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    draw.rounded_rectangle([0, 0, s - 1, s - 1], radius=120 * k, fill=BG)

    def ring(cx: float, cy: float, r: float, color: str, width: float, alpha: float) -> None:
        outer = (r + width / 2) * k
        box = [cx * k - outer, cy * k - outer, cx * k + outer, cy * k + outer]
        draw.ellipse(box, outline=blend(color, BG, alpha), width=round(width * k))

    ring(256, 256, 176, LIME, 10, 0.28)
    ring(256, 256, 112, LIME, 10, 0.55)

    c = 52 * k
    draw.ellipse([256 * k - c, 256 * k - c, 256 * k + c, 256 * k + c], fill=LIME)

    def dot(cx: float, cy: float, r: float, fill: str, width: float = 12) -> None:
        outer = (r + width / 2) * k
        box = [cx * k - outer, cy * k - outer, cx * k + outer, cy * k + outer]
        draw.ellipse(box, fill=fill, outline=BG, width=round(width * k))

    dot(378, 164, 30, "#ff6b4a")
    dot(144, 330, 24, "#f5f2e9")

    return img.resize((size, size), Image.LANCZOS)


def save(img: Image.Image, path: Path, size: tuple[int, int]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    img.resize(size, Image.LANCZOS).save(path, optimize=True)


def splash(width: int, height: int) -> Image.Image:
    img = Image.new("RGB", (width, height), hex_to_rgb(BG))
    s = int(min(width, height) * 0.32)
    mark = logo(s)
    img.paste(mark, ((width - s) // 2, (height - s) // 2), mark)
    return img


def main() -> None:
    icon = logo(1024)

    save(icon, ROOT / "public" / "icon-192.png", (192, 192))
    save(icon, ROOT / "public" / "icon-512.png", (512, 512))

    for dpi, size in LAUNCHER_SIZES.items():
        folder = RES / f"mipmap-{dpi}"
        save(icon, folder / "ic_launcher.png", (size, size))
        save(icon, folder / "ic_launcher_round.png", (size, size))

        fg_size = FOREGROUND_SIZES[dpi]
        inner = round(fg_size * 66 / 108)
        fg = Image.new("RGBA", (fg_size, fg_size), (0, 0, 0, 0))
        mark = icon.resize((inner, inner), Image.LANCZOS)
        fg.paste(mark, ((fg_size - inner) // 2, (fg_size - inner) // 2), mark)
        save(fg, folder / "ic_launcher_foreground.png", (fg_size, fg_size))

    for dpi, (w, h) in SPLASH_PORT.items():
        save(splash(w, h), RES / f"drawable-port-{dpi}" / "splash.png", (w, h))
        save(splash(h, w), RES / f"drawable-land-{dpi}" / "splash.png", (h, w))
    save(splash(1080, 1920), RES / "drawable" / "splash.png", (1080, 1920))

    print("Wrote PWA icons, Android launcher icons, and splash screens.")


if __name__ == "__main__":
    main()
