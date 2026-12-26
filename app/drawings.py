"""The drawing for each block, shown by its ? button (Prayas, 1 December 2026: "every block / element on this and taali should
have a ? button which opens a svg explanation like board game builder"). One small chalk drawing per element, 120 by 80, on the
slate: chalk lines, dust for what is there but not chosen, the yellow chalk for the answer or the part the element is about.
build.py refuses a block without one, so a new block cannot reach the page undrawn. The words beside each drawing are the
syntax's own description, never written here."""

C, D, Y = "#efeee6", "#8e9a94", "#e6cf4e"   # chalk, dust, yellow chalk: app.css's --chalk, --dust, --yellow


# Chalk, not ink: a little noise bends every edge and eats into the stroke, as chalk drags on a slate.
CHALK = ('<filter id="chalk" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="2" seed="7"/>'
         '<feDisplacementMap in="SourceGraphic" scale="1.3"/><feComposite operator="in" in2="SourceGraphic"/></filter>'
         '<filter id="grain"><feTurbulence type="fractalNoise" baseFrequency="2.4" seed="3"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.2 1.9" result="bits"/>'
         '<feComposite operator="in" in="SourceGraphic" in2="bits"/></filter>')


def svg(inner):
    return ('<svg viewBox="0 0 120 80" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round">'
            f'<defs>{CHALK}</defs><g filter="url(#chalk)"><g filter="url(#grain)">{inner}</g></g></svg>')


def line(x1, y1, x2, y2, c=C, w=2):
    return f'<path d="M{x1} {y1}L{x2} {y2}" stroke="{c}" stroke-width="{w}"/>'


def arrow(x1, y, x2, c=C):
    return line(x1, y, x2, y, c) + f'<path d="M{x2 - 5} {y - 4}L{x2} {y}L{x2 - 5} {y + 4}" stroke="{c}" stroke-width="2"/>'


def box(x, y, w, h, c=C, r=3, dash=False, fill="none"):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" stroke="{c}" stroke-width="2" fill="{fill}"' + (' stroke-dasharray="3 3"' if dash else "") + "/>"


def text_lines(x, y, widths, c=C, gap=7):
    return "".join(line(x, y + i * gap, x + w, y + i * gap, c) for i, w in enumerate(widths))


def dot(x, y, r=1.6, c=C):
    return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{c}"/>'


def dots(x, y, cols, rows, step, c=C, r=1.1):
    return "".join(dot(x + i * step, y + j * step, r, c) for j in range(rows) for i in range(cols))


def none_mark(x, y):   # the answer every model may give: none, read by code as don't know
    return f'<circle class="none" cx="{x}" cy="{y}" r="6" stroke="{D}" stroke-width="2" stroke-dasharray="3 3"/>'


def char(x, y, s, c=C, size=13):
    return f'<text x="{x}" y="{y}" font-family="Kalam, cursive" font-size="{size}" font-weight="700" fill="{c}" text-anchor="middle">{s}</text>'


def model(x):   # the model: a small box between what it reads and its answer
    return box(x, 28, 22, 24, C, 4) + dots(x + 6, 35, 3, 3, 5, D, 1)

