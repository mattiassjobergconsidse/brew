/** The base pack's public table data (Phase 11): only what everyone at the table can see. */
import { viewFor } from "@brew/engine";
import { describe, expect, it } from "vitest";
import { BASE_PACK_ID } from "../packId";
import {
  act,
  brewChips,
  edit,
  newGame,
  playUntil,
  REGISTRY,
  stepAction,
} from "./__tests__/harness";
import { STEP } from "./pack/ids";
import { type BaseTableView, baseTableView } from "./pack/view";

const table = (s: Parameters<typeof baseTableView>[0]): BaseTableView => baseTableView(s);

describe("base table view", () => {
  it("has no scoring before evaluation, then each pot's scoring space", () => {
    let s = newGame();
    expect(table(s).scoring).toBeNull();
    s = brewChips(s, "ann", ["orange-1", "white-1"]);
    s = playUntil(s, (x) => x.step?.id === STEP.scoreAndShop.id).state;
    const scoring = table(s).scoring;
    expect(scoring?.["ann"]?.last).toBe(s.players["ann"]?.cauldron.at(-1)?.index);
    expect(scoring?.["ann"]?.space.kind).toBe("bubble");
    expect(scoring?.["ann"]?.mustChoose).toBe(false);
    expect(scoring?.["bo"]).toBeDefined();
  });

  it("marks an exploded pot that must choose, and the shop phase", () => {
    let s = newGame();
    s = brewChips(s, "ann", ["white-3", "white-3", "white-2"]);
    expect(s.players["ann"]?.exploded).toBe(true);
    s = playUntil(s, (x) => x.step?.id === STEP.scoreAndShop.id).state;
    const t = table(s);
    expect(t.scoring?.["ann"]?.mustChoose).toBe(true);
    expect(t.scoring?.["ann"]?.protected).toBe(false);
    expect(t.shop["ann"]).toBe("choose");
    const shop = act(s, stepAction("ann", "chooseShop")).state;
    expect(table(shop).shop["ann"]).toBe("shop");
  });

  it("lists prices only for books in play (yellow from round 2, purple from 3)", () => {
    const r1 = table(newGame());
    expect(Object.keys(r1.prices).sort()).toEqual(["black", "blue", "green", "orange", "red"]);
    expect(r1.prices.orange?.[1]).toBe(3);
    const r3 = table(
      edit(newGame(), (d) => {
        d.round = 3;
      }),
    );
    expect(Object.keys(r3.prices)).toContain("yellow");
    expect(Object.keys(r3.prices)).toContain("purple");
  });

  it("shows the final result once the game is over, and never the fortune deck", () => {
    let s = edit(newGame(), (d) => {
      d.round = 9;
    });
    expect(table(s).result).toBeNull();
    s = playUntil(s, (x) => x.status === "finished").state;
    const result = table(s).result;
    expect(result?.map((r) => r.player).sort()).toEqual(["ann", "bo"]);
    expect(result?.[0]?.place).toBe(1);
    const v = viewFor(s, "ann", REGISTRY);
    expect(v.packs[BASE_PACK_ID]).toEqual(JSON.parse(JSON.stringify(table(s))));
    expect(JSON.stringify(v.packs)).not.toContain("deck");
  });
});
