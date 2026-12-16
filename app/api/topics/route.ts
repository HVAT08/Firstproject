import { Prisma } from "@prisma/client";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { errorResponse } from "@/lib/http";
import { prisma } from "@/lib/prisma";

const topicSchema = z.object({
  name: z.string().trim().min(1, "Nhập tên chủ đề.").max(80, "Tên chủ đề tối đa 80 ký tự.")
    .refine((name) => !/[\u0000-\u001f\u007f]/.test(name), "Tên chủ đề chứa ký tự không hợp lệ."),
}).strict();

export async function GET() {
  const [storedTopics, legacyTopics] = await Promise.all([
    prisma.vocabularyTopic.findMany({ select: { name: true }, orderBy: { name: "asc" } }),
    prisma.vocabulary.findMany({
      distinct: ["topic"],
      select: { topic: true },
      orderBy: { topic: "asc" },
    }),
  ]);
  const topics = [...new Set([
    ...storedTopics.map(({ name }) => name),
    ...legacyTopics.map(({ topic }) => topic),
  ])].sort((a, b) => a.localeCompare(b, "vi"));
  return Response.json({ topics });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return errorResponse("Đăng nhập để thêm chủ đề.", 401);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("Dữ liệu gửi lên không hợp lệ.");
  }

  const parsed = topicSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(parsed.error.issues[0]?.message ?? "Vui lòng kiểm tra tên chủ đề.");
  }

  const existing = await prisma.vocabularyTopic.findFirst({
    where: { name: { equals: parsed.data.name, mode: "insensitive" } },
    select: { name: true },
  });
  if (existing) return Response.json({ topic: existing.name, created: false });

  const legacy = await prisma.vocabulary.findFirst({
    where: { topic: { equals: parsed.data.name, mode: "insensitive" } },
    select: { topic: true },
  });
  if (legacy) {
    await prisma.vocabularyTopic.createMany({
      data: [{ name: legacy.topic }],
      skipDuplicates: true,
    });
    return Response.json({ topic: legacy.topic, created: false });
  }

  try {
    const topic = await prisma.vocabularyTopic.create({ data: { name: parsed.data.name } });
    return Response.json({ topic: topic.name, created: true }, { status: 201 });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return errorResponse("Chủ đề này đã được tạo.", 409);
    }
    throw error;
  }
}
