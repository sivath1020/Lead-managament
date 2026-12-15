export function getLeadListRouteForRole(role: string | null | undefined): string {
  switch (role) {
    case "ADMIN":
    case "SUB_ADMIN":
    case "MANAGER":
    case "TEAM_LEADER":
    case "LEADS_ALLOCATOR":
      return "/dashboard/leads";
    case "EMPLOYEE":
    case "FREELANCE":
      return "/dashboard/leads/my-leads";
    default:
      return "/dashboard/leads";
  }
}

export function getDefaultRouteForRole(role: string | null | undefined): string {
  return "/dashboard";
}
