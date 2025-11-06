"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

type Operator = "+" | "−" | "×" | "÷";

type Question = {
  id: number;
  left: number;
  right: number;
  operator: Operator;
  answer: number;
  text: string;
  difficulty: number;
};

type GameState = "ready" | "running" | "finished";

const GAME_DURATION_SECONDS = 90;
const STORAGE_KEY = "math-surge-best";

const keypadLayout = [
  ["7", "8", "9"],
  ["4", "5", "6"],
  ["1", "2", "3"],
  ["±", "0", "⌫"],
];

function randomInt(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function choose<T>(items: T[]): T {
  return items[randomInt(0, items.length - 1)];
}

function generateQuestion(progress: number): Question {
  const difficulty = Math.min(6, Math.floor(progress / 4));
  const operatorPool: Operator[] =
    difficulty >= 5
      ? ["+", "−", "×", "÷"]
      : difficulty >= 3
        ? ["+", "−", "×"]
        : difficulty >= 1
          ? ["+", "−"]
          : ["+"];

  const operator = choose(operatorPool);

  let left = 0;
  let right = 0;
  let answer = 0;

  if (operator === "+") {
    const range = 12 + difficulty * 6;
    left = randomInt(2, range);
    right = randomInt(2, range);
    answer = left + right;
  } else if (operator === "−") {
    const range = 15 + difficulty * 7;
    left = randomInt(5, range);
    right = randomInt(2, left);
    answer = left - right;
  } else if (operator === "×") {
    const base = difficulty >= 5 ? 12 : difficulty >= 3 ? 10 : 9;
    left = randomInt(2, base);
    right = randomInt(2, base - (difficulty >= 4 ? 0 : 3));
    answer = left * right;
  } else {
    const divisor = randomInt(2, difficulty >= 5 ? 12 : 9);
    const quotient = randomInt(2, difficulty >= 5 ? 12 : 9);
    left = divisor * quotient;
    right = divisor;
    answer = quotient;
  }

  const symbol = operator === "−" ? "−" : operator;

  return {
    id: Date.now(),
    left,
    right,
    operator,
    answer,
    text: `${left} ${symbol} ${right}`,
    difficulty,
  };
}

export default function Home() {
  const [gameState, setGameState] = useState<GameState>("ready");
  const [question, setQuestion] = useState<Question>(() => generateQuestion(0));
  const [answer, setAnswer] = useState("");
  const [timeLeft, setTimeLeft] = useState(GAME_DURATION_SECONDS);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestScore, setBestScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [attempts, setAttempts] = useState(0);
  const [feedback, setFeedback] = useState<null | {
    type: "correct" | "incorrect";
    message: string;
  }>(null);

  const accuracy = useMemo(() => {
    if (attempts === 0) return 0;
    return Math.round((correctCount / attempts) * 100);
  }, [attempts, correctCount]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const value = Number.parseInt(stored, 10);
      if (!Number.isNaN(value)) {
        setBestScore(value);
      }
    }
  }, []);

  const startGame = useCallback(() => {
    setGameState("running");
    setScore(0);
    setStreak(0);
    setCorrectCount(0);
    setAttempts(0);
    setTimeLeft(GAME_DURATION_SECONDS);
    setQuestion(generateQuestion(0));
    setAnswer("");
    setFeedback(null);
  }, []);

  const toggleSign = useCallback(() => {
    setAnswer((prev) => {
      if (prev.startsWith("-")) {
        return prev.slice(1);
      }
      if (!prev) {
        return "-";
      }
      return `-${prev}`;
    });
  }, []);

  const submitAnswer = useCallback(() => {
    if (gameState !== "running") return;
    if (answer.trim() === "" || answer === "-") return;

    const numericAnswer = Number(answer);
    const isCorrect = numericAnswer === question.answer;

    setAttempts((prev) => prev + 1);

    const newCorrectCount = isCorrect ? correctCount + 1 : correctCount;

    if (isCorrect) {
      const diffBonus = 50 * (question.difficulty + 1);
      const streakBonus = streak * 25;
      const earned = 100 + diffBonus + streakBonus;

      setScore((prev) => prev + earned);
      setStreak((prev) => prev + 1);
      setCorrectCount((prev) => prev + 1);
      setFeedback({
        type: "correct",
        message: `+${earned} pts · Streak ${streak + 1}!`,
      });
      if (typeof navigator !== "undefined" && "vibrate" in navigator) {
        navigator.vibrate(80);
      }
    } else {
      setStreak(0);
      setFeedback({
        type: "incorrect",
        message: `Oops! ${question.text} = ${question.answer}`,
      });
      setTimeLeft((prev) => {
        const next = Math.max(0, prev - 5);
        if (next === 0) {
          setGameState("finished");
        }
        return next;
      });
      if (typeof navigator !== "undefined" && "vibrate" in navigator) {
        navigator.vibrate([120, 40, 120]);
      }
    }

    setQuestion(generateQuestion(newCorrectCount));
    setAnswer("");
  }, [answer, correctCount, gameState, question, streak]);

  const onKeypadPress = useCallback(
    (value: string) => {
      if (gameState !== "running") return;

      if (value === "⌫") {
        setAnswer((prev) => prev.slice(0, -1));
        return;
      }

      if (value === "±") {
        toggleSign();
        return;
      }

      setAnswer((prev) => {
        if (prev === "0") {
          return value;
        }
        return prev + value;
      });
    },
    [gameState, toggleSign],
  );

  useEffect(() => {
    if (gameState !== "running") return;

    const interval = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          setGameState("finished");
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [gameState]);

  useEffect(() => {
    if (gameState !== "finished") return;
    if (score > bestScore) {
      setBestScore(score);
      if (typeof window !== "undefined") {
        localStorage.setItem(STORAGE_KEY, String(score));
      }
    }
  }, [gameState, score, bestScore]);

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (gameState === "finished") {
        if (event.key === "Enter") {
          event.preventDefault();
          startGame();
        }
        return;
      }

      if (gameState === "ready" && event.key === "Enter") {
        event.preventDefault();
        startGame();
        return;
      }

      if (gameState !== "running") return;

      if (/^\d$/.test(event.key)) {
        setAnswer((prev) => (prev === "0" ? event.key : prev + event.key));
      } else if (event.key === "Backspace") {
        event.preventDefault();
        setAnswer((prev) => prev.slice(0, -1));
      } else if (event.key === "Enter") {
        event.preventDefault();
        submitAnswer();
      } else if (event.key === "-" || event.key === "+") {
        event.preventDefault();
        toggleSign();
      }
    };

    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [gameState, startGame, submitAnswer, toggleSign]);

  const progress = Math.round(
    ((GAME_DURATION_SECONDS - timeLeft) / GAME_DURATION_SECONDS) * 100,
  );

  return (
    <div className="flex min-h-screen w-full items-center justify-center px-4 py-8">
      <div className="relative w-full max-w-md">
        <div className="absolute -inset-x-6 -top-8 bottom-6 rounded-[3rem] bg-sky-500/10 blur-3xl" aria-hidden />

        <div className="relative rounded-3xl border border-white/10 bg-slate-950/70 p-6 shadow-2xl shadow-sky-900/30 backdrop-blur-xl sm:p-8">
          <header className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sky-200/80">
                Math Surge
              </p>
              <p className="text-xs text-slate-400">Solve as many as you can</p>
            </div>
            <div className="flex flex-col items-end text-right">
              <span className="text-xs font-medium text-slate-400">
                Time left
              </span>
              <span className="text-2xl font-semibold text-sky-300">
                {timeLeft}s
              </span>
            </div>
          </header>

          <div className="mt-6 flex items-center gap-3 rounded-2xl border border-white/5 bg-black/30 p-4 text-center shadow-inner">
            <div className="flex-1">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
                Score
              </p>
              <p className="text-3xl font-semibold leading-none text-sky-200">
                {score}
              </p>
            </div>
            <div className="hidden h-12 w-px bg-white/10 sm:block" aria-hidden />
            <div className="flex-1">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
                Streak
              </p>
              <p className="text-3xl font-semibold leading-none text-emerald-300">
                {streak}
              </p>
            </div>
            <div className="hidden h-12 w-px bg-white/10 sm:block" aria-hidden />
            <div className="flex-1">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
                Best
              </p>
              <p className="text-3xl font-semibold leading-none text-amber-300">
                {bestScore}
              </p>
            </div>
          </div>

          <div className="mt-6 h-2 w-full overflow-hidden rounded-full bg-white/5">
            <div
              className="h-full rounded-full bg-gradient-to-r from-sky-400 via-sky-500 to-sky-600 transition-all"
              style={{ width: `${Math.min(100, progress)}%` }}
              aria-hidden
            />
          </div>

          <main className="mt-8">
            <div className="relative rounded-3xl border border-white/5 bg-slate-900/60 p-6 text-center shadow-lg shadow-sky-900/40">
              <div className="text-xs font-semibold uppercase tracking-[0.3em] text-sky-200/70">
                Question
              </div>

              <div className="mt-4 flex items-center justify-center gap-3">
                <span className="text-4xl font-semibold text-slate-200 sm:text-5xl">
                  {question.text}
                </span>
              </div>

              <div className="mt-6">
                <div className="rounded-2xl border border-white/10 bg-black/40 px-4 py-3">
                  <div className="text-xs uppercase tracking-[0.35em] text-slate-400">
                    Your answer
                  </div>
                  <div className="mt-2 text-4xl font-bold tabular-nums text-slate-100">
                    {answer === "" ? <span className="text-slate-500">?</span> : answer}
                  </div>
                </div>
              </div>

              {feedback ? (
                <p
                  className={`mt-4 text-sm font-medium ${
                    feedback.type === "correct"
                      ? "text-emerald-300"
                      : "text-rose-300"
                  }`}
                >
                  {feedback.message}
                </p>
              ) : (
                <p className="mt-4 text-xs text-slate-400">
                  {gameState === "running"
                    ? "Tap the keypad or use your keyboard"
                    : "Ready for a speed round? Tap start to play."}
                </p>
              )}
            </div>

            <div className="mt-6 grid grid-cols-3 gap-3">
              {gameState === "running" ? (
                keypadLayout
                  .flat()
                  .map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => onKeypadPress(key)}
                      className={`rounded-2xl border border-white/5 bg-white/5 py-4 text-lg font-semibold text-slate-100 transition active:scale-95 ${
                        key === "⌫"
                          ? "bg-rose-700/40 text-rose-100"
                          : key === "±"
                            ? "bg-amber-700/40 text-amber-100"
                            : "hover:border-sky-400/40 hover:bg-sky-400/10"
                      }`}
                    >
                      {key}
                    </button>
                  ))
              ) : (
                <div className="col-span-3 flex flex-col gap-4 rounded-3xl border border-white/5 bg-slate-900/60 p-5 text-left">
                  <div>
                    <h2 className="text-lg font-semibold text-slate-100">
                      How it works
                    </h2>
                    <ul className="mt-3 space-y-2 text-sm text-slate-300">
                      <li>• 90 seconds to solve as many equations as possible.</li>
                      <li>• Streaks increase your points. Miss and lose 5s.</li>
                      <li>• Problems get tougher as you stay hot.</li>
                    </ul>
                  </div>
                  <button
                    type="button"
                    onClick={startGame}
                    className="w-full rounded-2xl bg-gradient-to-r from-sky-500 via-sky-600 to-sky-500 py-4 text-lg font-semibold text-white shadow-lg shadow-sky-600/40 transition hover:scale-[1.015] active:scale-[0.97]"
                  >
                    Start Speed Round
                  </button>
                </div>
              )}
            </div>

            {gameState === "running" && (
              <button
                type="button"
                onClick={submitAnswer}
                className="mt-4 w-full rounded-2xl border border-sky-400/30 bg-sky-500/80 py-4 text-lg font-semibold text-slate-950 shadow-lg shadow-sky-900/40 transition hover:bg-sky-400 active:scale-[0.98]"
              >
                Submit
              </button>
            )}

            {gameState === "finished" && (
              <div className="mt-6 space-y-4 rounded-3xl border border-white/5 bg-slate-900/70 p-6 text-center">
                <h2 className="text-xl font-semibold text-slate-100">
                  Final score: {score}
                </h2>
                <div className="grid grid-cols-2 gap-4 text-sm text-slate-300">
                  <div className="rounded-2xl border border-white/5 bg-black/30 p-4">
                    <p className="text-xs uppercase tracking-wide text-slate-400">
                      Accuracy
                    </p>
                    <p className="mt-1 text-2xl font-semibold text-emerald-300">
                      {accuracy}%
                    </p>
                  </div>
                  <div className="rounded-2xl border border-white/5 bg-black/30 p-4">
                    <p className="text-xs uppercase tracking-wide text-slate-400">
                      Solved
                    </p>
                    <p className="mt-1 text-2xl font-semibold text-sky-300">
                      {correctCount}/{attempts}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={startGame}
                  className="w-full rounded-2xl bg-gradient-to-r from-emerald-500 via-emerald-500 to-emerald-600 py-4 text-lg font-semibold text-slate-950 shadow-lg shadow-emerald-900/40 transition hover:scale-[1.01] active:scale-[0.97]"
                >
                  Play Again
                </button>
              </div>
            )}
          </main>
        </div>
      </div>
    </div>
  );
}
