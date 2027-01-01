# ek-ungli

Single serving ungli. A tool for making only one NSMnum model at a time.

One NSMnum (Narrow Small Model [numerating], said en-ess-em-num), keyed by you and trained in the page, from nothing.

Live at https://ek-ungli.koher.app. The guide, as a PDF with pictures of every part: https://ek-ungli.koher.app/ek-ungli-help.pdf

ek-ungli is a page where a person makes one small model without writing code. The model reads one kind of thing: text (a sentence, two sentences or a passage), a row of numbers, a window of sensor readings, codes, an image or a second of sound. It answers with one of a few answers the person names, or with none, which the code around it reads as *don't know*. It never writes text. It is a variant of ungli, my builder for NSMnum, made for one model at a time, and it follows the NSMnum syntax on SYNTAX (https://syntax.prayasabhinav.net/nsmnum/).

## What it does

- **Blocks.** The model is laid out by dragging a block onto each slot: what it does (sorts, matches, ranks, points, fills a gap; for sound, spots and tells sounds apart), what it reads, what it answers with, what it starts from, where it learns from and where it runs. An image model can start from nothing or from a frozen image encoder; where it learns from is fixed: your own keys, or for ranking, comparisons you made. Blocks are placed only by dragging; a click places nothing. Every block has a **?** that opens what it means, with a drawing in chalk. On a phone the blocks sit in a tray along the bottom of the screen.
- **Five jobs** (from 0.5.0, 26 December 2026; until then only the first). *One answer*: sorts or matches. *Several answers*: an item gets every kind that fits it. *Pointing*: the model marks the words in a text that answer a question, or none. *Ranking*: you say which of two comes first, and it puts any number of items in order. *Filling a gap*: a word is taken out of a sentence, and it puts back one from your list. All five are the same small model, counts and weights learnt from your keys, and code turns its numbers into the answer (`answerOf` in `app/model.js`). No model writes a word in any of them.
- **Keys on a blind sheet.** You bring your own texts; the page cuts them into items and shows them one at a time, in an order code shuffled, with no earlier key and no model's answer beside them. One press per item: 1 to the number of answers, 0 for none, S to skip.
- **Training in the browser, from nothing.** Each item becomes 4,096 hashed counts of its words, its pairs of neighbouring words and the three-letter pieces inside its words; one weight for each count and each answer is learnt from the keys alone (softmax regression, full-batch Adam, fixed seeds, so the same keys give the same model). It runs on the device in front of you.
- **Words in Indian scripts** (from 0.4.5, 26 December 2026). Until then a word was letters and digits only, which cut the vowel signs, viramas and nasal marks out of Hindi, Marathi, Gujarati and every other Indian script: पानी was read as प and न. A model trained from 0.4.5 on reads whole words, and its head carries `marks: true` in the saved file, the downloads and the share link. A model trained earlier has no mark and goes on reading as it did, so its answers do not change; when it is trained again on its keys it is read the new way, and its figures may change. English is read as before. `app/tests/words.test.mjs` checks all of this.
- **More than text** (from 0.2.0, 1 December 2026). Numbers and sensor readings become counts of how big each number is, how each changes from the one before, and how the last compares with the rest; a code becomes counts of the whole code and of each run of its first digits, 9, 99, 998 and so on (every SAC code for a service begins 99). An image is shrunk in the browser to 32 by 32 colour pixels, and that small copy is what is keyed and kept. It becomes counts of the brightness, colour and edge directions in each of sixteen parts, and of how much of it is white page and how much is edge. All of these go into the same 4,096 places through `features()` in `app/model.js`, and text still goes through `hashed()`, unchanged, so every model made before 0.2.0 gives the same answers.
- **The blocks follow reads** (from 0.4.0). Once a reads block is on the slate, every other group shows only the blocks that go with it.
- **Sound** (from 0.3.0, 3 December 2026; three reads from 0.4.0). A model may read a spoken word, a short sound or a second of sound. For a word or a short sound, a recording made on the page or a sound file is cut in the browser to its loudest second, one channel at 8,000 samples a second. That second is what you hear when you key it and what the model reads. For a second of sound, which is running sound, every second of a recording is kept as its own item, the quiet ones too. It becomes counts of how loud each of sixteen bands of pitch is in each eighth of the second and over the whole of it, which band is loudest as the second goes by, and how much of the second has sound in it. It starts from nothing: no earlier trained model is under it. I measured it on 72 sounds made by code (a rising tone, a falling tone, two beeps): 71 right on keys held out of training. On three Hindi words said by eight computer voices at three speeds, 72 clips: 71 right on held-out keys, and 66 of 72 when tested on a voice it had never heard. On 53 real recordings of pages, doors and other things from the Internet Archive (CC0), sorted by their file names as a test only: 41 right on held-out keys, where always giving the commonest would get 27. I have not measured it on people at a microphone.
- **Keyed texts can be rewritten and added** (from 0.3.0). In My keys a keyed text is edited in the list, and a new one is written and keyed in the top row.
- **A frozen image encoder, chosen by the maker.** An image model may start from DINOv2-small (Meta, Apache-2.0; the quantised ONNX file of Xenova/dinov2-small at a fixed revision), run in the browser by ONNX Runtime Web 1.31.1 (MIT). The picture is placed whole on a white square, 224 by 224 pixels, and the encoder turns it into 384 numbers. Only the weights after those numbers are learnt from the keys; the encoder is never changed. Its files load only when a maker picks it, and they come from ek-ungli itself, not from another site. `app/encoder/fetch.sh` downloads them and checks their hashes, and they are kept out of git; authors and licences are in `NOTICE.md`. With the encoder chosen, the slate also trains the same keys from nothing and shows both. I tested both starts on 36 real charts and diagrams from Wikimedia Commons, after training each on the same 72 diagrams drawn by code. Starting from nothing, the model matched the kind Commons gives each picture on 18 of 36, where chance is 12. Through the encoder it matched on 34.
- **The gate.** The model is measured on keys it was not trained on, in five rounds, against always giving the commonest key and against the same model untrained. It passes with at least 30 keys, at least 5 for each answer, and agreement at least 20 points above both. From 0.4.6 (26 December 2026) the commonest key never counts for less than its share of all the keys: before that its score came out too low when the answers were nearly even, and 27 of 100 models trained on 30 random keys passed. With the repair, 6 of 200 did at 30 keys, 1 of 100 at 60 and none of 60 at 100. Where some keys are none, the model must also be 20 points above the commonest of the other answers on the keys that are not none, because a model could otherwise pass by getting the easy nones right and guessing the rest. From 0.5.3 each answer must also be right for at least half of its own keys, and a page on the Keys slate shows the same notes keyed three ways, with what the check said of each. From 0.5.2 the page says why a model is refused in plain words, names an answer that has too few keys, and says before keying what a model that counts words cannot learn; `app/tests/uses.browser.mjs` tests the three, each from something that happened at a workshop. From 0.5.1, where at least 5 keys are none, the model must also answer none for at least half of them. Before that, a model that hardly ever said none could pass: in a made-up test, 30 of 30 did. The numbers are in one place, `GATE` in `app/keying.js`.
- **Three repairs to the check and the reading** (from 0.5.0). A passage is now read whole; before, only its first two lines were. With keys from five texts or more, whole texts are kept out of training together, so, if each person's writing is one text, a model cannot pass by knowing how that person writes. In a test made so that the person gave the answer away, it agreed with the keys 99% of the time when each person's texts were mixed, and 8% when they were kept apart. And a model that gives one answer can say it is unsure. The limit is set so that the answers it does give are right about nine times in ten on the held-out keys, but it must answer at least half of them, so it may be right less often than that. For several answers, pointing and ranking, the model is compared with guessing: the best that can be done without looking at the item. Models made before 0.5.0 give the answers they always gave.
- **Key some again** (from 0.5.4, 27 December 2026). Once there are 30 keys, items already keyed are shown again with the first key hidden, some from each answer, shuffled, 30 at first, and it can be stopped and resumed another day. The second keys are kept in a list of their own (`again` in the saved file). They never train the model or count in its check, and files saved before 0.5.4 open as before with the same models. The slate gives how many came out the same, the range, the share luck would give, the count for each answer, and the items where the two keys differ. A refusal then says whether the keys were steady (this model could not learn them), not steady (not yet known), or not keyed again (cannot tell which). Steady means at least 60 in 100 of the way from luck to all the same, the line set on 27 December 2026.
- **Unsure** (from 0.5.5, 27 December 2026). On the blind sheet, **U** marks an item the keyer is unsure of. It is kept in a list of its own (`unsure` in the saved file), apart from keys and from none: never trained on, never in the check, not offered on the sheet again, and counted on the slate. A key changed to unsure in My keys keeps the key it had (`was`). Unsure can also be pressed when keying again: it is kept in `again` with the key `u`, left out of the count, and the first key is not changed. **Working file**, in the download section, saves the texts, keys, second keys and unsure items at any time, passed or not, and says what it keeps for the next version of the model. The working file holds every text in full and every key, so it is never to be shared or published with a model; from 0.5.6 the page and the guide say so and why. Files from before 0.5.5 open as before. On made-up notes, keying unsure items as none caused a refusal in 240 trials of 240, and leaving them out changed nothing (`demo/try-unsure.mjs`).
- **QR code** (from 0.5.7, 27 December 2026). A passed model that reads text and starts from nothing can be drawn as one QR code, which a phone's camera opens in Run a model. To fit, each weight is rounded to one of 63, 31, 15 or 7 steps, the finest that fits being used; the rounded model goes through the whole check again, every round's model rounded the same way, and carries its own figures. If no rounding both fits and passes, no code is made and the page says why. The code holds what a share link holds, never a text or a key, at the address's `#q=`; `#m=` links are read as before. The code is drawn by `app/qr.js`, written for ek-ungli after ISO/IEC 18004 with Project Nayuki's QR Code generator (MIT) as the reference for the steps: no library is added and nothing is fetched. QR Code is a registered trademark of DENSO WAVE INCORPORATED.
- **Test it** answers any item you write, from your model and from the same model untrained. **Try it** shows where training changed the answers on items you have not keyed.
- **Downloads**, once the model passes: the model file (`.nsmnum.json`), a page that runs it (`.html`; offline, except a model that starts from the image encoder), and a JavaScript module (`.js`) whose `answer(text)` gives one of the answers by name, or nothing for none or unsure (several kinds give a list, pointing gives the words, and ranking has `order(items)`). None of them holds the keys or the texts.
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
node app/tests/words.test.mjs
node app/tests/check.test.mjs
node app/tests/jobs.test.mjs
node app/tests/again.test.mjs
node app/tests/code.test.mjs
node app/tests/demos.test.mjs
NODE_PATH=$(npm root -g) node app/tests/uses.browser.mjs app/site
```

Keys that follow a pattern pass the gate, too few keys are not trained, whole words are read in Indian scripts while older models answer as before, and random keys are counted against the check a hundred times over (about a minute and a half). Each ends by printing `ok`. `code.test.mjs` draws a QR code at each of the 40 sizes and reads it back with `zbarimg` (`brew install zbar`), then takes a demo model of each job through rounding, the check, the code and back; without `zbarimg` it says that nothing was read back, and the browser test fails at that step.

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
- `app/encoder/`: the frozen image encoder (`encoder.js`), and `fetch.sh`, which fetches its model and runtime and checks their hashes before the build.

## Licence

The code is under the GNU Affero General Public License, version 3 (`LICENSE`). The page's text, the guide and the drawings are under Creative Commons Attribution 4.0 (CC BY 4.0). Kalam and Hind are under the SIL Open Font License (`app/fonts/`, `help/fonts/`).

Prayas Abhinav, 2026.
