import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { errorResponse } from "@/lib/http";
import { MAX_VOCABULARY_BATCH_SIZE } from "@/lib/vocabulary-constants";
import { addVocabularyEntries, UnknownVocabularyTopicError } from "@/lib/vocabulary-service";
import { isJapaneseVocabularyWord, isVietnameseMeaning } from "@/lib/vocabulary-import";

const vocabularySchema = z.object({
  japanese: z.string().trim().refine(isJapaneseVocabularyWord, "Chỉ nhập từ tiếng Nhật bằng hiragana, katakana hoặc kanji."),
  meaning: z.string().trim().refine(isVietnameseMeaning, "Chỉ nhập nghĩa tiếng Việt có dấu, không nhập từ tiếng Nhật."),
  topic: z.string().trim().min(1, "Nhập chủ đề.").max(80),
}).strict();

const vocabularyBatchSchema = z.object({
  vocabularies: z.array(vocabularySchema).min(1, "Thêm ít nhất một từ.")
    .max(MAX_VOCABULARY_BATCH_SIZE, `Mỗi lần chỉ thêm tối đa ${MAX_VOCABULARY_BATCH_SIZE} từ.`),
}).strict();

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return errorResponse("Đăng nhập để thêm từ vào kho từ vựng chung.", 401);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("Dữ liệu gửi lên không hợp lệ.");
  }

  const parsed = vocabularyBatchSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(parsed.error.issues[0]?.message ?? "Vui lòng kiểm tra lại thông tin từ vựng.");
  }

  try {
    const result = await addVocabularyEntries(parsed.data.vocabularies);
    return Response.json(result, { status: result.added > 0 ? 201 : 200 });
  } catch (error) {
    if (error instanceof UnknownVocabularyTopicError) {
      return errorResponse(`Chủ đề "${error.message}" không tồn tại. Hãy tạo chủ đề trước.`, 400);
    }
    throw error;
  }
}
