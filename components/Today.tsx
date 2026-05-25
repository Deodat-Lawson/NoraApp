"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { config } from "@/lib/config";
import { questionForDate } from "@/lib/questions";
import {
  addJournalEntry,
  authorName,
  setDailyAnswer,
  todayISO,
  useAuthor,
  useDailyAnswers,
  useJournal,
  type Answer,
} from "@/lib/store";

export function Today() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) {
    return (
      <main className="min-h-screen sky-canvas flex items-center justify-center">
        <p className="font-hand text-cream/70 text-xl">today...</p>
      </main>
    );
  }
  return (
    <main className="relative min-h-screen pt-24 pb-28 px-4 sm:px-6">
      <div
        className="absolute inset-0 -z-10"
        style={{
          background:
            "linear-gradient(to bottom, #0a0820 0%, #1B1438 60%, #3A2E6E 100%)",
        }}
      />
      <div className="mx-auto max-w-3xl">
        <header className="text-center mb-8 sm:mb-12 animate-fade-in">
          <div className="text-gold/90 text-sm mb-3">✷</div>
          <h1 className="font-serif text-3xl sm:text-4xl md:text-5xl text-cream">Today</h1>
          <p className="mt-3 font-serif italic text-cream/70 max-w-md mx-auto text-sm sm:text-base">
            one question a day. you each answer alone — only once both have
            answered does today unlock.
          </p>
        </header>

        <DailyQuestion />

        <SharedJournal />
      </div>
    </main>
  );
}

function DailyQuestion() {
  const today = todayISO();
  const question = useMemo(() => questionForDate(today), [today]);
  const [author] = useAuthor();
  const otherAuthor = author === "you" ? "her" : "you";
  const answers = useDailyAnswers();
  const todayAnswers = answers[today] ?? {};
  const mine = todayAnswers[author];
  const theirs = todayAnswers[otherAuthor];

  const both = !!mine && !!theirs;

  return (
    <section className="card-surface p-4 sm:p-6 md:p-8 mb-12 sm:mb-16 animate-fade-in">
      <div className="text-xs uppercase tracking-[0.3em] text-lavender/80 mb-3 text-center">
        today's question
      </div>
      <h2 className="font-serif text-xl sm:text-2xl md:text-3xl text-center text-cream leading-snug">
        {question}
      </h2>

      <div className="mt-8">
        {!mine ? (
          <AnswerComposer
            author={author}
            date={today}
            placeholder={`${authorName(author).toLowerCase()}, type your answer here...`}
          />
        ) : !both ? (
          <WaitingForOther
            mine={mine}
            theirName={authorName(otherAuthor)}
          />
        ) : (
          <BothAnswers mine={mine} theirs={theirs} otherAuthor={otherAuthor} />
        )}
      </div>

      {both && <PreviousDays answers={answers} skipDate={today} />}
    </section>
  );
}

function AnswerComposer({
  author,
  date,
  placeholder,
}: {
  author: "you" | "her";
  date: string;
  placeholder: string;
}) {
  const [body, setBody] = useState("");

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!body.trim()) return;
    setDailyAnswer(date, author, body.trim());
    setBody("");
  };

  return (
    <form onSubmit={submit}>
      <textarea
        value={body}
        onChange={(e) => setBody(e.target.value)}
        placeholder={placeholder}
        rows={4}
        className="w-full bg-midnight/40 border border-lavender/15 rounded-xl p-4 text-cream placeholder:text-cream/30 outline-none focus:border-rose/40 transition resize-none"
      />
      <div className="mt-3 flex items-center gap-3 flex-wrap">
        <div className="text-xs text-cream/55 flex-1 min-w-0">
          only you can see this until {authorName(author === "you" ? "her" : "you").toLowerCase()} answers.
        </div>
        <button
          type="submit"
          disabled={!body.trim()}
          className="ml-auto rounded-full px-5 py-2 text-sm font-medium text-midnight disabled:opacity-40 transition hover:scale-[1.02]"
          style={{
            background: "linear-gradient(135deg, #F4A7B9 0%, #FFD3A5 100%)",
          }}
        >
          answer
        </button>
      </div>
    </form>
  );
}

function WaitingForOther({ mine, theirName }: { mine: Answer; theirName: string }) {
  return (
    <div className="text-center">
      <div className="font-serif italic text-cream/80 text-lg">
        you answered. now we wait for {theirName.toLowerCase()}.
      </div>
      <div className="mt-6 card-surface p-4 text-left">
        <div className="text-xs uppercase tracking-[0.25em] text-lavender/70 mb-2">
          your answer
        </div>
        <p className="font-serif text-cream/95 whitespace-pre-wrap">{mine.body}</p>
      </div>
      <div className="mt-4 text-xs text-cream/50">
        unlocks the moment {theirName.toLowerCase()} taps in too.
      </div>
    </div>
  );
}

