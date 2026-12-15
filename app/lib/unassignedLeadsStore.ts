import { prisma } from "@/app/lib/prisma";
import { getCampaignDetails, CampaignLabel } from "@/app/lib/metaCampaigns";
import crypto from "crypto";

export interface MetaFormField {
  name: string;
  label: string;
  value: any;
}

export interface UnassignedLeadRecord {
  id: string;
  meta_lead_id: string;
  form_id: string;
  customer_name: string;
  phone_number: string;
  email: string | null;
  destination: string | null;
  status: "NEW" | "VIEWED" | "ASSIGNED";
  raw_form_data: MetaFormField[];
  assigned_lead_id: string | null;
  received_at: Date | string;
  created_at: Date | string;
  updated_at: Date | string;
  // Resolved campaign details
  campaign_label?: CampaignLabel;
  is_mapped?: boolean;
  last_three_digits?: string;
}

const SEED_TEST_LEADS: Array<Omit<UnassignedLeadRecord, "id" | "created_at" | "updated_at" | "assigned_lead_id" | "campaign_label" | "is_mapped" | "last_three_digits">> = [
  {
    meta_lead_id: "meta_lead_my_001",
    form_id: "109823471029801", // Ends with 801 -> Malaysia
    customer_name: "Kavitha Raman",
    phone_number: "+91 98401 23456",
    email: "kavitha.raman@gmail.com",
    destination: "Malaysia",
    status: "NEW",
    received_at: new Date(Date.now() - 25 * 60 * 1000), // 25 mins ago
    raw_form_data: [
      { name: "full_name", label: "Full Name", value: "Kavitha Raman" },
      { name: "phone_number", label: "Phone Number", value: "+91 98401 23456" },
      { name: "email", label: "Email Address", value: "kavitha.raman@gmail.com" },
      { name: "preferred_destination", label: "Preferred Destination", value: "Kuala Lumpur, Penang & Genting" },
      { name: "travel_month", label: "Expected Travel Month", value: "January 2027" },
      { name: "adults_count", label: "Number of Adults", value: "2" },
      { name: "children_count", label: "Number of Children", value: "1" },
      { name: "departure_city", label: "Departure City", value: "Coimbatore" },
      { name: "package_type", label: "Package Preference", value: "Family Holiday Package (4-Star)" }
    ]
  },
  {
    meta_lead_id: "meta_lead_vn_002",
    form_id: "109823471029802", // Ends with 802 -> Vietnam
    customer_name: "Arun Kumar",
    phone_number: "+91 97890 87654",
    email: "arun.kumar.vietnam@outlook.com",
    destination: "Vietnam",
    status: "NEW",
    received_at: new Date(Date.now() - 2 * 60 * 60 * 1000), // 2 hours ago
    raw_form_data: [
      { name: "full_name", label: "Full Name", value: "Arun Kumar" },
      { name: "phone_number", label: "Contact Number", value: "+91 97890 87654" },
      { name: "email", label: "Email", value: "arun.kumar.vietnam@outlook.com" },
      { name: "destination", label: "Destination", value: "Da Nang, Hoi An, Ba Na Hills" },
      { name: "planned_date", label: "Planned Travel Date", value: "15-02-2027" },
      { name: "total_travellers", label: "Total Travellers", value: "4 Adults" },
      { name: "departure_city", label: "City of Departure", value: "Trichy" },
      { name: "hotel_preference", label: "Hotel Category", value: "4-Star Luxury Beach Resort" }
    ]
  },
  {
    meta_lead_id: "meta_lead_hm_003",
    form_id: "109823471029803", // Ends with 803 -> Honeymoon
    customer_name: "Sneha & Vikram",
    phone_number: "+91 99442 33110",
    email: "vikram.sneha26@gmail.com",
    destination: "Bali / Maldives",
    status: "VIEWED",
    received_at: new Date(Date.now() - 5 * 60 * 60 * 1000), // 5 hours ago
    raw_form_data: [
      { name: "couple_names", label: "Couple Name", value: "Sneha & Vikram" },
      { name: "phone_number", label: "Contact Number", value: "+91 99442 33110" },
      { name: "whatsapp", label: "WhatsApp Number", value: "+91 99442 33110" },
      { name: "email", label: "Email Address", value: "vikram.sneha26@gmail.com" },
      { name: "honeymoon_place", label: "Honeymoon Destination", value: "Bali Special Honeymoon Tour" },
      { name: "wedding_date", label: "Wedding / Travel Date", value: "December 2026" },
      { name: "special_requests", label: "Special Inclusions", value: "Private Pool Villa, Candlelight Dinner, Flower Decoration" },
      { name: "departure_city", label: "Departure City", value: "Madurai" }
    ]
  },
  {
    meta_lead_id: "meta_lead_un_004",
    form_id: "109823471029999", // Ends with 999 -> Unmapped Form
    customer_name: "Deepak Sundaram",
    phone_number: "+91 98840 55667",
    email: "deepak.sundaram@test.com",
    destination: "Europe",
    status: "NEW",
    received_at: new Date(Date.now() - 12 * 60 * 60 * 1000), // 12 hours ago
    raw_form_data: [
      { name: "full_name", label: "Full Name", value: "Deepak Sundaram" },
      { name: "phone_number", label: "Phone", value: "+91 98840 55667" },
      { name: "email", label: "Email", value: "deepak.sundaram@test.com" },
      { name: "trip_inquiry", label: "Trip Inquiry", value: "Custom 10-day Switzerland & Paris tour for 2 adults" }
    ]
  },
  {
    meta_lead_id: "meta_lead_my_005",
    form_id: "109823471029801", // Ends with 801 -> Malaysia
    customer_name: "Mohammed Farhan",
    phone_number: "+91 94432 11223",
    email: "farhan.m@gmail.com",
    destination: "Malaysia",
    status: "NEW",
    received_at: new Date(Date.now() - 18 * 60 * 60 * 1000), // 18 hours ago
    raw_form_data: [
      { name: "full_name", label: "Full Name", value: "Mohammed Farhan" },
      { name: "phone_number", label: "Phone Number", value: "+91 94432 11223" },
      { name: "email", label: "Email", value: "farhan.m@gmail.com" },
      { name: "preferred_destination", label: "Preferred Destination", value: "Kuala Lumpur & Sunway Lagoon" },
      { name: "travel_month", label: "Travel Period", value: "November 2026" },
      { name: "adults_count", label: "Adults", value: "3" },
      { name: "departure_city", label: "Departure City", value: "Chennai" }
    ]
  }
];

