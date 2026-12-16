import { lookup as dnsLookup } from "node:dns/promises";
import { request as httpsRequest } from "node:https";
import { isIP, type LookupFunction } from "node:net";

export type VocabularyPair = {
  japanese: string;
  meaning: string;
};

const MAX_PAGE_BYTES = 1024 * 1024;
const MAX_REDIRECTS = 3;
const JAPANESE_WORD = /^[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}々ー・]+(?:\([\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}々ー・]+\))?$/u;
const JAPANESE_KANA_WORD = /^[\p{Script=Hiragana}\p{Script=Katakana}ー・]+(?:(?:（[\p{Script=Hiragana}\p{Script=Katakana}ー・]+）)|(?:\([\p{Script=Hiragana}\p{Script=Katakana}ー・]+\)))?$/u;
const VIETNAMESE_DIACRITICS = /[ăâđêôơưàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ]/i;
const MEANING_CLOSING_QUOTES: Record<string, string> = { '"': '"', "'": "'", "“": "”", "‘": "’", "「": "」", "『": "』" };

export class VocabularyImportError extends Error {}

export function normalizeJapaneseWord(value: string) {
  return value.normalize("NFKC").replace(/\s+/g, "").toLocaleLowerCase("ja");
}

export function isJapaneseVocabularyWord(value: string) {
  const normalized = value.normalize("NFKC").trim();
  return normalized.length > 0 && normalized.length <= 80 && JAPANESE_WORD.test(normalized);
}

export function isKanaVocabularyWord(value: string) {
  const normalized = value.normalize("NFKC").trim();
  return normalized.length > 0 && normalized.length <= 80 &&
    /[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(normalized) &&
    JAPANESE_KANA_WORD.test(normalized);
}

function extractKanaWord(value: string) {
  const cleaned = value.replace(/^\uFEFF/, "").replace(/^[\s•●*]+/, "").replace(/^[\d.、)]+\s*/, "").trim();
  if (isKanaVocabularyWord(cleaned)) return cleaned;
  const match = cleaned.match(/^(.*?)\s*([（(])([\p{Script=Hiragana}\p{Script=Katakana}ー・]+)([）)])$/u);
  if (!match) return "";
  const base = match[1].trim();
  const reading = match[3];
  if (isKanaVocabularyWord(base)) return `${base}${match[2]}${reading}${match[4]}`;
  return isKanaVocabularyWord(reading) ? reading : "";
}

export function isVietnameseMeaning(value: string) {
  const normalized = value.normalize("NFC").trim();
  return normalized.length > 0 && normalized.length <= 200 &&
    /[\p{Letter}]/u.test(normalized) &&
    !/[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u.test(normalized) &&
    VIETNAMESE_DIACRITICS.test(normalized);
}

function isPublicAddress(address: string) {
  const version = isIP(address);
  if (version === 4) {
    const parts = address.split(".").map(Number);
    const [a, b, c] = parts;
    return !(
      a === 0 ||
      a === 10 ||
      a === 127 ||
      a >= 224 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && (b === 0 || b === 168)) ||
      (a === 192 && b === 88 && c === 99) ||
      (a === 198 && (b === 18 || b === 19 || b === 51)) ||
      (a === 203 && b === 0 && c === 113)
    );
  }

  if (version !== 6) return false;
  const normalized = address.toLowerCase();
  const groups = normalized.split("::");
  if (groups.length > 2) return false;
  const left = groups[0] ? groups[0].split(":") : [];
  const right = groups.length === 2 && groups[1] ? groups[1].split(":") : [];
  const expanded = [...left, ...Array(8 - left.length - right.length).fill("0"), ...right];
  if (expanded.length !== 8) return false;

  const firstGroup = Number.parseInt(expanded[0], 16);
  if ((firstGroup & 0xe000) !== 0x2000) return false;
  if (expanded[0] === "2001" && ["0", "10", "db8"].includes(expanded[1])) return false;
  return true;
}

function parsePublicHttpsUrl(rawUrl: string) {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new VocabularyImportError("Liên kết không hợp lệ.");
  }

  const hostname = url.hostname.toLowerCase();
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    !hostname ||
    hostname.startsWith("[") ||
    isIP(hostname) ||
    (url.port && url.port !== "443") ||
    hostname === "localhost" ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal")
  ) {
    throw new VocabularyImportError("Chỉ hỗ trợ liên kết HTTPS công khai, không có thông tin đăng nhập.");
  }

  return url;
}

async function getPublicAddresses(hostname: string) {
  let addresses;
  try {
    addresses = await dnsLookup(hostname, { all: true, verbatim: true });
  } catch {
    throw new VocabularyImportError("Không thể tìm thấy máy chủ của liên kết.");
  }

  if (addresses.length === 0 || addresses.some(({ address }) => !isPublicAddress(address))) {
    throw new VocabularyImportError("Liên kết trỏ đến địa chỉ mạng không được hỗ trợ.");
  }
  return addresses;
}

