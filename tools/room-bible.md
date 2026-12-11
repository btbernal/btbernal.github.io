# Room bible

The prompts behind each render, so new shots and new rooms match. All renders are made in
OpenArt. Day shots come from GPT Image 2.6 Sunburst (16:9, 2K, quality high). Dusk and
night are Nano Banana Pro edits of the day shot (image to image, 16:9, 2K), which keeps the
camera, furniture and screen in the same place.

**The inside is clay now, like the outside.** Each room below was first made as a photoreal
render (those prompts are kept, since they set the layout), then redrawn as a handmade clay
film set. See "Clay rooms" right below for how. The photoreal renders are no longer on the site.

Rule for every shot: the wall screen is a plain matte black rectangle, facing the camera,
turned off, with nothing reflected on it. The site finds it by its darkness.

Shared house palette: white walls, black window and frame lines, pale natural oak floors,
greige and cream upholstery, green plants, bronze and brass details, one cognac or rust accent.

## Clay rooms (the look of every inside scene)

The clay day shot of a room is a redraw of its photoreal day shot, so the camera, furniture,
screen and frames stay where the site expects them. Dusk and night are then Nano Banana Pro
edits of the clay day shot (image to image, 16:9, 2K, the kitchen at 4K), and the depth map is
made again from the clay day shot.

**Day** (Nano Banana Pro, image to image, the photoreal day shot as the reference)

> Redraw the exact room from the reference image as a handcrafted stop-motion miniature film set, like a premium claymation film. Keep the identical camera position, lens and framing, and the identical layout: every wall, window, piece of furniture, plant and object stays in exactly the same place and at the same size. Only the material and craft change: everything now looks hand-made at small scale from sculpted clay and painted wood, with soft slightly rounded edges, subtle fingerprints and gentle tool marks, matte surfaces, chunky simplified shapes, rich but tasteful color. The large wall screen stays exactly where it is, a perfectly flat, perfectly rectangular plain matte black panel with crisp straight edges, turned off, nothing reflected on it. No text, no logos, no watermark, no people.

What each room needed on top of that:

- **Living room:** the trees in the windows came back cartoonish under a bright blue sky. One more edit changed only the view: "small finely sculpted miniature live oak trees with slim brown clay trunks and muted olive-green clay foliage" in front of "a soft, pale, slightly hazy sky-blue paper backdrop".
- **Gallery:** the first pass was barely clay. The second used two references, the photoreal gallery for the layout and the clay living room for the style only, named the clay on each thing (sofa, frames, lamp, tree, railing), and said "each frame interior stays a perfectly flat, perfectly rectangular, plain light-gray blank print".
- **Kitchen:** the same prompt at 4K, with the kitchen's own things named.
- **Creative room:** Nano Banana Pro kept handing back the photoreal room, three times. GPT Image 2.6 Sunburst (image to image, 2K, quality high) did it in one go: "Rebuild this exact room as a handmade plasticine claymation miniature set", with "chunky toy-like clay guitars". It comes out a chunkier clay than the other rooms and it moves things a little, so the screen was measured again by hand.
- Using the outside clay model as the style reference did not work. The room came back almost photoreal.

**Dusk and night** (Nano Banana Pro edits of the clay day shot)

