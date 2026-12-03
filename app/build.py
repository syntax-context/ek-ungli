"""Build ek-ungli, the one-model variant of ungli, into site/. Run from this folder: python3 build.py

ek-ungli holds one NSMnum and trains it in the page on the person's own keys. Its blocks are the elements of the NSMnum syntax
this page can train: read from ungli's syntax file at build time (one source), with the subset named below. The records of the
models already built and their lessons are ungli's too. The build stops if a block, a record or a lesson names an element the
syntax does not have."""
import html, json, shutil
from pathlib import Path

HERE = Path(__file__).resolve().parent
SRC, UNGLI = HERE.parent, HERE.parent.parent / "ungli"
# The NSMnum syntax and ungli's records are ungli's (one source). Beside ungli they are read from it and copied into data/; in a
# clone of ek-ungli on its own, the copies in data/ are read instead, so it builds anywhere.
DATA = SRC / "data"
SOURCES = ("nsmnum-syntax.json", "models.json", "lessons.json")
if (UNGLI / SOURCES[0]).exists():
    DATA.mkdir(exist_ok=True)
    for f in SOURCES: shutil.copy(UNGLI / f, DATA / f)
syntax, models, lessons = (json.loads((DATA / f).read_text()) for f in SOURCES)
# Only the records of built and public NSMnum are on ek-ungli, and only their lessons; ungli lists the rest (his words, 3 December
# 2026: "make sure none of the non-public, unopenable models are on ekungli"). data/ keeps the same cut, so a clone carries no more.
models = [m for m in models if m.get("built") and m.get("public")]
lessons = [l for l in lessons if l["from"] in {m["slug"] for m in models}]
for f, o in (("models.json", models), ("lessons.json", lessons)): (DATA / f).write_text(json.dumps(o, ensure_ascii=False, indent=2) + "\n")
# The demo models (demo/, out of git): each opens whole from Exemplars, fetched when asked for. A clone without demo/ builds with none.
demos = sorted((SRC / "demo").glob("*-demo.json"))
DEMOS = [{"file": f.name, **{k: json.loads(f.read_text())[k] for k in ("name", "about", "slots")}} for f in demos]
VERSION = (HERE / "VERSION").read_text().strip()

# The blocks this page can train, and only those (30 November 2026). The rule they were chosen by: the page trains one head
# from nothing (Prayas: "we are not using a reader base") on keys given here, on text a person brings, and runs it in a browser
# or anywhere JavaScript runs. Each answer it gives is a kind from a list, so the jobs are the two that answer from a list.
BLOCKS = {
    "does": ["sorts", "matches", "spots"],   # spots hears sounds (3 December 2026)
    "reads": ["a sentence", "two sentences", "a passage", "numbers", "a window of sensor readings", "codes", "an image", "a second of sound"],   # the last five read no text
    "answers with": ["a kind", "yes or no", "an item"],
    "starts from": ["nothing", "a frozen image encoder"],   # the encoder for images only (his words, 1 December 2026: "visual base model...", then "Let the maker choose")
    "learns from": ["your own keys"],   # fixed, not a block: keying is compulsory, as in taali (Prayas, 30 November 2026)
    "runs on": ["a phone's browser", "a small server"],
    "data comes from": ["texts people wrote", "your own writing", "recordings made for it", "rows code made from templates"],
    "how many": ["a few dozen", "a few hundred", "a few thousand"],
}
types = {t["name"]: t for t in syntax["element_types"]}
for k, names in BLOCKS.items():
    have = {x["name"] for x in types[k]["elements"]}
    for n in names:
        if n not in have: raise SystemExit(f"'{n}' is not an element of '{k}' in the NSMnum syntax")
