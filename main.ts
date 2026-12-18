// Flatten a JSON array of objects into one CSV table.
//
// Nested plain objects become dotted column names (a.b.c); every
// other value is one cell: strings as themselves, numbers and
// booleans in JavaScript's own spelling, arrays as compact JSON,
// null as an empty cell that still names its column. Columns are
// every name any row has, sorted with JavaScript's default string
// order; a field is quoted only when it holds a comma, a quote, an
// LF or a CR, with inner quotes doubled. Maps keyed by the full
// column name keep __proto__ and constructor keys safe.
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const NEEDS_QUOTE = /[",\n\r]/;

function field(s) {
  return NEEDS_QUOTE.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

function cellText(v) {
  if (v === null) return "";
  const t = typeof v;
  if (t === "string") return v;
  if (t === "number" || t === "boolean") return String(v);
  return JSON.stringify(v);
}

function isPlainObject(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

function solve(text) {
  const rows = JSON.parse(text);
  const flatRows = [];
  const columnSet = new Set();
  for (const row of rows) {
    const cells = new Map();
    const stack = [[row, ""]];
    while (stack.length) {
      const [obj, prefix] = stack.pop();
      for (const key of Object.keys(obj)) {
        const name = prefix ? prefix + "." + key : key;
        const v = obj[key];
        if (isPlainObject(v)) {
          stack.push([v, name]);
        } else {
          cells.set(name, cellText(v));
          columnSet.add(name);
        }
      }
    }
    flatRows.push(cells);
  }
  const columns = [...columnSet].sort(); // default order: UTF-16 code units
  const lines = [columns.map(field).join(",")];
  for (const cells of flatRows) {
    const parts = new Array(columns.length);
    for (let i = 0; i < columns.length; i++) {
      const v = cells.get(columns[i]);
      parts[i] = v === undefined ? "" : field(v);
    }
    lines.push(parts.join(","));
  }
  return lines.join("\n") + "\n";
}

const args = process.argv.slice(2);
if (args.length >= 2) {
  writeFileSync(args[1], solve(readFileSync(args[0], "utf8")));
} else {
  const inDir = process.env.MAKEFUN_INPUT_DIR || "/input";
  const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
  if (existsSync(inDir)) {
    mkdirSync(outDir, { recursive: true });
    for (const name of readdirSync(inDir).sort()) {
      if (name.endsWith(".in")) {
        writeFileSync(join(outDir, name.slice(0, -3) + ".out"), solve(readFileSync(join(inDir, name), "utf8")));
      }
    }
  } else {
    process.stdout.write(solve(readFileSync(0, "utf8")));
  }
}
