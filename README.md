# portfolio-site

Brian's portfolio: a house you walk through. Each room is a rendered still with a real,
live web panel mapped onto the screen on its wall. The light in the room follows the
visitor's own clock (day, dusk, night).

Plain HTML, CSS and JavaScript. No build step and no framework. Hosted on GitHub Pages.

## What's here

| Path | What it is |
| --- | --- |
| `index.html` | The page: the living room. |
| `assets/content.js` | **All the words.** Your name, the three walls, and each project. Edit this to change what the screen shows. |
| `assets/room.js` | Fits the room to the window, maps the panel onto the screen, runs the lighting and the project switching. |
| `assets/site.css` | All styling, including the panels on the screen. |
| `assets/rooms.js` | Written by the build script: where the screen sits in each room render. |
| `assets/rooms/living/` | The living room in day, dusk and night, as AVIF and WebP at two sizes. |
| `tools/build_assets.py` | Downloads the renders, finds the screen, lines the lighting states up and writes the web images. |
| `tools/sources.json` | Which OpenArt render is used for each room and light. |
| `tools/room-bible.md` | The prompts used to make each render, so new shots match. |

## Changing the content

Open `assets/content.js`. Each project has a name, a headline, one line, a few stats, a
color and an optional link. Lines marked `TODO` are placeholders.

## Running it on your computer

```
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Changing a render

1. Make the new render in OpenArt (prompts are in `tools/room-bible.md`).
2. Put its image address in `tools/sources.json`.
3. Run `python3 tools/build_assets.py` (needs Pillow 11.3 or newer, and numpy).

The script measures the screen for you, so the panel lands on it without hand-tuning.

## Light

| Local time | Light |
| --- | --- |
| 8:00 AM to 5:30 PM | Day |
| 5:45 AM to 8:00 AM and 5:30 PM to 8:30 PM | Dusk |
| 8:30 PM to 5:45 AM | Night |

Visitors can also pick a light by hand with the control at the top right.

## Roadmap

- [x] M1: living room with a live screen, three walls of projects, day, dusk and night, desktop and phone
- [ ] M2: camera drift video with the panel riding the move, and a second angle
- [ ] M3: asset pipeline for videos and portrait renders for phones
- [ ] M4: kitchen (about me), creative room and the gallery hallway
- [ ] M5: polish, sound, performance check on a phone

The font is [Jost](https://fonts.google.com/specimen/Jost), under the SIL Open Font License.
