"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import {
  addQuizAttempt,
  addQuizQuestion,
  authorName,
  deleteQuizQuestion,
  useAuthor,
  useQuizAttempts,
  useQuizQuestions,
  type Author,
  type QuizAttempt,
  type QuizQuestion,
} from "@/lib/store";

export function Quiz() {
  const [author] = useAuthor();
  const other: Author = author === "you" ? "her" : "you";

  // Which set are we looking at — questions about Timothy, or about Nora?
  const [about, setAbout] = useState<Author>(other); // default: questions about your partner (so you can take them)

  return (
    <div>
      <header className="text-center mb-6">
        <h2 className="font-serif text-3xl text-cream">How Well Do You Know Me</h2>
        <p className="mt-2 font-serif italic text-cream/65 max-w-md mx-auto text-sm">
          each of you writes questions about yourself. the other tries to guess
          right.
        </p>
      </header>

      <div className="flex justify-center mb-8">
        <div className="card-surface inline-flex p-1 text-sm">
          {(["you", "her"] as const).map((a) => (
            <button
              key={a}
              onClick={() => setAbout(a)}
              className={`px-4 py-1.5 rounded-full transition ${
                about === a ? "bg-rose/15 text-cream" : "text-cream/65 hover:text-cream"
              }`}
            >
              about {authorName(a).toLowerCase()}
            </button>
          ))}
        </div>
      </div>

      {about === author ? (
        <YourOwnQuiz about={about} />
      ) : (
        <TakeQuiz about={about} taker={author} />
      )}

      <PastAttempts about={about} />
    </div>
  );
}