Start with "The exact same handmade clay miniature film set as the reference image: identical
camera, framing, layout and objects, every edge in the same place. Only the lighting changes:"
then the room's own dusk or night wording from below, with the sky written as a paper backdrop
("the paper backdrop is now lit a soft warm peach fading up to pale lavender", "a deep dark
navy blue"), and end with the screen rule plus "Handmade claymation film set, identical design.
No text, no logos, no people."

Two things the clay changed for the build: the living room's screen picks up light at one
corner, so the script can no longer find it by its darkness and it is measured by hand
(`screen_box`), and the living room and creative room walls are given by hand (`wall`), since
the strip the script samples lands on a window or the amber cove.

## Living room (double-height)

**Day**

> Photorealistic architectural interior render of an airy double-height modern living room, straight-on eye-level view, 35mm lens, symmetrical, simple layout. Back wall: bright white with tall black-framed clerestory windows above showing trees, and below them a very large frameless flat screen mounted centered, perfectly rectangular, facing the camera, turned off, plain matte charcoal surface with no reflections. A low light oak media bench under it with a single plant. Two light greige sofas facing each other on either side, a pale oak coffee table between them on a soft ivory rug, potted palms and a fiddle-leaf fig, black wall sconces, one large framed abstract black and cream artwork on a side wall. Wide light oak plank floor with sunlight streaks. Palette: white, soft greige, black metal accents, natural light oak, green plants. Clean, calm, premium, editorial interior photography, Corona render quality. No text, no logos, no people.

## Light states (shared wording, edit of the day shot)

Start every edit with: "The exact same room as the reference image: identical camera
position, lens and framing, identical furniture, plants, artwork, rug, objects and layout,
every edge in the same place, and the same material colors. Only the lighting changes:"
and end with the screen rule above plus "Photorealistic architectural render, identical
design. No text, no logos, no people."

**Dusk**

> it is early dusk, a few minutes after sunset. Through the windows the sky is a soft warm peach fading to pale lavender, and the trees are a little darker. Inside, the fading daylight is soft, even and gently warm with no direct sun and no sunlight streaks on the floor, and the wall lights are on, each casting a small warm 2700K glow. The wall around the screen is smooth and evenly lit, with no circular shadows, no spotlight shapes and no vignette. The room keeps its warm, calm, premium feel, slightly dimmer than daytime.

**Night**

> it is night, around 9pm. Through the windows the sky is deep dark blue and the trees are dark silhouettes, faintly lit from below by a few warm garden lights. Inside, the wall lights are on and cast warm 2700K light up and down the wall, a warm soft glow fills the seating area, gentle pools of warm light on the walls, sofas, rug and floor, soft shadows, no sunlight streaks on the floor. The room feels cozy, calm and premium.

## Outside of the house (the landing)

A photoreal house read as "selling houses", so the landing is a handmade clay model of the
house with its front wall off, on a plain paper backdrop: sky blue by day, sunset at dusk,
navy at night. All of it is Nano Banana Pro (image to image, 16:9, 2K). The day shot is the
base. It started from a cutaway render of the house and was redrawn as a clay film set, then
pulled back once ("Zoom out. Show the exact same miniature cutaway house model ... with the
camera pulled much further back").

**Day** (the redraw)

> Redraw the architectural cutaway house model from the reference image as a handcrafted stop-motion miniature film set, keeping the same house and the same rooms in the same places: on the left the tall double-height living room with the gallery wall of black and walnut picture frames, cream sectional sofa, chunky wood coffee table and small olive tree; in the centre the entry with black steel and glass double front doors set in a white limestone wall; on the lower right the kitchen with light oak cabinets, a dark bronze range hood, a marble island with five cream stools, two bronze dome pendants and a matte black wall screen; on the upper right the dark charcoal music lounge with an amber ceiling cove light, a matte black wall screen, three electric guitars on the wall and an olive green velvet sofa; white limestone block end walls and a charcoal standing-seam metal roof. Style: everything looks hand-made at small scale, like a premium claymation film set, sculpted clay and painted wood with soft slightly rounded edges, subtle fingerprints and tool marks, matte surfaces, rich but tasteful color. In front of the central entry a small pale limestone front porch with two wide low steps, and a short straight path of pale limestone pavers running toward the camera across a strip of green clay lawn, with two agaves, ornamental grass, a boxwood and a small sculpted live oak at each end of the base. The porch, steps and path are completely empty. The front doors are closed, with warm light behind the glass. Backdrop: a seamless soft sky-blue paper sweep, with a matching pale blue-gray floor; soft bright daylight from the upper left. No text, no logos, no watermark.

Start the dusk and night edits with: "The exact same image as the reference: identical camera
position and framing, identical miniature cutaway house model, rooms, furniture, picture
frames, plants, trees, lawn and paver path, every edge in the same place, and the same
material colors. The porch, steps and path stay completely empty: no people, no figures. Only
the lighting changes:"

**Dusk**

> it is early dusk, a few minutes after sunset. The seamless paper backdrop is now a soft sunset gradient, warm peach and apricot low near the horizon fading up through soft rose to a dusty lavender blue at the top, plain and uncluttered, and the floor picks up a soft warm tint. The daylight is low, soft and gently warm, with no hard shadows. The lights inside the house are on with a warm 2700K glow, and a small warm porch light is on. The model is slightly dimmer than in daytime but all its colors still read clearly.

**Night**

> it is night, around 9pm. The seamless paper backdrop is now a deep midnight navy blue, a little lighter and softer blue low near the horizon, plain and uncluttered, and the floor and lawn fall into soft cool shadow. Every room of the house is lit warmly from inside at 2700K, and the glass front doors glow warm. A small warm porch light shines on the porch and the steps, and warm light spills from the rooms onto the front of the lawn and the path.

### The figure at the door

A second render for each light, the same shot with one thing added. The day one is an edit of
the empty day shot; dusk and night are light edits of the day one, so he stays the same.

> Add exactly one thing: a small handmade clay stop-motion puppet of a friendly man standing on the limestone front porch, just to the right of the closed glass front doors and not covering them ... He faces the camera with his body turned a little toward the doors, his right arm raised high in a friendly wave and his left hand held out toward the front doors, inviting people in.

He was then resculpted to look like Brian, as an edit of that day figure shot (same place,
same pose, same clothes), and the dusk and night light edits were made again from the result:

> The exact same image as the reference ... The small handmade clay stop-motion puppet man stays in exactly the same place on the limestone front porch, the same size, in exactly the same pose ... He keeps the same clothes: a charcoal crewneck sweater, dark jeans and white sneakers. Change exactly one thing: resculpt the puppet's head and build so he looks like a specific man in his late thirties. He has short, thick, dark brown-black curly hair, tousled and a little messy on top with short sides; a full dark mustache joined to a short, neatly trimmed dark beard along his jaw and chin; thick dark eyebrows; warm light-tan skin; and a wide, warm, friendly smile. He has an athletic build with broad shoulders and strong arms under the sweater. Keep the simple charming claymation proportions with a slightly large head and small dot eyes ... Nothing else changes.

### The walk-up clip

Veo 3.1 (image to video, fast, 6 seconds, 1080p, no audio), with the empty day shot as the
start frame and the figure shot as the end frame (and the same again with the two dusk shots). He lowers his arms in the last half second,
so the clip is cut at 5.45 seconds (`end` in `tools/sources.json`).

> Stop-motion claymation, locked-off static camera on a tripod, no camera movement, no zoom, no cuts. The miniature cutaway house set stays perfectly still and unchanged the whole time. A small clay puppet man with short curly dark hair and a dark mustache and short beard, in a charcoal sweater, dark jeans and white sneakers, walks in from the bottom edge of the frame, strolling up the pale stone paver path toward the front doors with a cheerful bouncy stop-motion walk, seen from behind. When he reaches the porch steps just right of the glass front doors he stops, turns around to face the camera, smiles, raises his right arm in a big friendly wave and holds his left hand out toward the doors to invite the viewer in. He ends exactly in the pose of the final frame and holds still.

## The greeting at the door (`welcome`)

Shown for a moment between the outside and the gallery. Nano Banana Pro, image to image, 16:9,
2K, with two references: the outside day shot with the figure (for him) and the clay living room
(for the style). Dusk and night are edits of the day shot with the clay light wording, plus "the
same clay puppet man in exactly the same place and pose".

> A new camera shot inside the same handmade stop-motion claymation miniature world as the reference images ... we stand on the pale limestone front porch looking straight in through the open black steel and glass double front doors of the house. In the open doorway, in the lower centre of the frame and close to the camera, seen from the knees up, stands the same clay puppet man as in reference image 1 ... He faces the camera and welcomes us in: one hand holds the door open and his other arm sweeps back toward the room behind him. Behind him, a little soft with depth, the big bright double-height foyer of the house: white plaster clay walls, pale oak plank floor, a staircase rising along the right wall with a thin black railing, an upper landing across the back with a black railing and three doors, and a straight hallway on the ground floor leading away with one door ajar spilling warm light. A small olive tree in a clay pot beside the door, limestone clay door surround at the edges of the frame. Soft bright daylight. Exactly one figure. No text, no letters, no logos, no watermark.

Two more sketches from the same session were not built: the foyer as the hub (doors for rooms)
and a blueprint floor-plan model. They are in OpenArt next to this one.

## Gallery wall

The day shot is the base (GPT Image 2.6 Sunburst). Dusk and night are Nano Banana Pro edits
with the shared light wording above. Every frame holds a plain pale gray blank print, which
is what the site finds and covers with a project's print.

## Kitchen (client sites)

The day shot is the base (GPT Image 2.6 Sunburst, then redrawn at 4K by Nano Banana Pro with
"Reproduce the reference image exactly, at higher resolution with crisp fine detail ... Change
nothing."). The room opens on the right half of the render, so it needs the extra pixels.
Dusk and night are 4K Nano Banana Pro edits of the same reference.

> Photorealistic architectural interior render of a modern warm kitchen and small bakery space, straight-on view. A dark bronze range hood flanked by light rift-cut white oak cabinetry with black-framed glass display cabinets; to the right of the hood, built into the oak cabinetry, a large frameless flat screen, plain matte black, turned off. A marble waterfall island with a slate blue-gray base and five cream stools, two bronze dome pendants, sourdough and lemons on the island, a black-framed glass door on the left.

**Dusk**

> it is early dusk, a few minutes after sunset. Through the glass doors on the left the sky is a soft warm peach fading to pale lavender and the garden is a little darker. Inside, the fading daylight is soft, even and gently warm, with no direct sun and no sunlight patches on the floor. The two bronze pendant lights are on with a warm 2700K glow, and soft warm lights are on inside the glass cabinets and under the upper cabinets, so the marble backsplash is gently lit.

**Night**

> it is night, around 9pm. Through the glass doors on the left the garden is dark, deep blue, with a few small warm garden lights. Inside, the two bronze pendant lights are on and cast warm 2700K pools of light on the marble island, soft warm lights glow inside the glass cabinets and under the upper cabinets, the marble backsplash is gently lit, and the rest of the kitchen falls into soft warm shadow.

## Creative room (music lounge)

Every other room has its windows on the left, so this one has them on the right. The day shot
is a Nano Banana Pro edit of the first music lounge render (GPT Image 2.6 Sunburst: deep
charcoal wall, large frameless screen, shelving niches with warm LED strips and vinyl, three
electric guitars, low console with turntable, amber cove, olive velvet sectional from behind,
rust swivel chair). Dusk and night are edits of that day shot.

**Day** (the change that added the windows)

> One architectural change: the right side wall of the room, at the right edge of the image, is now a tall wall of floor-to-ceiling windows with thin black steel frames and slim mullions, seen at a steep angle receding toward the back wall, replacing the shelving niche that was on the right. Through the glass, live oak trees and a green lawn in soft late-morning daylight. It is daytime: soft natural daylight comes in from those windows on the right and gently lights the charcoal wall, the guitars, the rust chair and the floor. The amber cove and shelf lights stay on, low.

**Dusk**

> it is dusk, a few minutes after sunset. Through the windows on the right the sky behind the oak trees is warm peach and soft pink fading to lavender, and the lawn is in soft shadow. No sun patches on the floor. Inside, the amber ceiling cove and the shelf lights glow a little stronger, the candle is lit, and the room is slightly dimmer than daytime, warm and moody.

**Night**

> it is night, around 9pm. Through the windows on the right it is dark, a deep blue night with the oak trees as faint silhouettes and one or two small warm garden lights. Inside, the room is lit only by the amber ceiling cove, the warm shelf lights and the candle, so it is darker, cozy and moody, with the charcoal wall falling into soft shadow.

## Depth maps (for the camera's slow sway)

One per scene, from the day render: OpenArt, Create Depth Map tool, image in, grayscale depth
out (near is bright). No prompt. Put the result's address in `tools/sources.json` as `depth`
and rebuild that room. A render that changes shape (not just light) needs a new depth map.

What did not work: asking Veo 3.1 for a slow sideways camera move from the still. Twice it kept
the camera almost still and slid the sofas, or a glass door, across the room instead.
