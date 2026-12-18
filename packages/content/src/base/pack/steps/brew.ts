/**
 * Brewing (RULES_SPEC §5, R-BREW). Two steps share the same rules:
 * - `brew`: free mode, everyone draws at their own pace (R-BREW-1);
 * - `brewLockstep`: "stir the pot" (R-BREW-SYNC), always in the last round and
 *   in rounds 1–8 when house rule `lockstepRounds1to8` is on. Each tick, every
 *   active player commits "draw" or "stop"; draws resolve in turn order.
 *
 * Between draws a player may use the flask (R-BREW-5) or F11 on the white just
 * placed, and return set-aside red chips to the bag (R-BOOK-RED-2).
 */
import {
  type ActionDescriptor,
  type Json,
  type PlayerId,
  RuleViolation,
  type StepContext,
  type StepDef,
} from "@brew/engine";
import { ACTION, FORTUNE_EFFECTS, HOOK, STEP } from "../ids";
import { brewData, EMPTY_BLUE2, EMPTY_BREW, setBlue2Data, setBrewData } from "../playerData";

/** "Stir the pot" this round? (R-BREW-SYNC, OQ-18) */
export function isLockstepRound(ctx: StepContext): boolean {
  return ctx.round >= ctx.state.rounds || ctx.houseRules.lockstepRounds1to8;
}

function startBrewing(ctx: StepContext): void {
  for (const id of ctx.turnOrder()) {
    const p = ctx.player(id);
    setBrewData(p, EMPTY_BREW);
    setBlue2Data(p, EMPTY_BLUE2);
    ctx.runHook(HOOK.brewStart, id);
  }
}

function canUseFlask(ctx: StepContext, player: PlayerId): boolean {
  const p = ctx.player(player);
  return p.state.flaskFull && brewData(p).offer !== null;
}

function canSnapBack(ctx: StepContext, player: PlayerId): boolean {
  if (!ctx.state.roundEffects.includes(FORTUNE_EFFECTS.snapBack)) return false;
  const brew = brewData(ctx.player(player));
  return !brew.snapBackUsed && brew.offer !== null && brew.offer === brew.firstWhite;
}

/** Side actions allowed between draws, in both modes. */
function sideActions(ctx: StepContext, player: PlayerId): ActionDescriptor[] {
  const out: ActionDescriptor[] = [];
  if (canUseFlask(ctx, player)) out.push({ type: "step", name: ACTION.useFlask });
  if (canSnapBack(ctx, player)) out.push({ type: "step", name: ACTION.snapBack });
  const aside = ctx.player(player).state.setAside;
  if (aside.length > 0) out.push({ type: "step", name: ACTION.returnSetAside, payloads: aside });
  return out;
}

function handleSideAction(
  ctx: StepContext,
  player: PlayerId,
  name: string,
  payload: Json | undefined,
): boolean {
  const p = ctx.player(player);
  switch (name) {
    case ACTION.useFlask: {
      // R-BREW-5: return the white just drawn; the flask empties; keep drawing.
      if (!canUseFlask(ctx, player))
        throw new RuleViolation("ACTION_NOT_ALLOWED", "the flask can't be used now");
      const offer = brewData(p).offer as string;
      p.returnChipToBag(offer);
      p.setFlask(false);
      setBrewData(p, { offer: null });
      return true;
    }
    case ACTION.snapBack: {
      // F11: the first white may go back to the bag (once).
      if (!canSnapBack(ctx, player))
        throw new RuleViolation("ACTION_NOT_ALLOWED", "snap back can't be used now");
      p.returnChipToBag(brewData(p).offer as string);
      setBrewData(p, { offer: null, snapBackUsed: true });
      return true;
    }
    case ACTION.returnSetAside: {
      // R-BOOK-RED-2: set-aside chips may go back to the bag at any time.
      if (typeof payload !== "string" || !p.state.setAside.includes(payload))
        throw new RuleViolation("INVALID_PAYLOAD", "expected one of your set-aside chips");
      p.returnChipToBag(payload);
      return true;
    }
    default:
      return false;
  }
}

function draw(ctx: StepContext, player: PlayerId): void {
  const p = ctx.player(player);
  if (p.state.bag.length === 0)
    throw new RuleViolation("ACTION_NOT_ALLOWED", "your bag is empty; you can only stop");
  p.drawAndPlace();
}

function stop(ctx: StepContext, player: PlayerId): void {
  ctx.player(player).setStopped(true);
  ctx.markDone(player);
}

/** A player whose pot exploded can't draw any more (R-BREW-4). */
function syncExploded(ctx: StepContext): void {
  for (const id of ctx.step.involved) {
    if (!ctx.isDone(id) && ctx.player(id).state.exploded) ctx.markDone(id);
  }
}

export const brewStep: StepDef = {
  ...STEP.brew,
  kind: "simultaneous",
  appliesTo: (ctx) => !isLockstepRound(ctx),
  enter: startBrewing,
  actions(ctx, player) {
    const out: ActionDescriptor[] = [];
    if (ctx.player(player).state.bag.length > 0) out.push({ type: "step", name: ACTION.draw });
    out.push({ type: "step", name: ACTION.stop });
    return [...out, ...sideActions(ctx, player)];
  },
  onAction(ctx, player, name, payload) {
    if (name === ACTION.draw) draw(ctx, player);
    else if (name === ACTION.stop) stop(ctx, player);
    else if (!handleSideAction(ctx, player, name, payload))
      throw new RuleViolation("ACTION_NOT_ALLOWED", `unknown action ${name}`);
  },
  sync: syncExploded,
};

export const brewLockstepStep: StepDef = {
  ...STEP.brewLockstep,
  kind: "lockstep",
  appliesTo: isLockstepRound,
  enter: startBrewing,
  commitOptions(ctx, player) {
    return ctx.player(player).state.bag.length > 0 ? [ACTION.draw, ACTION.stop] : [ACTION.stop];
  },
  onCommits(ctx, commits) {
    // The start player calls the draw; everyone resolves in turn order.
    for (const id of ctx.turnOrder()) {
      const choice = commits[id];
      if (choice === ACTION.draw) draw(ctx, id);
      else if (choice === ACTION.stop) stop(ctx, id);
    }
  },
  actions: sideActions,
  onAction(ctx, player, name, payload) {
    if (!handleSideAction(ctx, player, name, payload))
      throw new RuleViolation("ACTION_NOT_ALLOWED", `${name} isn't allowed in "stir the pot"`);
  },
  sync: syncExploded,
};
