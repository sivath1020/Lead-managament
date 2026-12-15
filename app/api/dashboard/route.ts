import { NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { cookies } from "next/headers";
import { decrypt } from "@/app/lib/auth";
import { getTodayISTString, normalizeDateToISTString, isUpcomingOrTodayTour } from "@/app/lib/tourUtils";

export async function GET(request: Request) {
  try {
    const cookieStore = await cookies();
    const sessionCookie = cookieStore.get("session")?.value;
    if (!sessionCookie) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    
    const session = await decrypt(sessionCookie);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (session.role !== "ADMIN" && session.role !== "SUB_ADMIN" && session.role !== "TEAM_LEADER" && session.role !== "MANAGER") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const trendYearParam = searchParams.get("trendYear");
    const trendMonthParam = searchParams.get("trendMonth");
    const destYearParam = searchParams.get("destYear");
    const destMonthParam = searchParams.get("destMonth");

    const whereClause: any = {};
    if (session.role === "TEAM_LEADER") {
      whereClause.branch_id = session.branch_id;
    }

    // Fetch leads with specific fields to minimize payload
    const leads = await prisma.lead.findMany({
      where: whereClause,
      select: {
        id: true,
        status: true,
        created_at: true,
        updated_at: true,
        travel_date: true,
        destination: true,
        lead_source: true,
        priority: true,
        customer_name: true,
        branch_id: true,
        team_leader_id: true,
        employee_id: true,
        next_followup_date: true,
        next_followup_time: true,
        branch: { select: { branch_name: true } },
        team_leader: { select: { name: true } },
        employee: { select: { name: true } },
        activities: {
          where: {
            action: "STATUS_CHANGED",
            new_value: { in: ["CONVERTED", "Converted"] },
          },
          select: { created_at: true },
          orderBy: { created_at: "desc" },
          take: 1,
        },
      }
    });

    const { sanitizeLeadsForUser } = await import("@/app/lib/leadPrivacy");
    const sanitizedLeads = sanitizeLeadsForUser(leads as any, session as any) as typeof leads;

    const now = new Date();

    // 1. Overall Summary
    const summary = {
      total: 0,
      assigned: 0,
      newLead: 0,
      contacted: 0,
      notResponded: 0,
      hold: 0,
      followUp: 0,
      converted: 0,
      lost: 0,
      cold: 0,
      hot: 0
    };

    sanitizedLeads.forEach(l => {
      if (session.role === "TEAM_LEADER" && l.team_leader_id !== session.id) return;
      summary.total++;
      const st = (l.status || "").toUpperCase();
      if (st === "ASSIGNED") summary.assigned++;
      else if (st === "NOT STARTED" || st === "NOT_STARTED" || st === "NEW LEAD" || st === "NEW_LEAD") summary.newLead++;
      else if (st === "CONTACTED") summary.contacted++;
      else if (st === "NOT RESPONDED" || st === "NOT_RESPONDED") summary.notResponded++;
      else if (st === "HOLD") summary.hold++;
      else if (st === "FOLLOW-UP" || st === "FOLLOW_UP") summary.followUp++;
      else if (st === "HOT") summary.hot++;
      else if (st === "COLD") summary.cold++;
      else if (st === "CONVERTED") summary.converted++;
      else if (st === "LOST") summary.lost++;
    });

    // 2. Monthly Trend (Last 12 months)
    const monthlyTrendMap: Record<string, { total: number, converted: number }> = {};
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = d.toLocaleString('default', { month: 'short', year: '2-digit' });
      monthlyTrendMap[key] = { total: 0, converted: 0 };
    }

    sanitizedLeads.forEach(l => {
      if (!l.created_at) return;
      const d = new Date(l.created_at);
      const key = d.toLocaleString('default', { month: 'short', year: '2-digit' });
      if (monthlyTrendMap[key]) {
        monthlyTrendMap[key].total++;
        const st = (l.status || "").toUpperCase();
        if (st === "CONVERTED") {
          monthlyTrendMap[key].converted++;
        }
      }
    });
    
    const monthlyTrend = Object.keys(monthlyTrendMap).map(k => ({
      month: k,
      total: monthlyTrendMap[k].total,
      converted: monthlyTrendMap[k].converted
    }));

    // 2b. Dynamic Query Trend (This Month daily & This Year monthly in Asia/Kolkata IST)
    const istFormatter = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    const [istYearStr, istMonthStr, istDayStr] = istFormatter.format(now).split("-");
    const istYear = parseInt(istYearStr, 10);
    const istMonth = parseInt(istMonthStr, 10);
    const istDay = parseInt(istDayStr, 10);
    const daysInCurrentMonth = new Date(istYear, istMonth, 0).getDate();

    const monthShortNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const currentMonthShort = monthShortNames[istMonth - 1];

    const thisMonthItems = Array.from({ length: daysInCurrentMonth }, (_, idx) => {
      const dayNum = idx + 1;
      const isFuture = dayNum > istDay;
      return {
        label: `${dayNum} ${currentMonthShort}`,
        shortLabel: `${dayNum}`,
        total: isFuture ? null : 0,
        converted: isFuture ? null : 0,
      };
    });

    const thisYearItems = monthShortNames.map((mName, idx) => {
      const mNum = idx + 1;
      const isFuture = mNum > istMonth;
      return {
        label: `${mName} ${istYear}`,
        shortLabel: mName,
        total: isFuture ? null : 0,
        converted: isFuture ? null : 0,
      };
    });

    let thisMonthTotalQueries = 0;
    let thisMonthTotalConverted = 0;
    let thisYearTotalQueries = 0;
    let thisYearTotalConverted = 0;

    sanitizedLeads.forEach(l => {
      if (l.created_at) {
        const [cyStr, cmStr, cdStr] = istFormatter.format(new Date(l.created_at)).split("-");
        const cy = parseInt(cyStr, 10);
        const cm = parseInt(cmStr, 10);
        const cd = parseInt(cdStr, 10);
        if (cy === istYear) {
          if (cm <= istMonth && thisYearItems[cm - 1].total !== null) {
            thisYearItems[cm - 1].total! += 1;
            thisYearTotalQueries += 1;
          }
          if (cm === istMonth && cd <= istDay && thisMonthItems[cd - 1]?.total !== null) {
            thisMonthItems[cd - 1].total! += 1;
            thisMonthTotalQueries += 1;
          }
        }
      }

      const st = (l.status || "").toUpperCase();
      if (st === "CONVERTED") {
        const conversionTs = l.activities?.[0]?.created_at || l.updated_at;
        if (conversionTs) {
          const [vyStr, vmStr, vdStr] = istFormatter.format(new Date(conversionTs)).split("-");
          const vy = parseInt(vyStr, 10);
          const vm = parseInt(vmStr, 10);
          const vd = parseInt(vdStr, 10);
          if (vy === istYear) {
            if (vm <= istMonth && thisYearItems[vm - 1].converted !== null) {
              thisYearItems[vm - 1].converted! += 1;
              thisYearTotalConverted += 1;
            }
            if (vm === istMonth && vd <= istDay && thisMonthItems[vd - 1]?.converted !== null) {
              thisMonthItems[vd - 1].converted! += 1;
              thisMonthTotalConverted += 1;
            }
          }
        }
      }
    });

    const queryTrend: any = {
      availableYears: [] as number[],
      thisMonth: {
        items: thisMonthItems,
        totalQueries: thisMonthTotalQueries,
        totalConverted: thisMonthTotalConverted,
      },
      thisYear: {
        items: thisYearItems,
        totalQueries: thisYearTotalQueries,
        totalConverted: thisYearTotalConverted,
      },
      custom: null as any,
    };

    const yearsSet = new Set<number>([istYear]);
    sanitizedLeads.forEach(l => {
      if (l.created_at) {
        const y = parseInt(istFormatter.format(new Date(l.created_at)).split("-")[0], 10);
        if (!isNaN(y)) yearsSet.add(y);
      }
      if ((l.status || "").toUpperCase() === "CONVERTED") {
        const ts = l.activities?.[0]?.created_at || l.updated_at;
        if (ts) {
          const y = parseInt(istFormatter.format(new Date(ts)).split("-")[0], 10);
          if (!isNaN(y)) yearsSet.add(y);
        }
      }
    });
    queryTrend.availableYears = Array.from(yearsSet).sort((a, b) => b - a);

    if (trendYearParam) {
      const targetYear = parseInt(trendYearParam, 10) || istYear;
      const isAllMonths = !trendMonthParam || trendMonthParam === "all";
      const targetMonth = isAllMonths ? null : Math.min(12, Math.max(1, parseInt(trendMonthParam, 10) || 1));

      if (isAllMonths) {
        const items = monthShortNames.map((mName, idx) => {
          const mNum = idx + 1;
          const isFuture = targetYear > istYear || (targetYear === istYear && mNum > istMonth);
          return {
            label: `${mName} ${targetYear}`,
            shortLabel: mName,
            total: isFuture ? null : 0,
            converted: isFuture ? null : 0,
          };
        });
        let totalQ = 0;
        let totalC = 0;
        sanitizedLeads.forEach(l => {
          if (l.created_at) {
            const [cyStr, cmStr] = istFormatter.format(new Date(l.created_at)).split("-");
            const cy = parseInt(cyStr, 10);
            const cm = parseInt(cmStr, 10);
            if (cy === targetYear && items[cm - 1]?.total !== null) {
              items[cm - 1].total! += 1;
              totalQ += 1;
            }
          }
          if ((l.status || "").toUpperCase() === "CONVERTED") {
            const ts = l.activities?.[0]?.created_at || l.updated_at;
            if (ts) {
              const [vyStr, vmStr] = istFormatter.format(new Date(ts)).split("-");
              const vy = parseInt(vyStr, 10);
              const vm = parseInt(vmStr, 10);
              if (vy === targetYear && items[vm - 1]?.converted !== null) {
                items[vm - 1].converted! += 1;
                totalC += 1;
              }
            }
          }
        });
        queryTrend.custom = { items, totalQueries: totalQ, totalConverted: totalC };
      } else if (targetMonth !== null) {
        const daysCount = new Date(targetYear, targetMonth, 0).getDate();
        const mShort = monthShortNames[targetMonth - 1];
        const items = Array.from({ length: daysCount }, (_, idx) => {
          const dNum = idx + 1;
          const isFuture =
            targetYear > istYear ||
            (targetYear === istYear && targetMonth > istMonth) ||
            (targetYear === istYear && targetMonth === istMonth && dNum > istDay);
          return {
            label: `${dNum} ${mShort} ${targetYear}`,
            shortLabel: `${dNum}`,
            total: isFuture ? null : 0,
            converted: isFuture ? null : 0,
          };
        });
        let totalQ = 0;
        let totalC = 0;
        sanitizedLeads.forEach(l => {
          if (l.created_at) {
            const [cyStr, cmStr, cdStr] = istFormatter.format(new Date(l.created_at)).split("-");
            const cy = parseInt(cyStr, 10);
            const cm = parseInt(cmStr, 10);
            const cd = parseInt(cdStr, 10);
            if (cy === targetYear && cm === targetMonth && items[cd - 1]?.total !== null) {
              items[cd - 1].total! += 1;
              totalQ += 1;
            }
          }
          if ((l.status || "").toUpperCase() === "CONVERTED") {
            const ts = l.activities?.[0]?.created_at || l.updated_at;
            if (ts) {
              const [vyStr, vmStr, vdStr] = istFormatter.format(new Date(ts)).split("-");
              const vy = parseInt(vyStr, 10);
              const vm = parseInt(vmStr, 10);
              const vd = parseInt(vdStr, 10);
              if (vy === targetYear && vm === targetMonth && items[vd - 1]?.converted !== null) {
                items[vd - 1].converted! += 1;
                totalC += 1;
              }
            }
          }
        });
        queryTrend.custom = { items, totalQueries: totalQ, totalConverted: totalC };
      }
    }

    // 3. Top Destinations
    const destMap: Record<string, { total: number, converted: number }> = {};
    sanitizedLeads.forEach(l => {
      const dest = l.destination || "Unknown";
      if (!destMap[dest]) destMap[dest] = { total: 0, converted: 0 };
      destMap[dest].total++;
      if ((l.status || "").toUpperCase() === "CONVERTED") destMap[dest].converted++;
    });
    const topDestinations = Object.keys(destMap)
      .map(k => ({ destination: k, ...destMap[k] }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 10);

    const buildDestBreakdown = (filteredLeads: typeof sanitizedLeads) => {
      const counts: Record<string, number> = {};
      let totalLeads = 0;
      filteredLeads.forEach(l => {
        const dest = (l.destination || "").trim() || "Unknown";
        counts[dest] = (counts[dest] || 0) + 1;
        totalLeads += 1;
      });
      const sorted = Object.entries(counts)
        .map(([destination, count]) => ({ destination, count }))
        .sort((a, b) => b.count - a.count);

      const top5 = sorted.slice(0, 5);
      const rest = sorted.slice(5);
      if (rest.length > 0) {
        const othersCount = rest.reduce((sum, item) => sum + item.count, 0);
        top5.push({ destination: "Others", count: othersCount });
      }

      const items = top5.map(item => ({
        destination: item.destination,
        count: item.count,
        percentage: totalLeads > 0 ? Math.round((item.count / totalLeads) * 1000) / 10 : 0,
      }));

      return { items, totalLeads };
    };

    const destThisMonthLeads = sanitizedLeads.filter(l => {
      if (!l.created_at) return false;
      const [cyStr, cmStr] = istFormatter.format(new Date(l.created_at)).split("-");
      return parseInt(cyStr, 10) === istYear && parseInt(cmStr, 10) === istMonth;
    });

    const destThisYearLeads = sanitizedLeads.filter(l => {
      if (!l.created_at) return false;
      const [cyStr] = istFormatter.format(new Date(l.created_at)).split("-");
      return parseInt(cyStr, 10) === istYear;
    });

    let destCustom: { items: { destination: string; count: number; percentage: number }[]; totalLeads: number } | null = null;
    if (destYearParam) {
      const targetYear = parseInt(destYearParam, 10) || istYear;
      const isAllMonths = !destMonthParam || destMonthParam === "all";
      const targetMonth = isAllMonths ? null : Math.min(12, Math.max(1, parseInt(destMonthParam, 10) || 1));

      const filtered = sanitizedLeads.filter(l => {
        if (!l.created_at) return false;
        const [cyStr, cmStr] = istFormatter.format(new Date(l.created_at)).split("-");
        const cy = parseInt(cyStr, 10);
        const cm = parseInt(cmStr, 10);
        if (cy !== targetYear) return false;
        if (targetMonth !== null && cm !== targetMonth) return false;
        return true;
      });
      destCustom = buildDestBreakdown(filtered);
    }

    const topDestinationsTrend = {
      availableYears: queryTrend.availableYears,
      thisMonth: buildDestBreakdown(destThisMonthLeads),
      thisYear: buildDestBreakdown(destThisYearLeads),
      custom: destCustom,
    };

    // 4. Lead Source Performance
    const sourceMap: Record<string, { total: number, converted: number }> = {};
    sanitizedLeads.forEach(l => {
      const src = l.lead_source || "Other";
      if (!sourceMap[src]) sourceMap[src] = { total: 0, converted: 0 };
      sourceMap[src].total++;
      if ((l.status || "").toUpperCase() === "CONVERTED") sourceMap[src].converted++;
    });
    const leadSourcePerformance = Object.keys(sourceMap)
      .map(k => ({ source: k, ...sourceMap[k] }))
      .sort((a, b) => b.total - a.total);

    // 5. Team Performance
    const teamMap: Record<string, { id: string, name: string, branchName?: string, total: number, converted: number, followup: number, lost: number, cold: number }> = {};
    
    sanitizedLeads.forEach(l => {
      // For Admin, group by Team Leader. For Team Leader, group by Employee.
      const userId = (session.role === "ADMIN" || session.role === "SUB_ADMIN") ? l.team_leader_id : l.employee_id;
      const userName = (session.role === "ADMIN" || session.role === "SUB_ADMIN") ? l.team_leader?.name : l.employee?.name;
      const branchName = l.branch?.branch_name;
      
      if (!userId) return; // Skip unassigned
      
      if (!teamMap[userId]) {
        teamMap[userId] = { id: userId, name: userName || "Unknown", branchName, total: 0, converted: 0, followup: 0, lost: 0, cold: 0 };
      }
      teamMap[userId].total++;
      const st = (l.status || "").toUpperCase();
      if (st === "CONVERTED") teamMap[userId].converted++;
      else if (st === "FOLLOW-UP" || st === "FOLLOW_UP") teamMap[userId].followup++;
      else if (st === "COLD") teamMap[userId].cold++;
      else if (st === "LOST") teamMap[userId].lost++;
    });
    const teamPerformance = Object.values(teamMap).sort((a, b) => b.total - a.total);

    // 6. Branch Performance (Admin Only)
    const branchPerformance = [];
    if (session.role === "ADMIN" || session.role === "SUB_ADMIN") {
      const bMap: Record<string, { id: string, name: string, total: number, converted: number, followup: number, lost: number, cold: number }> = {};
      sanitizedLeads.forEach(l => {
        if (!l.branch_id) return;
        if (!bMap[l.branch_id]) {
          bMap[l.branch_id] = { id: l.branch_id, name: l.branch?.branch_name || "Unknown", total: 0, converted: 0, followup: 0, lost: 0, cold: 0 };
        }
        bMap[l.branch_id].total++;
        const st = (l.status || "").toUpperCase();
        if (st === "CONVERTED") bMap[l.branch_id].converted++;
        else if (st === "FOLLOW-UP" || st === "FOLLOW_UP") bMap[l.branch_id].followup++;
        else if (st === "COLD") bMap[l.branch_id].cold++;
        else if (st === "LOST") bMap[l.branch_id].lost++;
      });
      branchPerformance.push(...Object.values(bMap).sort((a, b) => b.total - a.total));
    }

    // 7. Ongoing & Upcoming Tours (Asia/Kolkata IST: Today & Future only)
    const todayStr = getTodayISTString();
    const tours = sanitizedLeads
      .filter(l => (l.status || "").toUpperCase() === "CONVERTED" && l.travel_date)
      .filter(l => isUpcomingOrTodayTour(l.travel_date, todayStr))
      .map(l => {
        const normDate = normalizeDateToISTString(l.travel_date) || l.travel_date;
        let tourStatus = "Upcoming";
        if (normDate === todayStr) {
          tourStatus = "Ongoing";
        }
        
        return {
          id: l.id,
          customer_name: l.customer_name,
          destination: l.destination,
          travel_date: l.travel_date,
          status: tourStatus,
          employee_name: l.employee?.name || "Unassigned"
        };
      })
      .sort((a, b) => {
        const dateA = normalizeDateToISTString(a.travel_date) || a.travel_date || "";
        const dateB = normalizeDateToISTString(b.travel_date) || b.travel_date || "";
        return dateA.localeCompare(dateB);
      });

    // 8. Follow-ups (Pending/Today)
    const todayEnd = new Date(now);
    todayEnd.setHours(23, 59, 59, 999);
    
    const followups = sanitizedLeads
      .filter(l => (l.status || "").toUpperCase() === "FOLLOW-UP" || (l.status || "").toUpperCase() === "FOLLOW_UP")
      .filter(l => l.next_followup_date && l.next_followup_date <= todayEnd)
      .sort((a, b) => {
        const dateA = a.next_followup_date ? a.next_followup_date.getTime() : 0;
        const dateB = b.next_followup_date ? b.next_followup_date.getTime() : 0;
        if (dateA === dateB) return (a.next_followup_time || "").localeCompare(b.next_followup_time || "");
        return dateA - dateB;
      })
      .slice(0, 15)
      .map(l => ({
        id: l.id,
        customer_name: l.customer_name,
        destination: l.destination,
        employee_name: l.employee?.name || "Unassigned",
        team_leader_name: l.team_leader?.name || "Unassigned",
        followup_date: l.next_followup_date ? l.next_followup_date.toISOString().split("T")[0] : "",
        followup_time: l.next_followup_time,
      }));

    // 9. Lead Priority Summary
    const pSummary = { high: 0, medium: 0, low: 0 };
    sanitizedLeads.forEach(l => {
      const p = (l.priority || "").toUpperCase();
      if (p === "HIGH") pSummary.high++;
      else if (p === "MEDIUM") pSummary.medium++;
      else if (p === "LOW") pSummary.low++;
    });

    return NextResponse.json({
      summary,
      monthlyTrend,
      queryTrend,
      topDestinations,
      topDestinationsTrend,
      leadSourcePerformance,
      teamPerformance,
      branchPerformance,
      tours,
      followups,
      prioritySummary: pSummary
    });
  } catch (error) {
    console.error("Error fetching dashboard data:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
