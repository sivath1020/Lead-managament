import { Lead } from "@prisma/client";

interface UserSession {
  id: string;
  role: string;
  [key: string]: any;
}

export function sanitizeLeadForUser<T extends Lead | Partial<Lead>>(lead: T, user: UserSession): T {
  // Masking has been completely removed across the CRM
  // All authorized users will now see the exact database values
  return lead;
}

export function sanitizeLeadsForUser<T extends Lead | Partial<Lead>>(leads: T[], user: UserSession): T[] {
  // Masking has been completely removed across the CRM
  // All authorized users will now see the exact database values
  return leads;
}
