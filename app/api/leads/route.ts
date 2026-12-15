import { isTenDigitPhone } from "@/app/lib/phone";
import { NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { cookies } from "next/headers";
import { decrypt } from "@/app/lib/auth";
import { sendPushNotification } from "@/app/lib/push";
import { sortLeadsList } from "@/app/lib/leadSortUtils";

export async function POST(request: Request) {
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
      return NextResponse.json({ error: "Forbidden: Admins, Sub Admins, Team Leaders, and Managers only" }, { status: 403 });
    }

    // Validate that the session ID corresponds to a REAL database user.
    // This prevents foreign key errors if the browser has a stale JWT (e.g. id: 'admin').
    let dbUser;
    try {
      dbUser = await prisma.user.findUnique({
        where: { id: session.id },
      });
    } catch (e) {
      // Catch Prisma errors if session.id is not a valid UUID
    }

    if (!dbUser || (dbUser.role !== "ADMIN" && dbUser.role !== "SUB_ADMIN" && dbUser.role !== "TEAM_LEADER" && dbUser.role !== "MANAGER") || !dbUser.active) {
      return NextResponse.json(
        { error: "Invalid or stale session. Please log out and log in again." },
        { status: 401 }
      );
    }

    const body = await request.json();
    const {
      client_name,
      contact_number,
      whatsapp_number,
      email,
      destination,
      destination_type,
      departure_city,
      customer_location,
      expected_travel_date,
      adults,
      children,
      group_type,
      lead_source,
      priority,
      branch_id,
      team_leader_id,
      employee_id: raw_employee_id,
      admin_remark,
      child_ages,
      meta_lead_id,
    } = body;

    let unassignedMetaLead: any = null;
    if (meta_lead_id) {
      const { getUnassignedLeadById } = await import("@/app/lib/unassignedLeadsStore");
      unassignedMetaLead = await getUnassignedLeadById(meta_lead_id);
      if (!unassignedMetaLead) {
        return NextResponse.json({ error: "Unassigned Meta lead not found" }, { status: 404 });
      }
      if (unassignedMetaLead.status === "ASSIGNED") {
        return NextResponse.json({ error: "This Meta lead has already been assigned" }, { status: 400 });
      }
    }

    let employee_id = raw_employee_id;
    if (employee_id === "ASSIGN_MYSELF") {
      employee_id = dbUser.id;
    }

    let final_branch_id = branch_id;
    let final_team_leader_id = team_leader_id || null;

    if (dbUser.role === "TEAM_LEADER") {
      final_branch_id = dbUser.branch_id;
      // final_team_leader_id = dbUser.id; // Removed forced assignment
    }

    const trimmedDestination = destination?.trim() || null;
    const trimmedDepartureCity = departure_city?.trim() || null;

    if (!client_name || !contact_number || !final_branch_id) {
      return NextResponse.json(
        { error: "Client name, contact number, and branch are required" },
        { status: 400 }
      );
    }

    if (adults < 1) {
      return NextResponse.json({ error: "Adults must be at least 1" }, { status: 400 });
    }
    if (children < 0) {
      return NextResponse.json({ error: "Children cannot be negative" }, { status: 400 });
    }

    if (!isTenDigitPhone(contact_number)) {
      return NextResponse.json({ error: "Contact number must contain exactly 10 digits" }, { status: 400 });
    }
    if (whatsapp_number != null && whatsapp_number !== "" && !isTenDigitPhone(whatsapp_number)) {
      return NextResponse.json({ error: "WhatsApp number must contain exactly 10 digits" }, { status: 400 });
    }

    // Validate relations
    const branch = await prisma.branch.findUnique({ where: { id: final_branch_id } });
    if (!branch || !branch.active) {
      return NextResponse.json({ error: "Invalid or inactive branch" }, { status: 400 });
    }
    if (final_team_leader_id) {
      const teamLeader = await prisma.user.findUnique({ where: { id: final_team_leader_id, role: "TEAM_LEADER", branch_id: final_branch_id } });
      if (!teamLeader || !teamLeader.active) {
        return NextResponse.json({ error: "Invalid Team Leader for selected branch" }, { status: 400 });
      }
    }
    if (employee_id && employee_id !== dbUser.id) {
      const employee = await prisma.user.findUnique({ where: { id: employee_id, role: { in: ["EMPLOYEE", "FREELANCE"] }, branch_id: final_branch_id } });
      if (!employee || !employee.active) {
        return NextResponse.json({ error: "Invalid Employee for selected branch" }, { status: 400 });
      }
    }
    // Generate Lead Number: AH-YY-MM-NNN (in Asia/Kolkata IST timezone)
    const dateNow = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" }));
    const yy = dateNow.getFullYear().toString().slice(-2);
    const mm = (dateNow.getMonth() + 1).toString().padStart(2, "0");
    const prefix = `AH-${yy}-${mm}-`;

    // Execute in transaction
    const [lead, activity] = await prisma.$transaction(async (tx) => {
      // Safe Lead Number Generation (inside transaction)
      let sequence = await tx.leadSequence.findUnique({
        where: { month_year: prefix },
      });

      if (!sequence) {
        // Initialize sequence safely from existing leads in DB (numeric sort)
        const existingLeads = await tx.lead.findMany({
          where: { lead_number: { startsWith: prefix } },
          select: { lead_number: true },
        });

        let maxNum = 0;
        for (const l of existingLeads) {
          const parts = l.lead_number.split("-");
          const num = parseInt(parts[3], 10);
          if (!isNaN(num) && num > maxNum) {
            maxNum = num;
          }
        }

        // Try to create the sequence row seeded at maxNum.
        // If two requests do this at the exact same millisecond, one will fail with P2002.
        // We catch P2002 and safely ignore it because it means the row now exists.
        try {
          await tx.leadSequence.create({
            data: { month_year: prefix, last_number: maxNum },
          });
        } catch (e: any) {
          if (e.code !== "P2002") {
            throw e;
          }
        }
      }

      // ALWAYS safely atomic-increment the row. This handles both existing rows
      // and rows just created by the try/catch block above.
      sequence = await tx.leadSequence.update({
        where: { month_year: prefix },
        data: { last_number: { increment: 1 } },
      });

      const nextNum = sequence.last_number;
      const lead_number = `${prefix}${nextNum.toString().padStart(3, "0")}`;

      const createdLead = await tx.lead.create({
        data: {
          lead_number,
          customer_name: client_name,
          phone: contact_number,
          whatsapp: whatsapp_number || null,
          email: email || null,
          destination: trimmedDestination,
          destination_type: destination_type || null,
          departure_city: trimmedDepartureCity,
          customer_location: customer_location || null,
          travel_date: expected_travel_date || null,
          adults: parseInt(adults, 10),
          children: parseInt(children, 10),
          child_ages: Array.isArray(child_ages) ? child_ages : [],
          group_type: group_type || null,
          lead_source: lead_source || (unassignedMetaLead ? "Meta Ads" : null),
          campaign_name: unassignedMetaLead?.campaign_label || null,
          priority: priority || "MEDIUM",
          status: "NOT_STARTED",
          branch_id: final_branch_id,
          team_leader_id: final_team_leader_id,
          employee_id: employee_id || null,
          created_by: dbUser.id, // Logged in user database ID
        },
      });

      const leadActivity = await tx.leadActivity.create({
        data: {
          lead_id: createdLead.id,
          user_id: dbUser.id,
          action: "LEAD_CREATED",
          new_value: unassignedMetaLead 
            ? `Assigned from Meta Lead Form: ${unassignedMetaLead.campaign_label || 'Meta Ads'} (#${unassignedMetaLead.last_three_digits || ''})`
            : "Lead created by Admin",
        },
      });

      if (final_team_leader_id) {
        const tlUser = await tx.user.findUnique({ where: { id: final_team_leader_id } });
        await tx.leadActivity.create({
          data: {
            lead_id: createdLead.id,
            user_id: dbUser.id,
            action: "TEAM_LEADER_ASSIGNED",
            old_value: "Unassigned",
            new_value: tlUser?.name || "Assigned",
          },
        });
      }

      if (employee_id) {
        let empName = "Assigned";
        if (employee_id === dbUser.id) {
          empName = dbUser.name;
        } else {
          const empUser = await tx.user.findUnique({ where: { id: employee_id } });
          if (empUser?.name) empName = empUser.name;
        }

        await tx.leadActivity.create({
          data: {
            lead_id: createdLead.id,
            user_id: dbUser.id,
            action: "EMPLOYEE_ASSIGNED",
            old_value: "Unassigned",
            new_value: empName,
          },
        });

        await tx.notification.upsert({
          where: {
            external_task_id_event_type: {
              external_task_id: createdLead.id,
              event_type: "LEAD_ASSIGNED",
            },
          },
          update: {
            user_id: employee_id,
            employee_id: employee_id,
            title: "New Lead Assigned",
            message: `New lead assigned: ${client_name}\nLead No: ${lead_number}\nDestination: ${trimmedDestination || 'N/A'}\nTravel Date: ${expected_travel_date || 'N/A'}`,
            is_read: false,
          },
          create: {
            user_id: employee_id,
            employee_id: employee_id,
            event_type: "LEAD_ASSIGNED",
            external_task_id: createdLead.id,
            title: "New Lead Assigned",
            message: `New lead assigned: ${client_name}\nLead No: ${lead_number}\nDestination: ${trimmedDestination || 'N/A'}\nTravel Date: ${expected_travel_date || 'N/A'}`,
            lead_id: createdLead.id,
            is_read: false,
          },
        });
      }

      // If there's an admin remark, save it (based on the current Prisma schema, lead remarks might be in LeadRemark model)
      if (admin_remark) {
        await tx.leadRemark.create({
          data: {
            lead_id: createdLead.id,
            remark: admin_remark,
            created_by: dbUser.id,
          }
        });
      }

      return [createdLead, leadActivity];
    });

    if (meta_lead_id) {
      const { markLeadAsAssigned } = await import("@/app/lib/unassignedLeadsStore");
      await markLeadAsAssigned(meta_lead_id, lead.id);
    }

    if (employee_id) {
      sendPushNotification(employee_id, {
        title: "Aspire CRM - New Lead",
        body: `${lead.lead_number} - ${trimmedDestination || "Unknown Destination"} has been assigned to you.`,
        url: `/dashboard/leads/${lead.id}`,
      }).catch(console.error);
    }

    const { sanitizeLeadForUser } = await import("@/app/lib/leadPrivacy");
    const sanitizedLead = sanitizeLeadForUser(lead, session as any);

    return NextResponse.json({ success: true, lead: sanitizedLead }, { status: 201 });
  } catch (error) {
    console.error("Error creating lead:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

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

    let whereClause: any = {};
    if (session.role === "EMPLOYEE" || session.role === "FREELANCE") {
      whereClause.employee_id = session.id;
    } else if (session.role === "TEAM_LEADER") {
      whereClause.team_leader_id = session.id;
    } else if (session.role !== "ADMIN" && session.role !== "SUB_ADMIN" && session.role !== "MANAGER") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const dateRange = searchParams.get("dateRange");
    const date = searchParams.get("date");
    const monthRange = searchParams.get("monthRange");
    const month = searchParams.get("month");
    const year = searchParams.get("year");
    const status = searchParams.get("status");
    const branchId = searchParams.get("branchId");
    const teamLeaderId = searchParams.get("teamLeaderId");
    const employeeId = searchParams.get("employeeId");
    const searchParam = searchParams.get("search") || searchParams.get("q");
    const pageParam = searchParams.get("page");
    const limitParam = searchParams.get("limit");
    const paginatedParam = searchParams.get("paginated");
    const sortByParam = searchParams.get("sortBy");
    const sortOrderParam = searchParams.get("sortOrder");
    const sortBy = sortByParam === "dueDate" || sortByParam === "followupDate" ? sortByParam : null;
    const sortOrder = sortOrderParam === "desc" ? "desc" : "asc";
    const excludeLostParam = searchParams.get("excludeLost") === "true";
    const onlyLostParam = searchParams.get("onlyLost") === "true";
    const isAdminOrSubAdmin = session.role === "ADMIN" || session.role === "SUB_ADMIN";
    const effectiveExcludeLost = excludeLostParam && isAdminOrSubAdmin && !onlyLostParam;
    const effectiveOnlyLost = onlyLostParam && isAdminOrSubAdmin;

    // Customer Name Prefix Search Filter (searches across entire authorized dataset)
    if (searchParam && searchParam.trim()) {
      whereClause.customer_name = {
        startsWith: searchParam.trim(),
      };
    }

    // Status Filter
    if (status === "NOT_STARTED") {
      whereClause.status = { in: ["NOT_STARTED", "Not Started", "NEW_LEAD", "New Lead"] };
    } else if (status === "FOLLOW_UP") {
      whereClause.status = { in: ["FOLLOW_UP", "Follow-up"] };
    } else if (status && status !== "ACTIVE" && status !== "CONVERTED") {
      whereClause.status = status;
    }

    // Assigned Filter (safely append)
    if (branchId) {
      whereClause.branch_id = branchId;
    }
    if (teamLeaderId && session.role !== "TEAM_LEADER") {
      whereClause.team_leader_id = teamLeaderId;
    }
    if (employeeId && session.role !== "EMPLOYEE" && session.role !== "FREELANCE") {
      if (employeeId.startsWith("TL:")) {
        const tlId = employeeId.substring(3);
        if (session.role !== "TEAM_LEADER") {
          whereClause.team_leader_id = tlId;
        }
        const effectiveTlId = session.role === "TEAM_LEADER" ? session.id : tlId;
        whereClause.OR = [
          { employee_id: null },
          { employee_id: effectiveTlId }
        ];
      } else {
        const rawEmpId = employeeId.startsWith("EMP:") ? employeeId.substring(4) : employeeId;
        whereClause.employee_id = rawEmpId;
      }
    }

    // Date/Month Filtering
    let createdAtFilter: any = {};
    const now = new Date();

    if (dateRange) {
      if (dateRange === "today") {
        const start = new Date();
        start.setHours(0, 0, 0, 0);
        const end = new Date();
        end.setHours(23, 59, 59, 999);
        createdAtFilter = { gte: start, lte: end };
      } else if (dateRange === "yesterday") {
        const start = new Date();
        start.setDate(start.getDate() - 1);
        start.setHours(0, 0, 0, 0);
        const end = new Date();
        end.setDate(end.getDate() - 1);
        end.setHours(23, 59, 59, 999);
        createdAtFilter = { gte: start, lte: end };
      } else if (dateRange === "thisWeek") {
        const start = new Date();
        const day = start.getDay();
        const diff = start.getDate() - day + (day === 0 ? -6 : 1);
        start.setDate(diff);
        start.setHours(0, 0, 0, 0);
        const end = new Date(start);
        end.setDate(end.getDate() + 6);
        end.setHours(23, 59, 59, 999);
        createdAtFilter = { gte: start, lte: end };
      }
    } else if (date) {
      const start = new Date(date);
      start.setHours(0, 0, 0, 0);
      const end = new Date(date);
      end.setHours(23, 59, 59, 999);
      createdAtFilter = { gte: start, lte: end };
    } else if (monthRange) {
      if (monthRange === "thisMonth") {
        const start = new Date(now.getFullYear(), now.getMonth(), 1);
        const end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
        createdAtFilter = { gte: start, lte: end };
      } else if (monthRange === "lastMonth") {
        const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        const end = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);
        createdAtFilter = { gte: start, lte: end };
      }
    } else if (month && year) {
      const m = parseInt(month, 10) - 1;
      const y = parseInt(year, 10);
      const start = new Date(y, m, 1);
      const end = new Date(y, m + 1, 0, 23, 59, 59, 999);
      createdAtFilter = { gte: start, lte: end };
    }

    if (Object.keys(createdAtFilter).length > 0) {
      whereClause.created_at = createdAtFilter;
    }

    const leadSelectClause = {
      id: true,
      lead_number: true,
      customer_name: true,
      phone: true,
      whatsapp: true,
      email: true,
      destination: true,
      destination_type: true,
      departure_city: true,
      customer_location: true,
      travel_date: true,
      adults: true,
      children: true,
      child_ages: true,
      group_type: true,
      lead_source: true,
      campaign_name: true,
      priority: true,
      status: true,
      next_followup_date: true,
      next_followup_time: true,
      branch_id: true,
      team_leader_id: true,
      employee_id: true,
      created_by: true,
      created_at: true,
      updated_at: true,
      branch: { select: { branch_name: true } },
      team_leader: { select: { name: true } },
      employee: { select: { name: true } },
      remarks: {
        select: { id: true, created_at: true }
      },
      activities: {
        select: {
          id: true,
          action: true,
          old_value: true,
          new_value: true,
          user_id: true,
          created_at: true,
        },
        orderBy: { created_at: "asc" as const }
      },
      notifications: {
        where: { event_type: "LEAD_ASSIGNED" },
        select: { id: true, created_at: true, user_id: true, employee_id: true, event_type: true }
      }
    };

    const appendStatusCondition = (base: any, condition: any) => ({
      ...base,
      AND: [
        ...(Array.isArray(base.AND) ? base.AND : base.AND ? [base.AND] : []),
        condition,
      ],
    });

    const tableWhereClause = effectiveOnlyLost
      ? appendStatusCondition(whereClause, { status: { in: ["LOST", "Lost"] } })
      : status === "CONVERTED"
      ? appendStatusCondition(whereClause, { status: { in: ["CONVERTED", "Converted"] } })
      : status === "ACTIVE" || searchParams.get("activeOnly") === "true"
      ? appendStatusCondition(whereClause, { status: { notIn: ["LOST", "Lost", "CONVERTED", "Converted"] } })
      : effectiveExcludeLost
      ? appendStatusCondition(whereClause, { status: { notIn: ["LOST", "Lost"] } })
      : whereClause;

    const isPaginated = pageParam !== null || limitParam !== null || paginatedParam === "true";

    const { sanitizeLeadsForUser } = await import("@/app/lib/leadPrivacy");

    if (isPaginated) {
      const page = Math.max(1, parseInt(pageParam || "1", 10) || 1);
      const limit = Math.max(1, Math.min(100, parseInt(limitParam || "30", 10) || 30));
      const skip = (page - 1) * limit;

      let total = 0;
      let overallTotal = 0;
      let leads: any[] = [];
      let convertedCount = 0;
      let lostCount = 0;

      if (sortBy) {
        const [t, ov, c, lo, matchingCandidates] = await prisma.$transaction([
          prisma.lead.count({ where: tableWhereClause }),
          prisma.lead.count({ where: whereClause }),
          prisma.lead.count({
            where: {
              ...whereClause,
              status: { in: ["CONVERTED", "Converted"] },
            },
          }),
          prisma.lead.count({
            where: {
              ...whereClause,
              status: { in: ["LOST", "Lost"] },
            },
          }),
          prisma.lead.findMany({
            where: tableWhereClause,
            select: {
              id: true,
              status: true,
              created_at: true,
              updated_at: true,
              remarks: {
                select: { created_at: true }
              },
              activities: {
                where: {
                  action: { in: ["STATUS_CHANGED", "REMARK_ADDED", "FOLLOWUP_UPDATED"] }
                },
                select: {
                  action: true,
                  new_value: true,
                  created_at: true,
                }
              }
            }
          })
        ]);

        total = t;
        overallTotal = ov;
        convertedCount = c;
        lostCount = lo;

        const sortedCandidates = sortLeadsList(matchingCandidates, sortBy, sortOrder);
        const pageIds = sortedCandidates.slice(skip, skip + limit).map(l => l.id);

        if (pageIds.length > 0) {
          const rawLeads = await prisma.lead.findMany({
            where: { id: { in: pageIds } },
            select: leadSelectClause,
          });
          const leadsMap = new Map(rawLeads.map(l => [l.id, l]));
          leads = pageIds.map(id => leadsMap.get(id)).filter(Boolean);
        } else {
          leads = [];
        }
      } else {
        const [t, ov, l, c, lo] = await prisma.$transaction([
          prisma.lead.count({ where: tableWhereClause }),
          prisma.lead.count({ where: whereClause }),
          prisma.lead.findMany({
            where: tableWhereClause,
            select: leadSelectClause,
            orderBy: [
              { created_at: "desc" },
              { id: "desc" }
            ],
            skip,
            take: limit,
          }),
          prisma.lead.count({
            where: {
              ...whereClause,
              status: { in: ["CONVERTED", "Converted"] },
            },
          }),
          prisma.lead.count({
            where: {
              ...whereClause,
              status: { in: ["LOST", "Lost"] },
            },
          }),
        ]);

        total = t;
        overallTotal = ov;
        leads = l;
        convertedCount = c;
        lostCount = lo;
      }

      const activeCount = Math.max(0, overallTotal - convertedCount - lostCount);

      const sanitizedLeads = sanitizeLeadsForUser(leads, session as any);
      const totalPages = Math.ceil(total / limit) || 1;

      return NextResponse.json({
        leads: sanitizedLeads,
        pagination: {
          page,
          limit,
          total,
          overallTotal,
          totalPages,
          hasMore: page < totalPages,
          convertedCount,
          activeCount,
          lostCount,
        }
      });
    }

    if (sortBy) {
      const matchingCandidates = await prisma.lead.findMany({
        where: tableWhereClause,
        select: {
          id: true,
          status: true,
          created_at: true,
          updated_at: true,
          remarks: { select: { created_at: true } },
          activities: {
            where: { action: { in: ["STATUS_CHANGED", "REMARK_ADDED", "FOLLOWUP_UPDATED"] } },
            select: { action: true, new_value: true, created_at: true }
          }
        }
      });

      const sortedCandidates = sortLeadsList(matchingCandidates, sortBy, sortOrder);
      const allIds = sortedCandidates.map(l => l.id);
      let leads: any[] = [];
      if (allIds.length > 0) {
        const rawLeads = await prisma.lead.findMany({
          where: { id: { in: allIds } },
          select: leadSelectClause,
        });
        const leadsMap = new Map(rawLeads.map(l => [l.id, l]));
        leads = allIds.map(id => leadsMap.get(id)).filter(Boolean);
      }
      const sanitizedLeads = sanitizeLeadsForUser(leads, session as any);
      return NextResponse.json(sanitizedLeads);
    }

    const leads = await prisma.lead.findMany({
      where: tableWhereClause,
      select: leadSelectClause,
      orderBy: [
        { created_at: "desc" },
        { id: "desc" }
      ],
    });

    const sanitizedLeads = sanitizeLeadsForUser(leads, session as any);

    return NextResponse.json(sanitizedLeads);
  } catch (error) {
    console.error("Error fetching leads:", error);
    return NextResponse.json(
      { error: "Failed to load leads" },
      { status: 500 }
    );
  }
}

