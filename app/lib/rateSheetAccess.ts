import { createHash, createHmac } from "node:crypto";
import { cookies } from "next/headers";
import { decrypt } from "@/app/lib/auth";
import { prisma } from "@/app/lib/prisma";

export async function getRateSheetAccount() {
  const token = (await cookies()).get("session")?.value;
  if (!token) return null;

  const session = await decrypt(token);
  if (session?.role !== "ADMIN") return null;

  const user = await prisma.user.findUnique({
    where: { id: session.id },
    select: { id: true, role: true, active: true },
  });
  const allowedEmail = process.env.RATE_SHEET_EMAIL?.trim().toLowerCase();
  if (!user?.active || user.role !== "ADMIN" || !allowedEmail) return null;

  return {
    id: user.id,
    email: allowedEmail,
    sessionHash: createHash("sha256").update(token).digest("hex"),
  };
}

export function rateSheetCodeHash(sessionHash: string, code: string, secret: string) {
  return createHmac("sha256", secret).update(sessionHash).update(":").update(code).digest("hex");
}
