"use client";

import { FormEvent, useState } from "react";
import {
  addCoupon,
  authorName,
  deleteCoupon,
  redeemCoupon,
  unredeemCoupon,
  useAuthor,
  useCoupons,
  type Author,
  type Coupon,
} from "@/lib/store";

const SUGGESTIONS = [
  "one uninterrupted two-hour call",
  "i will plan our next reunion",
  "one real letter, posted",
  "your choice for our next movie night",
  "one bad day, one good listen",
  "i'll learn your favourite recipe",
  "an unrequested compliment, three times today",
];

export function Coupons() {
  const [author] = useAuthor();
  const other: Author = author === "you" ? "her" : "you";
  const all = useCoupons();

  // Coupons I sent to my partner.
  const fromMe = all.filter((c) => c.from === author);
  // Coupons they sent to me that I can redeem.
  const forMe = all.filter((c) => c.from === other);

  return (
    <div>
      <header className="text-center mb-6">
        <h2 className="font-serif text-3xl text-cream">Love Coupons</h2>
        <p className="mt-2 font-serif italic text-cream/65 max-w-md mx-auto text-sm">
          little promises you can cash in. issue them as gifts; redeem them
          when you need them.
        </p>
      </header>

      <ComposerCard from={author} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-10">
        <Column
          label={`for ${authorName(author).toLowerCase()}, to redeem`}
          accent="#F4A7B9"
          coupons={forMe}
          mine={false}
        />
        <Column
          label={`from ${authorName(author).toLowerCase()}`}
          accent="#FFD3A5"
          coupons={fromMe}
          mine
        />
      </div>
    </div>
  );
}

function ComposerCard({ from }: { from: Author }) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [expires, setExpires] = useState("");

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    addCoupon({
      from,
      title: title.trim(),
      description: description.trim() || undefined,
      expiresOn: expires || undefined,
    });
    setTitle("");
    setDescription("");
    setExpires("");
  };

  return (
    <form onSubmit={submit} className="card-surface p-5">
      <div className="text-xs uppercase tracking-[0.3em] text-lavender/80 mb-3">
        issue a coupon, from {authorName(from).toLowerCase()}
      </div>
      <input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="what does this coupon entitle the bearer to?"
        className="w-full bg-midnight/40 border border-lavender/20 rounded-xl px-3 py-2 text-cream placeholder:text-cream/30 outline-none focus:border-rose/40 font-serif"
      />
      <textarea
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        rows={2}
        placeholder="any small print? (optional)"
        className="mt-2 w-full bg-midnight/40 border border-lavender/20 rounded-xl px-3 py-2 text-cream/90 placeholder:text-cream/30 outline-none focus:border-rose/40 resize-none text-sm"
      />

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <label className="text-xs text-cream/65 flex items-center gap-2">
          <span>expires</span>
          <input
            type="date"
            value={expires}
            onChange={(e) => setExpires(e.target.value)}
            className="bg-midnight/60 border border-lavender/20 rounded-md px-2 py-1 text-cream/90"
          />
          {expires && (
            <button
              type="button"
              onClick={() => setExpires("")}
              className="text-cream/40 hover:text-rose text-xs"
            >
              clear
            </button>
          )}
        </label>

        <button
          type="submit"
          disabled={!title.trim()}
          className="ml-auto rounded-full px-5 py-2 text-sm font-medium text-midnight disabled:opacity-40"
          style={{
            background: "linear-gradient(135deg, #F4A7B9 0%, #FFD3A5 100%)",
          }}
        >
          issue
        </button>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setTitle(s)}
            className="text-[11px] px-2 py-1 rounded-full bg-twilight/40 text-cream/70 hover:bg-twilight/60 hover:text-cream transition"
          >
            {s}
          </button>
        ))}
      </div>
    </form>
  );
}

