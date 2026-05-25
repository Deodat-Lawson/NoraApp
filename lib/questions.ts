// A starter set of daily questions, ranging from light to deep to playful.
// The brief recommends a wide spread, with a small flirty seasoning. Feel
// free to add, remove, or reorder — there's no magic ordering, the question
// of the day is picked deterministically from the date.

export const QUESTIONS: string[] = [
  "What made you smile today?",
  "What's the smallest thing I do that makes you feel loved?",
  "Describe my laugh.",
  "If you could teleport us to one street, anywhere in the world, right now — where?",
  "What's a small thing you wish I had been there for this week?",
  "What's a song that has felt like us lately?",
  "What's something you're proud of yourself for, that nobody noticed?",
  "What's a memory of us you keep going back to?",
  "If today had a colour, what was it?",
  "What's the last thing I said that you replayed in your head?",
  "What do you want me to know that you haven't said out loud?",
  "Describe the feeling of waking up next to me.",
  "What's a future moment you're already nostalgic for?",
  "What's something you're looking forward to this week?",
  "If you could give me one gift right now, no rules — what?",
  "What's a kind thing someone did for you recently?",
  "What's been heavy lately?",
  "What's a tiny ritual you wish we had?",
  "If you wrote a letter to us a year from now, what would the first line be?",
  "What's the bravest thing you've done this month?",
  "What does 'home' feel like, to you, today?",
  "What's a part of me you wish you could borrow for a day?",
  "What would you cook for me, if I were there tonight?",
  "What did you learn this week that you want to remember?",
  "What do you hope tomorrow has in it?",
  "If we had three uninterrupted hours together tonight, what would we do?",
  "What's a stupid little thing about me you're fond of?",
  "What's been on your mind that you haven't told anyone?",
  "What was the best thing about today?",
  "If your week were weather, what was it?",
  "What do you need more of this week — and what do you need less of?",
  "What do you wish I'd ask you more often?",
];

// Pick deterministically from the date, so both of you see the same question
// on the same day without any coordination.
export function questionForDate(date: string, list: string[] = QUESTIONS): string {
  if (list.length === 0) return "What's on your heart today?";
  let h = 5381;
  for (let i = 0; i < date.length; i++) h = ((h << 5) + h + date.charCodeAt(i)) | 0;
  const idx = Math.abs(h) % list.length;
  return list[idx];
}
