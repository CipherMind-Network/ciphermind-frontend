"use client";

import { useCallback, useEffect, useState } from "react";
import {
  getPublicKey,
  isConnected,
  requestAccess,
} from "@stellar/freighter-api";
import { Copy, Wallet } from "lucide-react";
import { cn } from "@/lib/utils";

function truncateKey(key: string): string {
  if (key.length <= 10) return key;
  return `${key.slice(0, 4)}…${key.slice(-4)}`;
}

export default function WalletButton() {
  const [publicKey, setPublicKey] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const connect = useCallback(async () => {
    setConnecting(true);
    setError(null);
    try {
      const connected = await isConnected();
      if (!connected) {
        setError(
          "Freighter is not installed. Install the browser extension and try again."
        );
        return;
      }
      const address = await requestAccess();
      if (address) setPublicKey(address);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not connect to Freighter."
      );
    } finally {
      setConnecting(false);
    }
  }, []);

  // Restore an existing connection on mount.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const connected = await isConnected();
        if (!connected || cancelled) return;
        const key = await getPublicKey();
        if (!cancelled && key) setPublicKey(key);
      } catch {
        // Freighter extension unavailable — stay in the disconnected state.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const copyKey = useCallback(async () => {
    if (!publicKey) return;
    try {
      await navigator.clipboard.writeText(publicKey);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard access unavailable.
    }
  }, [publicKey]);

  if (publicKey) {
    return (
      <button
        type="button"
        onClick={copyKey}
        title={`Copy ${publicKey}`}
        className="group inline-flex items-center gap-2.5 rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm font-medium text-zinc-200 backdrop-blur-xl transition hover:border-white/20 hover:bg-white/10"
      >
        <span className="relative flex h-2 w-2">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
        </span>
        <span className="font-mono text-zinc-100">{truncateKey(publicKey)}</span>
        {copied ? (
          <span className="text-xs text-emerald-400">Copied</span>
        ) : (
          <Copy className="h-3.5 w-3.5 text-zinc-500 transition group-hover:text-zinc-300" />
        )}
      </button>
    );
  }

  return (
    <div className="flex flex-col items-end gap-2">
      <button
        type="button"
        onClick={connect}
        disabled={connecting}
        className={cn(
          "inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-violet-500 to-cyan-500 px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-violet-500/20 transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
        )}
      >
        {connecting ? (
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
        ) : (
          <Wallet className="h-4 w-4" />
        )}
        {connecting ? "Connecting…" : "Connect Freighter"}
      </button>
      {error ? (
        <p className="max-w-xs text-right text-xs text-rose-400">{error}</p>
      ) : null}
    </div>
  );
}
