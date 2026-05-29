// Edit these values to personalize the site for the two of you.
// Everything else in the app reads from here.

export type PersonConfig = {
  name: string;
  // What you (or she) calls themselves on the site — usually the same as `name`.
  // Useful if you go by a nickname or a pet name.
  petName?: string;
  city: string;
  // IANA time zone — see https://en.wikipedia.org/wiki/List_of_tz_database_time_zones
  timeZone: string;
  // For the globe widget.
  lat: number;
  lon: number;
  // Visual identity — used by the avatar, dashboard cards, and identity badge.
  // Pick from the palette in tailwind.config.ts, or any hex.
  accent: string;
  secondaryAccent: string;
  // Drop a square jpg/png into /public and reference it here. e.g. "/timothy.jpg".
  // If empty, the avatar shows a beautifully-typeset initial inside an
  // orbiting starfield instead — looks great either way.
  photoUrl?: string;
  // YYYY-MM-DD — optional. Used for birthday surprises in future phases.
  birthday?: string;
  // A one-line motto the site can lean on. Optional.
  motto?: string;
};

export const config = {
  // The working title from the brief. Change to whatever name only you two understand.
  projectName: "Under One Sky",
  tagline: "Two cities. Two clocks. One sky.",

  // The two of you
  you: {
    name: "Timothy",
    petName: "Timmy",
    city: "New York",
    timeZone: "America/New_York",
    lat: 40.7128,
    lon: -74.006,
    accent: "#FFD3A5",          // sunset peach
    secondaryAccent: "#F2C75C", // warm gold
    photoUrl: "",               // drop /public/timothy.jpg and set to "/timothy.jpg"
    birthday: "",
    motto: "still here, still yours.",
  } satisfies PersonConfig,
  her: {
    name: "Nora",
    petName: "Nora",
    city: "Beijing",
    timeZone: "Asia/Shanghai",  // Beijing is on Asia/Shanghai (China Standard Time)
    lat: 39.9042,
    lon: 116.4074,
    accent: "#F4A7B9",          // rose quartz
    secondaryAccent: "#C9B8E8", // soft lavender
    photoUrl: "",               // drop /public/nora.jpg and set to "/nora.jpg"
    birthday: "",
    motto: "writing back, always.",
  } satisfies PersonConfig,

  // Anchor dates — ISO format (YYYY-MM-DD)
  anniversary: "2025-03-01",   // the day you became "us"
  reunionDate: "2026-07-04",   // next time you'll hold each other

  // The song that means "us"
  song: "九万字",

  // A line to whisper under the moon
  moonGreeting: "tonight we are both under the same moon.",
};

export type SkyConfig = typeof config;
