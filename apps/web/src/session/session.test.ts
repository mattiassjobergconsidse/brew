import { describe, expect, it } from "vitest";
import { appId, netModeFrom, turnServers } from "./config";
import { type KeyValue, loadProfile, playerToken, saveProfile } from "./identity";
import { routeOf } from "./route";

function memory(): KeyValue & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
}
const broken: KeyValue = {
  getItem: () => {
    throw new Error("denied");
  },
  setItem: () => {
    throw new Error("denied");
  },
};

describe("network config", () => {
  it("uses WebRTC unless net=tabs", () => {
    expect(netModeFrom(new URLSearchParams(""))).toBe("p2p");
    expect(netModeFrom(new URLSearchParams("net=tabs"))).toBe("tabs");
    expect(netModeFrom(new URLSearchParams("net=x"))).toBe("p2p");
  });

  it("derives the app ID from the site address", () => {
    expect(appId({ host: "x.github.io", pathname: "/brew/" })).toBe("brygd:x.github.io/brew/");
  });

  it("reads TURN servers from the env", () => {
    expect(turnServers({})).toEqual([]);
    expect(turnServers({ VITE_TURN_URLS: " , " })).toEqual([]);
    expect(turnServers({ VITE_TURN_URLS: "turn:a:3478, turns:b:443" })).toEqual([
      { urls: ["turn:a:3478", "turns:b:443"] },
    ]);
    expect(
      turnServers({ VITE_TURN_URLS: "turn:a", VITE_TURN_USERNAME: "u", VITE_TURN_CREDENTIAL: "p" }),
    ).toEqual([{ urls: ["turn:a"], username: "u", credential: "p" }]);
  });
});

describe("identity", () => {
  it("keeps one token per device, per tab in tabs mode", () => {
    const local = memory();
    const session = memory();
    const a = playerToken("p2p", { local, session });
    expect(a.length).toBeGreaterThanOrEqual(16);
    expect(playerToken("p2p", { local, session })).toBe(a);
    const tab = playerToken("tabs", { local, session });
    expect(tab).not.toBe(a);
    expect(session.data.get("brygd.token")).toBe(tab);
    // Storage that throws (private mode): still a token, just not kept.
    expect(playerToken("p2p", { local: broken })).toHaveLength(32);
  });

  it("remembers name and colour, ignoring junk", () => {
    const store = memory();
    expect(loadProfile(store)).toEqual({ name: "", color: null });
    saveProfile({ name: "Alva", color: "green" }, store);
    expect(loadProfile(store)).toEqual({ name: "Alva", color: "green" });
    store.setItem("brygd.profile", '{"name": 5, "color": "pink"}');
    expect(loadProfile(store)).toEqual({ name: "", color: null });
    store.setItem("brygd.profile", "{oops");
    expect(loadProfile(store)).toEqual({ name: "", color: null });
    expect(loadProfile(broken)).toEqual({ name: "", color: null });
    saveProfile({ name: "x", color: null }, broken);
  });
});

describe("routeOf", () => {
  const pc = (reports: Record<string, unknown>[]) => ({
    getStats: async () => ({
      forEach: (fn: (r: Record<string, unknown>) => void) => {
        for (const r of reports) fn(r);
      },
    }),
  });
  const ends = (local: string, remote: string) => [
    { id: "L", type: "local-candidate", candidateType: local },
    { id: "R", type: "remote-candidate", candidateType: remote },
  ];

  it("reads the selected pair from the transport (Chrome, Safari)", async () => {
    const pair = { id: "P", type: "candidate-pair", localCandidateId: "L", remoteCandidateId: "R" };
    const transport = { id: "T", type: "transport", selectedCandidatePairId: "P" };
    expect(await routeOf(pc([transport, pair, ...ends("host", "srflx")]))).toBe("direct");
    expect(await routeOf(pc([transport, pair, ...ends("relay", "srflx")]))).toBe("relayed");
  });

  it("reads a selected or nominated pair (Firefox)", async () => {
    const selected = {
      id: "P",
      type: "candidate-pair",
      selected: true,
      localCandidateId: "L",
      remoteCandidateId: "R",
    };
    expect(await routeOf(pc([selected, ...ends("srflx", "relay")]))).toBe("relayed");
    const nominated = { ...selected, selected: undefined, nominated: true, state: "succeeded" };
    expect(await routeOf(pc([nominated, ...ends("host", "host")]))).toBe("direct");
  });

  it("is unknown without stats, a pair or its candidates", async () => {
    expect(await routeOf(null)).toBe("unknown");
    expect(await routeOf({})).toBe("unknown");
    expect(await routeOf(pc([]))).toBe("unknown");
    expect(
      await routeOf(
        pc([{ id: "P", type: "candidate-pair", selected: true, localCandidateId: "L" }]),
      ),
    ).toBe("unknown");
    expect(await routeOf({ getStats: () => Promise.reject(new Error("closed")) })).toBe("unknown");
  });
});
