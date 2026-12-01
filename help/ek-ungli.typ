// ek-ungli.typ: the page the ek-ungli guide is set on, a pandoc template for Typst (make-help.sh builds with it).
// The tool's slate made into paper: a strip of slate in its wooden frame down every page's left edge, where each numbered step
// is counted in chalk tally strokes, the fifth in yellow, as the slate counts keys; the guide itself on the tool's pale paper;
// Kalam, the chalk hand, for headings, and Hind (its Latin, from Hind Vadodara) for everything read; the screenshots framed in
// the slate's wood. The cover is the slate itself.

#let paper = rgb("#f5f4ee")
#let paper2 = rgb("#e8e7df")
#let slate = rgb("#243230")
#let slate2 = rgb("#2e3d3a")
#let chalk = rgb("#efeee6")
#let chalkdim = rgb("#b8c0ba")
#let dust = rgb("#8e9a94")
#let yellow = rgb("#e6cf4e")
#let wood = rgb("#4a3b2c")
#let ink = rgb("#1d2523")
#let muted = rgb("#56605c")
#let line-c = rgb("#7d8682")
#let strip = 17mm                      // the slate strip down the left edge
#let horizontalrule = line(length: 100%, stroke: (paint: dust, thickness: 0.6pt, dash: "dashed"))

// n chalk strokes in fives, the fifth drawn across the four in yellow
#let tally(n, h: 7mm, gap: 1.35mm) = box(height: h, {
  let x = 0mm
  for k in range(n) {
    if calc.rem(k + 1, 5) == 0 {
      place(dx: x - 4 * gap - 0.6mm, dy: h * 0.72, line(start: (0mm, 0mm), end: (4 * gap + 1.2mm, -h * 0.5), stroke: (paint: yellow, thickness: 1.1pt, cap: "round")))
      x += 2.2mm
    } else {
      place(dx: x, dy: 0mm, line(start: (0mm, 0mm), end: (0.25mm, h), stroke: (paint: chalk, thickness: 1.1pt, cap: "round")))
      x += gap
    }
  }
})

#let plain(c) = if c.has("text") { c.text } else if c.has("children") { c.children.map(plain).join("") } else if c.has("body") { plain(c.body) } else if c == [ ] { " " } else { " " }

#let cover(title, subtitle, date, version) = page(margin: 0mm, header: none, footer: none, fill: wood, background: none, {
  place(dx: 9mm, dy: 9mm, block(width: 210mm - 18mm, height: 297mm - 18mm, fill: slate, radius: 2mm, {
    place(dx: 22mm, dy: 52mm, box(width: 30mm, height: 46mm, image("../brand/ek-ungli-mark.svg", height: 46mm)))
    place(dx: 26mm, dy: 118mm, block(width: 140mm, {
      box(text(font: "Kalam", weight: 700, size: 40pt, fill: chalk, title))
      v(4mm)
      text(font: "Hind Vadodara", size: 14pt, fill: chalkdim, subtitle)
    }))
    place(dx: 26mm, dy: 196mm, tally(13, h: 13mm, gap: 2.4mm))
    place(dx: 26mm, dy: 236mm, block(width: 150mm, text(font: "Hind Vadodara", size: 10.5pt, fill: chalkdim, {
      text(fill: chalk, weight: 600)[ek-ungli.syntax.prayasabhinav.net]; linebreak()
      date; if version != none { h(3mm); [version #version] }; linebreak()
      [Prayas Abhinav · SYNTAX · CC BY 4.0]
    })))
  }))
})

#let conf(title: none, subtitle: none, date: none, version: none, doc) = {
  set document(title: title)
  set page(paper: "a4", fill: paper,
    margin: (left: strip + 20mm, right: 20mm, top: 22mm, bottom: 22mm),
    background: place(top + left, {
      rect(width: strip, height: 297mm, fill: slate)
      place(dx: strip, rect(width: 1.6mm, height: 297mm, fill: wood))
    }),
    footer: context {
      set text(font: "Hind Vadodara", size: 8pt, fill: muted)
      text(font: "Kalam", weight: 700, size: 9.5pt, fill: ink)[ek-ungli]; h(2mm); [how to use it]
      if version != none { h(3mm); [version #version] }
      h(1fr); counter(page).display("1")
    })
  set text(font: "Hind Vadodara", size: 10.4pt, fill: ink, lang: "en", region: "GB")
  set par(leading: 0.72em, spacing: 1em, justify: false)
  set strong(delta: 200)
  show link: it => underline(stroke: 0.6pt + line-c, offset: 2pt, it)
  show raw: set text(size: 8.8pt)
  show raw.where(block: false): it => box(fill: paper2, inset: (x: 1.2mm, y: 0.4mm), outset: (y: 0.6mm), radius: 1mm, it)

  show heading.where(level: 1): none
  show heading.where(level: 2): it => {
    let t = plain(it.body)
    let m = t.match(regex("^(\d+)\.\s*"))
    block(above: 10mm, below: 4mm, sticky: true, {
      // the step's number as chalk strokes, in the slate strip beside the heading
      place(dx: -(strip + 20mm) + 3.5mm, dy: 0.5mm, if m != none { tally(int(m.captures.at(0)), h: 6mm, gap: 1.2mm) } else { circle(radius: 1.2mm, fill: chalkdim) })
      text(font: "Kalam", weight: 700, size: 22pt, fill: ink, (if m != none { t.slice(m.end) } else { t }).trim())
      if m != none and int(m.captures.at(0)) <= 10 { h(2.5mm); text(font: "Hind Vadodara", size: 9pt, weight: 600, fill: muted, tracking: 0.08em)[STEP #m.captures.at(0)] }
    })
  }
  show heading.where(level: 3): it => block(above: 6mm, below: 2.5mm, sticky: true, text(font: "Kalam", weight: 700, size: 14pt, it.body))

  set list(marker: text(fill: slate, weight: 700)[–], indent: 0mm, body-indent: 2.5mm, spacing: 0.85em)
  set enum(numbering: n => text(font: "Kalam", weight: 700, fill: slate)[#n.], spacing: 0.85em)

  set table(stroke: (x, y) => (bottom: if y == 0 { 1.2pt + line-c } else { 0.5pt + paper2 }), inset: (x: 2.2mm, y: 1.8mm), align: left)
  show table.cell.where(y: 0): set text(font: "Kalam", weight: 700, size: 10.5pt)
  show table: set text(size: 9.4pt)
  show table.cell: set align(left)

  // a screenshot or a drawing: framed in the slate's wood, its words beneath
  show figure.where(kind: image): it => block(above: 5mm, below: 6mm, width: 100%, breakable: false, {
    align(center, block(stroke: 2.4pt + wood, radius: 2mm, clip: true, inset: 0mm, it.body))
    if it.caption != none { v(1.6mm); align(center, text(size: 8.6pt, style: "italic", fill: muted, it.caption.body)) }
  })

  if title != none { cover(title, subtitle, date, version) }
  doc
}

#show: doc => conf(
$if(title)$  title: "$title$",$endif$
$if(subtitle)$  subtitle: [$subtitle$],$endif$
$if(date)$  date: [$date$],$endif$
$if(version)$  version: "$version$",$endif$
  doc,
)
$body$
