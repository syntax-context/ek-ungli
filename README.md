# ek-ungli

One NSMnum (Narrow Small Model [numerating], said en-ess-em-num), keyed by you and trained in the page, from nothing.

Live at https://ek-ungli.syntax.prayasabhinav.net. The guide, as a PDF with pictures of every part: https://ek-ungli.syntax.prayasabhinav.net/ek-ungli-help.pdf

ek-ungli is a page where a person makes one small text model without writing code. The model reads a sentence, two sentences or a passage and answers with one of a few answers the person names, or with none, which the code around it reads as *don't know*. It never writes text. It is a variant of ungli, my builder for NSMnum, made for one model at a time, and it follows the NSMnum syntax on SYNTAX (https://syntax.prayasabhinav.net/nsmnum/).

## What it does

- **Blocks.** The model is laid out by dragging a block onto each slot: what it does (sorts, matches), what it reads, what it answers with, what it starts from (nothing), where it learns from (your own keys, fixed) and where it runs. Blocks are placed only by dragging; a click places nothing. Every block has a **?** that opens what it means, with a drawing in chalk. On a phone the blocks sit in a tray along the bottom of the screen.
- **Keys on a blind sheet.** You bring your own texts; the page cuts them into items and shows them one at a time, in an order code shuffled, with no earlier key and no model's answer beside them. One press per item: 1 to the number of answers, 0 for none, S to skip.
- **Training in the browser, from nothing.** Each item becomes 4,096 hashed counts of its words, its pairs of neighbouring words and the three-letter pieces inside its words; one weight for each count and each answer is learnt from the keys alone (softmax regression, full-batch Adam, fixed seeds, so the same keys give the same model). It runs on the device in front of you.
- **The gate.** The model is measured on keys it was not trained on, in five rounds, against always giving the commonest key and against the same model untrained. It passes with at least 30 keys, at least 5 for each answer, and agreement at least 20 points above both. The numbers are in one place, `GATE` in `app/keying.js`.
- **Test it** answers any item you write, from your model and from the same model untrained. **Try it** shows where training changed the answers on items you have not keyed.
- **Downloads**, once the model passes: the model file (`.nsmnum.json`), a page that runs it offline (`.html`), and a JavaScript module (`.js`) whose `answer(text)` gives one of the answers by name, or nothing for none. None of them holds the keys or the texts.
- **Share** makes a link that opens the model in the runner, ready to run. The model is packed into the part of the address after `#` (only the weights in use, as whole hundred-thousandths, deflated and written in URL-safe base64), which a browser never sends to a server.
- **Run a model** (`run.html`) opens any file ek-ungli gives, or a share link, and answers one item or many at once, counting how many came out as expected and downloading the answers as CSV. **Clear** forgets everything it was given.
- **Help**, in the header, is the whole guide, from `help/help.md`; the same text is set as a designed PDF.

## Not-knowing

ek-ungli counts nothing. It has no analytics and keeps no access log; the server only hands out the page. Texts, keys and models stay in the browser and in the files a person saves. Share puts the model in the link itself, so nothing is stored anywhere.

## Build and run

Python 3 and nothing else is needed to build the page.

```
python3 app/build.py
cd app/site && python3 -m http.server 8770
```

Then open http://localhost:8770/. The build reads the NSMnum syntax and my records of the NSMnum I have built from `data/`, and stops if a block names an element the syntax does not have. `app/Dockerfile` and `app/nginx.conf` serve the built `app/site/` with nginx and no access log.

## Test

```
node app/tests/keying.test.mjs
```

Keys that follow a pattern pass the gate, keys given at random do not, and too few keys are not trained. It ends by printing `ok`.

## The guide

`help/make-help.sh` makes `help/ek-ungli-help.pdf` from `help/help.md`: it builds the page, takes the pictures from it in headless Chrome with a keyed model open (`help/shots.mjs`), turns the Markdown into Typst with pandoc, and sets it on `help/ek-ungli.typ` with the fonts in `help/fonts/`. It needs pandoc, Typst, Google Chrome and Node 22 or later, and a passed model saved from ek-ungli with Save file:

```
DEMO=path/to/your-model.json help/make-help.sh
```

## Where things are

- `app/model.js`: the model as it answers, with no page around it; the page, the runner, the tests and every download run this file.
- `app/keying.js`: the gate, the training and the hash that ties a trained model to its keys.
- `app/app.js`, `app/app.css`, `app/index.template.html`: the page. `app/run.js` and `app/run.template.html`: the runner. `app/share.js`: the share link.
- `app/drawings.py`: the drawing behind every block's **?**; the build stops if a block has none.
- `brand/`: the mark, the icon and the share image.

## Licence

The code is under the GNU Affero General Public License, version 3 (`LICENSE`). The page's text, the guide and the drawings are under Creative Commons Attribution 4.0 (CC BY 4.0). Kalam and Hind are under the SIL Open Font License (`app/fonts/`, `help/fonts/`).

Prayas Abhinav, 2026.
