"use client";

// The "Daily Question" game — what used to live in room 02.
// Each morning a single shared question lights up. You can't see your
// partner's answer until you've written your own. Below it is the shared
// journal — a slower place for things too long for a chat.

import { FormEvent, useMemo, useState } from "react";
import { config } from "@/lib/config";
import { useLang } from "@/lib/i18n";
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

export function DailyQuestion() {
  const lang = useLang();
  return (
    <div>
      <header className="text-center mb-6">
        <h2 className="font-serif text-3xl text-cream">
          {lang === "zh" ? "今日一问" : "Today's Question"}
        </h2>
        <p className="mt-2 font-serif italic text-cream/65 max-w-md mx-auto text-sm">
          {lang === "zh"
            ? "我俩之间，一日一问。"
            : "one a day, between us."}
        </p>
      </header>

      <TodaysQuestion />
      <SharedJournal />
    </div>
  );
}

function TodaysQuestion() {
  const lang = useLang();
  const today = todayISO();
  const question = useMemo(() => questionForDate(today), [today]);
  const [author] = useAuthor();
  const otherAuthor = author === "you" ? "her" : "you";
  const answers = useDailyAnswers();
  const todayAnswers = answers[today] ?? {};
  const mine = todayAnswers[author];
  const theirs = todayAnswers[otherAuthor];
  const both = !!mine && !!theirs;
  const me = lang === "zh" ? (author === "you" ? "Timmy" : "Nora") : authorName(author).toLowerCase();

  return (
    <section className="paper" style={{ padding: "26px", marginBottom: 48 }}>
      <div style={{ position: "relative", zIndex: 1 }}>
        <div className="small-caps text-center" style={{ color: "var(--gold-deep)", marginBottom: 12 }}>
          {lang === "zh" ? "今日的小问题" : "today's question"}
        </div>
        <h2
          style={{
            fontFamily: "var(--display)",
            fontStyle: "italic",
            color: "var(--ink)",
            textAlign: "center",
            lineHeight: 1.25,
          }}
        >
          {question}
        </h2>

        <div className="mt-8">
          {!mine ? (
            <AnswerComposer
              author={author}
              date={today}
              placeholder={
                lang === "zh"
                  ? `${me}，在这里写下你的回答…`
                  : `${me}, type your answer here…`
              }
            />
          ) : !both ? (
            <WaitingForOther mine={mine} theirName={authorName(otherAuthor)} />
          ) : (
            <BothAnswers mine={mine} theirs={theirs} otherAuthor={otherAuthor} />
          )}
        </div>

        {both && <PreviousDays answers={answers} skipDate={today} />}
      </div>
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
  const lang = useLang();
  const [body, setBody] = useState("");
  const them = lang === "zh"
    ? (author === "you" ? "Nora" : "Timmy")
    : authorName(author === "you" ? "her" : "you").toLowerCase();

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
        className="w-full resize-none outline-none"
        style={{
          background: "#fff8e2",
          border: "1px solid #2a1f3d22",
          borderRadius: 10,
          padding: 14,
          color: "var(--ink)",
          fontFamily: "var(--body)",
          fontSize: 16,
          lineHeight: 1.55,
        }}
      />
      <div className="mt-3 flex items-center gap-3 flex-wrap">
        <div style={{ flex: 1, fontFamily: "var(--display)", fontStyle: "italic", color: "var(--ink-soft)", fontSize: 13 }}>
          {lang === "zh"
            ? `这条只有你能看见，直到 ${them} 也回答。`
            : `only you can see this until ${them} answers.`}
        </div>
        <button
          type="submit"
          disabled={!body.trim()}
          style={{
            appearance: "none",
            border: 0,
            cursor: body.trim() ? "pointer" : "default",
            fontFamily: "var(--display)",
            fontStyle: "italic",
            fontSize: 15,
            padding: "10px 22px",
            borderRadius: 999,
            background: "var(--ink)",
            color: "var(--paper-light)",
            opacity: body.trim() ? 1 : 0.4,
          }}
        >
          {lang === "zh" ? "回答" : "answer"}
        </button>
      </div>
    </form>
  );
}

