# ngxhist

Nginx access logs record one status code per request. The minute-level shape
of that stream is usually what matters once an error budget starts slipping,
but the default log format makes it awkward to read directly.

This tool reads an access log and buckets status codes per minute (or per
hour), printing a compact table. It is a small utility: no daemon, no
dependencies, no state.

## Behaviour

- Accepts the common and combined layouts; only the status and size fields
  are used
- `--by minute` (default) groups on the UTC minute, `--by hour` on the hour
- Status codes are folded into classes: 200, 300, 400, 500 by default
- `--classes 200,400,500` overrides the class list
- Each row reports the bucket key, request total, per-class counts and bytes
- Lines that do not parse are skipped and counted on stderr
- A byte field of `-` is treated as zero

## Usage

```sh
node --experimental-strip-types src/cli.ts access.log --by minute
```

```text
bucket            total    200    300    400    500    bytes
2024-10-10T13:55     41     36      1      3      1    28417
2024-10-10T13:56     38     33      0      4      1    26110
```

`--limit 10` keeps only the last ten buckets, which helps on large files.

## Caveats

- The whole file is read into memory; split very large logs first
- Bucket keys are UTC, so a local-time report needs a conversion step
- Only status classes are counted, not individual codes

## Tests

```sh
node --experimental-strip-types --test tests/
```
