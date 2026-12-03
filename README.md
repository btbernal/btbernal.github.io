# portfolio-site

Brian's portfolio: a house you walk through. You land outside the house, step through the
front door to a gallery wall with one frame per project, and each frame takes you to the
room that project lives in. Every scene is a rendered still with real, live web content laid
over it, and the light follows the visitor's own clock (day, dusk, night).

Plain HTML, CSS and JavaScript. No build step and no framework. Hosted on GitHub Pages.

## What's here

| Path | What it is |
| --- | --- |
| `index.html` | The page: the outside of the house, the gallery wall and the living room. |
| `assets/content.js` | **All the words.** Your name, the landing text, the three walls, each project, and which frame it hangs in. |
| `assets/room.js` | Fits each scene to the window, walks between them, maps the panel onto the wall screen, runs the lighting. |
| `assets/site.css` | All styling, including the prints on the gallery wall and the panels on the screen. |
| `assets/rooms.js` | Written by the build script: where the door, the frames and the screen sit in each render. |
| `assets/rooms/outside/`, `gallery/`, `living/` | Each scene in day, dusk and night, as AVIF and WebP at two sizes. |
| `tools/build_assets.py` | Downloads the renders, finds the screen or the frames, lines the lighting states up and writes the web images. |
| `tools/sources.json` | Which OpenArt render is used for each room and light. |
| `tools/room-bible.md` | The prompts used to make each render, so new shots match. |

## Changing the content

Open `assets/content.js`. Each project has a name, a headline, one line, a few stats, a
color and an optional link, plus the frame it hangs in on the gallery wall. Lines marked
`TODO` are placeholders.

## Getting around

| Address | Where it opens |
| --- | --- |
| `/` or `#outside` | Outside the house |
| `#gallery` | The gallery wall |
| `#living` | The living room |
| `#clients`, `#visionlive`, `#music`, ... | The living room, with that project on the screen |

Send a business owner the `#clients` address and they land straight on the client sites.

## Running it on your computer

```
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Changing a render

1. Make the new render in OpenArt (prompts are in `tools/room-bible.md`).
2. Put its image address in `tools/sources.json`.
3. Run `python3 tools/build_assets.py` (needs Pillow 11.3 or newer, and numpy).

The script measures the screen and the gallery frames for you, so the panel and the prints
land on them without hand-tuning. The front door is the one spot measured by hand (`door`
in `tools/sources.json`).

## Light

| Local time | Light |
| --- | --- |
| 8:00 AM to 5:30 PM | Day |
| 5:45 AM to 8:00 AM and 5:30 PM to 8:30 PM | Dusk |
| 8:30 PM to 5:45 AM | Night |

Visitors can also pick a light by hand with the control at the top right.

## Roadmap

- [x] M1: living room with a live screen, three walls of projects, day, dusk and night, desktop and phone
- [x] Entry: the outside of the house as the landing, and the gallery wall just inside
- [ ] M2: camera drift video with the panel riding the move, and a second angle
- [ ] M3: asset pipeline for videos and portrait renders for phones
- [ ] M4: kitchen (sites for local businesses) and creative room (songs, Noisefloor, family hub)
- [ ] M5: polish, sound, performance check on a phone

The font is [Jost](https://fonts.google.com/specimen/Jost), under the SIL Open Font License.
