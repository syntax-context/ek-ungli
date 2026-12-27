# How to use ek-ungli

Tell it how you read. See if a small model can be taught.

ek-ungli makes one NSMnum (Narrow Small Model [numerating], said en-ess-em-num): a small model. It reads text (a sentence, two sentences or a passage) or something that is not text: a row of numbers, a window of sensor readings, codes, an image such as a photograph or a diagram, or a second of sound such as a spoken word. It does one job with what it reads: it sorts it, matches it to a list, ranks it, points at words in it, or fills a gap in it. It answers with a number, or with none, which code reads as *don't know*. It never writes text. You lay the model out from blocks, key your own texts one press at a time, and it trains in your browser from those keys alone. You can download it once it passes the gate in step 5, which checks it against keys it was not trained on.

This guide goes through the page in the order you use it. It is the page's **Help** menu, and it can be downloaded as a designed PDF with pictures of every part: https://ek-ungli.koher.app/ek-ungli-help.pdf

## The screen

The page has three parts. On the left are the **blocks**, grouped by the slot each one fits. In the middle is the **slate**, the model's slots in chalk, and below it the model's answers, your texts, your keys, **Test it** and **Download**. On the right is the **reading**: what the model starts from, how it is tested, and the NSMnum I have already built that come nearest to yours.

The header holds **How it works** (five steps, shown on your first visit), **Help** (this guide), **Exemplars**, **Demo models**, **My models**, **Start afresh**, **Spec**, **Save file** and **Open file**.

![The page with a model laid out: blocks on the left, the slate in the middle, the reading on the right](img/screen-desktop.png){width=100%}

On a phone the blocks sit in a tray along the bottom of the screen, so a block and its slot are on screen together. **Hide** folds the tray to its header and **Show** opens it again.

## 1. Lay out the model

Drag a block onto its slot. Blocks are placed only by dragging: a click or a tap places nothing. With a finger, press on the block, move it onto the slot and lift. The page scrolls under your finger when you hold it near the top of the screen, or near the tray's edge on a phone. A block dropped on a slot it does not belong to is refused, and a message says which slot it belongs in. The **×** on a filled slot takes the block off.

Six slots must be filled, and one of them is already filled for you: **learns from** always holds your own keys, or, when the model ranks, *comparisons you made*. The two dotted slots, **data comes from** and **how many**, are optional; they say where your texts come from and how many examples you expect, and the reading uses them.

| Slot | What it decides | Its blocks |
|---|---|---|
| does | the one thing the model does | sorts, ranks, matches; for text, also points and fills a gap; for sound, spots and tells sounds apart |
| reads | what goes into the model each time it answers | a sentence, two sentences, a passage, numbers, a window of sensor readings, codes, an image, a spoken word, a short sound, a second of sound |
| answers with | what comes out | a kind, several kinds, yes or no, an item, a span, a number |
| starts from | the trained model it begins from | nothing; for an image, also a frozen image encoder |
| learns from | where its right answers come from | your own keys, or, when it ranks, comparisons you made (fixed) |
| runs on | where it answers once trained | a phone's browser, a small server, a Raspberry Pi 5 |
| data comes from | where your examples come from (optional) | texts people wrote, your own writing, rows code made from templates; for sound, recordings made for it, sounds people published, sounds code made |
| how many | how many examples (optional) | a few dozen, a few hundred, a few thousand |

The blocks follow **reads**. Once a reads block is on the slate, the other groups show only the blocks that go with it: a sound model is offered *spots* and *tells sounds apart*, not *sorts*. If a block already on the slate does not go with the reads block, the reading says so.

They follow **does** as well, because each job has its own kind of answer. If the two do not go together, the reading names the block to change.

| Job | Blocks | What you do for each item | What comes back |
|---|---|---|---|
| One answer | sorts with *a kind* or *yes or no*; matches with *an item* | press one answer | that answer, unsure, or none |
| Several answers | sorts with *several kinds* | press every answer that fits, then **Enter** | every answer that fits, or none |
| Pointing | points with *a span* | press the first word and the last, then **Enter** | those words, copied out of the text, or nothing |
| Ranking | ranks with *a number* | see two items and press the one that comes first | your items in order |
| Filling a gap | fills a gap with *an item* | see a sentence with one word taken out and press the word you would put there | a word from your list, unsure, or none |

