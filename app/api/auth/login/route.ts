import { compare } from "bcryptjs";
import { z } from "zod";
import { createSession } from "@/lib/auth";
import { errorResponse } from "@/lib/http";
import { prisma } from "@/lib/prisma";

const loginSchema = z.object({
  email: z.email().max(254),
  password: z.string().min(1).max(72),
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("Dữ liệu gửi lên không hợp lệ.");
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) return errorResponse("Vui lòng kiểm tra email và mật khẩu.");

  const user = await prisma.user.findUnique({
    where: { email: parsed.data.email.trim().toLowerCase() },
  });

  if (!user || !(await compare(parsed.data.password, user.passwordHash))) {
    return errorResponse("Email hoặc mật khẩu chưa chính xác.", 401);
  }

  await createSession(user);
  return Response.json({
    user: { id: user.id, name: user.name, email: user.email, jlptLevel: user.jlptLevel },
  });
}