FIXED = {"learns from": "your own keys"}
from drawings import DRAWINGS, svg   # each block's drawing, opened by its ? button; a block without one stops the build
missing = [f"{k}: {n}" for k, names in BLOCKS.items() for n in names if (k, n) not in DRAWINGS]
if missing: raise SystemExit("no drawing for " + ", ".join(missing))
parts = [{**{f: types[k][f] for f in ("name", "description", "need")}, "elements": [{**x, "svg": svg(DRAWINGS[k, x["name"]])} for x in types[k]["elements"] if x["name"] in BLOCKS[k]], **({"fixed": FIXED[k]} if k in FIXED else {})} for k in BLOCKS]
names = {t["name"]: {x["name"] for x in t["elements"]} for t in syntax["element_types"]}
for m in models:
    for k, v in m["elements"].items():
        if v not in names.get(k, ()): raise SystemExit(f"{m['slug']}: '{v}' is not an element of '{k}'")

data = lambda o: json.dumps(o, ensure_ascii=False).replace("</", "<\\/")
# The Help menu's text: help/help.md, the same text the designed PDF guide is set from (make-help.sh), turned into HTML by pandoc,
# its pictures left out (the page has the real thing beside it). One source for both.
import re, subprocess
help_html = subprocess.run(["pandoc", "-f", "markdown-smart", "-t", "html", "--wrap=none"], input=(SRC / "help" / "help.md").read_text(),
                           capture_output=True, text=True, check=True).stdout
help_html = re.sub(r"<figure>.*?</figure>\s*", "", re.sub(r"<p><img [^>]*></p>\s*", "", help_html, flags=re.S), flags=re.S)
if "<img" in help_html: raise SystemExit("a picture is left in the Help text")
mark = (SRC / "brand" / "ek-ungli-mark.svg").read_text().strip()
page = (HERE / "index.template.html").read_text()
for k, v in {"VERSION": VERSION, "MARK": mark, "N": str(len(models)), "PARTS": data(parts), "MODELS": data(models), "LESSONS": data(lessons), "DEMOS": data(DEMOS),
             "MODELJS": data((HERE / "model.js").read_text()), "HELP": data(help_html)}.items():
    page = page.replace("{{" + k + "}}", v)
out = HERE / "site"
shutil.rmtree(out, ignore_errors=True); out.mkdir()
(out / "index.html").write_text(page)
(out / "demos").mkdir()
for f in demos: shutil.copy(f, out / "demos" / f.name)
run = (HERE / "run.template.html").read_text()   # Run a model: opens a model someone made and runs it (1 December 2026)
for k, v in {"VERSION": VERSION, "MARK": mark}.items(): run = run.replace("{{" + k + "}}", v)
(out / "run.html").write_text(run)
for f in ("app.css", "app.js", "model.js", "keying.js", "run.js", "share.js"): shutil.copy(HERE / f, out / f)
# the image encoder's files, fetched by encoder/fetch.sh (out of git): the build stops without them, since the block that names them would fail
ENC = ("encoder.js", "NOTICE.md", "dinov2-small-q.onnx", "ort.wasm.bundle.min.mjs", "ort-wasm-simd-threaded.mjs", "ort-wasm-simd-threaded.wasm")
if missing := [f for f in ENC if not (HERE / "encoder" / f).exists()]: raise SystemExit("the image encoder's files are missing (" + ", ".join(missing) + "): run app/encoder/fetch.sh")
(out / "encoder").mkdir()
for f in ENC: shutil.copy(HERE / "encoder" / f, out / "encoder" / f)
shutil.copy(SRC / "brand" / "ek-ungli-tile.svg", out / "favicon.svg")
for f in ("og.png", "icon-32.png", "icon-180.png"):
    if (SRC / "brand" / f).exists(): shutil.copy(SRC / "brand" / f, out / f)
shutil.copytree(HERE / "fonts", out / "fonts")
if (SRC / "help" / "ek-ungli-help.pdf").exists(): shutil.copy(SRC / "help" / "ek-ungli-help.pdf", out / "ek-ungli-help.pdf")   # the designed guide (help/make-help.sh)
for k, v in BLOCKS.items():
    for n in v:
        shown = [d["file"] for d in DEMOS if d["slots"].get(k) == n]
        print(f"  {k}: {n}: " + (", ".join(shown) or "NO DEMO"))
print(f"built ek-ungli {VERSION}: {sum(len(v) for v in BLOCKS.values())} blocks in {len(BLOCKS)} types, {len(models)} records, {len(DEMOS)} demo models")