let tableInitialized = false;

export async function ensureTableAndSeed() {
  if (tableInitialized) return;

  try {
    // 1. Ensure table exists
    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS \`unassigned_lead\` (
        \`id\` VARCHAR(191) NOT NULL PRIMARY KEY,
        \`meta_lead_id\` VARCHAR(191) NOT NULL UNIQUE,
        \`form_id\` VARCHAR(191) NOT NULL,
        \`customer_name\` VARCHAR(191) NOT NULL,
        \`phone_number\` VARCHAR(191) NOT NULL,
        \`email\` VARCHAR(191) NULL,
        \`destination\` VARCHAR(191) NULL,
        \`status\` VARCHAR(50) NOT NULL DEFAULT 'NEW',
        \`raw_form_data\` JSON NOT NULL,
        \`assigned_lead_id\` VARCHAR(191) NULL,
        \`received_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        \`updated_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // 2. Check if table is empty
    const countResult: any = await prisma.$queryRawUnsafe(`
      SELECT COUNT(*) as cnt FROM \`unassigned_lead\`;
    `);
    const count = Number(countResult[0]?.cnt || 0);

    if (count === 0) {
      // Seed default test leads
      for (const lead of SEED_TEST_LEADS) {
        const id = crypto.randomUUID();
        const rawJson = JSON.stringify(lead.raw_form_data);
        const receivedAtStr = (lead.received_at instanceof Date ? lead.received_at : new Date(lead.received_at))
          .toISOString()
          .slice(0, 19)
          .replace("T", " ");

        await prisma.$executeRawUnsafe(`
          INSERT INTO \`unassigned_lead\` 
            (id, meta_lead_id, form_id, customer_name, phone_number, email, destination, status, raw_form_data, received_at, created_at, updated_at)
          VALUES 
            (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW());
        `,
          id,
          lead.meta_lead_id,
          lead.form_id,
          lead.customer_name,
          lead.phone_number,
          lead.email,
          lead.destination,
          lead.status,
          rawJson,
          receivedAtStr
        );
      }
    }

    tableInitialized = true;
  } catch (err) {
    console.error("Failed to ensure unassigned_lead table:", err);
  }
}

