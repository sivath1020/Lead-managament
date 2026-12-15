import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { decrypt } from "@/app/lib/auth";

export async function GET() {
  try {
    const cookieStore = await cookies();
    const sessionCookie = cookieStore.get("session")?.value;
    if (!sessionCookie) return NextResponse.json({ role: null }, { status: 401 });
    
    const session = await decrypt(sessionCookie);
    if (!session) return NextResponse.json({ role: null }, { status: 401 });

    return NextResponse.json({ role: session.role, id: session.id, branch_id: session.branch_id });
  } catch (error) {
    return NextResponse.json({ role: null }, { status: 500 });
  }
}
