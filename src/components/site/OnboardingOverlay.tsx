"use client";

import Icon, { EmojiIcon } from "@/components/ui/Icon";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Modal from "@/components/ui/Modal";
import { ROSTER_SIZE, STARTING_BUDGET } from "@/domain/types";
import { SERIES_GAMES } from "@/domain/simulation/simulation";

const STORAGE_KEY = "cgm-onboarded";

const STEPS = [
  {
    emoji: "🏀",
    title: "Welcome to Courtside GM",
    description:
      "You're the general manager. Draft your dream team in a blind auction against the CPU — or challenge your friends online.",
  },
  {
    emoji: "💰",
    title: "Blind Bid Drafting",
    description: `You get $${STARTING_BUDGET} to fill ${ROSTER_SIZE} roster slots. Players appear one at a time — bid without seeing what the other side bids. Highest bid wins.`,
  },
  {
    emoji: "⭐",
    title: "Ratings Matter",
    description:
      "Every player has a rating. Higher-rated players are worth more — but overpay for a star and you won't afford the rest of your roster.",
  },
  {
    emoji: "🏆",
    title: "Win the Series",
    description: `After the draft, your ${ROSTER_SIZE}-player squad plays a best-of-${SERIES_GAMES} series. Position fit, chemistry, and a little luck decide who wins.`,
  },
];

export default function OnboardingOverlay() {
  const router = useRouter();
  const [visible, setVisible] = useState(false);
  const [step, setStep] = useState(0);

  useEffect(() => {
    try {
      if (!localStorage.getItem(STORAGE_KEY)) {
        setVisible(true);
      }
    } catch {
      // Storage blocked (private browsing): skip the intro rather than show it every visit.
    }
  }, []);

  function dismiss() {
    setVisible(false);
    try {
      localStorage.setItem(STORAGE_KEY, "1");
    } catch {
      // Storage blocked: the intro may show again next visit; nothing else depends on it.
    }
  }

  function playNow() {
    dismiss();
    // "random": the draft page picks one of the pools this player has (a new player has only the default).
    router.push("/draft?category=random");
  }

  if (!visible) return null;

  const current = STEPS[step];
  const isLast = step === STEPS.length - 1;

  return (
    <Modal labelledBy="onboarding-title" onClose={dismiss}>
      <div className="w-full rounded-2xl border border-neutral-800 bg-neutral-950 p-6">
        {/* Progress dots */}
        <div className="mb-5 flex items-center justify-center gap-2">
          {STEPS.map((_, i) => (
            <div
              key={i}
              className={`h-1.5 rounded-full transition-all ${
                i === step ? "w-6 bg-brand-500" : i < step ? "w-1.5 bg-brand-500/50" : "w-1.5 bg-neutral-700"
              }`}
            />
          ))}
        </div>

        {/* Content */}
        <div className="mb-6 text-center">
          <span className="mb-3 block text-4xl">
            <EmojiIcon emoji={current.emoji} />
          </span>
          <h2 id="onboarding-title" className="mb-2 text-xl font-extrabold text-white">
            {current.title}
          </h2>
          <p className="text-sm leading-relaxed text-neutral-400">{current.description}</p>
        </div>

        {/* Buttons */}
        <div className="flex gap-2">
          {step > 0 && (
            <button
              onClick={() => setStep((s) => s - 1)}
              className="w-1/3 rounded-xl border border-neutral-700 bg-neutral-900 py-3 text-sm font-bold text-neutral-400 transition hover:bg-neutral-800"
            >
              Back
            </button>
          )}
          {isLast ? (
            <button
              onClick={playNow}
              className="flex-1 rounded-xl bg-brand-500 py-3 text-sm font-bold text-black transition hover:bg-brand-400 active:scale-[0.98]"
            >
              Play my first game <Icon name="arrow_forward" />
            </button>
          ) : (
            <button
              onClick={() => setStep((s) => s + 1)}
              className="flex-1 rounded-xl bg-brand-500 py-3 text-sm font-bold text-black transition hover:bg-brand-400 active:scale-[0.98]"
            >
              Next
            </button>
          )}
        </div>

        {/* Skip */}
        {!isLast && (
          <button
            onClick={dismiss}
            className="mt-3 w-full text-center text-xs text-neutral-600 transition hover:text-neutral-400"
          >
            Skip — I&apos;ll figure it out
          </button>
        )}
      </div>
    </Modal>
  );
}