function BothAnswers({
  mine,
  theirs,
  otherAuthor,
}: {
  mine: Answer;
  theirs: Answer;
  otherAuthor: "you" | "her";
}) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <AnswerCard
        label={authorName(mine.author)}
        body={mine.body}
        accent="#FFD3A5"
      />
      <AnswerCard
        label={authorName(otherAuthor)}
        body={theirs.body}
        accent="#F4A7B9"
      />
    </div>
  );
}

function AnswerCard({
  label,
  body,
  accent,
}: {
  label: string;
  body: string;
  accent: string;
}) {
  return (
    <div
      className="rounded-2xl p-5 border bg-midnight/40"
      style={{ borderColor: `${accent}33` }}
    >
      <div
        className="text-xs uppercase tracking-[0.3em] mb-2"
        style={{ color: accent }}
      >
        {label.toLowerCase()}
      </div>
      <p className="font-serif text-cream/95 whitespace-pre-wrap leading-relaxed">
        {body}
      </p>
    </div>
  );
}

function PreviousDays({
  answers,
  skipDate,
}: {
  answers: Record<string, { you?: Answer; her?: Answer }>;
  skipDate: string;
}) {
  const completed = Object.entries(answers)
    .filter(([d, a]) => d !== skipDate && a.you && a.her)
    .sort((a, b) => (a[0] < b[0] ? 1 : -1));

  if (completed.length === 0) return null;

  return (
    <details className="mt-8">
      <summary className="cursor-pointer text-xs uppercase tracking-[0.3em] text-lavender/80 text-center list-none">
        ✦ {completed.length} {completed.length === 1 ? "day" : "days"} of you, before today
      </summary>
      <div className="mt-6 space-y-4">
        {completed.map(([date, a]) => (
          <div
            key={date}
            className="rounded-xl bg-midnight/40 p-4 border border-lavender/10"
          >
            <div className="text-xs uppercase tracking-[0.25em] text-lavender/70 mb-2">
              {new Date(date + "T00:00:00").toLocaleDateString(undefined, {
                weekday: "long",
                day: "numeric",
                month: "long",
              })}
            </div>
            <div className="font-serif italic text-cream/85 mb-3">
              {questionForDate(date)}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
              <div>
                <span className="text-peach text-xs uppercase tracking-[0.2em]">
                  {config.you.name.toLowerCase()}:
                </span>
                <p className="text-cream/90 mt-1 whitespace-pre-wrap">
                  {a.you?.body}
                </p>
              </div>
              <div>
                <span className="text-rose text-xs uppercase tracking-[0.2em]">
                  {config.her.name.toLowerCase()}:
                </span>
                <p className="text-cream/90 mt-1 whitespace-pre-wrap">
                  {a.her?.body}
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </details>
  );
}

// ── Shared journal ────────────────────────────────────────────────────────

function SharedJournal() {
  const [author] = useAuthor();
  const entries = useJournal();
  const [body, setBody] = useState("");

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!body.trim()) return;
    addJournalEntry({ author, body: body.trim() });
    setBody("");
  };

  return (
    <section>
      <div className="text-center mb-6">
        <div className="text-xs uppercase tracking-[0.4em] text-lavender/80">
          shared journal
        </div>
        <p className="mt-2 font-serif italic text-cream/65 text-sm">
          a slower place to leave thoughts, photos of the day, things too long
          for a chat.
        </p>
      </div>

      <form onSubmit={submit} className="card-surface p-4 mb-6">
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder={`${authorName(author).toLowerCase()}, leave something here...`}
          rows={3}
          className="w-full resize-none bg-transparent text-cream placeholder:text-cream/30 outline-none"
        />
        <div className="flex justify-end mt-1">
          <button
            type="submit"
            disabled={!body.trim()}
            className="rounded-full px-4 py-1.5 text-sm font-medium text-midnight disabled:opacity-40"
            style={{ background: "#C9B8E8" }}
          >
            post
          </button>
        </div>
      </form>

      <div className="space-y-3">
        {entries.length === 0 && (
          <p className="text-center font-serif italic text-cream/50">
            empty for now. an unhurried place is meant to feel that way.
          </p>
        )}
        {entries.map((e) => {
          const accent = e.author === "you" ? "#FFD3A5" : "#F4A7B9";
          return (
            <article
              key={e.id}
              className="rounded-xl bg-midnight/40 border p-4"
              style={{ borderColor: `${accent}22` }}
            >
              <header className="flex items-center justify-between mb-2 text-xs uppercase tracking-[0.25em]">
                <span style={{ color: accent }}>{authorName(e.author).toLowerCase()}</span>
                <span className="text-cream/45">
                  {new Date(e.createdAt).toLocaleString(undefined, {
                    day: "numeric",
                    month: "short",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </header>
              <p className="text-cream/90 whitespace-pre-wrap">{e.body}</p>
            </article>
          );
        })}
      </div>
    </section>
  );
}
