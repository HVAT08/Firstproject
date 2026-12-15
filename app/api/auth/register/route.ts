import { hash } from "bcryptjs";
import { z } from "zod";
import { createSession } from "@/lib/auth";
import { errorResponse } from "@/lib/http";
import { prisma } from "@/lib/prisma";

const registrationSchema = z.object({
  name: z.string().trim().min(2).max(60),
  email: z.email().max(254),
  password: z.string().min(8).max(72),
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("Dữ liệu gửi lên không hợp lệ.");
  }

  const parsed = registrationSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse("Vui lòng nhập tên, email hợp lệ và mật khẩu từ 8 ký tự.");
  }

  const email = parsed.data.email.trim().toLowerCase();
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) return errorResponse("Email này đã được đăng ký.", 409);

  let user: { id: string; name: string; email: string; jlptLevel: string };
  try {
    user = await prisma.user.create({
      data: {
        name: parsed.data.name,
        email,
        passwordHash: await hash(parsed.data.password, 12),
      },
      select: { id: true, name: true, email: true, jlptLevel: true },
    });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "P2002") {
      return errorResponse("Email này đã được đăng ký.", 409);
    }
    throw error;
  }

  await createSession(user);
  return Response.json({ user }, { status: 201 });
}