Every block has a **?**. It opens what the block means, in the syntax's own words, with a drawing in chalk. The **?** never places the block.

![The drawing each block's ? opens, one for every block](img/drawings.png){width=72%}

![What a block's ? opens: its name, a drawing, and what it means](img/question.png){width=62%}

## 2. Name its answers

Under **Its answers**, name what the model answers with. For *a kind*, name two to six kinds, such as *deadline* and *venue change*. For *an item*, write the list it matches against, two to eight items. For *yes or no*, the two answers are fixed. Every model except one that ranks can also answer **none**, numbered 0, which code reads as *don't know*.

For *several kinds*, name two to six, and an item may get more than one of them. For *fills a gap*, write the list of words the gap may take, such as *in*, *on* and *at*; your texts are then cut into the sentences that use one of them, with that word taken out. A model that points or ranks has no list of answers. Instead you finish one phrase: what it should point at (*how long they waited*), or what puts one item before another (*more urgent*).

Each answer needs a name of its own. Removing an answer that has keys asks once, then removes its keys too. The answers after it each take the number one lower and keep their own keys.

Choose a question that the words can answer. A model that reads text learns only from the words in your items and knows nothing else. It can learn that *leak* and *tap* go with plumbing. It cannot work out whether a coconut floats, because the word *coconut* does not tell it.

## 3. Bring your texts

Under **Your texts**, press **Add texts** and paste a text, or open one or more `.txt` files. ek-ungli cuts each text into the items you key, and the **reads** block decides how. A sentence ends at a full stop, a question mark, an exclamation mark or a danda. Two sentences means two that follow each other. A passage is one paragraph, of which it reads the first 250 words. For numbers, sensor readings and codes, each line is one item: a row of numbers in order, such as a meter's units for six months (*210, 205, 220, 215, 212, 480*), readings oldest first, or a code (*998313*). For an image, **Add texts** becomes **Add images**: each image you open is shrunk to 32 by 32 pixels in your browser, and only that small copy is keyed and kept. The original image is not uploaded or saved.

An image model can start from **nothing**, reading the brightness, colours and edges of that small copy, or from **a frozen image encoder**, DINOv2-small (Meta, Apache-2.0), which turns each image into 384 numbers. Frozen means it is used as it is: your keys never change it, and only the weights after it are learnt from them. The encoder is downloaded once, about 40 MB, from ek-ungli itself. With the encoder chosen, the slate also shows how the same keys do from nothing, so you can see what the encoder adds. For clean drawings, starting from nothing is often enough. Trained on 72 diagrams drawn by code and tested on 36 real charts and diagrams, the model from nothing matched 18 and the encoder 34.

Bring what each person wrote or said as a text of its own. If one person's sentences are in both the keys a model learns from and the keys it is checked on, it can pass by knowing how that person writes. With keys from five texts or more, ek-ungli keeps whole texts apart, so the check is always on texts the model has not read. With fewer than five it cannot, and the slate says so. A model that ranks is the exception, because each comparison joins two texts: there, an item kept out of one comparison is kept out of all of them.

ek-ungli keeps up to 3,000 items. **Clear texts** removes the texts and keeps your keys.

Keep the items you will test the model on out of ek-ungli altogether. Anything added here can be keyed and trained on.

A sound model takes one second of sound at a time instead of a text. Three reads blocks hear. With **a spoken word** or **a short sound**, press **Add sounds**, then **Record a second** and say the word or make the sound; press again for the next one. You can also open sound files. Of each recording, ek-ungli keeps the loudest second, in one channel at 8,000 samples a second, and that second is all the model hears. With **a second of sound** the model listens to running sound: **Record ten seconds** of the place it will listen in, or open a longer file, and ek-ungli keeps every second as its own item, the quiet seconds too, so you can key them *none*. Record each word many times. If more than one person will use the model, record more than one voice. A sound model starts from nothing, which means it is not built on any earlier trained model and learns only from your keys. It counts how loud each of sixteen bands of pitch is in each eighth of the second, which band is loudest as the second goes by, and how much of the second has sound in it. I have measured it only on sounds made by code and on three words said by computer voices, not yet on a person at a microphone.

## 4. Key items

Press **Key items**. The blind sheet shows one item at a time, in an order code shuffled, with no earlier key and no model's answer beside it. Press the number of the answer it should get, **0** for none, or **S** to skip it for now. On a phone, tap the answer's button. Nothing is typed. For the other jobs, the sheet says at the top what to press. When the model ranks, press **0** if you cannot tell which of the two comes first; that key is counted, but it teaches no order.

![The blind sheet: one item, and a button for each answer, none, unsure and skip](img/sheet.png){width=62%}

**U** is for an item you are unsure of. Unsure is not the same as none: none says that no answer fits, and the model learns it like any other answer. An unsure item is kept apart. It is saved with your file, it is not shown on the sheet again, and the model neither learns from it nor is checked on it. The slate says how many there are, and **My keys** lists them at the end, each with **Key it** for when you become sure. Keying one takes it off the list. In **My keys** you can also change a key to **unsure** with its menu. The key leaves your keys, and the list shows what it was. In trials on made-up notes, keying 5 unsure items of 100 as none led to a refusal every time, while leaving them out changed nothing, which is why unsure is kept apart.

The tally on the slate counts your keys in fives, the fifth stroke in yellow, and the strokes still needed for the gate are drawn faint. Under it, the count says how many keys each answer has.

**My keys** lists every key you have given, newest last. Change a key with its menu, or delete it. For several kinds, pointing and ranking, press **Key again**, which opens the item on the sheet. To change the wording of a keyed text, edit it in the list. It keeps its key, and the change is copied into your texts. To add a new one, write it in the row at the top, choose its key and press **Add**. An image or a sound cannot be rewritten; a sound has a **Play** button there. A key given again to the same item replaces the first. After a change the model trains again, and nothing can be downloaded until it passes again.

## 5. Train, and the gate

Once there are 30 keys, the model trains by itself after every five new keys, and when you close the blind sheet with keys it has not yet trained on. **Train** trains it at once.

Training measures the model on keys it was not trained on: five rounds, each keeping a fifth of your keys out of training and asking the model about them. Three bars show, as percentages, how often each agreed with those held-out keys: **your model**, **commonest key** (always giving the key you gave most) and **untrained** (the same model before it learnt anything).

For several kinds, pointing and ranking, the second bar is **guessing**: the best that can be done without looking at the item, by giving every item the same answers, marking the same part of every text, or always taking the first, the second, the longer or the shorter of two. Agreement is counted differently there too. For several kinds and for pointing, it is how much you and the model both gave, out of all that either of you gave, so half an answer counts as half.

![The slate after training: the tally, the three bars and the verdict](img/keys.png){width=100%}

The model **passes** when all of these hold:

- at least 30 keys;
- at least 5 keys for each answer;
- your model's bar at least 20 points above the second bar;
- at least 20 points above the untrained model's;
- and, where some of your keys are none, at least 20 points above the commonest of the other answers on the keys that are not none. The slate gives both figures under the bars. A model can get every easy none right and guess the rest, and this is what catches it;
- each answer right for at least half of the items you keyed with it. The slate gives the count for every answer. Without this, a model could do well on two answers and almost never get the third right. In our trials on made-up texts, an answer with 5 to 10 keys often failed here, and 15 to 20 were usually enough where the words told the answers apart;
- and, if you keyed at least 5 items as “none”, “none” from the model for at least half of them. Otherwise it would give an answer to most items that no answer fits. With fewer than 5 this cannot be checked, and the files you download say so. If your model will meet such items, key about 20 of them as “none”, because with fewer it often fails here.

**What keys that teach look like**, on the Keys slate, shows the same 160 made-up notes keyed three ways, with what the check said at 10, 20, 30, 60 and 120 keys. In the first, the keys follow one way of choosing and the words show it: 9 of 20 trials passed with 30 keys, 14 with 60 and all 20 with 120. In the second, the keys are just as steady but the notes do not say the answer, and more keys do not help. In the third, one key in three went to the other answer. Each set opens, so you can train it yourself.

Passing is not proof. With only 30 keys, a few models in a hundred that have learnt nothing still pass by luck, so key more than 30 when the answer matters.

A model that passed before 26 December 2026 passed an easier check. It stays as it was, and **Train** checks it by this one. Models trained since then also read the whole of a passage; earlier ones read its first two lines.

A model that gives one answer, or fills a gap, can also say **unsure**. It says so when its answer is weak. ek-ungli sets the limit so that the answers the model does give are right about nine times in ten on the held-out keys. But the model must answer at least half of them, so it may be right less often than that. The slate says how many of the held-out keys it answered and how often those answers were right. Saying unsure never helps a model pass, because the bars count its nearest guess on every key. In a program, unsure comes back as nothing, as none does, so a person can take it from there.

When it passes, the slate says **Passed** in yellow, and the downloads open. When it does not, the verdict says what is short. If an answer has too few keys, it names the answer, and you can key at least 5 items for it or remove it. If the model gets one answer wrong most of the time, it names that answer: key more items for it or, if the model has more than two answers, remove it. If the agreement is short, it says how often your model matched you, and how often giving your commonest answer every time would have. Key more items then, and give similar items the same key. Some tasks never pass, however many items you key: the model counts words, word pairs and pieces of words, and a task whose answer is not in the words, such as whether an answer answers its question, cannot be learnt from them.

### Key some again

A refusal alone cannot tell you why. Perhaps you would not give the same items the same keys again. Perhaps you would, and this model cannot learn how you choose. **Key some again**, on the Keys slate once there are 30 keys, tells the two apart.

It shows items you have keyed before, in a new order and some from each answer, and hides the key you gave them. Here, keys are consistent when the same person, asked the same question about the same passage, gives the same key again without seeing the first one. That is all it means. It does not mean that others agree with you, that your keys are right, or that you key similar items alike.

It asks for 30 at first, and reads nothing until there are 20. If you are now unsure of an item, press **U**. That is kept in your file, the item is left out of the count, and your first key stays as it was. You can stop whenever you like and go on another day. If you key the items again a few minutes after the first time, you may only be remembering them, so a day or more between the two tells you more.

The second keys are kept apart from your keys. The model never learns from them and they do not count in its check. Changing or deleting a key later leaves them as they were. Under **Keyed again** the slate gives how many came out the same, the range the true share could lie in, how many luck alone would have matched, and the count for each answer. It also lists the items where your two keys differ, side by side. Neither key is changed, and a difference may only mean that your answer changed, or that both answers are true.

A refusal then reads in one of three ways:

- **Steady, and refused**: this model could not learn how you choose from these keys. More keys may help, or the answer may not be in the words.
- **Not steady**: it is not yet known whether this model could learn it. Look at the items where your two keys differ.
- **No items keyed again**: you cannot tell which.

The page calls keys steady when the count is at least 60 in 100 of the way from what luck would give to all the same. For two answers given about equally often, that is 16 of 20, or 24 of 30. This line was set on 27 December 2026. In trials on made-up keys at 20 items, somebody who changed 5 in 100 of their keys was called steady 96 times in 100, and somebody who changed 20 in 100 was called steady 18 times in 100. Where one answer is far commoner than the other, luck matches more, and fewer people who change a few keys are called steady. There is no reading for several answers or for pointing, because there one key can be partly the same as another.

## 6. Test it

**Test it** appears once the model has been trained. Write or paste an item it has not seen and press **Answer**: it shows what **your model** answers and what the same model **untrained** answers. For *two sentences*, there are two boxes. For a model that ranks, write one item a line and press **Put in order**. For one that fills a gap, put four underscores where the word is missing. If the model has not passed yet, Test it says so; it still answers, so you can see what your keys have taught so far.

![Test it: a sentence the model has not seen, answered by your model and by the untrained one](img/test-it.png){width=100%}

Try your test items on it one at a time, and write each answer beside the answer you expected. Try new items too, and items someone else writes to break your model. For many items at once, use **Run a model** (step 10).

## 7. Try it

**Try it**, under Download, runs the model twice over the items of your texts you have not keyed, once untrained and once trained, and shows where the two answers differ. It is a quick look at what training changed. It opens once the model has passed.

## 8. Download

Three files and a link, each made only once the model has passed. None of them holds your keys or your texts: they hold what the model learnt. **Share** makes the link; the next section says how.

- **Model file** (`.nsmnum.json`): the model's blocks, answers, weights and measurements, to keep or to load into another program.
- **Page** (`.html`): a page that runs the model in any browser, with nothing to install, offline. A model that starts from the image encoder needs the internet, to fetch the encoder. Write an item into it and it answers.
- **Code** (`.js`): a JavaScript module for a program. Its `answer(text)` gives one of your answers by name, or nothing when the answer is none or unsure; for two sentences, `answer(first, second)`. For several kinds it gives a list, for pointing the words themselves, and a model that ranks has `order(items)`. It runs in a browser or in Node.

The files are tied to the keys they were trained on. If you change a key, the downloads close until the model passes again.

### The working file

**Working file**, under the model's downloads, saves your texts, your keys, the items you keyed again and what you were unsure of in one file. It is the same file as **Save file** in the header. You can download it at any time, whether or not the model has passed, and ek-ungli opens it again in this version and in later ones.

The section also says what the file keeps for the next version of your model: the items you were unsure of, the items you were unsure of when asked again, and the items where your two keys differ. The model does not learn from any of these. They are kept so that the next version can begin from them.

**Never share the working file or publish it with a model.** It holds every text in full, with your key for each one. Anyone who opens it can read what people wrote or said, and how you read them. They may never have agreed to that, and once a copy is out you cannot take it back. To give somebody your model, use **Share**, **Model file**, **Page** or **Code**, which hold no texts and no keys.

## 9. Share your model

A model that has passed can go to other people in five ways, from the buttons under Download.

- **Share a link.** **Share** makes a link that opens your model in **Run a model**, ready to run: whoever taps it can write a sentence and see the answer at once, with nothing to open or install. On a phone, **Send…** opens the phone's own share sheet, for WhatsApp, email or anything else; on a laptop, **Copy the link** and paste it where you like. The model travels inside the link itself, in the part after the `#`, which a browser never sends to a server, so nothing is stored anywhere and the link works as long as the runner is online. It carries what the model learnt and its figures, never your keys or your texts. A model trained on many keys makes a long link; if an app cuts it short, send the Model file instead.

![Share: the link, and the buttons that send it, copy it or open it in the runner](img/share.png){width=70%}

- **Show a QR code.** **QR code** draws your model as one code. Point a phone's camera at it to open the model in **Run a model**, ready to run. The code carries what a share link carries, with the whole model in the code. **Save as a picture** saves it, to print or to put on a slide.

  One code holds far less than a link, so each number the model learnt is rounded to one of 63 steps. If that does not fit, 31 steps are tried, then 15, then 7. Rounding can change the model's answers, so ek-ungli puts the rounded model through the whole check again, and the dialog and the runner show the rounded model's own figures. If no rounding both fits one code and passes the check, no code is made. The dialog says whether it did not fit or did not pass, and **Share** still makes a link with nothing rounded.

  A QR code is offered for models that read a sentence, two sentences or a passage and whose **starts from** block is **nothing**. Models that read numbers, codes, images or sounds use the link. A code that holds more has smaller squares, so show it large or print it. In our trials on made-up models, a separate reading program read every code back, at sizes 25 to 38 of the 40 there are. How well a phone reads the finest ones from a screen has not been tried. If yours does not read one, use **Share**.

- **Send the page.** The **Page** file is one `.html` file with the model inside it. Send it by email, WhatsApp or a shared drive; whoever opens it in a browser can write an item into it and see the answer, offline, with nothing to install. On a phone, open it from the Files or Downloads app in a browser.
- **Put the page online.** The same file works on any web host that serves files as they are: a college or office server, GitHub Pages (free, from a public repository), or any static host. Give it a name such as `index.html` in a folder of its own, and the address of that folder is your model's address.
- **Let them run it in Run a model.** Whoever you send the model file, the page or the code to can open it in ek-ungli's runner, the next section, and run it on one item or many.
- **Give the code to a program.** The **Code** file goes to whoever builds the system around your model. Their program imports it and calls `answer(text)`; it runs in a browser or in Node, and needs nothing else. The **Model file** carries the same model as data, for a program that reads JSON.

None of these files holds your keys or your texts, so they can go to anyone. Your **Save file** is different: it holds every text in full and every key, so never share it or publish it with a model. It is the working file, and section 8 says why.

When you share a model, say what it answers, what it was trained on, and its three figures from the slate: a model is only as good as the keys behind it, and the person using it should know that.

## 10. Run a model

**Run a model** is ek-ungli's runner, at https://ek-ungli.koher.app/run.html, and in the header of every page. It opens a model someone made and runs it, with no laying out and no keys: the place to send a friend, and the place to run your own test items all at once.

1. Drop the file onto the page, or press **Open a model** and choose it. It takes any file ek-ungli gives: the model file (`.nsmnum.json`), the page (`.html`), the code (`.js`), or a Save file whose model has passed.
2. It shows the model's name, what it reads, its answers, and its three figures from the slate, so whoever runs it knows how far to trust it.
3. **One at a time:** write or paste an item and press **Answer**.
4. **Many at once:** write or paste one item a line (for two sentences, the first, a tab, then the second) and press **Answer them all**. For a model that ranks, the lines come back in order. To check the answers of a model that gives one answer or fills a gap, put a tab and the answer you expect at the end of a line; the runner then counts how many came out as expected and marks the rest. **Download the answers (.csv)** gives the table to keep, for `figures.md` or `errors.md`.

![The runner with a model open, many items answered and checked against the answers expected](img/runner.png){width=80%}

A share link opens the runner with its model already open, so step 1 is done for you.

It runs in the browser, on the same code as ek-ungli and every download, so an answer there is the same answer anywhere. Nothing opened or written in it is sent anywhere, and it keeps nothing in the browser. **Clear** forgets the model open there, everything written into it, the answers, and the model in the address bar, at once.

## 11. Keep your work

What you make is kept in this browser. **My models** lists every model kept here, each with **Open** and a **Delete** that asks once. **Start afresh** opens a blank model; the one open now stays in My models.

**Save file** downloads everything (the blocks, answers, texts, keys and the trained model) as one file that ek-ungli can open again with **Open file**. Save it after every sitting, and whenever you move to another browser or device: a browser can clear what it keeps. **Spec** downloads the model as a Markdown document to read or share.

File names come from the model's name and a short code from its contents.

## 12. Exemplars and the reading

**Exemplars** lists the NSMnum I have built and made public. A model opens here only if this page can train it, laid out with this page's blocks. For the others, the list names what each needs that this page cannot train. Their keys and texts stay with them: you key your own.

**Demo models** lists models made to show the tool, at least one for each block that a demo made by code can show. A demo opens whole, with its texts, pictures or sounds and its keys, so you can look at the keys, train it and test it. One demo, of real recordings from the Internet Archive, opens without keys, for you to key by ear. Their texts and keys were made for this, some written and some made by code, so never train a real model on them.

The **reading** on the right says what your model starts from and how it is tested. It names the NSMnum I have already built that come nearest to yours by the blocks you chose, with what each was measured to do, and lists any lessons from their records that bear on your choices.

## 13. On a phone

![ek-ungli on a phone: the slate above, the blocks in a tray along the bottom](img/phone.png){width=42%}

Everything works on a phone. The blocks are a tray along the bottom; drag a block up onto its slot, and hold your finger near the top of the screen to scroll up to a slot out of sight. Every **?** is large enough to tap. The blind sheet's answers are buttons. Training runs on the phone's own processor: in a test slowed to a quarter of a laptop's speed, 43 keys trained in under two seconds.

## 14. What stays where

Your texts, your keys and your model stay in this browser and in the files you save. Nothing is sent anywhere and nothing is counted. The server only hands out the page. Training runs on your own device.

## When something goes wrong

- **A block will not go onto a slot.** It belongs to another slot; the message names it.
- **Key items says to fill the slots first.** Every slot that is not dotted needs a block, and every answer a name.
- **There is nothing to key.** Add texts first; the items are cut from them. If every item is keyed or skipped, add more texts.
- **A share link opens nothing.** The link was cut short by the app it was sent through. Send the Model file instead, to open in Run a model.
- **The downloads will not open.** The model has not passed, or a key changed since it passed. The slate says what is short.
- **It passed, then stopped passing.** A key was changed or deleted, so the model trained again on the new keys.
- **My model is gone.** The browser cleared what it keeps. Open your last saved file with Open file.
- **It never passes.** Add keys, give similar items the same key, merge answers that blur, or cut the answers to two. If it still does not pass, the answer may not be in the words, and the task needs a different step.

## Words used here

**NSMnum**: Narrow Small Model [numerating], a small model that does one job and answers with numbers, which code turns into an answer, an order or a place in the text. **Key**: your answer for one item, one press on the blind sheet. **None**: the answer numbered 0, which code reads as *don't know*. **Held-out keys**: keys kept out of training and used to measure the model. **The gate**: the conditions, listed in step 5, that a model must meet before it can be downloaded. **Unsure**: no answer stood clear enough of the others. **Untrained**: the same model before it learnt anything, its weights set at random.