function Column({
  label,
  accent,
  coupons,
  mine,
}: {
  label: string;
  accent: string;
  coupons: Coupon[];
  mine: boolean;
}) {
  return (
    <section>
      <div
        className="text-xs uppercase tracking-[0.3em] mb-3"
        style={{ color: accent }}
      >
        {label}
      </div>
      {coupons.length === 0 ? (
        <p className="font-serif italic text-cream/45 text-sm py-6 text-center">
          nothing here yet.
        </p>
      ) : (
        <ul className="space-y-3">
          {coupons.map((c) => (
            <CouponCard key={c.id} coupon={c} accent={accent} mine={mine} />
          ))}
        </ul>
      )}
    </section>
  );
}

function CouponCard({
  coupon,
  accent,
  mine,
}: {
  coupon: Coupon;
  accent: string;
  mine: boolean;
}) {
  const expiresLabel = coupon.expiresOn
    ? new Date(coupon.expiresOn + "T00:00:00").toLocaleDateString(undefined, {
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : null;
  const expired = !!coupon.expiresOn && new Date(coupon.expiresOn + "T23:59:59") < new Date() && !coupon.redeemed;

  return (
    <li
      className="relative rounded-xl border p-4 overflow-hidden"
      style={{
        borderColor: `${accent}40`,
        background:
          "linear-gradient(135deg, rgba(27,20,56,0.85) 0%, rgba(58,46,110,0.6) 100%)",
      }}
    >
      {/* Tickety dashed border on the left, like a real coupon */}
      <span
        className="absolute left-2 top-2 bottom-2 w-px"
        style={{
          background: `repeating-linear-gradient(to bottom, ${accent}55 0 4px, transparent 4px 8px)`,
        }}
        aria-hidden
      />
      <div className="pl-3">
        <div
          className="font-serif text-cream text-lg leading-snug"
          style={
            coupon.redeemed
              ? { textDecoration: "line-through", textDecorationColor: accent }
              : undefined
          }
        >
          {coupon.title}
        </div>
        {coupon.description && (
          <p className="mt-1 text-sm text-cream/75 italic">
            {coupon.description}
          </p>
        )}
        <div className="mt-3 flex items-center justify-between text-xs">
          <span className="text-cream/55">
            {expiresLabel ? `expires ${expiresLabel}` : "no expiry"}
            {coupon.redeemed && coupon.redeemedAt && (
              <span className="ml-2">
                · redeemed{" "}
                {new Date(coupon.redeemedAt).toLocaleDateString(undefined, {
                  day: "numeric",
                  month: "short",
                })}
              </span>
            )}
            {expired && <span className="ml-2 text-rose">· expired</span>}
          </span>

          <div className="flex items-center gap-3">
            {!mine && !coupon.redeemed && !expired && (
              <button
                onClick={() => {
                  if (confirm("redeem this coupon? it's a one-time thing.")) {
                    redeemCoupon(coupon.id);
                  }
                }}
                className="rounded-full px-3 py-1 text-xs font-medium text-midnight"
                style={{ background: accent }}
              >
                redeem
              </button>
            )}
            {!mine && coupon.redeemed && (
              <button
                onClick={() => unredeemCoupon(coupon.id)}
                className="text-cream/45 hover:text-cream text-xs"
              >
                unredeem
              </button>
            )}
            {mine && (
              <button
                onClick={() => {
                  if (confirm("remove this coupon?")) deleteCoupon(coupon.id);
                }}
                className="text-cream/45 hover:text-rose text-xs"
                aria-label="remove"
              >
                ✕
              </button>
            )}
          </div>
        </div>
      </div>

      {/* "REDEEMED" stamp */}
      {coupon.redeemed && (
        <div
          className="absolute right-3 top-3 -rotate-12 text-xs font-bold tracking-[0.3em] uppercase border-2 rounded px-2 py-0.5"
          style={{ color: accent, borderColor: accent, opacity: 0.85 }}
        >
          redeemed
        </div>
      )}
    </li>
  );
}
