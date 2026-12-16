import assert from "node:assert/strict";
import test from "node:test";
import {
  extractVocabularyPairs,
  fetchPublicPageText,
  isJapaneseVocabularyWord,
  isVietnameseMeaning,
  VocabularyImportError,
} from "../lib/vocabulary-import";

test("extracts Japanese words and Vietnamese meanings from separated text", () => {
  assert.deepEqual(
    extractVocabularyPairs("桜 - hoa anh đào\n学校: trường học\nsakura - hoa anh đào"),
    [
      { japanese: "桜", meaning: "hoa anh đào" },
      { japanese: "学校", meaning: "trường học" },
    ],
  );
});

test("extracts pairs from HTML tables and decodes entities", () => {
  assert.deepEqual(
    extractVocabularyPairs("<table><tr><td>猫</td><td>m&egrave;o</td></tr></table>", true),
    [{ japanese: "猫", meaning: "mèo" }],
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
      { japanese: "朝", meaning: "Buổi sáng" },
      { japanese: "メートル", meaning: "Mét" },
    ],
  );
});

test("ignores duplicate spellings and values containing non-Japanese scripts", () => {
  assert.deepEqual(
    extractVocabularyPairs("さくら - hoa anh đào\nさくら - hoa anh đào\nsakura - hoa anh đào\n学校 - Japanese 学校"),
    [{ japanese: "さくら", meaning: "hoa anh đào" }],
  );
  assert.equal(isJapaneseVocabularyWord("日本語"), true);
  assert.equal(isJapaneseVocabularyWord("nihongo"), false);
  assert.equal(isJapaneseVocabularyWord("日本語 English"), false);
  assert.equal(isVietnameseMeaning("hoa anh đào"), true);
  assert.equal(isVietnameseMeaning("Đẹp"), true);
  assert.equal(isVietnameseMeaning("sakura"), false);
  assert.deepEqual(extractVocabularyPairs("桜（さくら） - hoa anh đào"), [
    { japanese: "桜", meaning: "hoa anh đào" },
  ]);
});

test("refuses non-HTTPS and private-network URLs before making a request", async () => {
  await assert.rejects(() => fetchPublicPageText("http://example.com"), VocabularyImportError);
  await assert.rejects(() => fetchPublicPageText("https://127.0.0.1"), VocabularyImportError);
  await assert.rejects(() => fetchPublicPageText("https://localhost"), VocabularyImportError);
});
