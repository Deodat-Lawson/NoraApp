// Tiny "shared daily surprises" — both partners see the same one each day,
// chosen deterministically from the local date. Three flavours rotate so it
// doesn't feel like the same gift two days running.

import { config } from "./config";

export type SparkKind = "love" | "prompt" | "stargazing";

export type Spark = {
  kind: SparkKind;
  body: string;
};

const LOVE: string[] = [
  `the universe spent 13.8 billion years arranging itself so ${config.you.name.toLowerCase()} and ${config.her.name.toLowerCase()} would meet.`,
  `somewhere right now, the moon is reflecting the same sun for both of you.`,
  `you are someone's favourite person. that someone just opened this too.`,
  `the same wind that touches one of you eventually touches the other.`,
  `every star you can see is older than your love — and your love will outshine most of them.`,
  `you don't share a time zone. you share a person.`,
  `there are 7 billion people on this planet and you found each other anyway.`,
  `the calendar says today. your heart says: still, always.`,
  `tonight, when one of you sleeps, the other is being thought of.`,
  `the distance between you is a number. what's between you is not.`,
  `even continents drift toward each other, given enough time.`,
  `the soft light at the edge of your evening is the same soft light at the edge of theirs.`,
  `you are not waiting. you are building.`,
  `every message, every check-in, every tap is a small brick in the same little house.`,
  `the most romantic thing in the world is still showing up.`,
];

const PROMPTS: string[] = [
  `tell them one small thing you noticed today that they would have loved.`,
  `what's one thing you're proud of them for, that you haven't said out loud yet?`,
  `if you could teleport for ten minutes, where would you go together?`,
  `describe the sky above you right now in one sentence. send it to them.`,
  `what's one song that has felt like them this week?`,
  `if today were a colour, what colour would it be?`,
  `name one thing you want to do together in the next 30 days.`,
  `what's the most ordinary thing you miss?`,
  `tell them about something you ate today. small details only.`,
  `share a smell from your day — coffee, rain, a candle, anything.`,
  `what's one thing you'd ask them, if they were sitting next to you?`,
  `describe their laugh in five words or fewer.`,
  `what's a tiny win you had today, even a silly one?`,
  `if you wrote a postcard from today, what would it say?`,
  `pick a memory of them at random and say it out loud. then tell them.`,
];

const STARGAZING: string[] = [
  `the light reaching you from Sirius right now left it ~8.6 years ago.`,
  `if you both looked up at the same Polaris tonight, the photons started toward you when you were children.`,
  `the moon is slowly drifting away from earth — about 3.8 cm a year. you are doing better than that.`,
  `Andromeda is heading toward the Milky Way at 110 km/s. you've got it beat for sheer intent.`,
  `there are more stars in the observable universe than grains of sand on every beach on earth.`,
  `the sun makes a full orbit of the galactic centre every 225 million years. that's one "galactic year".`,
  `Jupiter has 95 moons. you only need to be each other's one.`,
  `Venus rotates so slowly that a day there lasts longer than a year there.`,
  `there's a planet (HD 189733b) where it rains glass. sideways. at 8,700 km/h.`,
  `neutron stars are so dense that a teaspoon would weigh about 6 billion tonnes.`,
  `the international space station orbits earth every 90 minutes — it sees 16 sunrises a day.`,
  `if the sun were the size of a beach ball, earth would be a pea 30 metres away.`,
  `Saturn's rings are mostly ice — and so thin that, from edge-on, you can't see them at all.`,
  `light from the sun takes 8 minutes and 20 seconds to reach earth. close enough that you both share it.`,
  `there's a cloud of alcohol in the constellation Aquila, 6,500 light-years across. cosmic nightcap.`,
];

// Stable hash from a string — same input always → same number.
function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// Pick today's spark from a date key. Cycles through the three flavours so two
// days in a row never get the same kind.
export function sparkForDate(date: string): Spark {
  const h = hashStr(date);
  const kindIndex = h % 3;
  const kind: SparkKind =
    kindIndex === 0 ? "love" : kindIndex === 1 ? "prompt" : "stargazing";
  const bank = kind === "love" ? LOVE : kind === "prompt" ? PROMPTS : STARGAZING;
  const body = bank[Math.floor(h / 3) % bank.length];
  return { kind, body };
}

export function sparkLabel(kind: SparkKind): string {
  switch (kind) {
    case "love":       return "a small truth";
    case "prompt":     return "a tiny prompt";
    case "stargazing": return "from the sky";
  }
}

export function sparkAccent(kind: SparkKind): string {
  switch (kind) {
    case "love":       return "#F4A7B9";
    case "prompt":     return "#C9B8E8";
    case "stargazing": return "#F2C75C";
  }
}