function WaitingForOther({ mine, theirName }: { mine: Answer; theirName: string }) {
  const lang = useLang();
  const them = lang === "zh"
    ? (mine.author === "you" ? "Nora" : "Timmy")
    : theirName.toLowerCase();
  return (
    <div className="text-center">
      <div
        style={{
          fontFamily: "var(--display)",
          fontStyle: "italic",
          color: "var(--ink)",
          fontSize: 18,
        }}
      >
        {lang === "zh" ? `你已回答。等 ${them} 也回答。` : `you answered. now we wait for ${them}.`}
      </div>
      <div
        style={{
          marginTop: 22,
          padding: 16,
          textAlign: "left",
          background: "#fff8e2",
          border: "1px solid #2a1f3d22",
          borderRadius: 10,
        }}
      >
        <div className="small-caps" style={{ color: "var(--gold-deep)", marginBottom: 6 }}>
          {lang === "zh" ? "你的回答" : "your answer"}
        </div>
        <p style={{ color: "var(--ink)", whiteSpace: "pre-wrap" }}>{mine.body}</p>
      </div>
      <div style={{ marginTop: 12, color: "var(--ink-soft)", fontSize: 12 }}>
        {lang === "zh" ? `等 ${them} 也写完，就一起亮起来。` : `unlocks the moment ${them} taps in too.`}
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
      <AnswerCard label={authorName(mine.author)} body={mine.body} accent="#d68a5d" />
      <AnswerCard label={authorName(otherAuthor)} body={theirs.body} accent="#c47a73" />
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
  const lang = useLang();
  const localized = lang === "zh" ? (label === "Timothy" ? "Timmy" : label) : label.toLowerCase();
  return (
    <div
      style={{
        borderRadius: 14,
        padding: 18,
        background: "#fff8e2",
        border: `1px solid ${accent}55`,
      }}
    >
      <div className="small-caps" style={{ color: accent, marginBottom: 8 }}>
        {localized}
      </div>
      <p style={{ color: "var(--ink)", whiteSpace: "pre-wrap", lineHeight: 1.6 }}>{body}</p>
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
  const lang = useLang();
  const completed = Object.entries(answers)
    .filter(([d, a]) => d !== skipDate && a.you && a.her)
    .sort((a, b) => (a[0] < b[0] ? 1 : -1));

  if (completed.length === 0) return null;

  return (
    <details className="mt-8">
      <summary
        className="cursor-pointer small-caps text-center list-none"
        style={{ color: "var(--gold-deep)" }}
      >
        ✦ {lang === "zh"
          ? `今日之前 · 共 ${completed.length} 天`
          : `${completed.length} ${completed.length === 1 ? "day" : "days"} of you, before today`}
      </summary>
      <div className="mt-6 space-y-4">
        {completed.map(([date, a]) => (
          <div
            key={date}
            style={{
              borderRadius: 12,
              background: "#fff8e2",
              border: "1px solid #2a1f3d22",
              padding: 16,
            }}
          >
            <div className="small-caps" style={{ color: "var(--gold-deep)", marginBottom: 8 }}>
              {new Date(date + "T00:00:00").toLocaleDateString(lang === "zh" ? "zh-CN" : undefined, {
                weekday: "long",
                day: "numeric",
                month: "long",
              })}
            </div>
            <div
              style={{
                fontFamily: "var(--display)",
                fontStyle: "italic",
                color: "var(--ink)",
                marginBottom: 12,
              }}
            >
              {questionForDate(date)}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
              <div>
                <span className="small-caps" style={{ color: "#d68a5d" }}>
                  {lang === "zh" ? "Timmy" : config.you.name.toLowerCase()}:
                </span>
                <p style={{ color: "var(--ink)", whiteSpace: "pre-wrap", marginTop: 6 }}>
                  {a.you?.body}
                </p>
              </div>
              <div>
                <span className="small-caps" style={{ color: "#c47a73" }}>
                  {lang === "zh" ? "Nora" : config.her.name.toLowerCase()}:
                </span>
                <p style={{ color: "var(--ink)", whiteSpace: "pre-wrap", marginTop: 6 }}>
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

function SharedJournal() {
  const lang = useLang();
  const [author] = useAuthor();
  const entries = useJournal();
  const [body, setBody] = useState("");
  const me = lang === "zh" ? (author === "you" ? "Timmy" : "Nora") : authorName(author).toLowerCase();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!body.trim()) return;
    addJournalEntry({ author, body: body.trim() });
    setBody("");
  };

  return (
    <section>
      <div className="text-center mb-6">
        <div className="rule" style={{ color: "var(--gold-deep)" }}>
          {lang === "zh" ? "共同日记" : "shared journal"}
        </div>
        <p
          style={{
            marginTop: 10,
            fontFamily: "var(--display)",
            fontStyle: "italic",
            color: "#f7ecd2cc",
            fontSize: 14,
          }}
        >
          {lang === "zh"
            ? "更慢的一处，留下想法、当日的照片，比聊天长一些的东西。"
            : "a slower place to leave thoughts, photos of the day, things too long for a chat."}
        </p>
      </div>

      <form onSubmit={submit} className="paper" style={{ padding: 18, marginBottom: 24 }}>
        <div style={{ position: "relative", zIndex: 1 }}>
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder={
              lang === "zh"
                ? `${me}，在这里留点什么…`
                : `${me}, leave something here…`
            }
            rows={3}
            className="w-full resize-none bg-transparent outline-none"
            style={{ color: "var(--ink)", fontFamily: "var(--body)", fontSize: 16 }}
          />
          <div className="flex justify-end mt-1">
            <button
              type="submit"
              disabled={!body.trim()}
              style={{
                appearance: "none",
                border: 0,
                cursor: body.trim() ? "pointer" : "default",
                fontFamily: "var(--display)",
                fontStyle: "italic",
                fontSize: 14,
                padding: "6px 16px",
                borderRadius: 999,
                background: "var(--ink)",
                color: "var(--paper-light)",
                opacity: body.trim() ? 1 : 0.4,
              }}
            >
              {lang === "zh" ? "发布" : "post"}
            </button>
          </div>
        </div>
      </form>

      <div className="space-y-3">
        {entries.length === 0 && (
          <p
            style={{
              textAlign: "center",
              fontFamily: "var(--display)",
              fontStyle: "italic",
              color: "#f7ecd299",
            }}
          >
            {lang === "zh"
              ? "现在还空着。慢慢来的地方就是这样。"
              : "empty for now. an unhurried place is meant to feel that way."}
          </p>
        )}
        {entries.map((e) => {
          const accent = e.author === "you" ? "#d68a5d" : "#c47a73";
          const who = lang === "zh"
            ? (e.author === "you" ? "Timmy" : "Nora")
            : authorName(e.author).toLowerCase();
          return (
            <article
              key={e.id}
              style={{
                borderRadius: 12,
                background: "#fff8e2",
                border: `1px solid ${accent}55`,
                padding: 16,
              }}
            >
              <header className="flex items-center justify-between mb-2 small-caps">
                <span style={{ color: accent }}>{who}</span>
                <span style={{ color: "var(--ink-soft)" }}>
                  {new Date(e.createdAt).toLocaleString(lang === "zh" ? "zh-CN" : undefined, {
                    day: "numeric",
                    month: "short",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </header>
              <p style={{ color: "var(--ink)", whiteSpace: "pre-wrap" }}>{e.body}</p>
            </article>
          );
        })}
      </div>
    </section>
  );
}
