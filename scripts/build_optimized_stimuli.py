from pathlib import Path

from PIL import Image


SOURCE_DIR = Path("stimuli/images")
OUTPUT_DIR = Path("stimuli/optimized")
SECTIONS = (
    ("RAPM_t", 12),
    ("RAPM_", 36),
)
SPRITE_COLUMNS = 4
SPRITE_ROWS = 2


def main():
    if not SOURCE_DIR.exists():
        raise SystemExit(f"Missing source directory: {SOURCE_DIR}")

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    written = []

    for prefix, count in SECTIONS:
        for item_number in range(1, count + 1):
            stem = f"{prefix}{item_number:02d}"
            question_path = SOURCE_DIR / f"{stem}-0.jpg"
            option_paths = [SOURCE_DIR / f"{stem}-{index}.jpg" for index in range(1, 9)]

            require_files([question_path, *option_paths])

            question_output = OUTPUT_DIR / f"{stem}-0.webp"
            with Image.open(question_path) as question:
                question.convert("L").save(question_output, format="WEBP", lossless=True, method=6)
            written.append(question_output)

            options = [Image.open(path).convert("L") for path in option_paths]
            try:
                cell_width, cell_height = options[0].size
                if any(option.size != (cell_width, cell_height) for option in options):
                    raise SystemExit(f"Option images for {stem} do not share one size.")

                sprite = Image.new("L", (SPRITE_COLUMNS * cell_width, SPRITE_ROWS * cell_height), 255)
                for index, option in enumerate(options):
                    x = (index % SPRITE_COLUMNS) * cell_width
                    y = (index // SPRITE_COLUMNS) * cell_height
                    sprite.paste(option, (x, y))

                sprite_output = OUTPUT_DIR / f"{stem}-options.webp"
                sprite.save(sprite_output, format="WEBP", lossless=True, method=6)
                written.append(sprite_output)
            finally:
                for option in options:
                    option.close()

    total_bytes = sum(path.stat().st_size for path in written)
    print(f"Wrote {len(written)} optimized files to {OUTPUT_DIR}")
    print(f"Total optimized size: {total_bytes / 1024 / 1024:.2f} MB")


def require_files(paths):
    missing = [str(path) for path in paths if not path.exists()]
    if missing:
        raise SystemExit("Missing stimulus files:\n" + "\n".join(missing))


if __name__ == "__main__":
    main()
