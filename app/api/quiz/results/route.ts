import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { errorResponse } from "@/lib/http";
import { prisma } from "@/lib/prisma";

const resultSchema = z.object({
  correctAnswers: z.number().int().min(0).max(100),
  totalQuestions: z.number().int().min(1).max(100),
});

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return errorResponse("Đăng nhập để lưu kết quả luyện tập.", 401);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("Dữ liệu gửi lên không hợp lệ.");
  }
  const parsed = resultSchema.safeParse(body);
  if (!parsed.success || parsed.data.correctAnswers > parsed.data.totalQuestions) {
    return errorResponse("Kết quả bài luyện tập không hợp lệ.");
  }

  const { correctAnswers, totalQuestions } = parsed.data;
  const score = Math.round((correctAnswers / totalQuestions) * 100);
  const result = await prisma.quizResult.create({
    data: { userId: user.id, score, correctAnswers, totalQuestions },
  });
  return Response.json({ result }, { status: 201 });
}
