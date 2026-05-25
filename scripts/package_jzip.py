from __future__ import annotations

import json
from datetime import datetime
from pathlib import Path
from uuid import uuid4
from zipfile import ZIP_DEFLATED, ZipFile


ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
ASSETS_DIR = "rapm_component"

ASSET_PATHS = [
    "index.html",
    "endPage.html",
    "configs/layout.json",
    "configs/sequence.json",
    "src/config.js",
    "src/items.js",
    "src/jatos-adapter.js",
    "src/main.js",
    "src/rapm-plugin.js",
    "src/styles.css",
    "src/version.js",
    "stimuli/answers.txt",
    "stimuli/optimized",
    "vendor/jspsych",
]


def main() -> None:
    ensure_required_assets()
    DIST.mkdir(exist_ok=True)

    timestamp = datetime.now().strftime("%Y%m%d-%H%M%S")
    version = read_package_version()
    archive_path = DIST / f"rapm_component-v{version}-{timestamp}.jzip"

    with ZipFile(archive_path, "w", ZIP_DEFLATED) as archive:
        write_jas(archive)
        for relative in ASSET_PATHS:
            source = ROOT / relative
            if source.is_dir():
                write_directory(archive, source, Path(ASSETS_DIR) / relative)
            else:
                archive.write(source, Path(ASSETS_DIR) / relative)

    print(archive_path)


def ensure_required_assets() -> None:
    missing = [path for path in ASSET_PATHS if not (ROOT / path).exists()]
    if missing:
        joined = "\n".join(f"- {path}" for path in missing)
        raise SystemExit(f"Missing files required for JATOS package:\n{joined}")

    optimized_files = list((ROOT / "stimuli/optimized").glob("*.webp"))
    if not optimized_files:
        raise SystemExit("Missing optimized stimuli. Run `npm run build:stimuli` first.")


def write_jas(archive: ZipFile) -> None:
    study_uuid = str(uuid4())
    component_uuid = str(uuid4())
    batch_uuid = str(uuid4())
    version = read_package_version()
    jas = {
        "version": "3",
        "data": {
            "uuid": study_uuid,
            "title": f"RAPM Component {version}",
            "description": f"Reusable RAPM task component version {version}.",
            "groupStudy": False,
            "linearStudy": True,
            "allowPreview": True,
            "dirName": ASSETS_DIR,
            "comments": "",
            "jsonData": None,
            "endRedirectUrl": "",
            "studyEntryMsg": None,
            "componentList": [
                {
                    "uuid": component_uuid,
                    "title": "RAPM",
                    "htmlFilePath": "index.html",
                    "reloadable": False,
                    "active": True,
                    "comments": "",
                    "jsonData": None,
                }
            ],
            "batchList": [
                {
                    "uuid": batch_uuid,
                    "title": "Default",
                    "active": True,
                    "maxActiveMembers": None,
                    "maxTotalMembers": None,
                    "maxTotalWorkers": None,
                    "allowedWorkerTypes": [
                        "PersonalSingle",
                        "Jatos",
                        "PersonalMultiple",
                    ],
                    "comments": None,
                    "jsonData": None,
                }
            ],
        },
    }
    archive.writestr("rapm_component.jas", json.dumps(jas, ensure_ascii=False, indent=2))


def read_package_version() -> str:
    with (ROOT / "package.json").open(encoding="utf-8") as file:
        return json.load(file)["version"]


def write_directory(archive: ZipFile, source: Path, target: Path) -> None:
    for item in source.rglob("*"):
        if item.is_file() and "__pycache__" not in item.parts:
            archive.write(item, target / item.relative_to(source))


if __name__ == "__main__":
    main()
