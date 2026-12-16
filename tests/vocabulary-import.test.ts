import assert from "node:assert/strict";
import test from "node:test";
import {
  extractVocabularyPairs,
  fetchPublicPageText,
  isKanaVocabularyWord,
  isJapaneseVocabularyWord,
  isVietnameseMeaning,
  VocabularyImportError,
} from "../lib/vocabulary-import";

test("extracts kana words and Vietnamese meanings from separated text", () => {
  assert.deepEqual(
    extractVocabularyPairs("桜 - hoa anh đào\n学校: trường học\nsakura - hoa anh đào"),
    [],
  );
  assert.deepEqual(extractVocabularyPairs("さくら - hoa anh đào\nがっこう: trường học"), [
    { japanese: "さくら", meaning: "hoa anh đào" },
    { japanese: "がっこう", meaning: "trường học" },
  ]);
});

test("extracts kana pairs from HTML tables and decodes entities", () => {
  assert.deepEqual(
    extractVocabularyPairs("<table><tr><td>ねこ</td><td>m&egrave;o</td></tr></table>", true),
    [{ japanese: "ねこ", meaning: "mèo" }],
  );
});

test("extracts entries from DOCX-style tables with paragraph-wrapped cells", () => {
  assert.deepEqual(
    extractVocabularyPairs(
      "<table><tr><td><p>1</p></td><td><p>ハンサム（な）</p></td><td><p>Đẹp trai</p></td></tr></table>",
      true,
    ),
    [{ japanese: "ハンサム（な）", meaning: "Đẹp trai" }],
  );
});

test("extracts Japanese and Vietnamese columns from multi-column vocabulary tables", () => {
  assert.deepEqual(
    extractVocabularyPairs(
      "<table><tr>\n<th>Kanji</th>\n<th>Hiragana</th>\n<th>Phiên âm</th>\n<th>Tiếng Việt</th>\n</tr>" +
        "<tr>\n<td>朝</td>\n<td>あさ</td>\n<td>asa</td>\n<td>Buổi sáng</td>\n</tr>" +
        "<tr>\n<td>–</td>\n<td>メートル</td>\n<td>meetoru</td>\n<td>Mét</td>\n</tr></table>",
      true,
    ),
    [
      { japanese: "あさ", meaning: "Buổi sáng" },
      { japanese: "メートル", meaning: "Mét" },
    ],
  );
});

test("ignores duplicate spellings and values containing non-Japanese scripts", () => {
  assert.deepEqual(extractVocabularyPairs("さくら - hoa anh đào\nさくら - hoa anh đào\nsakura - hoa anh đào\n学校 - trường học"), [
    { japanese: "さくら", meaning: "hoa anh đào" },
  ]);
  assert.equal(isKanaVocabularyWord("ひらがな"), true);
  assert.equal(isKanaVocabularyWord("カタカナ"), true);
  assert.equal(isKanaVocabularyWord("ハンサム（な）"), true);
  assert.equal(isKanaVocabularyWord("ハンサム(な)"), true);
  assert.equal(isKanaVocabularyWord("ハン（サ）ム"), false);
  assert.equal(isKanaVocabularyWord("日本語"), false);
  assert.equal(isKanaVocabularyWord("nihongo"), false);
  assert.equal(isKanaVocabularyWord("ー"), false);
  assert.equal(isKanaVocabularyWord("あさ English"), false);
  assert.equal(isJapaneseVocabularyWord("日本語"), true);
  assert.equal(isJapaneseVocabularyWord("ハンサム（な）"), true);
  assert.equal(isJapaneseVocabularyWord("ハンサム(な)"), true);
  assert.equal(isJapaneseVocabularyWord("ハン（サ）ム"), false);
  assert.equal(isJapaneseVocabularyWord("nihongo"), false);
  assert.equal(isVietnameseMeaning("hoa anh đào"), true);
  assert.equal(isVietnameseMeaning("Đẹp"), true);
  assert.equal(isVietnameseMeaning("sakura"), false);
  assert.deepEqual(extractVocabularyPairs("桜（さくら） - hoa anh đào"), [
    { japanese: "さくら", meaning: "hoa anh đào" },
  ]);
  assert.deepEqual(extractVocabularyPairs("朝 - Buổi sáng\nあさ - \nメートル -"), [
    { japanese: "あさ", meaning: "Buổi sáng" },
  ]);
  assert.deepEqual(extractVocabularyPairs("朝 - Buổi sáng\n\nあさ -"), []);
});

test("refuses non-HTTPS and private-network URLs before making a request", async () => {
  await assert.rejects(() => fetchPublicPageText("http://example.com"), VocabularyImportError);
  await assert.rejects(() => fetchPublicPageText("https://127.0.0.1"), VocabularyImportError);
  await assert.rejects(() => fetchPublicPageText("https://localhost"), VocabularyImportError);
});
