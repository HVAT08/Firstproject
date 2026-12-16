import assert from "node:assert/strict";
import test from "node:test";
import { extractVocabularyPairsFromFile } from "../lib/vocabulary-file-import";
import { VocabularyImportError } from "../lib/vocabulary-import";

test("extracts only kana words with Vietnamese meanings from TXT files", async () => {
  assert.deepEqual(
    await extractVocabularyPairsFromFile(
      "words.txt",
      Buffer.from("さくら - hoa anh đào\n学校 - trường học\nねこ - mèo\nsakura - hoa anh đào", "utf8"),
    ),
    [
      { japanese: "さくら", meaning: "hoa anh đào" },
      { japanese: "ねこ", meaning: "mèo" },
    ],
  );
});

test("reads quoted CSV cells and supports semicolon-delimited files", async () => {
  assert.deepEqual(
    await extractVocabularyPairsFromFile(
      "words.csv",
      Buffer.from('"Japanese";"Nghĩa"\r\n"がっこう";"trường học"\r\n"かな";"chữ ""kana"""', "utf8"),
    ),
    [
      { japanese: "がっこう", meaning: "trường học" },
      { japanese: "かな", meaning: 'chữ "kana"' },
    ],
  );
});

test("rejects unsupported, invalid, oversized, and malformed uploads", async () => {
  await assert.rejects(() => extractVocabularyPairsFromFile("words.doc", Buffer.from("content")), VocabularyImportError);
  await assert.rejects(() => extractVocabularyPairsFromFile("words.pdf", Buffer.from("not a PDF")), /PDF hợp lệ/);
  await assert.rejects(
    () => extractVocabularyPairsFromFile("words.txt", Buffer.alloc(10 * 1024 * 1024 + 1)),
    /10 MB/,
  );
  await assert.rejects(
    () => extractVocabularyPairsFromFile("words.csv", Buffer.from('"unclosed;cell', "utf8")),
    /ngoặc kép chưa được đóng/,
  );
  await assert.rejects(
    () => extractVocabularyPairsFromFile("kanji.txt", Buffer.from("学校 - trường học", "utf8")),
    /Không tìm thấy từ/,
  );
});
