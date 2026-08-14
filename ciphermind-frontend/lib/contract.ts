import { nativeToScVal, xdr } from "@stellar/stellar-sdk";

/** Method exposed by the deployed Soroban verifier contract. */
export const CONTRACT_METHOD = "verify_and_execute";

/**
 * Fixed-point scale applied to the three financial inputs so decimals survive
 * the i128 on-chain encoding.
 *
 *   1e6  =>  values are expressed in micro-units
 *           (e.g. 30.5%  -> 30_500_000,  75000.00 -> 75_000_000_000)
 *
 * This must match the scale the circuit uses for its public inputs. Change
 * this single constant if the deployed contract expects a different one.
 */
export const INPUT_SCALE = 1_000_000;

/** The three financial inputs consumed by the verifier circuit. */
export type FinancialInputs = {
  annual_income: number;
  credit_utilization_rate: number;
  debt_ratio: number;
};

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.replace(/^0x/i, "");
  const bytes = new Uint8Array(clean.length / 2);
  for (let i = 0; i < bytes.length; i += 1) {
    bytes[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

/** Encode a fixed-point decimal as an on-chain i128. */
function toI128(value: number): xdr.ScVal {
  return nativeToScVal(Math.round(value * INPUT_SCALE), { type: "i128" });
}

/**
 * Build the SCVal arguments for the contract invocation:
 *
 *   verify_and_execute(
 *     proof: Bytes,          // serialized ZK proof
 *     inputs: Vec<i128>,     // [annual_income, credit_utilization_rate, debt_ratio]
 *     model_hash: BytesN<32> // 32-byte model commitment
 *   )
 *
 * If the deployed contract exposes a different signature, this is the single
 * function to update.
 */
export function encodeVerifyAndExecuteArgs(
  proof: string,
  inputs: FinancialInputs,
  modelHash: string,
): xdr.ScVal[] {
  const modelHashBytes = hexToBytes(modelHash);
  if (modelHashBytes.length !== 32) {
    throw new Error(
      `model_hash must be 32 bytes (64 hex chars); received ${modelHashBytes.length} bytes.`
    );
  }

  return [
    nativeToScVal(hexToBytes(proof)), // Bytes
    xdr.ScVal.scvVec([
      toI128(inputs.annual_income),
      toI128(inputs.credit_utilization_rate),
      toI128(inputs.debt_ratio),
    ]), // Vec<i128>
    nativeToScVal(modelHashBytes), // BytesN<32>
  ];
}
