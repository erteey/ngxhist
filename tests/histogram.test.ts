import test from "node:test";
import assert from "node:assert/strict";

import { Histogram, bucketKey, statusClass } from "../src/histogram.ts";
import { parseLine, parseLines, parseTimestamp } from "../src/logparse.ts";

const SAMPLE = [
  '127.0.0.1 - - [10/Oct/2024:13:55:01 +0000] "GET /a HTTP/1.1" 200 512 "-" "curl/8.5.0"',
  '127.0.0.1 - - [10/Oct/2024:13:55:44 +0000] "GET /b HTTP/1.1" 404 128 "-" "curl/8.5.0"',
  '127.0.0.1 - - [10/Oct/2024:13:56:02 +0000] "POST /c HTTP/1.1" 500 - "-" "curl/8.5.0"',
  "not a log line",
].join("\n");

test("bucketKey groups by minute and hour", () => {
  const stamp = Date.UTC(2024, 9, 10, 13, 55, 1);
  assert.equal(bucketKey(stamp, "minute"), "2024-10-10T13:55");
  assert.equal(bucketKey(stamp, "hour"), "2024-10-10T13:00");
});

test("statusClass folds codes into hundreds", () => {
  assert.equal(statusClass(204), 200);
  assert.equal(statusClass(503), 500);
  assert.equal(statusClass(42), 0);
});

test("parseTimestamp honours the utc offset", () => {
  const base = parseTimestamp("10/Oct/2024:13:55:36 +0000");
  const shifted = parseTimestamp("10/Oct/2024:15:55:36 +0200");
  assert.equal(base, shifted);
});

test("histogram counts totals and classes", () => {
  const { records, skipped } = parseLines(SAMPLE);
  assert.equal(records.length, 3);
  assert.equal(skipped, 1);
  const histogram = new Histogram({ granularity: "minute" });
  assert.equal(histogram.addAll(records), 3);
  const rows = histogram.rows();
  assert.equal(rows.length, 2);
  assert.equal(rows[0].total, 2);
  assert.equal(rows[0].classes.get(400), 1);
  assert.equal(rows[1].bytes, 0);
});

test("parseLine rejects malformed rows", () => {
  assert.equal(parseLine(""), null);
  assert.equal(parseLine('127.0.0.1 - - [bad] "GET / HTTP/1.1" 200 12'), null);
});
