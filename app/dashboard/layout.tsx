import { cookies } from "next/headers";
import { decrypt } from "@/app/lib/auth";
import DashboardLayoutClient from "@/app/components/DashboardLayoutClient";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get("session")?.value;
  const session = await decrypt(sessionCookie);

  const role = session?.role || "EMPLOYEE";
  const name = session?.name || "User";

  return (
    <DashboardLayoutClient role={role} name={name}>
      {children}
    </DashboardLayoutClient>
  );
}
