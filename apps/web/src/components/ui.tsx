/**
 * Small styled building blocks (STYLE_GUIDE: wood surroundings, parchment
 * panels, gold accents, buttons ≥ 18 px). Phase 9 replaces the art; these
 * stay the layout primitives.
 */

import type { PlayerColor } from "@brew/engine";
import type { ButtonHTMLAttributes, ReactNode } from "react";

type Variant = "primary" | "secondary" | "quiet" | "danger";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-gold-400 text-wood-900 shadow-md hover:bg-gold-300 disabled:bg-parch-300",
  secondary: "bg-wood-700 text-parch-100 shadow-md hover:bg-wood-500 disabled:opacity-50",
  quiet: "bg-transparent text-gold-800 underline underline-offset-4 hover:text-wood-900",
  danger: "bg-transparent text-ruby underline underline-offset-4",
};

export function Button({
  variant = "primary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }): ReactNode {
  return (
    <button
      type="button"
      {...props}
      className={`min-h-12 rounded-xl px-5 py-2 font-ui text-lg font-extrabold disabled:cursor-not-allowed ${VARIANTS[variant]} ${className}`}
    />
  );
}

export function Panel({
  title,
  children,
  className = "",
}: {
  title?: ReactNode;
  children: ReactNode;
  className?: string;
}): ReactNode {
  return (
    <section className={`parchment p-5 sm:p-6 ${className}`}>
      {title ? (
        <h2 className="m-0 mb-3 font-display text-2xl font-normal text-wood-900">{title}</h2>
      ) : null}
      <div className="relative">{children}</div>
    </section>
  );
}

const PLAYER_BG: Record<PlayerColor, string> = {
  yellow: "bg-p-yellow",
  blue: "bg-p-blue",
  green: "bg-p-green",
  red: "bg-p-red",
};

/** A round swatch in a player's colour (with a text label for screen readers). */
export function ColorDot({
  color,
  label,
  size = 6,
}: {
  color: PlayerColor | null;
  label: string;
  size?: number;
}): ReactNode {
  return (
    <span
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
      className={`inline-block shrink-0 rounded-full border-2 border-wood-900 ${color ? PLAYER_BG[color] : "bg-parch-300"}`}
      style={{ width: `${size * 4}px`, height: `${size * 4}px` }}
    />
  );
}

/** Connection dot: green when connected, grey when not. */
export function StatusDot({ online, label }: { online: boolean; label: string }): ReactNode {
  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      className={`inline-block h-3 w-3 shrink-0 rounded-full ${online ? "bg-chip-green" : "bg-ink-600/40"}`}
    />
  );
}

export function Notice({
  tone = "info",
  children,
}: {
  tone?: "info" | "warn" | "error";
  children: ReactNode;
}): ReactNode {
  const tones = {
    info: "border-broth-700 bg-broth-100 text-ink-900",
    warn: "border-gold-600 bg-gold-300/40 text-ink-900",
    error: "border-ruby bg-ruby-hi/15 text-ink-900",
  };
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`rounded-xl border-2 px-4 py-3 font-ui text-base ${tones[tone]}`}
    >
      {children}
    </div>
  );
}

export const selectClass =
  "min-h-11 rounded-lg border-2 border-wood-500 bg-parch-100 px-3 font-ui text-base text-ink-900";
export const inputClass =
  "min-h-12 w-full rounded-lg border-2 border-wood-500 bg-parch-100 px-3 font-ui text-lg text-ink-900";
export const labelClass = "font-ui text-base font-extrabold text-wood-900";
