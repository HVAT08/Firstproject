import mammoth from "mammoth";
import { PDFParse } from "pdf-parse";
import { MAX_VOCABULARY_BATCH_SIZE, MAX_VOCABULARY_IMPORT_FILE_SIZE, MAX_VOCABULARY_IMPORT_TEXT_LENGTH } from "@/lib/vocabulary-constants";
import { extractVocabularyPairs, VocabularyImportError } from "@/lib/vocabulary-import";

const CSV_DELIMITERS = [",", ";", "\t"] as const;

function decodeText(buffer: Buffer) {
  const bytes = new Uint8Array(buffer);
  if (bytes[0] === 0xff && bytes[1] === 0xfe) {
    return new TextDecoder("utf-16le", { fatal: true }).decode(bytes);
  }
  if (bytes[0] === 0xfe && bytes[1] === 0xff) {
    return new TextDecoder("utf-16be", { fatal: true }).decode(bytes);
  }
  return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
}

function detectCsvDelimiter(content: string) {
  const counts = new Map<string, number>(CSV_DELIMITERS.map((delimiter) => [delimiter, 0]));
  let quoted = false;
  for (let index = 0; index < content.length && content[index] !== "\n" && content[index] !== "\r"; index += 1) {
    if (content[index] === '"') {
      if (quoted && content[index + 1] === '"') index += 1;
      else quoted = !quoted;
    } else if (!quoted && counts.has(content[index])) {
      counts.set(content[index], (counts.get(content[index]) ?? 0) + 1);
    }
  }
  return CSV_DELIMITERS.reduce((best, delimiter) =>
    (counts.get(delimiter) ?? 0) > (counts.get(best) ?? 0) ? delimiter : best,
  CSV_DELIMITERS[0]);
}

function csvToText(content: string) {
  const delimiter = detectCsvDelimiter(content);
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;

  for (let index = 0; index < content.length; index += 1) {
    const character = content[index];
    if (character === '"') {
      if (quoted && content[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else {
        quoted = !quoted;
      }
    } else if (!quoted && character === delimiter) {
      row.push(cell);
      cell = "";
    } else if (!quoted && (character === "\n" || character === "\r")) {
      if (character === "\r" && content[index + 1] === "\n") index += 1;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += character;
    }
  }

  if (quoted) throw new VocabularyImportError("Tệp CSV có dấu ngoặc kép chưa được đóng.");
  if (cell || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.map((cells) => cells.join("\t")).join("\n");
}

function validateFile(fileName: string, buffer: Buffer) {
  const extension = fileName.toLowerCase().split(".").pop();
  if (!["docx", "pdf", "txt", "csv"].includes(extension ?? "")) {
    throw new VocabularyImportError("Chỉ hỗ trợ tệp Word .docx, PDF, TXT và CSV. Tệp Word .doc hoặc PDF scan ảnh chưa được hỗ trợ.");
  }
  if (buffer.length === 0) throw new VocabularyImportError("Tệp tải lên đang trống.");
  if (buffer.length > MAX_VOCABULARY_IMPORT_FILE_SIZE) {
    throw new VocabularyImportError("Dung lượng tệp vượt quá giới hạn 10 MB.");
  }
  return extension;
}

export async function extractVocabularyPairsFromFile(fileName: string, buffer: Buffer) {
  const extension = validateFile(fileName, buffer);
  let content: string;
  let isHtml = false;

  if (extension === "pdf") {
    const header = buffer.subarray(0, 1024).toString("ascii");
    if (!header.includes("%PDF-")) throw new VocabularyImportError("Tệp không có định dạng PDF hợp lệ.");
    const parser = new PDFParse({ data: new Uint8Array(buffer) });
    try {
      content = (await parser.getText()).text;
    } catch {
      throw new VocabularyImportError("Không đọc được nội dung PDF. Hãy kiểm tra tệp có mật khẩu hoặc bị hỏng không.");
    } finally {
      await parser.destroy();
    }
  } else if (extension === "docx") {
    if (buffer[0] !== 0x50 || buffer[1] !== 0x4b) {
      throw new VocabularyImportError("Tệp Word .docx không hợp lệ hoặc đã bị hỏng.");
    }
    try {
      const result = await mammoth.convertToHtml(
        { buffer },
        {
          externalFileAccess: false,
          convertImage: mammoth.images.imgElement(async () => ({ src: "" })),
        },
      );
      content = result.value;
      isHtml = true;
    } catch {
      throw new VocabularyImportError("Không đọc được nội dung Word .docx. Hãy kiểm tra tệp có bị hỏng không.");
    }
  } else {
    try {
      content = decodeText(buffer);
    } catch {
      throw new VocabularyImportError("Không đọc được văn bản. Hãy lưu tệp TXT/CSV với mã hóa UTF-8 hoặc UTF-16.");
    }
    if (extension === "csv") content = csvToText(content);
  }

  if (content.length > MAX_VOCABULARY_IMPORT_TEXT_LENGTH) {
    throw new VocabularyImportError("Nội dung sau khi đọc vượt quá giới hạn 1 MB.");
  }
  const pairs = extractVocabularyPairs(content, isHtml);
  if (pairs.length === 0) {
    throw new VocabularyImportError("Không tìm thấy từ có cách viết bằng Hiragana/Katakana và nghĩa tiếng Việt. Các dòng thiếu một trong hai sẽ được bỏ qua.");
  }
  if (pairs.length > MAX_VOCABULARY_BATCH_SIZE) {
    throw new VocabularyImportError(`Tệp có hơn ${MAX_VOCABULARY_BATCH_SIZE} từ phù hợp. Hãy chia nội dung thành các tệp nhỏ hơn.`);
  }
  return pairs;
}
