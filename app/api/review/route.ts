import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Vui lòng đăng nhập để ôn tập." }, { status: 401 });

  const items = await prisma.learningProgress.findMany({
    where: {
      userId: user.id,
      OR: [
        { status: "review", nextReviewAt: { lte: new Date() } },
        { status: "learned", nextReviewAt: { lte: new Date() } },
      ],
    },
    include: { vocabulary: true },
    orderBy: [{ incorrectCount: "desc" }, { nextReviewAt: "asc" }],
    take: 30,
  });
  return Response.json({ items: items.map((item) => item.vocabulary) });
}
