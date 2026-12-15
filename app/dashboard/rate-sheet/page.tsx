import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { decrypt } from "@/app/lib/auth";
import { getRateSheetAccount } from "@/app/lib/rateSheetAccess";
import { prisma } from "@/app/lib/prisma";
import RateSheetVerification from "./RateSheetVerification";

export default async function RateSheetPage() {
  const session = await decrypt((await cookies()).get("session")?.value);
  if (session?.role !== "ADMIN") redirect("/dashboard");

  const account = await getRateSheetAccount();
  const configured = !!(process.env.JWT_SECRET && process.env.RATE_SHEET_GMAIL_ADDRESS && process.env.RATE_SHEET_GMAIL_APP_PASSWORD);
  const access = configured && account ? await prisma.rateSheetAccess.findFirst({
    where: { user_id: account.id, session_hash: account.sessionHash, verified_until: { gt: new Date() } },
    select: { user_id: true },
  }) : null;
  const rates = access ? await prisma.rateSheetEntry.findMany({ orderBy: [{ destination: "asc" }, { service: "asc" }] }) : null;

  return (
    <section className={rates === null ? "mx-auto w-full max-w-lg space-y-4 pt-4 sm:pt-8" : "space-y-4"}>
      <h1 className={`text-2xl font-semibold text-[#081F3A] ${rates === null ? "text-center" : ""}`}>Rate Sheet</h1>
      {rates === null ? (
        <RateSheetVerification emailConfigured={configured} authorizedEmail={account?.email} />
      ) : rates.length === 0 ? (
        <p className="border border-slate-200 bg-white p-5 text-sm">No rates have been added yet.</p>
      ) : (
        <div className="border border-slate-200 bg-white">
          <table className="w-full text-left [overflow-wrap:anywhere]">
            <thead><tr><th>Destination</th><th>Service</th><th className="text-right">Rate</th></tr></thead>
            <tbody>
              {rates.map(rate => (
                <tr key={rate.id}>
                  <td>{rate.destination}</td>
                  <td>{rate.service}</td>
                  <td className="text-right tabular-nums">{rate.currency} {rate.amount.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