type PageResponse = {
  statusCode: number;
  location?: string;
  contentType?: string;
  text?: string;
};

async function requestPublicPage(url: URL): Promise<PageResponse> {
  const addresses = await getPublicAddresses(url.hostname);
  const pinnedAddress = addresses[0];
  const lookup: LookupFunction = (_hostname, options, callback) => {
    if (typeof options === "object" && options.all) {
      callback(null, addresses);
    } else {
      callback(null, pinnedAddress.address, pinnedAddress.family);
    }
  };

  return new Promise((resolve, reject) => {
    const request = httpsRequest({
      hostname: url.hostname,
      port: 443,
      path: `${url.pathname}${url.search}`,
      method: "GET",
      servername: url.hostname,
      lookup,
      headers: {
        Accept: "text/html, application/xhtml+xml, text/plain;q=0.9",
        "Accept-Encoding": "identity",
        "User-Agent": "JapaneseLearningVocabularyImporter/1.0",
      },
    }, (response) => {
      const statusCode = response.statusCode ?? 0;
      const location = response.headers.location;
      if (statusCode >= 300 && statusCode < 400 && location) {
        response.resume();
        resolve({ statusCode, location });
        return;
      }

      const contentType = response.headers["content-type"]?.split(";")[0]?.trim().toLowerCase();
      const contentLength = Number(response.headers["content-length"] ?? 0);
      if (contentLength > MAX_PAGE_BYTES) {
        response.destroy();
        reject(new VocabularyImportError("Trang liên kết vượt quá giới hạn dung lượng 1 MB."));
        return;
      }

      const chunks: Buffer[] = [];
      let totalBytes = 0;
      response.on("data", (chunk: Buffer | string) => {
        const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
        totalBytes += buffer.length;
        if (totalBytes > MAX_PAGE_BYTES) {
          response.destroy(new VocabularyImportError("Trang liên kết vượt quá giới hạn dung lượng 1 MB."));
          return;
        }
        chunks.push(buffer);
      });
      response.on("end", () => {
        resolve({
          statusCode,
          contentType,
          text: Buffer.concat(chunks).toString("utf8"),
        });
      });
      response.on("error", reject);
    });

    request.setTimeout(8000, () => {
      request.destroy(new VocabularyImportError("Trang liên kết phản hồi quá lâu."));
    });
    request.on("error", reject);
    request.end();
  });
}

export async function fetchPublicPageText(rawUrl: string): Promise<string> {
  let url = parsePublicHttpsUrl(rawUrl);

  for (let redirectCount = 0; redirectCount <= MAX_REDIRECTS; redirectCount += 1) {
    let response: PageResponse;
    try {
      response = await requestPublicPage(url);
    } catch (error) {
      if (error instanceof VocabularyImportError) throw error;
      throw new VocabularyImportError("Không thể kết nối an toàn đến trang liên kết.");
    }
    if (response.location) {
      if (redirectCount === MAX_REDIRECTS) {
        throw new VocabularyImportError("Liên kết chuyển hướng quá nhiều lần.");
      }
      try {
        url = parsePublicHttpsUrl(new URL(response.location, url).toString());
      } catch (error) {
        if (error instanceof VocabularyImportError) throw error;
        throw new VocabularyImportError("Liên kết chuyển hướng không hợp lệ.");
      }
      continue;
    }

    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw new VocabularyImportError("Không thể tải nội dung từ liên kết này.");
    }
    if (!["text/html", "application/xhtml+xml", "text/plain"].includes(response.contentType ?? "")) {
      throw new VocabularyImportError("Liên kết cần trỏ đến trang HTML hoặc văn bản.");
    }
    return response.text ?? "";
  }

  throw new VocabularyImportError("Không thể tải nội dung từ liên kết này.");
}

