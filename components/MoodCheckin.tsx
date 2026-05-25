"use client";

import { useT, useLang } from "@/lib/i18n";
import { playChime } from "@/lib/sound";
import {
  authorName,
  clearMoodToday,
  MOODS,
  moodToday,
  setMoodToday,
  useAuthor,
  useMoods,
  useSettings,
  type Author,
} from "@/lib/store";

// One mood card. `owner` says whose mood this card represents.
// Only the active author can change their own — the partner's card is
// read-only, just visible, so you can see how she's doing without being able
// to overwrite her answer.

export function MoodCheckin({ owner }: { owner: Author }) {
  const [active] = useAuthor();
  const moods = useMoods();
  const settings = useSettings();
  const t = useT();
  const lang = useLang();
  const canEdit = active === owner;
  const today = moodToday(moods, owner);
  const ownerName = authorName(owner);

  const chosen = today ? MOODS.find((m) => m.id === today.id) : undefined;

  const choose = (id: string) => {
    if (!canEdit) return;
    setMoodToday(owner, id);
    if (settings.chime) playChime("soft");
  };

  const reset = () => {
    if (!canEdit) return;
    clearMoodToday(owner);
  };

  return (
    <div className="card-surface px-4 sm:px-6 py-4 sm:py-5 relative">
      {/* "Whose card" header */}
      <div className="text-xs uppercase tracking-[0.3em] text-lavender/80 mb-3 text-center">
        {t("mood.title", { name: ownerName.toLowerCase() })}
      </div>

      {/* When not the owner: a small lock badge in the corner.
       *  Subtle — we don't want it to read as a wall. */}
      {!canEdit && (
        <span
          className="absolute top-3 right-3 text-[9px] uppercase tracking-[0.25em] text-cream/35"
          title={t("badge.tapToSwitch")}
        >
          {ownerName.toLowerCase()}'s
        </span>
      )}

      {chosen ? (
        <div className="flex flex-col items-center gap-2">
          <div
            className="text-4xl no-select"
            style={{ filter: "drop-shadow(0 0 14px rgba(244,167,185,0.6))" }}
          >
            {chosen.emoji}
          </div>
          <div className="font-serif italic text-cream/90">
            {chosen[lang]}
          </div>
          {canEdit && (
            <button
              onClick={reset}
              className="text-xs text-lavender/70 hover:text-rose transition"
            >
              {t("mood.change")}
            </button>
          )}
        </div>
      ) : canEdit ? (
        <div>
          <p className="text-center text-[11px] text-cream/55 mb-2">
            {t("mood.notSetYou")}
          </p>
          <div className="flex flex-wrap gap-2 justify-center">
            {MOODS.map((m) => (
              <button
                key={m.id}
                onClick={() => choose(m.id)}
                className="group flex items-center gap-2 rounded-full border border-lavender/25 px-3 py-1.5 text-sm text-cream/85 hover:border-rose/60 hover:text-rose hover:bg-rose/5 transition"
              >
                <span className="text-lg">{m.emoji}</span>
                <span>{m[lang]}</span>
              </button>
            ))}
          </div>
        </div>
      ) : (
        // Partner hasn't picked yet, and you can't pick for them.
        <div className="text-center py-2">
          <div className="text-3xl text-cream/30 mb-2">·</div>
          <p className="font-serif italic text-cream/55 text-sm">
            {t("mood.notSetThem", { name: ownerName.toLowerCase() })}
          </p>
        </div>
      )}
    </div>
  );
}
