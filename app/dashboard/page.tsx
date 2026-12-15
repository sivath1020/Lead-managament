import { cookies } from "next/headers";
import { decrypt } from "@/app/lib/auth";
import AdminDashboard from "@/app/components/dashboards/AdminDashboard";
import ManagerDashboard from "@/app/components/dashboards/ManagerDashboard";
import TeamLeaderDashboard from "@/app/components/dashboards/TeamLeaderDashboard";
import EmployeeDashboard from "@/app/components/dashboards/EmployeeDashboard";
import { redirect } from "next/navigation";
import { getDefaultRouteForRole } from "@/app/lib/navigation";

export default async function DashboardPage() {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get("session")?.value;
  const session = await decrypt(sessionCookie);

  const role = session?.role || "EMPLOYEE";


  return (
    <>
      {(role === "ADMIN" || role === "SUB_ADMIN") && <AdminDashboard />}
      {role === "MANAGER" && <ManagerDashboard />}
      {role === "TEAM_LEADER" && <TeamLeaderDashboard />}
      {(role === "EMPLOYEE" || role === "FREELANCE") && <EmployeeDashboard userName={session?.name} />}
    </>
  );
}
