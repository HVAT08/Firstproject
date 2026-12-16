import { getCurrentUser } from "@/lib/auth";
import { errorResponse } from "@/lib/http";
import { MAX_VOCABULARY_IMPORT_FILE_SIZE } from "@/lib/vocabulary-constants";
import { extractVocabularyPairsFromFile } from "@/lib/vocabulary-file-import";
import { VocabularyImportError } from "@/lib/vocabulary-import";

export const runtime = "nodejs";

const MAX_MULTIPART_BODY_SIZE = MAX_VOCABULARY_IMPORT_FILE_SIZE + 64 * 1024;

class UploadTooLargeError extends Error {}

async function readMultipartFormData(request: Request) {
  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > MAX_MULTIPART_BODY_SIZE) {
    throw new UploadTooLargeError("Dung lượng tệp vượt quá giới hạn 10 MB.");
  }
  if (!request.body) throw new VocabularyImportError("Không nhận được tệp tải lên.");

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    totalBytes += value.byteLength;
    if (totalBytes > MAX_MULTIPART_BODY_SIZE) {
      await reader.cancel();
      throw new UploadTooLargeError("Dung lượng tệp vượt quá giới hạn 10 MB.");
    }
    chunks.push(value);
  }

  try {
    const body = Buffer.concat(chunks);
    return await new Response(body, { headers: request.headers }).formData();
  } catch {
    throw new VocabularyImportError("Dữ liệu tải lên không hợp lệ. Hãy chọn lại tệp.");
  }
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return errorResponse("Đăng nhập để nhập từ vựng vào kho chung.", 401);

  let formData: FormData;
  try {
    formData = await readMultipartFormData(request);
  } catch (error) {
    if (error instanceof UploadTooLargeError) return errorResponse(error.message, 413);
    if (error instanceof VocabularyImportError) return errorResponse(error.message, 400);
    throw error;
  }

  const entries = [...formData.entries()];
  if (entries.length !== 1 || entries[0][0] !== "file" || typeof entries[0][1] === "string") {
    return errorResponse("Hãy chọn đúng một tệp để nhập từ vựng.");
  }

  const file = entries[0][1];
  if (file.size > MAX_VOCABULARY_IMPORT_FILE_SIZE) {
    return errorResponse("Dung lượng tệp vượt quá giới hạn 10 MB.", 413);
  }

  let vocabularies;
  try {
    vocabularies = await extractVocabularyPairsFromFile(file.name, Buffer.from(await file.arrayBuffer()));
  } catch (error) {
    if (error instanceof VocabularyImportError) return errorResponse(error.message, 422);
    throw error;
  }

  return Response.json({ vocabularies });
}
