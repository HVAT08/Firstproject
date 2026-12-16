import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { errorResponse } from "@/lib/http";
import { MAX_VOCABULARY_BATCH_SIZE } from "@/lib/vocabulary-constants";
import { extractVocabularyPairs, fetchPublicPageText, VocabularyImportError } from "@/lib/vocabulary-import";

export const runtime = "nodejs";

const importSchema = z.object({
  url: z.string().trim().min(1, "Dán liên kết trang web cần nhập từ vựng.").max(2048, "Liên kết quá dài."),
}).strict();

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return errorResponse("Đăng nhập để nhập từ vựng vào kho chung.", 401);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("Dữ liệu gửi lên không hợp lệ.");
  }

  const parsed = importSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(parsed.error.issues[0]?.message ?? "Vui lòng kiểm tra lại thông tin.");
  }

  let text: string;
  try {
    text = await fetchPublicPageText(parsed.data.url);
  } catch (error) {
    if (error instanceof VocabularyImportError) return errorResponse(error.message, 422);
    throw error;
  }

  const pairs = extractVocabularyPairs(text, true);
  if (pairs.length === 0) {
    return errorResponse("Không tìm thấy từ có cách viết bằng Hiragana/Katakana và nghĩa tiếng Việt. Các dòng thiếu một trong hai sẽ được bỏ qua.", 422);
  }
  if (pairs.length > MAX_VOCABULARY_BATCH_SIZE) {
    return errorResponse(`Trang có hơn ${MAX_VOCABULARY_BATCH_SIZE} từ phù hợp. Hãy chia nội dung thành các trang nhỏ hơn.`, 413);
  }

  return Response.json({ vocabularies: pairs });
}
