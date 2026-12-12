# Bloom English

An offline English course for children (ages 6–11), with Turkish as the helper language and a parent area in Arabic and Turkish.
It follows the syllabus (word lists, grammar and phonics targets) of the *Family and Friends* class books, levels 1–3.

**This is an independent learning aid. It is not affiliated with or endorsed by Oxford University Press.**
It contains no pages, pictures, recordings or texts from the books. All dialogues, readings, exercises and audio are original:
- the voices are generated with the open Kokoro model (Apache-2.0);
- the pictures come from Fluent Emoji (MIT);
- the icons come from Lucide (ISC);
- the fonts are Andika and IBM Plex Sans Arabic (OFL).

## Install (Android / iPhone / computer)

1. Open the app link in Chrome (Android) or Safari (iPhone).
2. Android: tap the menu ⋮, then **Install app** or **Add to Home screen**.
   iPhone: tap the Share button, then **Add to Home Screen**.
3. Open it once while online. After that it works without internet.
   Parents can download all the audio for a level from the parent area ("Offline").

Progress is saved only on the device. Use **Parents → Backup** to move it to another device.

## Project layout

- `www/`: the app itself (static files, deployed to GitHub Pages)
- `content/raw/`: unit content (JSON), one file per unit, separate from the code
- `docs/CONTENT_SCHEMA.md`: how to add or edit units and levels
- `tools/`: build scripts
  - `build_content.mjs`: checks content, maps pictures, writes the audio index
  - `tts.py`: renders the voices
  - `build_sw.mjs`: writes the offline cache list
  - `build_assets.mjs`: copies the icons and fonts

Rebuild after you change the content:

```
cd tools && npm install
node build_content.mjs
python tts.py <kokoro_model_dir> 0 1
node build_sw.mjs
```
