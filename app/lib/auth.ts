import { jwtVerify, SignJWT } from "jose";

interface SessionPayload {
  id: string;
  name: string;
  employee_id: string;
  role: string;
  branch_id: string | null;
  team_leader_id: string | null;
}

const secretKey = process.env.JWT_SECRET || "supersecretjwtkeyforaspireholidays";
const encodedKey = new TextEncoder().encode(secretKey);

export async function encrypt(payload: SessionPayload) {
  return new SignJWT(payload as any)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(encodedKey);
}

export async function decrypt(session: string | undefined = "") {
  try {
    const { payload } = await jwtVerify(session, encodedKey, {
      algorithms: ["HS256"],
    });
    return payload as unknown as SessionPayload;
  } catch (error) {
    return null;
  }
}
