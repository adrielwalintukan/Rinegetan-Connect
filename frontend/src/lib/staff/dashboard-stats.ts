// frontend/src/lib/staff/dashboard-stats.ts
export { loadDashboardStats, witaToday, summarizePageViews, countByStatus, upcomingWithin } from "./dashboard-stats.mjs";

export interface DashboardStats {
  notifications: { category: string; total: number }[] | null;
  pageViews: { day: string; path: string; views: number }[] | null;
}
