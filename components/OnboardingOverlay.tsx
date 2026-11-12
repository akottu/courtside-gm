"use client";

import { useState, useEffect } from "react";

const STORAGE_KEY = "cgm-onboarded";

const STEPS = [
  {
    emoji: "🏀",
    title: "Pick a Pool",
    description: "Choose from 70+ player pools — NBA legends, decade stars, team legends, and more. Each pool has its own set of players to draft.",
  },
  {
    emoji: "💰",
    title: "Bid on Players",
    description: "You and your opponent each get $25. Bid on players in a blind auction — neither side sees the other's bid. Highest bid wins the player.",
  },
  {
    emoji: "🏆",
    title: "Win the Series",
    description: "Your 5-player roster faces off in a best-of-7 series. Higher-rated teams have an edge, but upsets happen. Chemistry and position fit matter!",
  },
];

export default function OnboardingOverlay() {
  const [visible, setVisible] = useState(false);
  const [step, setStep] = useState(0);

  useEffect(() => {
    try {
      if (!localStorage.getItem(STORAGE_KEY)) {
        setVisible(true);
      }
    } catch {}
  }, []);

  function dismiss() {
    setVisible(false);
    try {
      localStorage.setItem(STORAGE_KEY, "1");
    } catch {}
  }

  if (!visible) return null;

  const current = STEPS[step];
  const isLast = step === STEPS.length - 1;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm">
      <div className="mx-4 w-full max-w-sm rounded-2xl border border-neutral-800 bg-neutral-950 p-6">
        {/* Progress dots */}
        <div className="mb-5 flex items-center justify-center gap-2">
          {STEPS.map((_, i) => (
            <div
              key={i}
              className={`h-1.5 rounded-full transition-all ${
                i === step ? "w-6 bg-amber-500" : "w-1.5 bg-neutral-700"
              }`}
            />
          ))}
        </div>

        {/* Content */}
        <div className="mb-6 text-center">
          <span className="mb-3 block text-4xl">{current.emoji}</span>
          <h2 className="mb-2 text-xl font-extrabold text-white">{current.title}</h2>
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
              onClick={dismiss}
              className="flex-1 rounded-xl bg-amber-500 py-3 text-sm font-bold text-black transition hover:bg-amber-400 active:scale-[0.98]"
            >
              Let&apos;s Go!
            </button>
          ) : (
            <button
              onClick={() => setStep((s) => s + 1)}
              className="flex-1 rounded-xl bg-amber-500 py-3 text-sm font-bold text-black transition hover:bg-amber-400 active:scale-[0.98]"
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
            Skip tutorial
          </button>
        )}
      </div>
    </div>
  );
}
