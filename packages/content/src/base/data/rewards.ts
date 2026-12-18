import type { ChipColor, ChipValue } from "@brew/engine";

/** A single reward, as printed on the bonus die or a test tube. */
export type Reward =
  | { readonly kind: "vp"; readonly amount: number }
  | { readonly kind: "ruby"; readonly amount: number }
  | { readonly kind: "droplet"; readonly steps: number }
  | { readonly kind: "chip"; readonly color: ChipColor; readonly value: ChipValue };
