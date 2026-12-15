import { randomInt } from "node:crypto";
import bcrypt from "bcryptjs";
import nodemailer from "nodemailer";
import { NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { getRateSheetAccount, rateSheetCodeHash } from "@/app/lib/rateSheetAccess";

const maxAttempts = 5;
const codeLifetimeMs = 5 * 60 * 1000;
const unlockLifetimeMs = 15 * 60 * 1000;
const credentialId = "rate-sheet";

function failure(error: string, status: number) {
  return NextResponse.json({ error }, { status });
}

export async function POST(request: Request) {
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return failure("JSON is required.", 415);
  }

  try {
    const account = await getRateSheetAccount();
    if (!account) return failure("Rate Sheet access is unavailable for this account.", 403);

    const secret = process.env.JWT_SECRET;
    const sender = process.env.RATE_SHEET_GMAIL_ADDRESS;
    const appPassword = process.env.RATE_SHEET_GMAIL_APP_PASSWORD;
    if (!secret || !sender || !appPassword) return failure("Rate Sheet email delivery is not configured.", 503);

    const body = await request.json().catch(() => null);
    const now = new Date();
    const { id, email, sessionHash } = account;
    const action = body?.action;
    const resetting = action === "send-reset" || action === "reset";
    const codeScope = resetting ? `${sessionHash}:password-reset` : sessionHash;

    if (action === "send" || action === "send-reset") {
      if (typeof body.email !== "string" || body.email.trim().toLowerCase() !== email.toLowerCase()) {
        return failure("Enter the authorized Rate Sheet email address.", 400);
      }
      if (!resetting && (typeof body.password !== "string" || !body.password || Buffer.byteLength(body.password, "utf8") > 72)) {
        return failure("Enter the Rate Sheet password.", 400);
      }
      await prisma.rateSheetAccess.upsert({ where: { user_id: id }, create: { user_id: id }, update: {} });
      const reservation = await prisma.rateSheetAccess.updateMany({
        where: { user_id: id, OR: [{ requested_at: null }, { requested_at: { lte: new Date(now.getTime() - 60_000) } }] },
        data: { requested_at: now },
      });
      if (!reservation.count) return failure("Wait one minute before requesting another code.", 429);

      if (!resetting) {
        const stored = await prisma.rateSheetCredential.findUnique({ where: { id: credentialId } });
        const fallback = process.env.RATE_SHEET_PASSWORD_HASH_B64;
        const passwordHash = stored?.password_hash || (fallback ? Buffer.from(fallback, "base64").toString("utf8") : "");
        if (!passwordHash || !(await bcrypt.compare(body.password, passwordHash))) {
          return failure("The Rate Sheet password is incorrect.", 401);
        }
      }

      const code = randomInt(0, 100_000_000).toString().padStart(8, "0");
      const codeHash = rateSheetCodeHash(codeScope, code, secret);
      await prisma.rateSheetAccess.update({
        where: { user_id: id },
        data: { session_hash: sessionHash, code_hash: codeHash, expires_at: new Date(now.getTime() + codeLifetimeMs), verified_until: null, attempts: 0 },
      });
      try {
        const transport = nodemailer.createTransport({
          service: "gmail",
          auth: { user: sender, pass: appPassword },
          connectionTimeout: 10_000,
          greetingTimeout: 10_000,
          socketTimeout: 10_000,
        });
        await transport.sendMail({
          from: { name: "Aspire Holidays", address: sender },
          to: email,
          subject: resetting ? "Aspire Holidays Rate Sheet password reset code" : "Aspire Holidays Rate Sheet verification code",
          text: `Your verification code is ${code}. It expires in five minutes. If you did not request this code, ignore this email.`,
        });
      } catch {
        await prisma.rateSheetAccess.updateMany({ where: { user_id: id, code_hash: codeHash }, data: { code_hash: null, expires_at: null } });
        return failure("Could not send the verification code. Try again in one minute.", 502);
      }
      return NextResponse.json({ success: true });
    }

    if ((action !== "verify" && action !== "reset") || typeof body.code !== "string" || !/^[0-9]{8}$/.test(body.code)) {
      return failure("Enter the eight-digit verification code.", 400);
    }
    if (resetting && (typeof body.password !== "string" || body.password.length < 10 ||
        Buffer.byteLength(body.password, "utf8") > 72 || body.password !== body.confirmPassword)) {
      return failure("Enter matching passwords of at least 10 characters and at most 72 bytes.", 400);
    }

    const challenge = { user_id: id, session_hash: sessionHash, expires_at: { gt: now }, code_hash: { not: null } };
    const attempt = await prisma.rateSheetAccess.updateMany({
      where: { ...challenge, attempts: { lt: maxAttempts } },
      data: { attempts: { increment: 1 } },
    });
    if (!attempt.count) return failure("The code expired or the attempt limit was reached. Request a new code.", 400);

    const validChallenge = { ...challenge, code_hash: rateSheetCodeHash(codeScope, body.code, secret) };
    if (resetting) {
      const match = await prisma.rateSheetAccess.findFirst({ where: validChallenge, select: { user_id: true } });
      if (!match) return failure("The reset code is incorrect.", 400);

      const passwordHash = await bcrypt.hash(body.password, 12);
      const changed = await prisma.$transaction(async tx => {
        const consumed = await tx.rateSheetAccess.updateMany({
          where: { ...validChallenge, expires_at: { gt: new Date() } },
          data: { code_hash: null, expires_at: null, verified_until: null, requested_at: null },
        });
        if (!consumed.count) return false;

        await tx.rateSheetCredential.upsert({
          where: { id: credentialId },
          create: { id: credentialId, password_hash: passwordHash },
          update: { password_hash: passwordHash },
        });
        await tx.rateSheetAccess.updateMany({
          where: { user_id: { not: id } },
          data: { code_hash: null, expires_at: null, verified_until: null },
        });
        return true;
      });
      if (!changed) return failure("The reset code expired. Request a new code.", 400);
      return NextResponse.json({ success: true });
    }

    const verified = await prisma.rateSheetAccess.updateMany({
      where: validChallenge,
      data: { code_hash: null, expires_at: null, verified_until: new Date(now.getTime() + unlockLifetimeMs) },
    });
    if (!verified.count) return failure("The verification code is incorrect.", 400);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Rate Sheet verification failed", error instanceof Error ? error.name : "UnknownError");
    return failure("Rate Sheet verification is temporarily unavailable.", 500);
  }
}