// ── When you're looking at YOUR OWN quiz (the one about you) ───────────────
function YourOwnQuiz({ about }: { about: Author }) {
  const questions = useQuizQuestions().filter((q) => q.about === about);

  return (
    <div className="space-y-6">
      <div className="card-surface p-5">
        <div className="text-xs uppercase tracking-[0.3em] text-lavender/80 mb-3">
          add a question about you
        </div>
        <QuizComposer about={about} />
      </div>

      {questions.length === 0 ? (
        <p className="text-center font-serif italic text-cream/55 py-6">
          you haven't written any yet — start with something only you would know.
        </p>
      ) : (
        <section>
          <div className="text-xs uppercase tracking-[0.3em] text-lavender/80 mb-3 text-center">
            your {questions.length} question{questions.length === 1 ? "" : "s"}
          </div>
          <ul className="space-y-3">
            {questions.map((q, i) => (
              <li key={q.id} className="card-surface p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1">
                    <div className="font-serif text-cream/95">
                      {i + 1}. {q.prompt}
                    </div>
                    <ul className="mt-2 space-y-1 text-sm">
                      {q.options.map((opt, idx) => (
                        <li
                          key={idx}
                          className={`flex items-center gap-2 ${
                            idx === q.correctIndex ? "text-gold" : "text-cream/65"
                          }`}
                        >
                          <span className="text-xs">
                            {idx === q.correctIndex ? "★" : "·"}
                          </span>
                          {opt}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <button
                    onClick={() => {
                      if (confirm("remove this question?")) deleteQuizQuestion(q.id);
                    }}
                    className="text-cream/55 hover:text-rose text-sm"
                    aria-label="remove"
                  >
                    ✕
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function QuizComposer({ about }: { about: Author }) {
  const [prompt, setPrompt] = useState("");
  const [options, setOptions] = useState<string[]>(["", "", "", ""]);
  const [correctIndex, setCorrectIndex] = useState(0);

  const setOption = (i: number, v: string) =>
    setOptions((arr) => arr.map((o, idx) => (idx === i ? v : o)));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = options.map((o) => o.trim()).filter(Boolean);
    if (!prompt.trim() || cleaned.length < 2) return;
    // Recompute correctIndex if we trimmed empties.
    const truthOpt = options[correctIndex]?.trim();
    const newCorrect = truthOpt ? cleaned.indexOf(truthOpt) : 0;
    addQuizQuestion({
      about,
      prompt: prompt.trim(),
      options: cleaned,
      correctIndex: Math.max(0, newCorrect),
    });
    setPrompt("");
    setOptions(["", "", "", ""]);
    setCorrectIndex(0);
  };

  return (
    <form onSubmit={submit} className="space-y-3">
      <input
        value={prompt}
        onChange={(e) => setPrompt(e.target.value)}
        placeholder="e.g. what's my comfort food at 11pm?"
        className="w-full bg-midnight/40 border border-lavender/20 rounded-xl px-3 py-2 text-cream placeholder:text-cream/30 outline-none focus:border-rose/40 font-serif"
      />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
        {options.map((opt, i) => (
          <label
            key={i}
            className={`flex items-center gap-2 rounded-xl px-3 py-2 border bg-midnight/30 transition ${
              correctIndex === i
                ? "border-gold/60"
                : "border-lavender/15 hover:border-lavender/30"
            }`}
          >
            <input
              type="radio"
              name="correct"
              checked={correctIndex === i}
              onChange={() => setCorrectIndex(i)}
              className="accent-gold"
            />
            <input
              value={opt}
              onChange={(e) => setOption(i, e.target.value)}
              placeholder={`option ${i + 1}${i === 0 ? " (the real answer)" : ""}`}
              className="flex-1 bg-transparent text-cream placeholder:text-cream/30 outline-none text-sm"
            />
          </label>
        ))}
      </div>
      <div className="flex items-center gap-3">
        <div className="text-xs text-cream/55">
          tick the correct one — it'll be marked ★ in the list.
        </div>
        <button
          type="submit"
          disabled={!prompt.trim() || options.filter((o) => o.trim()).length < 2}
          className="ml-auto rounded-full px-5 py-2 text-sm font-medium text-midnight disabled:opacity-40"
          style={{ background: "linear-gradient(135deg, #F4A7B9 0%, #FFD3A5 100%)" }}
        >
          add question
        </button>
      </div>
    </form>
  );
}

// ── When you're TAKING your partner's quiz ─────────────────────────────────
function TakeQuiz({ about, taker }: { about: Author; taker: Author }) {
  const questions = useQuizQuestions().filter((q) => q.about === about);
  // Snapshot questions when the quiz starts so adding new ones mid-attempt
  // doesn't shift the deck under us.
  const [session, setSession] = useState<QuizQuestion[] | null>(null);
  const [picks, setPicks] = useState<Record<string, number>>({});
  const [submitted, setSubmitted] = useState<QuizAttempt | null>(null);

  if (questions.length === 0) {
    return (
      <p className="text-center font-serif italic text-cream/55 py-10">
        {authorName(about)} hasn't written any questions yet — switch to "about{" "}
        {authorName(about).toLowerCase()}" while logged in as them to add some.
      </p>
    );
  }

  if (submitted) {
    return <ResultCard attempt={submitted} onRestart={() => { setSession(null); setPicks({}); setSubmitted(null); }} />;
  }

  if (!session) {
    return (
      <div className="text-center py-8">
        <p className="font-serif italic text-cream/75 mb-6">
          {questions.length} question{questions.length === 1 ? "" : "s"} about{" "}
          {authorName(about).toLowerCase()}. ready when you are.
        </p>
        <button
          onClick={() => setSession([...questions])}
          className="rounded-full px-6 py-3 text-sm font-medium text-midnight"
          style={{ background: "linear-gradient(135deg, #F4A7B9 0%, #FFD3A5 100%)" }}
        >
          start
        </button>
      </div>
    );
  }

  const allAnswered = session.every((q) => picks[q.id] != null);

  const submit = async () => {
    const items = session.map((q) => ({
      questionId: q.id,
      prompt: q.prompt,
      options: q.options,
      correctIndex: q.correctIndex,
      pickedIndex: picks[q.id],
    }));
    const score = items.filter((i) => i.pickedIndex === i.correctIndex).length;
    const attempt = await addQuizAttempt({ about, taker, items, score });
    setSubmitted(attempt);
  };

  return (
    <div className="space-y-4">
      {session.map((q, i) => (
        <article key={q.id} className="card-surface p-5">
          <div className="text-xs uppercase tracking-[0.3em] text-lavender/80 mb-2">
            question {i + 1} of {session.length}
          </div>
          <div className="font-serif text-cream/95 text-lg">{q.prompt}</div>
          <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-2">
            {q.options.map((opt, idx) => {
              const picked = picks[q.id] === idx;
              return (
                <button
                  key={idx}
                  onClick={() => setPicks((p) => ({ ...p, [q.id]: idx }))}
                  className={`text-left rounded-xl px-3 py-2 border transition ${
                    picked
                      ? "border-rose bg-rose/15 text-cream"
                      : "border-lavender/15 bg-midnight/30 text-cream/80 hover:border-lavender/35"
                  }`}
                >
                  {opt}
                </button>
              );
            })}
          </div>
        </article>
      ))}

      <div className="flex justify-end pt-2">
        <button
          onClick={submit}
          disabled={!allAnswered}
          className="rounded-full px-6 py-2.5 text-sm font-medium text-midnight disabled:opacity-40"
          style={{ background: "linear-gradient(135deg, #F4A7B9 0%, #FFD3A5 100%)" }}
        >
          submit
        </button>
      </div>
    </div>
  );
}

function ResultCard({
  attempt,
  onRestart,
}: {
  attempt: QuizAttempt;
  onRestart: () => void;
}) {
  const pct = attempt.items.length
    ? Math.round((attempt.score / attempt.items.length) * 100)
    : 0;
  const wrongs = attempt.items.filter((i) => i.pickedIndex !== i.correctIndex);

  let line: string;
  if (pct === 100) line = "perfect. you really do know me.";
  else if (pct >= 80) line = "almost the whole sky.";
  else if (pct >= 50) line = "more right than wrong — not bad.";
  else if (pct > 0) line = "you got a few. the rest are a story for our next call.";
  else line = "zero. you owe me a long phone call.";

  return (
    <div className="card-surface p-8 text-center animate-fade-in">
      <div className="text-xs uppercase tracking-[0.3em] text-lavender/80 mb-2">
        you scored
      </div>
      <div
        className="font-serif tabular-nums leading-none"
        style={{
          fontSize: "clamp(4rem, 12vw, 8rem)",
          color: "#FFD3A5",
          textShadow: "0 0 40px rgba(244,167,185,0.4)",
        }}
      >
        {attempt.score}<span className="text-cream/35">/{attempt.items.length}</span>
      </div>
      <p className="mt-4 font-serif italic text-cream/90 text-lg">{line}</p>

      {wrongs.length > 0 && (
        <details className="mt-8 text-left">
          <summary className="cursor-pointer text-xs uppercase tracking-[0.3em] text-lavender/80 text-center list-none">
            ✦ where you went wrong
          </summary>
          <ul className="mt-4 space-y-3">
            {wrongs.map((w, i) => (
              <li key={i} className="rounded-xl bg-midnight/40 border border-lavender/15 p-3">
                <div className="font-serif text-cream/95">{w.prompt}</div>
                <div className="mt-1 text-sm">
                  <div className="text-rose">
                    you said: {w.options[w.pickedIndex]}
                  </div>
                  <div className="text-gold">
                    the truth: {w.options[w.correctIndex]}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </details>
      )}

      <button
        onClick={onRestart}
        className="mt-8 text-cream/70 underline-offset-4 hover:underline text-sm"
      >
        take it again
      </button>
    </div>
  );
}

function PastAttempts({ about }: { about: Author }) {
  const attempts = useQuizAttempts().filter((a) => a.about === about);
  if (attempts.length === 0) return null;

  return (
    <details className="mt-12">
      <summary className="cursor-pointer text-xs uppercase tracking-[0.3em] text-lavender/80 text-center list-none">
        ✦ {attempts.length} past attempt{attempts.length === 1 ? "" : "s"}
      </summary>
      <ul className="mt-4 space-y-2">
        {attempts.slice(0, 10).map((a) => (
          <li
            key={a.id}
            className="card-surface p-3 flex items-center justify-between text-sm"
          >
            <span className="text-cream/85">
              {authorName(a.taker).toLowerCase()} → quiz about{" "}
              {authorName(a.about).toLowerCase()}
            </span>
            <span className="tabular-nums">
              <span className="text-cream">{a.score}</span>
              <span className="text-cream/40">/{a.items.length}</span>
              <span className="ml-2 text-cream/50 text-xs">
                {new Date(a.takenAt).toLocaleDateString(undefined, {
                  day: "numeric",
                  month: "short",
                })}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </details>
  );
}
