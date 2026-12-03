/*
  Everything you'd want to change lives in this file.

  SITE   your name and the line under it.
  WALLS  the three walls of the living room. Each wall holds one or more
         projects, and the wall screen shows one project at a time.

  For each project:
    name      short name, shown in the caption
    eyebrow   the small label above the headline on the screen
    headline  two or three short lines (about 15 letters each)
    line      one sentence on what it is
    body      a few more sentences, shown on phones and in the caption
    stats     up to three [big, small] pairs
    accent    the project's color on the screen
    art       the small live piece on the right of the screen:
              "eta", "board", "record", "frame" or "browser"
    link      { label, href }. Leave href "" to hide the button.

  Lines marked TODO are placeholders for you to fill in.
*/

window.SITE = {
  name: "Brian Bernal",
  tag: "A space where I'm building",
  room: "Living room",
  startWall: "center",
};

window.WALLS = [
  {
    id: "left", label: "Creative",
    items: [
      {
        id: "music", name: "Music", eyebrow: "Music",
        headline: ["Every genre.", "First songs."],
        line: "Guitar, voice and Suno. My first songs are in progress.",
        body: "I love music of every kind and I play guitar. This is where my first songs will live, written on guitar and shaped in Suno.",
        stats: [["Guitar", "written on"], ["Suno", "shaped in"], ["All", "genres"]],
        accent: "#D3A0A8", art: "record",
        link: { label: "Listen on Suno", href: "" },          // TODO: suno.com/@you
      },
      {
        id: "noisefloor", name: "Noisefloor", eyebrow: "Open source",
        headline: ["One quiet", "place for what", "needs me."],
        line: "My calendar, lists and agent tasks on one calm board.",
        body: "A personal hub that pulls my calendar, lists and the tasks my AI agents share into one calm board. I built it because my attention was scattered across too many apps.",
        stats: [["Daily", "in use"], ["MCP", "connector"], ["Open", "source"]],
        accent: "#D9B27E", art: "board",
        link: { label: "Source on GitHub", href: "" },        // TODO: public repo URL
      },
      {
        id: "game", name: "First game", eyebrow: "In the workshop",
        headline: ["A small game,", "still framing."],
        line: "A playable build lands here first, then on X.",
        body: "The studs are up and the walls are not. When there is something to play, it shows up on this screen first.",
        stats: [["Framing", "status"], ["Web", "plays in"]],
        accent: "#BDBAB0", art: "frame",
        link: { label: "", href: "" },
      },
    ],
  },
  {
    id: "center", label: "My business",
    items: [
      {
        id: "visionlive", name: "VisionLive", eyebrow: "My business",
        headline: ["Know when the", "tech arrives."],
        line: "Live ETAs and one shared trip record for mobile healthcare teams.",
        body: "Built from years in the field doing procedures at the bedside. VisionLive gives mobile radiology crews and the facilities they serve one shared, live view of where a trip stands, so nobody is calling around asking when the tech will arrive.",
        stats: [["Live", "ETA"], ["One", "shared record"], ["Building", "status"]],
        accent: "#9DB4D0", art: "eta",
        link: { label: "Visit VisionLive", href: "" },        // TODO: live site URL
      },
    ],
  },
  {
    id: "right", label: "Client sites",
    items: [
      {
        id: "clients", name: "Small business sites", eyebrow: "Client sites",
        headline: ["Sites for small", "businesses."],
        line: "Simple, fast websites for local businesses. The first builds hang here as they launch.",
        body: "Hours, services, a way to book or order, and nothing in the way. This wall fills in as each site goes live.",
        stats: [["Local", "businesses"], ["Phone", "first"]],
        accent: "#DDA27C", art: "browser",
        link: { label: "", href: "" },                        // TODO: how to reach you (X handle or email)
      },
    ],
  },
];
