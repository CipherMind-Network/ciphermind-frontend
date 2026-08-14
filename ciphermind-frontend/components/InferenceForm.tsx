"use client";

import { useMemo, useState } from "react";
import { getPublicKey, signTransaction } from "@stellar/freighter-api";
import {
  BASE_FEE,
  Contract,
  Networks,
  TransactionBuilder,
  rpc,
} from "@stellar/stellar-sdk";
import { AlertCircle, Check, ExternalLink, Lock, Zap } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  CONTRACT_METHOD,
  encodeVerifyAndExecuteArgs,
  type FinancialInputs,
} from "@/lib/contract";

type ProofResponse = {
  proof: string;
  inputs: unknown;
  model_hash: string;
};

type Phase =
  | "idle"
  | "proving"
  | "building"
  | "signing"
  | "verifying"
  | "verified"
  | "error";

const STEPS = [
  { number: 1, label: "Off-chain Proving" },
  { number: 2, label: "Building Tx" },
  { number: 3, label: "Wallet Signing" },
  { number: 4, label: "Verified on Ledger" },
] as const;

function phaseToStep(phase: Phase): number {
  switch (phase) {
    case "proving":
      return 1;
    case "building":
      return 2;
    case "signing":
      return 3;
    case "verifying":
    case "verified":
      return 4;
    default:
      return 0;
  }
}

export default function InferenceForm() {
  const [annualIncome, setAnnualIncome] = useState("75000");
  const [creditUtilization, setCreditUtilization] = useState("30");
  const [debtRatio, setDebtRatio] = useState("25");
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState<string | null>(null);
  const [txHash, setTxHash] = useState<string | null>(null);

  const activeStep = phaseToStep(phase);
  const busy = phase !== "idle" && phase !== "verified" && phase !== "error";

  const explorerUrl = useMemo(() => {
    if (!txHash) return null;
    const network = process.env.NEXT_PUBLIC_STELLAR_NETWORK ?? "testnet";
    return `https://stellar.expert/explorer/${network}/tx/${txHash}`;
  }, [txHash]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setTxHash(null);

    const backendUrl =
      process.env.NEXT_PUBLIC_BACKEND_URL ?? "http://localhost:8000";
    const rpcUrl =
      process.env.NEXT_PUBLIC_SOROBAN_RPC_URL ??
      "https://soroban-testnet.stellar.org";
    const contractId = process.env.NEXT_PUBLIC_CONTRACT_ID;

    if (!contractId || contractId === "C...") {
      setError(
        "NEXT_PUBLIC_CONTRACT_ID is not configured. Add your deployed contract ID to .env.local."
      );
      setPhase("error");
      return;
    }

    // The public inputs are derived from the form values and reused for both
    // the off-chain proof and the on-chain call, keeping them consistent.
    const financialInputs: FinancialInputs = {
      annual_income: Number(annualIncome),
      credit_utilization_rate: Number(creditUtilization),
      debt_ratio: Number(debtRatio),
    };

    try {
      // 1. Off-chain proving via the EZKL backend.
      setPhase("proving");
      const response = await fetch(`${backendUrl}/api/generate-proof`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(financialInputs),
      });
      if (!response.ok) {
        throw new Error(`Proof backend responded with ${response.status}.`);
      }
      const proofResult = (await response.json()) as ProofResponse;

      // 2. Build the Soroban contract call transaction.
      setPhase("building");
      const publicKey = await getPublicKey();
      const server = new rpc.Server(rpcUrl, {
        allowHttp: rpcUrl.startsWith("http://"),
      });
      const sourceAccount = await server.getAccount(publicKey);
      const contract = new Contract(contractId);

      const tx = new TransactionBuilder(sourceAccount, {
        fee: BASE_FEE,
        networkPassphrase: Networks.TESTNET,
      })
        .addOperation(
          contract.call(
            CONTRACT_METHOD,
            ...encodeVerifyAndExecuteArgs(
              proofResult.proof,
              financialInputs,
              proofResult.model_hash
            )
          )
        )
        .setTimeout(30)
        .build();

      const prepared = await server.prepareTransaction(tx);

      // 3. Sign the prepared XDR with Freighter.
      setPhase("signing");
      const signedXdr = await signTransaction(prepared.toXDR(), {
        networkPassphrase: Networks.TESTNET,
        accountToSign: publicKey,
      });

      // 4. Submit to the RPC server and poll for finality.
      setPhase("verifying");
      const signedTx = TransactionBuilder.fromXDR(signedXdr, Networks.TESTNET);
      const sendResponse = await server.sendTransaction(signedTx);
      if (sendResponse.status === "ERROR") {
        throw new Error("Soroban RPC rejected the transaction.");
      }
      setTxHash(sendResponse.hash);

      let finalStatus: rpc.Api.GetTransactionStatus =
        rpc.Api.GetTransactionStatus.NOT_FOUND;
      for (let attempt = 0; attempt < 60; attempt += 1) {
        const txStatus = await server.getTransaction(sendResponse.hash);
        finalStatus = txStatus.status;
        if (
          finalStatus === rpc.Api.GetTransactionStatus.SUCCESS ||
          finalStatus === rpc.Api.GetTransactionStatus.FAILED
        ) {
          break;
        }
        await new Promise((resolve) => setTimeout(resolve, 1000));
      }

      if (finalStatus !== rpc.Api.GetTransactionStatus.SUCCESS) {
        throw new Error(
          `On-chain verification ended with status ${finalStatus}.`
        );
      }

      setPhase("verified");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unexpected error during inference."
      );
      setPhase("error");
    }
  }

  return (
    <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03] p-6 text-left shadow-2xl shadow-black/40 backdrop-blur-xl sm:p-8">
      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="flex items-center gap-2 text-sm font-medium text-zinc-400">
          <Lock className="h-4 w-4" />
          <span>Private inference — your data stays in your wallet session</span>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Field
            label="Annual Income"
            id="annual-income"
            value={annualIncome}
            onChange={setAnnualIncome}
            disabled={busy}
            min="0"
            step="1000"
          />
          <Field
            label="Credit Utilization Rate"
            id="credit-utilization"
            value={creditUtilization}
            onChange={setCreditUtilization}
            disabled={busy}
            min="0"
            max="100"
            step="0.1"
            suffix="%"
          />
          <Field
            label="Debt Ratio"
            id="debt-ratio"
            value={debtRatio}
            onChange={setDebtRatio}
            disabled={busy}
            min="0"
            max="100"
            step="0.1"
            suffix="%"
          />
        </div>

        <button
          type="submit"
          disabled={busy}
          className={cn(
            "inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-500 to-cyan-500 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-violet-500/20 transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
          )}
        >
          {busy ? (
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
          ) : (
            <Zap className="h-4 w-4" />
          )}
          {busy ? "Processing…" : "Generate Proof & Verify"}
        </button>
      </form>

      {/* Progress indicators */}
      <div className="mt-8">
        <ol className="space-y-3">
          {STEPS.map((step) => {
            const done = activeStep > step.number;
            const current = activeStep === step.number;
            return (
              <li key={step.number} className="flex items-center gap-3">
                <StepBadge number={step.number} done={done} current={current} />
                <span
                  className={cn(
                    "text-sm transition",
                    current
                      ? "text-white"
                      : done
                        ? "text-zinc-300"
                        : "text-zinc-600"
                  )}
                >
                  {step.label}
                </span>
                {current ? (
                  <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-violet-400/40 border-t-violet-400" />
                ) : null}
              </li>
            );
          })}
        </ol>
      </div>

      {/* Result */}
      {phase === "verified" && explorerUrl ? (
        <div className="mt-6 flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
          <Check className="h-4 w-4" />
          <span>Verified on ledger.</span>
          <a
            href={explorerUrl}
            target="_blank"
            rel="noreferrer"
            className="ml-auto inline-flex items-center gap-1 font-medium text-emerald-200 underline-offset-4 hover:underline"
          >
            View tx <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      ) : null}

      {/* Error */}
      {error ? (
        <div className="mt-6 flex items-start gap-2 rounded-xl border border-rose-500/20 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}
    </div>
  );
}