function parseLeadRow(row: any): UnassignedLeadRecord {
  let rawFormData: MetaFormField[] = [];
  try {
    if (typeof row.raw_form_data === "string") {
      rawFormData = JSON.parse(row.raw_form_data);
    } else if (Array.isArray(row.raw_form_data)) {
      rawFormData = row.raw_form_data;
    }
  } catch (e) {
    rawFormData = [];
  }

  const campaign = getCampaignDetails(row.form_id);

  return {
    id: row.id,
    meta_lead_id: row.meta_lead_id,
    form_id: row.form_id,
    customer_name: row.customer_name,
    phone_number: row.phone_number,
    email: row.email,
    destination: row.destination,
    status: row.status as any,
    raw_form_data: rawFormData,
    assigned_lead_id: row.assigned_lead_id,
    received_at: row.received_at,
    created_at: row.created_at,
    updated_at: row.updated_at,
    campaign_label: campaign.campaignLabel,
    is_mapped: campaign.isMapped,
    last_three_digits: campaign.lastThreeDigits,
  };
}

export async function getAllUnassignedLeads(filters?: { campaign?: string; search?: string }): Promise<UnassignedLeadRecord[]> {
  await ensureTableAndSeed();

  const rows: any = await prisma.$queryRawUnsafe(`
    SELECT * FROM \`unassigned_lead\`
    WHERE \`status\` != 'ASSIGNED'
    ORDER BY \`received_at\` DESC;
  `);

  let leads = (rows || []).map(parseLeadRow);

  // Filter by Campaign if specified
  if (filters?.campaign && filters.campaign.toLowerCase() !== "all") {
    const target = filters.campaign.trim().toLowerCase();
    leads = leads.filter((l: UnassignedLeadRecord) => l.campaign_label?.toLowerCase() === target);
  }

  // Filter by Search if specified
  if (filters?.search && filters.search.trim()) {
    const s = filters.search.trim().toLowerCase();
    leads = leads.filter((l: UnassignedLeadRecord) => 
      l.customer_name.toLowerCase().includes(s) ||
      l.phone_number.toLowerCase().includes(s) ||
      (l.email && l.email.toLowerCase().includes(s)) ||
      l.form_id.toLowerCase().includes(s) ||
      (l.campaign_label && l.campaign_label.toLowerCase().includes(s))
    );
  }

  return leads;
}

export async function getUnassignedLeadById(id: string): Promise<UnassignedLeadRecord | null> {
  await ensureTableAndSeed();

  const rows: any = await prisma.$queryRawUnsafe(`
    SELECT * FROM \`unassigned_lead\`
    WHERE \`id\` = ?
    LIMIT 1;
  `, id);

  if (!rows || rows.length === 0) return null;
  return parseLeadRow(rows[0]);
}

export async function markLeadAsViewed(id: string): Promise<boolean> {
  await ensureTableAndSeed();

  const result = await prisma.$executeRawUnsafe(`
    UPDATE \`unassigned_lead\`
    SET \`status\` = 'VIEWED', \`updated_at\` = NOW()
    WHERE \`id\` = ? AND \`status\` = 'NEW';
  `, id);

  return Number(result) > 0;
}

export async function markLeadAsAssigned(id: string, assignedLeadId: string): Promise<boolean> {
  await ensureTableAndSeed();

  const result = await prisma.$executeRawUnsafe(`
    UPDATE \`unassigned_lead\`
    SET \`status\` = 'ASSIGNED', \`assigned_lead_id\` = ?, \`updated_at\` = NOW()
    WHERE \`id\` = ?;
  `, assignedLeadId, id);

  return Number(result) > 0;
}
