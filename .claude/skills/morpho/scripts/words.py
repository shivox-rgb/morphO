#!/usr/bin/env python3
"""Every spoken word's time, for puppets that move their lips to the words (a cast whose figures have say()).

    python3 words.py content/<book>/chNN/narration.en.json site/<book>/chNN/audio/en

Reads the .timings.json cache tts.py (or eleven.py) wrote beside the narration file and writes AUDIO_DIR/words.js
(window.WORDS = {beat: [[start, length, word], ...]}), times in seconds from the start of that beat's clip. Load it
after timings.js. In a beat: fig.say(0, WORDS.hello). In a scene of several clips joined by join.py, add the clip's
place: fig.say(TIMINGS.scene1.parts.s02, WORDS.s02) (plus the beat's `pre`, if it has one). A clip that join.py cut a
silence into is not shifted here: give such a pause a clip of its own (hush1:1) instead.
Edge's word times run about 0.12 s ahead of the sound, so they are moved that much later, as mouths.py does; a word
lasts until the next one, the clip's next silence, or where its sound stops. Run it again after every voice run.
Needs ffmpeg when the clips are there.
"""
import json, pathlib, sys
if len(sys.argv) < 3 or sys.argv[1] in ('-h', '--help'):
    print(__doc__); sys.exit(0 if sys.argv[1:2] in (['-h'], ['--help']) else 2)
from silence import silences
LAG, LONGEST = .12, .9
src, out = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
cache = json.loads(src.with_suffix('.timings.json').read_text(encoding='utf-8')); res = {}
for beat, e in cache.items():
    lag, f = e.get('lag', LAG), out / f'{beat}.mp3'
    gaps = [a for a, _ in silences(f)] if f.exists() else []; ws = [(t + lag, w) for t, w in e['words']]; res[beat] = []
    for j, (t, w) in enumerate(ws):
        end = min([ws[j + 1][0] if j + 1 < len(ws) else e['dur'], t + LONGEST] + [a for a in gaps if a > t + .08])
        res[beat].append([round(t, 3), round(max(.08, end - t), 3), w])
(out / 'words.js').write_text('window.WORDS = ' + json.dumps(res, ensure_ascii=False, separators=(',', ':')) + ';\n', encoding='utf-8')
print(f'{len(res)} clips, {sum(map(len, res.values()))} words -> {out / "words.js"}')
