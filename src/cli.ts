import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { DEFAULT_CLASSES, Histogram, type Granularity, type HistogramRow } from "./histogram.ts";
import { parseLines } from "./logparse.ts";

export interface CliOptions {
  readonly path: string;
  readonly granularity: Granularity;
  readonly classes: readonly number[];
  readonly limit: number;
}

export const USAGE =
  "usage: ngxhist <access.log> [--by minute|hour] [--classes 200,300,400,500] [--limit N]";

export function parseArgs(argv: readonly string[]): CliOptions | null {
  let path = "";
  let granularity: Granularity = "minute";
  let classes: readonly number[] = DEFAULT_CLASSES;
  let limit = 0;

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--by") {
      const value = argv[index + 1];
      if (value !== "minute" && value !== "hour") {
        return null;
      }
      granularity = value;
      index += 1;
    } else if (arg === "--classes") {
      const raw = argv[index + 1] ?? "";
      const parsed = raw.split(",").map((part) => Number(part.trim()));
      if (parsed.length === 0 || parsed.some((value) => !Number.isInteger(value))) {
        return null;
      }
      classes = parsed;
      index += 1;
    } else if (arg === "--limit") {
      const value = Number(argv[index + 1]);
      if (!Number.isInteger(value) || value < 0) {
        return null;
      }
      limit = value;
      index += 1;
    } else if (arg.startsWith("-")) {
      return null;
    } else if (path === "") {
      path = arg;
    } else {
      return null;
    }
  }

  if (path === "") {
    return null;
  }
  return { path, granularity, classes, limit };
}

export function formatHeader(classes: readonly number[]): string {
  const cells = classes.map((bucket) => String(bucket).padStart(5));
  return `${"bucket".padEnd(16)}  ${"total".padStart(5)}  ${cells.join("  ")}  ${"bytes".padStart(7)}`;
}

export function formatRow(row: HistogramRow, classes: readonly number[]): string {
  const cells = classes.map((bucket) => String(row.classes.get(bucket) ?? 0).padStart(5));
  return `${row.key}  ${String(row.total).padStart(5)}  ${cells.join("  ")}  ${String(row.bytes).padStart(7)}`;
}

export function run(argv: readonly string[]): number {
  const options = parseArgs(argv);
  if (options === null) {
    process.stderr.write(`${USAGE}\n`);
    return 2;
  }

  let text: string;
  try {
    text = readFileSync(resolve(options.path), "utf8");
  } catch {
    process.stderr.write(`cannot read ${options.path}\n`);
    return 1;
  }

  const { records, skipped } = parseLines(text);
  const histogram = new Histogram({ granularity: options.granularity, classes: options.classes });
  histogram.addAll(records);

  let rows = histogram.rows();
  if (options.limit > 0) {
    rows = rows.slice(-options.limit);
  }

  const lines = [formatHeader(options.classes), ...rows.map((row) => formatRow(row, options.classes))];
  process.stdout.write(`${lines.join("\n")}\n`);
  if (skipped > 0) {
    process.stderr.write(`skipped ${skipped} unparsed lines\n`);
  }
  return 0;
}

if (process.argv[1]?.endsWith("cli.ts")) {
  process.exitCode = run(process.argv.slice(2));
}
