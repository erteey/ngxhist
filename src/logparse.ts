export interface ParsedRecord {
  readonly timestamp: number;
  readonly status: number;
  readonly bytes: number;
  readonly request: string;
}

const MONTH_INDEX: Record<string, number> = {
  Jan: 0,
  Feb: 1,
  Mar: 2,
  Apr: 3,
  May: 4,
  Jun: 5,
  Jul: 6,
  Aug: 7,
  Sep: 8,
  Oct: 9,
  Nov: 10,
  Dec: 11,
};

const LINE_PATTERN = /^\S+ \S+ \S+ \[([^\]]+)\] "([^"]*)" (\d{3}) (\d+|-)(?: |$)/;

const STAMP_PATTERN = /^(\d{2})\/([A-Za-z]{3})\/(\d{4}):(\d{2}):(\d{2}):(\d{2}) ([+-])(\d{2})(\d{2})$/;

export function parseTimestamp(raw: string): number | null {
  const parts = STAMP_PATTERN.exec(raw.trim());
  if (parts === null) {
    return null;
  }
  const month = MONTH_INDEX[parts[2]];
  if (month === undefined) {
    return null;
  }
  const offsetMinutes = Number(parts[8]) * 60 + Number(parts[9]);
  const sign = parts[7] === "-" ? -1 : 1;
  const utc = Date.UTC(
    Number(parts[3]),
    month,
    Number(parts[1]),
    Number(parts[4]),
    Number(parts[5]),
    Number(parts[6]),
  );
  return utc - sign * offsetMinutes * 60_000;
}

export function parseLine(line: string): ParsedRecord | null {
  const trimmed = line.trim();
  if (trimmed === "") {
    return null;
  }
  const parts = LINE_PATTERN.exec(trimmed);
  if (parts === null) {
    return null;
  }
  const timestamp = parseTimestamp(parts[1]);
  if (timestamp === null) {
    return null;
  }
  const bytes = parts[4] === "-" ? 0 : Number(parts[4]);
  return { timestamp, status: Number(parts[3]), bytes, request: parts[2] };
}

export function parseLines(text: string): { records: ParsedRecord[]; skipped: number } {
  const records: ParsedRecord[] = [];
  let skipped = 0;
  for (const line of text.split("\n")) {
    const record = parseLine(line);
    if (record === null) {
      if (line.trim() !== "") {
        skipped += 1;
      }
      continue;
    }
    records.push(record);
  }
  return { records, skipped };
}
