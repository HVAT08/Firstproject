import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Vui lòng đăng nhập để xem tiến độ." }, { status: 401 });

  const [learnedWords, favoriteCount, reviewCount, quizCount, recentQuizzes, history, favoriteWords] =
    await Promise.all([
      prisma.learningProgress.count({ where: { userId: user.id, status: "learned" } }),
      prisma.favorite.count({ where: { userId: user.id } }),
      prisma.learningProgress.count({
        where: {
          userId: user.id,
          status: { in: ["review", "learned"] },
          nextReviewAt: { lte: new Date() },
        },
      }),
      prisma.quizResult.count({ where: { userId: user.id } }),
      prisma.quizResult.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
        take: 5,
      }),
      prisma.studyHistory.findMany({
        where: {
          userId: user.id,
          studyDate: { gte: new Date(Date.now() - 6 * 86400000).toISOString().slice(0, 10) },
        },
        orderBy: { studyDate: "asc" },
      }),
      prisma.favorite.findMany({
        where: { userId: user.id },
        include: { vocabulary: true },
        orderBy: { createdAt: "desc" },
        take: 6,
      }),
    ]);

  const streakDates = await prisma.studyHistory.findMany({
    where: { userId: user.id, learnedWords: { gt: 0 } },
    orderBy: { studyDate: "desc" },
    take: 365,
    select: { studyDate: true },
  });
  let streak = 0;
  const dateSet = new Set(streakDates.map((item) => item.studyDate));
  const cursor = new Date();
  for (;;) {
    const key = cursor.toISOString().slice(0, 10);
    if (!dateSet.has(key)) {
      if (streak === 0) {
        cursor.setDate(cursor.getDate() - 1);
        if (!dateSet.has(cursor.toISOString().slice(0, 10))) break;
        streak += 1;
      } else break;
    } else streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  return Response.json({
    user,
    stats: { learnedWords, favoriteCount, reviewCount, quizCount, streak },
    recentQuizzes,
    history,
    favoriteWords: favoriteWords.map((item) => item.vocabulary),
  });
}
