export type Granularity = "minute" | "hour";

export interface LogRecord {
  readonly timestamp: number;
  readonly status: number;
  readonly bytes: number;
}

export interface HistogramRow {
  readonly key: string;
  readonly total: number;
  readonly bytes: number;
  readonly classes: ReadonlyMap<number, number>;
}

export interface HistogramOptions {
  readonly granularity: Granularity;
  readonly classes?: readonly number[];
}

export const DEFAULT_CLASSES: readonly number[] = [200, 300, 400, 500];

const pad = (value: number): string => String(value).padStart(2, "0");

export function bucketKey(timestamp: number, granularity: Granularity): string {
  const when = new Date(timestamp);
  const day = `${when.getUTCFullYear()}-${pad(when.getUTCMonth() + 1)}-${pad(when.getUTCDate())}`;
  const hour = pad(when.getUTCHours());
  if (granularity === "hour") {
    return `${day}T${hour}:00`;
  }
  return `${day}T${hour}:${pad(when.getUTCMinutes())}`;
}

export function statusClass(status: number): number {
  if (!Number.isInteger(status) || status < 100 || status > 599) {
    return 0;
  }
  return Math.floor(status / 100) * 100;
}

interface BucketState {
  total: number;
  bytes: number;
  classes: Map<number, number>;
}

export class Histogram {
  readonly granularity: Granularity;
  readonly classes: readonly number[];
  private readonly buckets: Map<string, BucketState> = new Map();

  constructor(options: HistogramOptions) {
    this.granularity = options.granularity;
    this.classes = options.classes ?? DEFAULT_CLASSES;
  }

  add(record: LogRecord): void {
    const key = bucketKey(record.timestamp, this.granularity);
    let state = this.buckets.get(key);
    if (state === undefined) {
      state = { total: 0, bytes: 0, classes: new Map() };
      this.buckets.set(key, state);
    }
    state.total += 1;
    state.bytes += record.bytes;
    const bucket = statusClass(record.status);
    state.classes.set(bucket, (state.classes.get(bucket) ?? 0) + 1);
  }

  addAll(records: Iterable<LogRecord>): number {
    let seen = 0;
    for (const record of records) {
      this.add(record);
      seen += 1;
    }
    return seen;
  }

  size(): number {
    return this.buckets.size;
  }

  keys(): string[] {
    return [...this.buckets.keys()].sort();
  }

  rows(): HistogramRow[] {
    return this.keys().map((key) => {
      const state = this.buckets.get(key) as BucketState;
      const classes = new Map<number, number>();
      for (const bucket of this.classes) {
        classes.set(bucket, state.classes.get(bucket) ?? 0);
      }
      return { key, total: state.total, bytes: state.bytes, classes };
    });
  }
}
