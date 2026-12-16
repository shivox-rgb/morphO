# Labs: an experiment the reader does, as often as they like

A lab is one chapter of a lesson book where the reader does the experiment themselves: they turn the knob, pour the
water, close the switch, and see what happens, then do it again another way until they understand it. Then come the
sheet's questions. There is no narrator and no timeline: nothing plays at the reader, everything waits for their hand.
The sample (`assets/templates/lab/chapter.html`, *What lives in a drop of pond water?*) is the bar: a microscope to
focus, cells to tap, an amoeba crawling step by step, a euglena whose beat a slider sets, a stain that shows where the
DNA is, six exam questions and the words in Arabic.

Choose it over a narrated lesson chapter when the source is a **practical**: an experiment sheet, a practical-exam
paper, a "how the experiment is done" page, a skill done with the hands (measuring, wiring, focusing, reading a scale).
A lesson chapter explains at the narrator's pace; a lab lets the reader find out at their own. A book can mix them:
lesson chapters and lab chapters side by side, each its own `chNN/`. When the user sends several experiment sheets,
each sheet is one lab chapter; make the first, let the user try it, then the rest in the same shape.

## The shape of a lab page

Sections, top to bottom, each a `<section>` (`class="deep"` for a dark band, `class="soft"` for a light one, plain for white):

1. **The lab** (deep band). The apparatus drawn large, the controls beside it, a **Try this** list (`LAB.goals`) of
   three to five things to do, each ticked the moment the reader does it. This is most of the work and most of the page.
2. **How the experiment is done** (`<ol class="lab-steps">`): the real steps, four to six, each a small drawing and one
   or two sentences, and the safety line when the real thing needs one (an adult, goggles, a flame, mains power).
3. **One more thing to play with per idea** the sheet tests (a slider for speed, a switch for a stain, a step-by-step
   motion the reader taps through): only where the idea needs it. A sheet with one idea needs none.
4. **The sheet's questions** (`LAB.quiz`): every question on the sheet, in the book's language, as choices; a hint after
   a wrong answer; the reason after a right one where the sheet asks "explain" or "why". The first try is what counts.
5. **The words** (`LAB.words`), when the exam paper is in another language than the book: each key word beside its word
   in the paper's language, and the full model answer to the "explain" question in both.

## What makes it a good lab

- **Every control changes something you can see**, at once, in the picture: a focus knob blurs and sharpens, a switch
  starts the bubbles, a tap stops them. A control that only changes a number is a missed chance.
- **Wrong set-ups show what goes wrong**, the way the real one would: no acid in the water and nothing happens (say why,
  in one short line); the wrong power and the cell is too small to see; the splint in the wrong tube and no pop. The
  reader learns as much from a mistake they chose as from the right way. Never a dead end: they can always undo.
- **True at every moment.** The picture, the labels and the numbers agree with the science: twice the hydrogen of the
  oxygen, the needle north, the image upside down where it would be. Check each fact before drawing it.
- **Things move like the real thing**, slowly enough to watch: bubbles rise, a needle swings and settles, leaves part
  and close. Motion runs only while its picture is on screen (`LAB.loop`), and not at all with reduced motion: the page
  must still make sense standing still (a step list, a before and after).
- **The goals lead to understanding**, not to clicking: "Make the gas at the − side pop", not "Press the red button".
  The last goal is usually the idea the sheet's hardest question tests.
- **Short words, beside what they name.** A label on the picture, a sentence under a control, one live line
  (`aria-live`) that says what just happened. No paragraph is longer than three lines.
- **A phone and a tablet first.** Controls are 44 px or larger, the lab stacks into one column under 640 px, and
  nothing needs a hover or a keyboard. It reads in light and dark.

## Making it

Start the chapter folder with the kit:

```
python3 SKILL/scripts/new_book.py lab <book>              # a new book whose first chapter is a lab (the sample)
cp SKILL/assets/templates/lab/lib/lab.* site/<book>/lib/   # a lab in a book that exists: the kit once, then
cp SKILL/assets/templates/lab/chapter.html site/<book>/chNN/index.html   # the sample as the chapter, CHAPTER.number set
```

Then replace the sample section by section. Keep from it: the `<head>` (fonts, `lab.css`, `book.css`, `lab.js` and the
`CHAPTER` line, in that order), the top bar with its `data-lab-home` link, and the calls to `LAB.goals`, `LAB.quiz`,
`LAB.words` and `LAB.loop`. Draw the apparatus in inline SVG, in code, as the sample does: one drawing function per
thing, its state passed in (`am(t, stained)`), redrawn when the state changes. A picture of the real apparatus from the
sheet is a reference for its shape, never pasted in.

`lib/lab.js` (the same in every book, never edited in one) gives:

| Call | What it does |
|---|---|
| `LAB.goals(el, [{ id, text }])` | the Try this list; returns `reach(id)`: call it when the reader has done the thing |
| `LAB.quiz(el, questions, { done })` | the questions: `{ id, q, options, answer, hint, why?, pic? }`; all right marks the chapter done |
| `LAB.words(el, pairs, { lang })` | the word list, the second word in `lang` (right to left for Arabic) |
| `LAB.toggle(el, [[key, label]], on, onPick)` | a row of buttons with one pressed; returns `press(key)` |
| `LAB.loop(fn, ...els)` | `fn(dt, t)` each frame while one of `els` is on screen; nothing with reduced motion |
| `LAB.say(el, text)` | a sentence into a live region |
| `SCORE`, `progress(f)`, `BOOK_PROGRESS_KEY` | the engine's names: a host (the contents page, a learning portal, SCORM) reads them as for any chapter |

The chapter is finished (added to the book's progress, `p.done`) when every question is answered right; then a **Next
chapter** button appears if `CHAPTER.next` names the next chapter's folder (`next: '../ch04/'`), as in a lesson chapter.
Set it on every chapter but the last, and add it to the chapter before when a new one is made. Goals count in
`SCORE` as `g-<id>`, questions as `p-<id>` (first try). The `<script src="../lib/lab.js"></script>` tag must be written
exactly so: a host adds its own script right after it, as it does after `engine.js` in other chapters.

A lab chapter is not on the engine: no beats, no `narration.<lang>.json`, no `tts.py`, no `?beat=`, and `check.py`,
`lint.py`, `shot.py` and `export.py` do not apply. Its contents-page entry is like any chapter's.

## Checking it

`lab.py` opens each lab chapter in Chromium and Firefox, at a laptop and a phone size: it reports page errors and
console errors, presses every button and moves every slider in the lab sections, answers every question (a wrong try
first, then each option until the right one), and checks that the chapter was saved as done. It saves a screenshot of
each size to look at.

```
python3 SKILL/scripts/serve.py 8765 site
uv run --with playwright python SKILL/scripts/lab.py http://localhost:8765/<book>/ ch03 --out books/<book>/review/lab
```

Then look at the screenshots and play it yourself in the browser: every goal reachable, every wrong set-up explained,
nothing cut off on the phone. Then the user tries it, and their child.
