# portfolio-site

Brian's portfolio: a house you walk through. You land outside the house, step through the
front door to a gallery wall with one frame per project, and each frame takes you to the
room that project lives in. Every scene is a rendered still with real, live web content laid
over it, and the light follows the visitor's own clock (day, dusk, night).

Plain HTML, CSS and JavaScript. No build step and no framework. Hosted on GitHub Pages.

## What's here

| Path | What it is |
| --- | --- |
| `index.html` | The page: the outside of the house and the gallery wall. The rooms are added from `content.js`. |
| `assets/content.js` | **All the words.** Your name, the landing text, the rooms, each project, and which frame it hangs in. |
| `assets/room.js` | Fits each scene to the window, walks between them, maps each room's panel onto its screen, runs the lighting. |
| `assets/site.css` | All styling, including the prints on the gallery wall and the panels on the screen. |
| `assets/rooms.js` | Written by the build script: where the door, the frames and the screen sit in each render. |
| `assets/rooms/outside/`, `gallery/`, `kitchen/`, `living/`, `creative/` | Each scene in day, dusk and night, as AVIF and WebP at two or three sizes. |
| `tools/build_assets.py` | Downloads the renders, finds the screen or the frames, lines the lighting states up, tints the outside windows and writes the web images. |
| `tools/sources.json` | Which OpenArt render is used for each room and light. |
| `tools/room-bible.md` | The prompts used to make each render, so new shots match. |

## Changing the content

Open `assets/content.js`. Projects are grouped by room: the kitchen holds the client sites,
the living room holds Meet Brian and VisionLive, and the creative room holds the music,
Noisefloor, the family hub and the game. Each project has a name, a headline, one line, a few
stats, a color and an optional link, plus the frame it hangs in on the gallery wall. To move
a project to another room, cut it from one room's list and paste it into another's. Lines
marked `TODO` are placeholders.

## Getting around

| Address | Where it opens |
| --- | --- |
| `/` or `#outside` | Outside the house |
| `#gallery` | The gallery wall |
| `#kitchen`, `#living`, `#creative` | That room |
| `#clients`, `#visionlive`, `#music`, ... | The room that project lives in, with it on the screen |

Send a business owner the `#clients` address and they land straight in the kitchen, on the
client sites. Inside a room, the arrows go to the next project and walk on to the next room
when a room runs out.

## Running it on your computer

```
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Changing a render

1. Make the new render in OpenArt (prompts are in `tools/room-bible.md`).
2. Put its image address in `tools/sources.json`.
3. Run `python3 tools/build_assets.py` (needs Pillow 11.3 or newer, and numpy).

The script measures the living room screen and the gallery frames for you, so the panel and
the prints land on them without hand-tuning. A few spots are measured by hand in
`tools/sources.json`: the front door (`door`), the kitchen and creative room screens
(`screen_box`), the pendant light that hangs in front of the kitchen screen (`screen_cut`),
the part of the kitchen the room opens on (`view`), and the window panes on the outside of
the house (`glass`). The outside windows are tinted by the script, so the rooms behind the
glass read as a soft glow and never as a room that doesn't match the one you walk into.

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
- [x] M4: kitchen (sites for local businesses) and creative room (songs, Noisefloor, family hub)
- [ ] M5: polish, sound, performance check on a phone

The font is [Jost](https://fonts.google.com/specimen/Jost), under the SIL Open Font License.
