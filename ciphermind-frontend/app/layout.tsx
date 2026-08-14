import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CipherMind — Verifiable AI on Stellar",
  description:
    "Connect your Freighter wallet, submit financial data for off-chain ZK proving, and verify the result on Soroban.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
