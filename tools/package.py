"""Erstellt und kontrolliert Spiel und Projekt aus dem letzten Git-Commit."""
from io import BytesIO
from pathlib import Path
import subprocess
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "downloads"
PREFIX = "Astralshooter/"


def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT)


def package(tree, name, required):
    tree = git("rev-parse", tree).decode().strip()
    data = git("archive", "--format=zip", "--prefix=" + PREFIX, tree)
    with ZipFile(BytesIO(data)) as archive:
        files = {path[len(PREFIX):] for path in archive.namelist()
                 if path.startswith(PREFIX) and not path.endswith("/")}
        expected = {p for p in git("ls-tree", "-r", "--name-only", "-z", tree)
                    .decode().split("\0") if p and not p.startswith("downloads/")}
        if files != expected or not required.issubset(files):
            raise ValueError(f"{name} unvollständig: {(expected ^ files) | (required - files)}")
        for path in sorted(files):
            if "node_modules" in Path(path).parts or path.endswith(".zip"):
                raise ValueError(f"Unzulässiger Archiveintrag {path}")
            if archive.read(PREFIX + path) != git("show", tree + ":" + path):
                raise ValueError(f"Abweichung in {path}")
    target = OUT / f"Astralshooter-{name}.zip"
    target.write_bytes(data)
    print(f"{target.name} · {len(files)} Dateien verifiziert · {len(data)} Bytes")


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    game = {"index.html", "editor.html", "start.py", "levels/registry.json"}
    package("HEAD:dist", "Spiel", game)
    package("HEAD", "Projekt", {"src/main.ts", "package-lock.json", "README.md",
            "docs/SPIELANLEITUNG.md", "TEST_RESULTS.md"} | {"dist/" + path for path in game})
