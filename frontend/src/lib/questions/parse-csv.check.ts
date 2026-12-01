// Run: node --experimental-strip-types src/lib/questions/parse-csv.check.ts
import assert from "node:assert/strict";
// @ts-expect-error -- Node's type stripping needs the .ts extension; tsconfig doesn't enable allowImportingTsExtensions
import { parseCSV } from "./parse-csv.ts";

assert.deepEqual(parseCSV("a,b\n1,2"), [["a", "b"], ["1", "2"]]);
assert.deepEqual(parseCSV('x,"a, b",y'), [["x", "a, b", "y"]], "quoted comma");
assert.deepEqual(parseCSV('"say ""hi""",z'), [['say "hi"', "z"]], "escaped quotes");
assert.deepEqual(
  parseCSV('"line1\nline2",z\r\nnext,row\n'),
  [["line1\nline2", "z"], ["next", "row"]],
  "embedded newline + CRLF + trailing newline"
);
assert.deepEqual(parseCSV("a,,\n\n"), [["a", "", ""], [""]], "empty fields and blank line");
assert.deepEqual(parseCSV(""), []);

console.log("parse-csv: all checks passed");