DRAWINGS = {
    ("does", "sorts"):
        text_lines(6, 34, [30, 22, 26]) + model(48) + arrow(72, 40, 82, C) +
        box(86, 18, 12, 12) + box(86, 34, 12, 12, Y) + box(86, 50, 12, 12) + dot(92, 40, 2.2, Y) + none_mark(110, 56),
    ("does", "ranks"):   # three things go in, in no order; they come out as a ladder, the first in yellow
        box(6, 14, 24, 11) + box(6, 34, 24, 11, Y) + box(6, 54, 24, 11) + model(42) + arrow(67, 40, 78, C) +
        box(84, 12, 32, 11, Y) + box(84, 34, 22, 11) + box(84, 56, 12, 11),
    ("does", "points"):   # lines of text, and the few words in them that answer, in yellow
        text_lines(8, 20, [48, 44, 50, 30], gap=12) + line(22, 44, 42, 44, Y, 4) + model(66) + arrow(92, 40, 100, C) + line(103, 40, 116, 40, Y, 4),
    ("does", "fills a gap"):   # a line with an empty place, and the list one word comes from
        line(6, 26, 28, 26) + box(33, 18, 20, 14, Y, 3, True) + line(58, 26, 80, 26) +
        box(8, 52, 20, 12) + box(33, 52, 20, 12, Y) + box(58, 52, 20, 12) + arrow(86, 26, 96, D) + line(43, 49, 43, 37, Y) + none_mark(106, 58),
    ("does", "matches"):
        text_lines(6, 34, [30, 22, 26]) + model(48) + arrow(72, 40, 82, C) +
        "".join(dot(88, 20 + i * 12, 1.8, Y if i == 2 else C) + line(93, 20 + i * 12, 112, 20 + i * 12, Y if i == 2 else C) for i in range(4)),
    ("does", "spots"):   # a sound goes in; one of the sounds recorded in advance is the answer
        f'<path d="M6 40L10 32L14 48L18 26L22 54L26 34L30 46L34 40" stroke="{C}" stroke-width="2"/>' + model(48) + arrow(72, 40, 82, C) +
        "".join(f'<path d="M88 {20 + i * 12}L92 {17 + i * 12}L96 {23 + i * 12}L100 {17 + i * 12}L104 {23 + i * 12}L108 {20 + i * 12}" stroke="{Y if i == 1 else D}" stroke-width="{2 if i == 1 else 1.4}"/>' for i in range(4)),
    ("does", "tells sounds apart"):   # a sound goes in; one of a few kinds of sound, each drawn by its shape, is the answer
        f'<path d="M6 40L10 32L14 48L18 26L22 54L26 34L30 46L34 40" stroke="{C}" stroke-width="2"/>' + model(48) + arrow(72, 40, 82, C) +
        f'<path d="M88 22L94 16L100 28L106 22" stroke="{D}" stroke-width="1.6"/>' + box(86, 32, 24, 16, Y, 3) + line(92, 40, 92, 40, Y, 3) + line(98, 36, 98, 44, Y, 3) + line(104, 40, 104, 40, Y, 3) +
        f'<path d="M88 62Q97 52 106 62" stroke="{D}" stroke-width="1.6"/>',
    ("reads", "a spoken word"):   # a mouth, and the one word it says
        f'<path d="M12 40Q26 22 40 40Q26 58 12 40Z" stroke="{C}" stroke-width="2"/>' + line(16, 40, 36, 40, D, 1.4) +
        f'<path d="M48 40L54 34L60 46L66 26L72 54L78 32L84 46L90 38L96 42L104 40" stroke="{Y}" stroke-width="2"/>' + line(48, 62, 104, 62, D, 1) + line(48, 58, 48, 66, D, 1) + line(104, 58, 104, 66, D, 1),
    ("reads", "a short sound"):   # a knock on a door, and the short burst it makes
        box(10, 12, 30, 56, C, 3) + dot(34, 42, 1.8, C) + f'<path d="M46 30L52 34M46 40L54 40M46 50L52 46" stroke="{D}" stroke-width="2"/>' +
        f'<path d="M62 40L68 40L71 18L75 60L79 26L83 50L87 36L92 42L110 40" stroke="{Y}" stroke-width="2"/>',
    ("reads", "a second of sound"):   # a line of sound, and the one loudest second of it that the model hears
        line(8, 40, 112, 40, D, 1) + f'<path d="M8 40L16 38L22 43L28 36L34 46L40 28L45 54L50 20L55 60L60 24L65 56L70 30L75 48L80 36L86 43L94 39L104 41L112 40" stroke="{C}" stroke-width="2"/>' +
        box(36, 12, 42, 56, Y, 3, dash=True),
    ("reads", "a sentence"):
        text_lines(14, 16, [92, 80, 88, 70, 86, 60], D) + box(10, 26, 100, 10, Y, 3) + line(14, 31, 102, 31, C),
    ("reads", "two sentences"):
        text_lines(14, 16, [92, 80, 88, 70, 86, 60], D) + box(10, 26, 100, 17, Y, 3) + line(14, 31, 102, 31, C) + line(14, 38, 90, 38, C),
    ("reads", "a passage"):
        box(10, 10, 74, 60, Y, 4) + text_lines(16, 20, [60, 54, 62, 48, 58, 40, 52], C) + char(102, 48, "?", Y, 26),
    # reads that are not text (1 December 2026): a row of numbers, the last of them read against the rest; a window over a sensor's line;
    # codes, whose first digits are the part the model leans on
    ("reads", "numbers"):
        "".join(box(6 + i * 19, 28, 16, 22, Y if i == 4 else C, 3) + char(14 + i * 19, 44, d, Y if i == 4 else C, 12) for i, d in enumerate("21324")) +
        line(8, 60, 98, 60, D) + arrow(101, 39, 115, D),
    ("reads", "a window of sensor readings"):
        line(8, 66, 112, 66, D) + f'<path d="M10 52L22 48L34 50L46 44L58 46L70 36L82 30L94 22L106 18" stroke="{C}" stroke-width="2"/>' +
        box(66, 12, 44, 50, Y, 3, dash=True) + dots(70, 72, 9, 1, 4.6, D, .9),
    ("reads", "an image"):   # a picture shrunk to a small grid of pixels, which is all the model reads
        box(8, 12, 50, 56, C, 4) + f'<path d="M12 60L28 38L38 50L46 42L54 60" stroke="{C}" stroke-width="2"/>' + f'<circle cx="44" cy="26" r="5" stroke="{Y}" stroke-width="2"/>' +
        arrow(62, 40, 76, D) + box(80, 22, 32, 32, Y, 2) + "".join(line(80 + i * 8, 22, 80 + i * 8, 54, D, 1) + line(80, 22 + i * 8, 112, 22 + i * 8, D, 1) for i in range(1, 4)),
    ("reads", "codes"):
        box(14, 26, 92, 28, C, 5) + dot(22, 40, 2.4, D) + char(42, 46, "9", Y, 16) + char(54, 46, "9", Y, 16) + char(66, 46, "8", C, 16) +
        char(78, 46, "3", C, 16) + char(90, 46, "1", C, 16) + line(36, 60, 60, 60, Y, 3),
    ("answers with", "a kind"):
        model(18) + arrow(42, 40, 56, C) +
        '<circle cx="70" cy="28" r="7" stroke="#efeee6" stroke-width="2"/>' +
        f'<path d="M83 34L91 20L99 34Z" stroke="{Y}" stroke-width="2" fill="{Y}" fill-opacity=".25"/>' +
        box(64, 46, 13, 13) + none_mark(95, 53),
    ("answers with", "several kinds"):   # every box that fits is ticked, not one alone
        box(14, 12, 14, 14, Y) + line(17, 19, 20, 23, Y) + line(20, 23, 26, 14, Y) + line(36, 19, 76, 19) +
        box(14, 33, 14, 14) + line(36, 40, 66, 40, D) +
        box(14, 54, 14, 14, Y) + line(17, 61, 20, 65, Y) + line(20, 65, 26, 56, Y) + line(36, 61, 82, 61) + none_mark(106, 40),
    ("answers with", "a span"):   # where it starts and where it ends
        text_lines(12, 24, [96, 90], gap=30) + line(12, 39, 104, 39) + line(38, 39, 78, 39, Y, 4) + line(38, 32, 38, 46, Y) + line(78, 32, 78, 46, Y),
    ("answers with", "a number"):   # a number for each, drawn as how far along a line it stands
        line(14, 58, 108, 58) + "".join(line(x, 54, x, 62, D) for x in (14, 45, 76, 108)) + dot(30, 58, 4) + dot(62, 58, 4) + dot(94, 58, 4, Y) + line(94, 48, 94, 26, Y) + box(82, 10, 24, 14, Y),
    ("answers with", "yes or no"):
        model(18) + arrow(42, 40, 56, C) +
        f'<path d="M62 30L68 36L80 22" stroke="{Y}" stroke-width="3"/>' + f'<path d="M88 22L100 36M100 22L88 36" stroke="{C}" stroke-width="2"/>' + none_mark(81, 56),
    ("answers with", "an item"):
        model(18) + arrow(42, 40, 56, C) +
        "".join(box(62, 14 + i * 13, 8, 8, Y if i == 1 else C, 2) + line(76, 18 + i * 13, 108, 18 + i * 13, Y if i == 1 else C) for i in range(4)) +
        f'<path d="M63.5 32L66 34.5L70 29.5" stroke="{Y}" stroke-width="2"/>',
    ("starts from", "nothing"):
        box(8, 22, 34, 36, D, 4, dash=True) + arrow(46, 40, 60, D) + f'<path d="M48 34L56 46M56 34L48 46" stroke="{C}" stroke-width="2"/>' +
        box(66, 14, 46, 52, C, 6) + dots(74, 22, 6, 7, 6, D, 1),   # no trained model under it: every weight starts empty
    ("starts from", "a frozen image encoder"):   # a picture through a fixed model that gives numbers, never words; only the head after it learns
        box(6, 22, 26, 36, C, 3) + f'<path d="M9 52L17 40L23 47L29 40" stroke="{C}" stroke-width="2"/>' + arrow(34, 40, 44, D) +
        box(46, 14, 34, 52, D, 4, fill="#243230") + char(63, 46, "❄", D, 16) + arrow(82, 40, 90, D) +
        "".join(line(94, 18 + i * 9, 94 + (6, 14, 9, 17, 11)[i], 18 + i * 9, Y if i == 3 else C, 2.5) for i in range(5)),
    ("learns from", "comparisons you made"):   # two at a time, and which comes first
        box(10, 18, 42, 26, Y, 4, fill="rgba(230,207,78,.18)") + line(18, 31, 44, 31, Y) + box(68, 18, 42, 26, C, 4) + line(76, 31, 102, 31) + char(31, 66, "1", Y) + char(89, 66, "2"),
    ("learns from", "your own keys"):
        box(10, 10, 100, 28, C, 4) + line(18, 24, 92, 24) +
        box(16, 48, 22, 22, Y, 4, fill="rgba(230,207,78,.18)") + char(27, 64, "1", Y) +
        box(44, 48, 22, 22) + char(55, 64, "2") + box(72, 48, 22, 22) + char(83, 64, "0") + char(106, 64, "S", D, 11),
    ("runs on", "a phone's browser"):
        box(38, 6, 32, 68, C, 6) + line(50, 66, 58, 66) + box(45, 26, 18, 20, Y, 3) + dots(50, 32, 3, 3, 4, D, .9) +
        arrow(76, 36, 98, D) + f'<path d="M100 28L112 44M112 28L100 44" stroke="{C}" stroke-width="2"/>',   # nothing sent out
    ("runs on", "a Raspberry Pi 5"):   # a small board with its pins and its chip; nothing is sent out
        box(10, 16, 70, 48, C, 4) + dots(16, 21, 12, 2, 5, D, 1) + box(34, 36, 20, 18, Y, 2) + box(60, 34, 14, 10, D, 2) + box(60, 48, 14, 10, D, 2) + dot(16, 58, 2, C) +
        arrow(84, 40, 98, D) + f'<path d="M100 32L112 48M112 32L100 48" stroke="{C}" stroke-width="2"/>',
    ("runs on", "a small server"):
        box(14, 16, 48, 14, C) + box(14, 34, 48, 14, Y) + box(14, 52, 48, 14, C) +
        dot(22, 23, 1.8, Y) + dot(22, 41, 1.8, Y) + dot(22, 59, 1.8, Y) + line(30, 41, 54, 41, D) +
        box(76, 30, 30, 20, D, 2) + line(80, 50, 80, 56, D) + line(86, 50, 86, 56, D) + line(92, 50, 92, 56, D) +
        f'<path d="M72 26L110 54" stroke="{C}" stroke-width="2"/>',   # no graphics card
    ("data comes from", "texts people wrote"):
        "".join(box(10 + i * 34, 22 + (i % 2) * 6, 30, 42, Y if i == 1 else C, 3) + text_lines(15 + i * 34, 30 + (i % 2) * 6, [20, 16, 18, 12], D, 6) +
                f'<circle cx="{25 + i * 34}" cy="{10 + (i % 2) * 6}" r="4" stroke="{C}" stroke-width="2"/>' for i in range(3)),
    ("data comes from", "your own writing"):
        box(18, 8, 62, 66, C, 4) + text_lines(26, 20, [46, 40, 44, 36, 42], D) + line(26, 55, 58, 55, Y) +
        f'<path d="M64 55L96 23L104 31L72 63L62 65Z" stroke="{Y}" stroke-width="2"/>' + line(92, 27, 100, 35, Y),
    ("data comes from", "recordings made for it"):
        box(10, 14, 46, 52, C, 6) + f'<path d="M18 50A15 15 0 0 1 48 50" stroke="{D}" stroke-width="2"/>' + line(33, 50, 42, 36, Y, 2.5) + dot(33, 50, 2.4, Y) +
        arrow(60, 40, 72, D) + f'<path d="M76 44L82 34L88 48L94 28L100 44L106 38L112 40" stroke="{Y}" stroke-width="2"/>',
    ("data comes from", "sounds people published"):   # recordings other people made, each with its licence
        "".join(box(8 + i * 36, 18 + (i % 2) * 6, 32, 36, Y if i == 1 else C, 3) + f'<path d="M{12 + i * 36} {36 + (i % 2) * 6}l4 -6l4 10l4 -14l4 12l4 -6l4 4" stroke="{Y if i == 1 else D}" stroke-width="1.6"/>' +
                f'<circle cx="{24 + i * 36}" cy="{64 + (i % 2) * 6}" r="5" stroke="{D}" stroke-width="1.6"/>' + char(24 + i * 36, 68 + (i % 2) * 6, "c", D, 9) for i in range(3)),
    ("data comes from", "sounds code made"):   # code draws the sound itself, so the answer is known from how it was made
        box(8, 14, 40, 24, D, 3, dash=True) + char(28, 31, "sin", C, 12) + arrow(52, 26, 64, D) +
        f'<path d="M68 26Q74 10 80 26T92 26T104 26T116 26" stroke="{Y}" stroke-width="2"/>' +
        box(8, 46, 40, 24, D, 3, dash=True) + line(16, 58, 20, 58, C, 3) + line(28, 58, 32, 58, C, 3) + arrow(52, 58, 64, D) +
        f'<path d="M68 58L76 58L78 48L80 68L82 58L92 58L94 48L96 68L98 58L112 58" stroke="{Y}" stroke-width="2"/>',
    ("data comes from", "rows code made from templates"):
        box(8, 12, 46, 24, D, 3, dash=True) + line(14, 24, 24, 24, C) + box(27, 19, 12, 10, Y, 2) + line(42, 24, 48, 24, C) + arrow(58, 24, 70, D) +
        "".join(line(74, 14 + i * 10, 96, 14 + i * 10, C) + box(98, 10 + i * 10, 12, 8, Y, 2) for i in range(6)),
    ("how many", "a few dozen"):
        dots(18, 28, 12, 3, 7.5, C, 1.8),
    ("how many", "a few hundred"):
        dots(10, 10, 26, 8, 3.9, C, 1) + dots(10, 41.2, 26, 8, 3.9, C, 1),
    ("how many", "a few thousand"):
        "".join(box(12 + k * 6, 30 - k * 5, 60, 38, C if k < 4 else Y, 2, fill="#243230") for k in range(5)) + dots(39, 15, 14, 9, 3.3, C, .7),
}