function decodeHtmlEntities(value: string) {
  const namedEntities: Record<string, string> = {
    agrave: "à",
    aacute: "á",
    acirc: "â",
    atilde: "ã",
    egrave: "è",
    eacute: "é",
    ecirc: "ê",
    igrave: "ì",
    iacute: "í",
    ograve: "ò",
    oacute: "ó",
    ocirc: "ô",
    otilde: "õ",
    ugrave: "ù",
    uacute: "ú",
    ygrave: "ỳ",
    yacute: "ý",
    amp: "&",
    apos: "'",
    gt: ">",
    lt: "<",
    nbsp: " ",
    quot: '"',
  };

  const decodeCodePoint = (code: string, radix: number) => {
    const point = Number.parseInt(code, radix);
    return point <= 0x10ffff && !(point >= 0xd800 && point <= 0xdfff) ? String.fromCodePoint(point) : "\uFFFD";
  };
  return value
    .replace(/&#x([0-9a-f]+);/gi, (_match, code: string) => decodeCodePoint(code, 16))
    .replace(/&#(\d+);/g, (_match, code: string) => decodeCodePoint(code, 10))
    .replace(/&([a-z]+);/gi, (match, name: string) => namedEntities[name.toLowerCase()] ?? match);
}

function htmlToText(html: string) {
  const normalizedHtml = html
    .replace(/<\/(td|th)\s*>\s*<(td|th)\b/gi, "</$1><$2")
    .replace(/<(td|th)\b([^>]*)>([\s\S]*?)<\/\1\s*>/gi, (_match, tag: string, attributes: string, cellHtml: string) =>
      `<${tag}${attributes}>${cellHtml.replace(/<\/?p\b[^>]*>/gi, " ")}</${tag}>`,
    );
  const body = normalizedHtml.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i)?.[1] ?? normalizedHtml;
  return decodeHtmlEntities(
    body
      .replace(/<!--[\s\S]*?-->/g, " ")
      .replace(/<(script|style|noscript|svg|iframe|template)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, " ")
      .replace(/<(?:p|li|tr|div|section|article|h[1-6]|table)\b[^>]*>/gi, "\n")
      .replace(/<\/(?:td|th)\s*>/gi, "\t")
      .replace(/<\/(?:p|li|tr|div|section|article|h[1-6]|table|br)\s*>/gi, "\n")
      .replace(/<br\b[^>]*>/gi, "\n")
      .replace(/<[^>]+>/g, " "),
  );
}

function parseVocabularyLine(line: string): VocabularyPair | null {
  const cleaned = line.replace(/^\uFEFF/, "").replace(/^[\s•●*]+/, "").trim();
  const delimited = cleaned.match(/^(.+?)(?:\t+|[|]\s*|[:：]\s*| {2,}|\s+[—–-]\s+)(.+)$/u);
  const pair = delimited ?? cleaned.match(/^([\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}々ー・]+)\s+(.+)$/u);
  if (!pair) return null;

  const japanese = extractKanaWord(pair[1]);
  let meaning = pair[2].trim();
  if (meaning.length >= 2 && MEANING_CLOSING_QUOTES[meaning[0]] === meaning[meaning.length - 1]) {
    meaning = meaning.slice(1, -1).trim();
  }
  if (!japanese || !isVietnameseMeaning(meaning)) {
    return null;
  }
  return { japanese, meaning };
}

function parseKanjiMeaningLine(line: string) {
  const cleaned = line.replace(/^\uFEFF/, "").replace(/^[\s•●*]+/, "").trim();
  const pair = cleaned.match(/^([\p{Script=Han}々]+)(?:\t+|[|]\s*|[:：]\s*| {2,}|\s+[—–-]\s+)(.+)$/u);
  if (!pair || !isVietnameseMeaning(pair[2])) return null;
  return pair[2].trim();
}

function parseKanaLineWithoutMeaning(line: string) {
  const cleaned = line.replace(/^\uFEFF/, "").replace(/^[\s•●*]+/, "");
  const pair = cleaned.match(/^([\p{Script=Hiragana}\p{Script=Katakana}ー・]+)(?:\t+|[|]\s*|[:：]\s*| {2,}|[ \t]*[—–-][ \t]*)$/u);
  return pair && isKanaVocabularyWord(pair[1]) ? pair[1] : null;
}

function parseVocabularyTableRow(line: string): VocabularyPair | null {
  const cells = line.split("\t").map((cell) => cell.trim()).filter(Boolean);
  if (cells.length < 3) return null;

  const japanese = cells
    .map((cell) => {
      return extractKanaWord(cell);
    })
    .find(Boolean);
  const meaning = [...cells].reverse().find(isVietnameseMeaning);

  if (!japanese || !meaning) return null;
  return { japanese, meaning };
}

export function extractVocabularyPairs(content: string, isHtml = false): VocabularyPair[] {
  const text = isHtml ? htmlToText(content) : content;
  const pairs = new Map<string, VocabularyPair>();
  let pendingKanjiMeaning: string | null = null;
  for (const line of text.split(/\r?\n/)) {
    const pair = parseVocabularyTableRow(line) ?? parseVocabularyLine(line);
    if (pair) {
      const key = normalizeJapaneseWord(pair.japanese);
      if (!pairs.has(key)) pairs.set(key, pair);
      pendingKanjiMeaning = null;
      continue;
    }

    const kanaWord = parseKanaLineWithoutMeaning(line);
    if (kanaWord && pendingKanjiMeaning) {
      const key = normalizeJapaneseWord(kanaWord);
      if (!pairs.has(key)) pairs.set(key, { japanese: kanaWord, meaning: pendingKanjiMeaning });
      pendingKanjiMeaning = null;
      continue;
    }
    pendingKanjiMeaning = parseKanjiMeaningLine(line);
  }
  return [...pairs.values()];
}
