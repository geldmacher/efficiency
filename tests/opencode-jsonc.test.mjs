import assert from "node:assert/strict";
import test from "node:test";
import { parse as parseJsonc } from "jsonc-parser";
import { parseOpenCodeJsonc } from "../scripts/lib/opencode-config.mjs";

function expectSameDocument(text) {
  const errors = [];
  const expected = parseJsonc(text, errors, { allowTrailingComma: true });
  assert.deepEqual(errors, [], text);
  assert.deepEqual(parseOpenCodeJsonc(text, "document"), expected);
}

test("OpenCode JSONC keeps commas and comment markers inside strings", () => {
  const comma = parseOpenCodeJsonc('{"skills":["a,]"]}', "comma");
  assert.deepEqual(comma, { skills: ["a,]"] });
  const comments = parseOpenCodeJsonc('{ "skills": ["a /* not a comment */ b", "https://example.com", "line // comment"] }', "comments");
  assert.deepEqual(comments, { skills: ["a /* not a comment */ b", "https://example.com", "line // comment"] });
  const trailing = parseOpenCodeJsonc('{ "skills": ["ok",], }', "trailing");
  assert.deepEqual(trailing, { skills: ["ok"] });
});

test("OpenCode JSONC aborts on an unclosed comment", () => {
  assert.throws(() => parseOpenCodeJsonc('{ "skills": ["ok"] } /* unclosed', "unclosed"), /invalid OpenCode JSONC: unclosed/);
  assert.throws(() => parseOpenCodeJsonc('{ "skills": [ /* never ends\n"ok"] }', "block"), /invalid OpenCode JSONC: block/);
});

test("local JSONC reader matches jsonc-parser on strings, escapes, trailing commas, and a BOM", () => {
  for (const text of [
    '{"skills":["a,]"]}',
    '{ "skills": ["a /* not a comment */ b", "https://example.com", "line // comment"] }',
    '{"quote":"say \\"hi\\" // still a string","block":"/* not */"}',
    '{\n  // leading comment\n  "skills": ["ok",],\n  "nested": { "values": [1, 2,], },\n}\n',
    '{"a":1,"b":[true,null,"x"]}',
    '{ /* note */ }',
    '{ /* keep // this */ "skills": ["a /* not a comment */ b"], }',
    '["a", // comment before the closer\n]',
    '["a", // line\n "b",]',
    '{"nested":{"k":[1,2,],},}',
    '{"escaped":"a\\"b","slashes":"// not comment"}',
    '{\n  // head\n  "skills": ["a\\"b", "c//d"],\n  /* block\n     // marker inside the block */\n  "commands": ["x",],\n}\n',
  ]) expectSameDocument(text);
  const bom = '\uFEFF{ "skills": ["bom",], }';
  const bomErrors = [];
  const bomDocument = parseJsonc(bom, bomErrors, { allowTrailingComma: true });
  assert.deepEqual(bomDocument, { skills: ["bom"] });
  assert.ok(bomErrors.length > 0, "jsonc-parser records the leading BOM and still returns the document");
  assert.deepEqual(parseOpenCodeJsonc(bom, "bom"), bomDocument);
  for (const [text, label] of [
    ['{ "skills": ["ok"] } /* unclosed', "unclosed"],
    ['{ "skills": [ /* never ends\n"ok"] }', "block"],
    ['{ "skills": ["ok"] ', "truncated"],
    ['{"skills": ["a",] "x": 1}', "comma-then-key"],
    ['{"skills": ["unterminated]}', "string"],
  ]) {
    const errors = [];
    parseJsonc(text, errors, { allowTrailingComma: true });
    assert.ok(errors.length > 0, label);
    assert.throws(() => parseOpenCodeJsonc(text, label), new RegExp(`invalid OpenCode JSONC: ${label}`));
  }
});
