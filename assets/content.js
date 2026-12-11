/*
  Everything you'd want to change lives in this file.

  SITE   your name, the words on the landing (outside the house) and on the gallery wall.
  ROOMS  the rooms of the house. Each room holds one or more projects, and the
         screen in that room shows one project at a time.

  For each room:
    id        which render it uses (a folder in assets/rooms)
    label     its name, shown on the gallery frames and in the room
    short     a shorter name for the tabs on phones

  For each project:
    name      short name, shown in the caption
    eyebrow   the small label above the headline on the screen
    headline  two or three short lines (about 15 letters each)
    line      one sentence on what it is
    body      a few more sentences, shown on phones and in the caption
    stats     up to three [big, small] pairs
    photo     (the "Meet Brian" project) a portrait in assets, cut off its background (see the README).
              With one, the screen becomes the about screen: the portrait stands in a disc on the right
              and the cards run along the bottom.
    note      (with a photo) one [big, small] pair on the little tag beside the portrait
    cards     (with a photo) up to three doors to other projects: { to, tag, title, image }. "to" is a
              project's id or a room's id, "tag" is the small word above the title, and "image" is a
              wide picture in assets/about (696 by 276). "cardsLabel" is the line above them.
    accent    the project's color on the screen
    art       the small live piece on the right of the screen:
              "eta", "board", "record", "frame", "browser" or "hello"
    link      { label, href }. Leave href "" to hide the button.
    songs     (the music project) the songs on its screen: see the notes beside them. The screen then
              shows one song at a time with its cover, and the card has the Play button.
    site      for a project that is live on the web: { address, shot, reel }. The screen then
              shows the site itself instead of the headline. "shot" is the picture of it,
              and "reel: true" plays a short scroll through it. Both are made with
              tools/shoot_site.js (see the README). "sound: true" gives the reel a Sound button.
    film      for a project with a product film: { src, lines, last }. The screen then plays the
              film, silent until the visitor presses Sound. "src" names three files in assets/films:
              src.mp4 (the film), src.webp (its last frame) and src-word.webp (the wordmark that
              lands under the closing mark). "lines" are the words laid over it, each as
              [seconds in, words], and "last" is the line under the wordmark at the end.
              A film with its words already in the picture sets word: false (no -word.webp),
              and a silent one sets sound: false (no Sound button).

  And for its print on the gallery wall:
    frame     which frame it hangs in, 1 to 13 (left to right, top row first)
    title     the words on the print (defaults to name)
    print     the print's color
    logo      a picture of the project's logo (in assets/logos). The print then shows the
              logo in place of the title. Pick a print color the logo is made to sit on.
    ink       "dark" or "light" lettering on the print
    picture   a picture that fills the print (in assets/prints), with the words laid over it
              in light lettering
              (A project with a photo, like Meet Brian, hangs that portrait in a circle on its print.)

  To move a project to another room, cut it from one room's items and paste it into another's.
  Lines marked TODO are placeholders for you to fill in.
*/

window.SITE = {
  name: "Brian Bernal",
  tag: "A space where I'm building",

  // the landing: the outside of the house
  outside: {
    eyebrow: "Come on in.",
    headline: "A space where I'm building.",
    line: "I'm Brian, founder of VisionLive. I also freelance, building tools and websites for businesses. My creative projects live here too. Come see each room as I build it.",
    enter: "Step inside",
    shortcut: { label: "See the gallery", to: "gallery" },        // "to" is "gallery", a room's id, or a project id from below
    // what I say as I hold the door open, on the way in through the front door (delete this line to walk straight in)
    welcome: { line: "Glad you're here.", next: "My work is right through here." },
  },

  // just inside the front door
  gallery: {
    name: "The gallery wall",
    line: "Every frame is something I'm working on. Pick one to step into its room.",
  },
};

