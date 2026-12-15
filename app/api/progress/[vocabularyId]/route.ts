import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { errorResponse } from "@/lib/http";
import { prisma } from "@/lib/prisma";

const actionSchema = z.object({
  action: z.enum(["favorite", "learned", "review", "correct", "incorrect"]),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ vocabularyId: string }> },
) {
  const user = await getCurrentUser();
  if (!user) return errorResponse("Vui lòng đăng nhập để lưu tiến độ học.", 401);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("Dữ liệu gửi lên không hợp lệ.");
  }
  const parsed = actionSchema.safeParse(body);
  if (!parsed.success) return errorResponse("Thao tác học tập không hợp lệ.");

  const { vocabularyId } = await context.params;
  const vocabulary = await prisma.vocabulary.findUnique({ where: { id: vocabularyId } });
  if (!vocabulary) return errorResponse("Không tìm thấy từ vựng.", 404);
  const action = parsed.data.action;

  if (action === "favorite") {
    const favorite = await prisma.favorite.findUnique({
      where: { userId_vocabularyId: { userId: user.id, vocabularyId } },
    });
    if (favorite) {
      await prisma.favorite.delete({ where: { id: favorite.id } });
      return Response.json({ favorite: false });
    }
    await prisma.favorite.create({ data: { userId: user.id, vocabularyId } });
    return Response.json({ favorite: true });
  }

  const current = await prisma.learningProgress.findUnique({
    where: { userId_vocabularyId: { userId: user.id, vocabularyId } },
  });
  const now = new Date();
  const next = new Date(now);
  let status: "learned" | "review";
  const counterUpdate: {
    correctCount?: { increment: number };
    incorrectCount?: { increment: number };
  } = {};

  if (action === "learned") {
    next.setDate(next.getDate() + 1);
    status = "learned";
    if (current?.status !== "learned") {
      await prisma.studyHistory.upsert({
        where: { userId_studyDate: { userId: user.id, studyDate: now.toISOString().slice(0, 10) } },
        create: { userId: user.id, studyDate: now.toISOString().slice(0, 10), learnedWords: 1 },
        update: { learnedWords: { increment: 1 } },
      });
    }
  } else if (action === "review") {
    status = "review";
  } else if (action === "correct") {
    next.setDate(next.getDate() + Math.min((current?.correctCount ?? 0) + 1, 7));
    status = "learned";
    counterUpdate.correctCount = { increment: 1 };
  } else {
    next.setMinutes(next.getMinutes() + 10);
    status = "review";
    counterUpdate.incorrectCount = { increment: 1 };
  }

  const learningData = { status, lastReviewedAt: now, nextReviewAt: next };
  await prisma.learningProgress.upsert({
    where: { userId_vocabularyId: { userId: user.id, vocabularyId } },
    create: {
      userId: user.id,
      vocabularyId,
      ...learningData,
      correctCount: action === "correct" ? 1 : 0,
      incorrectCount: action === "incorrect" ? 1 : 0,
    },
    update: { ...learningData, ...counterUpdate },
  });
  return Response.json({ ok: true });
}
