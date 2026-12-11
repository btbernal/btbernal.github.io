# portfolio-site

Brian's portfolio: a house you walk through. You land in front of a little clay model of the
house with its front wall off, so every room shows at a glance, and a small clay figure walks
up the path and waves you in. Through the front door is a gallery wall with one frame per
project, and each frame takes you to the room that project lives in. The gallery and the
rooms are clay film sets like the model outside. Every scene is a rendered still with real,
live web content laid over it, and the light follows the visitor's
own clock (day, dusk, night).

Plain HTML, CSS and JavaScript. No build step and no framework. Hosted on GitHub Pages.

## What's here

| Path | What it is |
| --- | --- |
| `index.html` | The page: the outside of the house and the gallery wall. The rooms are added from `content.js`. |
| `assets/content.js` | **All the words.** Your name, the landing text, the rooms, each project, and which frame it hangs in. |
| `assets/room.js` | Fits each scene to the window, walks between them, maps each room's panel onto its screen, runs the lighting and the camera's slow sway. |
| `assets/site.css` | All styling, including the prints on the gallery wall and the panels on the screen. |
| `assets/rooms.js` | Written by the build script: where the door, the frames and the screen sit in each render. |
| `assets/rooms/outside/`, `gallery/`, `kitchen/`, `living/`, `creative/` | Each scene in day, dusk and night, as AVIF and WebP at two or three sizes. `outside/` also holds the figure at the door (`figure-*.webp`) and the clip of him walking up (`walk-day.mp4`). The gallery and the rooms each hold a depth map (`depth.webp`) for the camera's sway. |
| `assets/rooms/welcome/` | The greeting at the door: Brian holding it open, shown for a moment on the way in from outside. Its words are `outside.welcome` in `content.js`. Delete that line to walk straight in. |
| `assets/sites/` | Pictures and highlight reels of live websites that show on a room's screen (VisionLive today, client sites later). |
| `assets/films/` | Product films that play on a room's screen (Noisefloor today, VisionLive waiting for a yes), each with its last frame, and its wordmark when the film doesn't carry its own. |
| `assets/brian.webp`, `assets/about/` | The portrait on the about screen (cut off its backdrop by `tools/portrait.py`, so it stands in the screen's own colours), and the wide pictures on its three cards (696 by 276). The cards, their words and where each one leads are in `content.js`. |
| `assets/logos/` | Project logos that hang on the gallery wall in place of a title. |
| `assets/prints/` | Pictures that hang on the gallery wall behind a title (a project's `picture`). The Kids Studio rocket is drawn by `node tools/kidsstudio_print.js assets/prints/kidsstudio.svg`. The Family hub month (`familyhub.svg`) is drawn by hand. |
| `assets/films.js` | The same two films drawn in code (no video file), so a size, a speed or a route is a number to change. Not on the page yet: the generated clips play until the code cuts are approved. |
| `tools/films/films.html`, `tools/render_film.js` | Product films drawn in code, with a scrub bar to review them (`films.html`), and the script that renders one to an MP4 for a screen: `node tools/render_film.js nfC 12.9 assets/films/noisefloor`. The Noisefloor film on the site comes from here. |
| `tools/portrait.py` | Cuts a head-and-shoulders photo off a plain backdrop: `python3 tools/portrait.py photo.png` writes `assets/brian.webp`. |
| `tools/frames.js`, `tools/frames/` | Draws the first and last frame each product film was generated between: `node tools/frames.js`. |
| `tools/sound.py` | Composes the sound for a film or reel in code (a soft pad, plus ticks, chimes and a click on its moments) and lays it into the MP4: `python3 tools/sound.py noisefloor assets/films/noisefloor.mp4`. The VisionLive reel gets its sound automatically when `shoot_site.js` records it. |
| (sound, Dec 9) | The Noisefloor film and the VisionLive reel now carry music scored by ElevenLabs video-to-music (`eleven_video_to_music_v1`, flow "Portfolio film scores"), mixed to about -19 LUFS and muxed with ffmpeg. Re-rendering the film or re-shooting the reel puts the code sound back, so re-score after either: `ffmpeg -i film.mp4 -i score.mp3 -map 0:v -map 1:a -c:v copy -af loudnorm=I=-19:TP=-2 -c:a aac -shortest out.mp4`. |
| (Kids Studio, Dec 9) | The Kids Studio film (`ksA`) is scored the same way from `tools/films/kidsstudio/silent.mp4`; the score is cut to 10 s with a fade out. Re-render with `node tools/render_film.js ksA 9.9667 assets/films/kidsstudio`, then re-score. |
| (Family hub, Dec 11) | The Family hub film (`fhA`) shows the app's first look (warm paper, a serif voice, a sage green chalkboard) with made-up calendar and list entries. Re-render with `node tools/render_film.js fhA 10.5 assets/films/familyhub`, then lay its sound back in with `python3 tools/sound.py familyhub assets/films/familyhub.mp4`. |
| `tools/shoot_site.js`, `tools/sites.json` | Takes those pictures and records the reels: `node tools/shoot_site.js visionlive`. |
| `tools/build_assets.py` | Downloads the renders, finds the screen or the frames, lines the lighting states up, makes room around the model outside, cuts out the figure and his walk-up clip, prepares the depth maps, and writes the web images. |
| `tools/sources.json` | Which OpenArt render is used for each room and light. |
| `tools/room-bible.md` | The prompts used to make each render, so new shots match. |

## Changing the content

Open `assets/content.js`. Projects are grouped by room: the kitchen holds the client sites,
the living room holds Meet Brian and VisionLive, and the creative room holds the music,
Noisefloor, the family hub and the game. Each project has a name, a headline, one line, a few
stats, a color and an optional link, plus the frame it hangs in on the gallery wall. To move
a project to another room, cut it from one room's list and paste it into another's. Lines
marked `TODO` are placeholders.

### Showing a live site on a screen

A project that is live on the web can show the site itself on its room's screen, in a slim
browser window, instead of a headline. VisionLive does this, and plays a short highlight reel:
a scroll through the home page that stops at the parts worth seeing, then dissolves back to
the top and starts over.

1. List the site in `tools/sites.json`: its address, and for a reel the stops (`y` is how far
   down the page, `hold` how long to stay, `move` how long the scroll there takes).
2. Run `node tools/shoot_site.js visionlive` (it needs Playwright, Pillow and ffmpeg). It
   writes the pictures and the reel into `assets/sites/`.
3. Add `site: { address: "visionlive.app", shot: "assets/sites/visionlive", reel: true }` to
   the project in `content.js`.

The kitchen screen plays a tour of this site itself until the first client site is live. Its
entry in `tools/sites.json` is `portfolio`, with `"local": true` (the pages are read from this
folder, so the tour shows the site as it stands here) and a `clock` (the time the page should
think it is, since it lights itself by the hour). After a change worth showing, run
`node tools/shoot_site.js portfolio` again. When a client site is ready, list it in
`tools/sites.json` and point the kitchen project's `site` line at it.

Run the script again whenever the site changes. These are a picture and a clip, not the live
page, because sites such as visionlive.app refuse to be embedded in another page. The reel is
under 1 MB and is only fetched when that screen is on show. With reduced motion, data saver,
or a browser that won't play it, the screen shows the picture. If the picture can't be fetched
either, it shows the project's headline and words as usual.

### Playing a product film on a screen

A project can play a short product film on its screen instead: Noisefloor does. The film itself
has no words. Its lines are laid over it by the page, so they stay sharp and can be changed in
`content.js`, and it closes on the logo's mark with the wordmark landing under it, holds, dips to
black and starts over. It plays silent, and the card gets a Sound button for visitors who want
to hear it.

1. Draw the film's first and last frame (`tools/frames.js` draws the two we have). The last
   frame is the logo's mark on its own ground.
2. Generate a clip between the two frames. Ours were made in ElevenLabs with Seedance 2.5,
   8 seconds, 16:9, 720p, sound on, with a prompt that describes the move from one to the other.
3. Put three files in `assets/films/`: `name.mp4` (the clip, re-encoded small), `name.webp`
   (its last frame) and `name-word.webp` (the wordmark alone on a clear background, the same
   shape as the film, placed where it belongs under the mark).
4. Add `film: { src: "assets/films/name", lines: [[0.7, "First line."], [4.7, "Second line."]], last: "The line under the wordmark." }`
   to the project in `content.js`. The number is how many seconds in each line appears.

With reduced motion, data saver, or a browser that won't play it, the screen shows the closing
card: the mark, the wordmark and the last line. A project that has both `site` and `film` shows
the site. VisionLive's film is in place that way, so deleting its `site` line switches the
living room screen over to the film.

### The gallery wall and the cards

A project with a `logo` hangs its logo on the gallery wall in place of its title, on the print
color you give it (use the ground the logo was made for). On computers every project's card is
short: its name, and its button if it has a link. Phones keep the words, because the screen
there is small.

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
3. Run `python3 tools/build_assets.py` (needs Pillow 11.3 or newer and numpy, plus ffmpeg for
   the walk-up clip). Add room names to rebuild only those: `python3 tools/build_assets.py outside`.

The script measures the gallery frames for you, so the prints land on them without
hand-tuning. A few spots are measured by hand in `tools/sources.json`: the front door
(`door`), each room's screen (`screen_box`), the pendant light that hangs in front of the kitchen screen (`screen_cut`),
the part of the kitchen the room opens on (`view`), and the patch of the outside still the
figure walks through (`figure.box`).

The outside render fills its frame, so the script shrinks it and carries its plain backdrop on
above and to the sides (`extend`), which leaves room for the headline and keeps the whole
house in view on wide and short windows. The figure is never baked into the big still: the
script cuts the patch around him out of a second render, and the same patch out of the
walk-up clip, and the page lays that small picture or video over the empty set. Visitors who
ask for reduced motion, and lights that have no clip yet, get him standing at the door.

## The camera's slow sway

Inside the house the camera drifts slowly from side to side, so near things (sofas, plants,
the kitchen island) slide past far ones. It is not a video. Each scene has a small depth map
(`depth.webp`, near things bright, made with OpenArt's Create Depth Map tool from the day
render and listed as `depth` in `tools/sources.json`), and the page redraws the still on a
canvas with it. The wall the screen or the prints hang on is the still point, so they stay
glued to it. The same map serves day, dusk and night.

The build script softens the map and fills in window panes, which would otherwise smear
between the bars. `hold` in `tools/sources.json` widens the patch that never moves (the
kitchen's pendant hangs in front of its screen). On a phone held upright the screen stays put
and the room moves behind it. The sway pauses while you step closer to read, and visitors who
ask for reduced motion, or whose browser has no WebGL, get the plain still. How far and how
fast it moves is `SWAY` near the top of `assets/room.js`.

## Light

| Local time | Light |
| --- | --- |
| 8:00 AM to 5:30 PM | Day |
| 5:45 AM to 8:00 AM and 5:30 PM to 8:30 PM | Dusk |
| 8:30 PM to 5:45 AM | Night |

Visitors can also pick a light by hand with the control at the top right.

## Roadmap

- [x] M1: living room with a live screen, three walls of projects, day, dusk and night, desktop and phone
- [x] Entry: the outside of the house as the landing (a clay cutaway model with a figure who walks up), and the gallery wall just inside
- [x] M2: the camera's slow sway through the gallery and the rooms (drawn live from a depth map; AI video clips were tried first and dropped: the model moved furniture around, and each clip was several megabytes)
- [ ] A second camera angle per room
- [ ] M3: asset pipeline for videos and portrait renders for phones
- [x] M4: kitchen (sites for local businesses) and creative room (songs, Noisefloor, family hub)
- [ ] M5: polish, sound, performance check on a phone

The font is [Jost](https://fonts.google.com/specimen/Jost), under the SIL Open Font License.