window.ROOMS = [
  {
    id: "kitchen", label: "Kitchen", short: "Kitchen",
    items: [
      {
        id: "clients", name: "Sites for local businesses", eyebrow: "What's cooking",
        headline: ["Cooking up", "sites for local", "businesses."],
        line: "Simple, fast websites for local businesses. The first ones are in the oven now.",
        body: "Hours, services, a way to book or order, and nothing in the way. Each site shows up on this screen as it goes live. Until then, it plays a walk through this one.",
        stats: [["Local", "businesses"], ["Phone", "first"], ["Cooking", "right now"]],
        accent: "#DDA27C", art: "browser",
        // Until the first client site is live, the screen plays a tour of this site (node tools/shoot_site.js portfolio).
        // Swap this line for the client's own site when it is ready, the way VisionLive's is set in the living room.
        site: { address: "btbernal.github.io", shot: "assets/sites/portfolio", reel: true },
        link: { label: "", href: "" },                        // TODO: how to reach you (X handle or email)
        frame: 5, title: "Sites for local businesses", print: "#C4875F", ink: "dark",
        picture: "assets/prints/kitchen.webp",                // a placeholder until the first client site is live
      },
    ],
  },
  {
    id: "living", label: "Living room", short: "Living",
    items: [
      {
        id: "brian", name: "Meet Brian", eyebrow: "About me",
        headline: ["Hi, I'm Brian."],
        line: "This house is the home I'm building: one place for my business, my client work and the things I make for fun.",
        body: "I've been a nurse for 17 years and now specialize in vascular access. I'm the founder of VisionLive, I freelance building tools and websites for small businesses, and I make songs and games as a hobby.",
        stats: [["17 years", "a nurse"], ["VisionLive", "founder"], ["Freelance", "small business"]],
        note: ["17 years", "a nurse, now in vascular access"],
        cardsLabel: "What I'm building",
        cards: [
          { to: "visionlive", tag: "My business", title: "VisionLive", image: "assets/about/visionlive.webp" },
          { to: "clients", tag: "Freelance", title: "Sites for local businesses", image: "assets/about/clients.webp" },
          { to: "creative", tag: "For fun", title: "Songs, games and apps", image: "assets/about/creative.webp" },
        ],
        accent: "#D8CDBB", art: "hello",
        photo: "assets/brian.webp",
        link: { label: "Follow on X", href: "" },             // TODO: x.com/yourhandle
        frame: 8, print: "#2B2927", ink: "light",
      },
      {
        id: "visionlive", name: "VisionLive", eyebrow: "My business",
        headline: ["Every ETA", "current."],
        line: "Every ETA current, every facility informed, as the day changes.",
        body: "Built from years in the field doing procedures at the bedside. VisionLive gives mobile radiology crews and the facilities they serve one shared, live view of where a trip stands, so nobody is calling around asking when the tech will arrive.",
        stats: [["Live", "ETA"], ["One", "shared record"], ["Building", "status"]],
        accent: "#7CCFC4", art: "eta",
        site: { address: "visionlive.app", shot: "assets/sites/visionlive", reel: true, sound: true },
        // The product film is ready and waiting for a yes: delete the "site" line above and the screen plays this instead.
        film: {
          src: "assets/films/visionlive",
          lines: [[0.7, "Every ETA current."], [3.9, "Every facility informed."]],
        },
        link: { label: "Visit visionlive.app", href: "https://visionlive.app" },
        frame: 2, print: "#F3F7F5", ink: "dark", logo: "assets/logos/visionlive.webp",
      },
    ],
  },
  {
    id: "creative", label: "Creative room", short: "Creative",
    items: [
      {
        id: "music", name: "My music", eyebrow: "My music",
        headline: ["Every genre.", "First songs."],
        line: "Songs I'm making with guitar, voice and Suno.",
        body: "I love music of every kind and I play guitar. These are my songs, shaped in Suno. Press Play to listen.",
        stats: [["First", "song"], ["Suno", "shaped in"], ["All", "genres"]],
        accent: "#D3A0A8", art: "record",
        // The songs on this screen, in order. Each has its cover (a square picture) and its MP3 in assets/songs,
        // its length, a small label above its name ("kicker") and a few words about it ("note").
        // The covers stand in a carousel. With two or more songs, back and next buttons appear on the card.
        songs: [
          {
            title: "The Quiet Has Your Measure", length: "4:38", kicker: "First song",
            note: "About the small habits that stay after someone is gone: a cup by the sink, a porch light left on, coffee for one.",   // TODO: your own words
            src: "assets/songs/the-quiet-has-your-measure.mp3", cover: "assets/songs/the-quiet-has-your-measure.webp",
          },
          {
            title: "Are We Still Becoming", length: "0:55", kicker: "Interlude",
            note: "Under a minute, mostly instrumental, with one question asked twice.",   // TODO: your own words
            src: "assets/songs/are-we-still-becoming.mp3", cover: "assets/songs/are-we-still-becoming.webp",
          },
          {
            title: "I Love You Too", length: "3:49", kicker: "For my family",
            note: "For my wife. From the day she told me we were having a boy, through the hard nights, to now.",   // TODO: your own words
            src: "assets/songs/i-love-you-too.mp3", cover: "assets/songs/i-love-you-too.webp",   // Suno's cover for now; a new one is being picked
          },
        ],
        link: { label: "Listen on Suno", href: "" },          // TODO: suno.com/@you
        frame: 1, title: "My music", print: "#1B1A19", ink: "light",
        picture: "assets/songs/the-quiet-has-your-measure.webp",   // the print shows this cover; swap it for any song's
      },
      {
        id: "kidsstudio", name: "Kids Studio", eyebrow: "For my kids",
        headline: ["A studio", "for my kids."],
        line: "A creativity app I built for my two kids: color by number, letters, memory, stickers and drawing.",
        body: "My kids wanted an app of their own, so I built one. They color by number, trace letters, play memory, make sticker scenes and save their pictures to a gallery. It installs on the iPad like any other app.",
        stats: [["6", "activities"], ["iPad", "made for"], ["2", "testers at home"]],
        accent: "#EAB54A", art: "frame",
        // drawn in code (tools/films/films.html, film "ksA"), with its words and its name in the picture
        film: { src: "assets/films/kidsstudio", word: false },
        link: { label: "", href: "" },                        // TODO: the app's address, if you want visitors to open it
        frame: 3, print: "#2D3142", ink: "light",
        picture: "assets/prints/kidsstudio.svg",                // the rocket from its color-by-number page
      },
      {
        id: "noisefloor", name: "Noisefloor", eyebrow: "Open source",
        headline: ["One quiet", "place for what", "needs me."],
        line: "My calendar, lists and agent tasks on one calm board.",
        body: "A personal hub that pulls my calendar, lists and the tasks my AI agents share into one calm board. I built it because my attention was scattered across too many apps.",
        stats: [["Daily", "in use"], ["MCP", "connector"], ["Open", "source"]],
        accent: "#E4E6E8", art: "board",
        // drawn in code (tools/films/films.html, film "nfC"), with its words and wordmark in the picture
        film: { src: "assets/films/noisefloor", word: false },
        link: { label: "Source on GitHub", href: "" },        // TODO: public repo URL
        frame: 9, print: "#08090A", ink: "light", logo: "assets/logos/noisefloor.webp",
      },
      {
        id: "familyhub", name: "Family hub", eyebrow: "For my family",
        headline: ["A hub for", "my family."],
        line: "One calendar, our lists, and the next day we're all home.",      // TODO: your own words
        body: "The first app I built for my family: a shared calendar colored by who is working, lists anyone can check off, and a count down to the next day we're all home together. It later grew into Noisefloor.",   // TODO: your own words
        stats: [["One", "shared calendar"], ["4", "shared lists"], ["First", "version of Noisefloor"]],
        accent: "#A9B89A", art: "frame",
        // drawn in code from the app's first look (tools/films/films.html, film "fhA"), with its words and its name in the picture.
        // The calendar and list entries in it are made up.
        film: { src: "assets/films/familyhub", word: false },
        link: { label: "", href: "" },
        frame: 10, print: "#4A5E5D", ink: "light",
        picture: "assets/prints/familyhub.svg",                 // a month on the app's chalkboard green, one day gold
      },
      {
        id: "game", name: "Games", eyebrow: "In the workshop",
        headline: ["Small games,", "still framing."],
        line: "Playable builds land here first, then on X.",
        body: "The studs are up and the walls are not. When there is something to play, it shows up on this screen first.",
        stats: [["Framing", "status"], ["Web", "plays in"]],
        accent: "#BDBAB0", art: "frame",
        link: { label: "", href: "" },
        frame: 12, print: "#57544F", ink: "light",
      },
    ],
  },
];
