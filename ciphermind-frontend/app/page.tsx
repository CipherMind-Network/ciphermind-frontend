import Navbar from "@/components/Navbar";
import InferenceForm from "@/components/InferenceForm";
import { Database, KeyRound, ShieldCheck } from "lucide-react";
import type { LucideIcon } from "lucide-react";

type Feature = {
  icon: LucideIcon;
  title: string;
  description: string;
};

const FEATURES: Feature[] = [
  {
    icon: ShieldCheck,
    title: "Zero-Knowledge",
    description:
      "Prove financial outcomes without revealing the underlying inputs.",
  },
  {
    icon: KeyRound,
    title: "Wallet Native",
    description:
      "Sign and submit Soroban transactions directly from Freighter.",
  },
  {
    icon: Database,
    title: "On-chain Verified",
    description: "Proofs are verified by a Soroban contract on Stellar.",
  },
];

export default function Home() {
  return (
    <main className="relative min-h-screen overflow-hidden">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[32rem] bg-[radial-gradient(ellipse_at_top,rgba(139,92,246,0.18),transparent_60%)]"
      />

      <Navbar />

      <section className="mx-auto max-w-3xl px-6 pb-24 pt-16 text-center sm:pt-20">
        <p className="text-sm font-medium uppercase tracking-[0.2em] text-zinc-500">
          Private · Verifiable · On-chain
        </p>
        <h1 className="mt-4 text-4xl font-bold leading-tight tracking-tight sm:text-5xl">
          <span className="text-gradient">
            CipherMind: Verifiable AI on Stellar
          </span>
        </h1>
        <p className="mx-auto mt-5 max-w-xl text-base text-zinc-400">
          Connect your Freighter wallet, submit financial data for off-chain
          zero-knowledge proving, and settle the proof on Soroban.
        </p>

        <div className="mt-12">
          <InferenceForm />
        </div>

        <div className="mt-12 grid gap-4 sm:grid-cols-3">
          {FEATURES.map((feature) => (
            <div
              key={feature.title}
              className="rounded-2xl border border-white/5 bg-white/[0.02] p-5 text-left"
            >
              <feature.icon className="h-5 w-5 text-violet-400" />
              <h2 className="mt-3 text-sm font-semibold text-white">
                {feature.title}
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-zinc-500">
                {feature.description}
              </p>
            </div>
          ))}
        </div>
      </section>

      <footer className="border-t border-white/5 py-8 text-center text-xs text-zinc-600">
        Built for the Stellar network · Soroban + EZKL
      </footer>
    </main>
  );
}