function Field(props: {
  label: string;
  id: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  min?: string;
  max?: string;
  step?: string;
  suffix?: string;
}) {
  return (
    <label htmlFor={props.id} className="block">
      <span className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-zinc-500">
        {props.label}
      </span>
      <div className="relative">
        <input
          id={props.id}
          type="number"
          inputMode="decimal"
          min={props.min}
          max={props.max}
          step={props.step}
          value={props.value}
          disabled={props.disabled}
          onChange={(event) => props.onChange(event.target.value)}
          className="w-full rounded-xl border border-white/10 bg-zinc-900/60 px-4 py-2.5 text-sm text-white placeholder-zinc-600 outline-none transition focus:border-violet-400/60 focus:ring-2 focus:ring-violet-500/20 disabled:opacity-50"
        />
        {props.suffix ? (
          <span className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-sm text-zinc-500">
            {props.suffix}
          </span>
        ) : null}
      </div>
    </label>
  );
}

function StepBadge(props: {
  number: number;
  done: boolean;
  current: boolean;
}) {
  return (
    <span
      className={cn(
        "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold transition",
        props.done
          ? "border-emerald-400/40 bg-emerald-400/10 text-emerald-300"
          : props.current
            ? "border-violet-400/60 bg-violet-400/10 text-violet-300"
            : "border-white/10 bg-white/5 text-zinc-600"
      )}
    >
      {props.done ? <Check className="h-3.5 w-3.5" /> : props.number}
    </span>
  );
}
