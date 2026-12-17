import test from "node:test";
import assert from "node:assert/strict";

import { parseLine, parseLines } from "../src/logparse.ts";

test("blank lines are ignored without counting as skipped", () => {
  const { records, skipped } = parseLines("\n\n");
  assert.equal(records.length, 0);
  assert.equal(skipped, 0);
});

test("dash byte field becomes zero", () => {
  const record = parseLine(
    '10.0.0.1 - - [10/Oct/2024:00:00:00 +0000] "GET / HTTP/1.1" 304 -',
  );
  assert.equal(record?.bytes, 0);
  assert.equal(record?.status, 304);
});

test("unknown month names are rejected", () => {
  const line = '10.0.0.1 - - [10/Foo/2024:00:00:00 +0000] "GET / HTTP/1.1" 200 1';
  assert.equal(parseLine(line), null);
});
