import { randomUUID } from "node:crypto";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { errorResponse } from "@/lib/http";
import { prisma } from "@/lib/prisma";

const vocabularySchema = z.object({
  kana: z.string().trim().min(1, "Nhập từ tiếng Nhật.").max(80),
  romaji: z.string().trim().max(100).default(""),
  meaning: z.string().trim().min(1, "Nhập nghĩa tiếng Việt.").max(200),
  wordType: z.string().trim().min(1, "Chọn từ loại.").max(60),
  level: z.enum(["N5", "N4", "N3", "N2", "N1"]),
  topic: z.string().trim().min(1, "Nhập chủ đề.").max(80),
}).strict();

const vocabularyBatchSchema = z.object({
  vocabularies: z.array(vocabularySchema).min(1, "Thêm ít nhất một từ.").max(50, "Mỗi lần chỉ thêm tối đa 50 từ."),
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

  const vocabularies = parsed.data.vocabularies;
  const readings = vocabularies.map((entry) => entry.kana);
  if (new Set(readings).size !== readings.length) {
    return errorResponse("Danh sách có từ bị lặp. Hãy kiểm tra lại các từ đã nhập.", 409);
  }

  const existing = await prisma.vocabulary.findMany({
    where: { kana: { in: readings } },
    select: { kana: true },
  });
  if (existing.length > 0) return errorResponse("Một hoặc nhiều từ đã có trong kho từ vựng.", 409);

  const createdVocabularies = await prisma.$transaction(
    vocabularies.map((entry) => prisma.vocabulary.create({
      data: {
        id: randomUUID(),
        kanji: entry.kana,
        ...entry,
        exampleJapanese: "",
        exampleReading: "",
        exampleVietnamese: "",
      },
    })),
  );
  return Response.json({ vocabularies: createdVocabularies }, { status: 201 });
}
