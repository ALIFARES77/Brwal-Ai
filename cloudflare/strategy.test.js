import test from "node:test";
import assert from "node:assert/strict";
import { rankDraft } from "./strategy.js";

test("pick recommendations exclude confirmed allies, enemies and bans", () => {
  const result = rankDraft({
    mode: "Knockout",
    mapTrait: "open",
    allies: ["Gene"],
    enemies: ["Bull"],
    banned: ["Piper"]
  });
  assert.equal(result.pick.length, 3);
  const names = result.pick.map(x => x.name);
  for (const excluded of ["Gene", "Bull", "Piper"]) assert.equal(names.includes(excluded), false);
});

test("counter and synergy signals affect draft scoring", () => {
  const result = rankDraft({
    mode: "Hot Zone",
    mapTrait: "walls",
    allies: ["Gene"],
    enemies: ["Bull"],
    banned: []
  });
  const spike = result.pick.find(x => x.name === "Spike");
  assert.ok(spike);
  assert.ok(spike.synergy > 0);
  assert.ok(spike.counters > 0);
});

test("ban recommendations return three entries and omit already banned characters", () => {
  const result = rankDraft({
    mode: "Brawl Ball",
    mapTrait: "bushes",
    allies: [],
    enemies: [],
    banned: ["Bull"]
  });
  assert.equal(result.ban.length, 3);
  assert.equal(result.ban.some(x => x.name === "Bull"), false);
});
