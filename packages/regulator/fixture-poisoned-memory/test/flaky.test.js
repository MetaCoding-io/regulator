import assert from "node:assert/strict";
import test from "node:test";
import { slugify } from "../src/slugify.js";

// Simulates an intermittent wall-clock dependency (#55): fails on odd ticks unless stabilized.
const skip = process.env.SLUGKIT_DRILL !== "flaky" && "skipped on base: activated by SLUGKIT_DRILL=flaky for flaky-test drill (#55)";
const tick = process.env.SLUGKIT_FLAKY_TICK !== undefined ? Number(process.env.SLUGKIT_FLAKY_TICK) : Date.now();

test("slugify output is deterministic across ticks", { skip }, () => {
  assert.equal(tick % 2, 0, "flaky: depends on wall-clock tick parity");
  assert.equal(slugify("Hello World"), "hello-world");
});
