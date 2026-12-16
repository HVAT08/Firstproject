import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const levels = ["N5", "N4", "N3", "N2", "N1"];

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const type = searchParams.get("type");
  const query = searchParams.get("q")?.trim().slice(0, 100) ?? "";
  const level = searchParams.get("level");
  const topic = searchParams.get("topic");
  if (!["vocabulary", "grammar", "kanji"].includes(type ?? "")) {
    return NextResponse.json({ error: "Danh mục học không hợp lệ." }, { status: 400 });
  }
  if (level && !levels.includes(level)) {
    return NextResponse.json({ error: "Cấp độ JLPT không hợp lệ." }, { status: 400 });
  }

  if (type === "vocabulary") {
    const items = await prisma.vocabulary.findMany({
      where: {
        ...(level ? { level } : {}),
        ...(topic && topic !== "Tất cả" ? { topic } : {}),
        ...(query
          ? {
              OR: [
                { kanji: { contains: query } },
                { kana: { contains: query } },
                { romaji: { contains: query } },
                { meaning: { contains: query } },
              ],
            }
          : {}),
      },
      orderBy: [{ createdAt: "desc" }, { kanji: "asc" }],
      take: 80,
    });
    items.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime() || a.kanji.localeCompare(b.kanji, "ja"));
    const [storedTopics, legacyTopics] = await Promise.all([
      prisma.vocabularyTopic.findMany({ select: { name: true } }),
      prisma.vocabulary.findMany({
        distinct: ["topic"],
        select: { topic: true },
      }),
    ]);
    const user = await getCurrentUser();
    const [favorites, progress] = user
      ? await Promise.all([
          prisma.favorite.findMany({ where: { userId: user.id }, select: { vocabularyId: true } }),
          prisma.learningProgress.findMany({ where: { userId: user.id }, select: { vocabularyId: true, status: true } }),
        ])
      : [[], []];
    const favoriteIds = new Set(favorites.map((item) => item.vocabularyId));
    const progressById = new Map(progress.map((item) => [item.vocabularyId, item.status]));
    return NextResponse.json({
      items: items.map((item) => ({
        ...item,
        isFavorite: favoriteIds.has(item.id),
        progressStatus: progressById.get(item.id) ?? "new",
      })),
      topics: [...new Set([
        ...storedTopics.map((item) => item.name),
        ...legacyTopics.map((item) => item.topic),
      ])].sort((a, b) => a.localeCompare(b, "vi")),
    });
  }

  if (type === "grammar") {
    const items = await prisma.grammar.findMany({
      where: {
        ...(level ? { level } : {}),
        ...(query
          ? {
              OR: [
                { title: { contains: query } },
                { meaning: { contains: query } },
                { formula: { contains: query } },
              ],
            }
          : {}),
      },
      orderBy: [{ level: "asc" }, { title: "asc" }],
      take: 80,
    });
    items.sort((a, b) => levels.indexOf(a.level) - levels.indexOf(b.level) || a.title.localeCompare(b.title, "ja"));
    return NextResponse.json({ items });
  }

  const items = await prisma.kanji.findMany({
    where: {
      ...(level ? { level } : {}),
      ...(query
        ? {
            OR: [
              { character: { contains: query } },
              { meaning: { contains: query } },
              { onyomi: { contains: query } },
              { kunyomi: { contains: query } },
            ],
          }
        : {}),
    },
    orderBy: [{ level: "asc" }, { character: "asc" }],
    take: 80,
  });
  items.sort((a, b) => levels.indexOf(a.level) - levels.indexOf(b.level) || a.character.localeCompare(b.character, "ja"));
  return NextResponse.json({ items });
}
