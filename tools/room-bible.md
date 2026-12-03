# Room bible

The prompts behind each render, so new shots and new rooms match. All renders are made in
OpenArt. Day shots come from GPT Image 2.6 Sunburst (16:9, 2K, quality high). Dusk and
night are Nano Banana Pro edits of the day shot (image to image, 16:9, 2K), which keeps the
camera, furniture and screen in the same place.

Rule for every shot: the wall screen is a plain matte black rectangle, facing the camera,
turned off, with nothing reflected on it. The site finds it by its darkness.

Shared house palette: white walls, black window and frame lines, pale natural oak floors,
greige and cream upholstery, green plants, bronze and brass details, one cognac or rust accent.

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

The dusk shot is the base here, because it is the one people remember. Day and night are
Nano Banana Pro edits of it. The front door sits in the exact center, and the top two
fifths are open sky for the headline.

**Dusk** (GPT Image 2.6 Sunburst, 16:9, 2K, quality high)

> Photorealistic architectural exterior photograph of a custom modern Texas Hill Country home at sunset, straight-on front elevation from the front yard, eye level, 35mm lens, perfectly level horizon, symmetrical composition with the front door exactly in the horizontal center of the image. The house sits in the lower 55 percent of the frame and the whole house is visible with space on both sides; the upper 45 percent is open sky. The house: one and a half stories, hand-cut white and cream Texas limestone walls, steep dark charcoal standing-seam metal roof with three clean gables, matte black trim, gutters and window frames. In the center a tall gabled entry with a wide pair of full-height black steel and glass front doors glowing warm from inside, under a simple black steel canopy. To the left of the entry a double-height great room with a tall wall of black-framed floor-to-ceiling windows, warm light and a hint of white walls and pale oak inside. To the right a lower wing with large black-framed windows glowing warm 2700K and a small covered porch with two chairs. Every window is lit from inside. A straight path of large pale limestone pavers runs from the bottom center of the image directly to the front doors, with low warm path lights. Native landscaping: clipped green lawn, agave, ornamental grasses, a few limestone boulders, low boxwood. Mature live oak trees frame the far left and far right edges, slightly dark. Sky: dramatic but soft Texas sunset, broad smooth clouds in peach, apricot and soft rose over a pale blue-gray, calm and uncluttered near the top, sun already below the horizon behind the house. Soft even dusk light on the stone with gentle warm bounce, rich detail in the stone and roof. Premium custom home builder photography, magazine quality, natural color, no HDR look, no lens flare. No people, no cars, no text, no signs, no logos, no watermark.

Start the day and night edits with: "The exact same house as the reference image: identical
camera position, lens and framing, identical architecture, limestone walls, metal roof,
windows, doors, lanterns, planters, plants, boulders, trees, lawn and paver path, every edge
in the same place, and the same material colors. Only the lighting changes:"

**Day**

> it is a clear late morning. The sky is a soft clear blue with a few thin high white clouds, calm and uncluttered near the top. Bright, soft natural daylight falls on the limestone with gentle shadows under the roof overhangs and canopy, and the lawn is fresh green. The interior lights are off, so the windows and glass front doors look naturally darker, with soft reflections of sky and trees and only a faint hint of the rooms inside. The wall lanterns and path lights are off.

**Night**

> it is night, around 9pm. The sky is a deep dark blue with a few faint stars and a slightly lighter blue glow low on the horizon, no moon, no clouds lit orange. Every window and the glass front doors glow warm 2700K from inside, exactly as in the reference. The wall lanterns and path lights are on and cast small warm pools of light on the stone and on the paver path. The limestone walls are softly lit by low warm landscape lights, the roof and the oak trees are dark silhouettes against the sky, and the lawn is dark.

## Gallery wall

The day shot is the base (GPT Image 2.6 Sunburst). Dusk and night are Nano Banana Pro edits
with the shared light wording above. Every frame holds a plain pale gray blank print, which
is what the site finds and covers with a project's print.

## Outside windows

Asking the image model to tint the glass changed nothing, so the tint is done by
`tools/build_assets.py` (`glass` in `tools/sources.json`): each pane is smoothed and toned
bronze, and the steel bars are kept sharp. The rooms behind the glass read as a warm glow.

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
