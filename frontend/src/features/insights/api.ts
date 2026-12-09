import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { api } from "@/services/api-client";
import type {
  ActivitySeries,
  DashboardSummary,
  Highlight,
  InsightPeriod,
  InsightsOverview,
  ReadingCalendar,
} from "@/types/api";

export const insightKeys = {
  dashboard: ["dashboard"] as const,
  overview: (p: InsightPeriod) => ["insights", "overview", p] as const,
  activity: (p: Exclude<InsightPeriod, "all">) =>
    ["insights", "activity", p] as const,
  calendar: ["insights", "calendar"] as const,
  highlights: (p: InsightPeriod) => ["insights", "highlights", p] as const,
};

export function useDashboard() {
  return useQuery({
    queryKey: insightKeys.dashboard,
    queryFn: ({ signal }) =>
      api.get<DashboardSummary>("/dashboard/summary/", undefined, signal),
  });
}

export function useInsightsOverview(period: InsightPeriod) {
  return useQuery({
    queryKey: insightKeys.overview(period),
    queryFn: ({ signal }) =>
      api.get<InsightsOverview>("/insights/overview/", { period }, signal),
    placeholderData: keepPreviousData,
  });
}

export function useActivity(period: Exclude<InsightPeriod, "all">) {
  return useQuery({
    queryKey: insightKeys.activity(period),
    queryFn: ({ signal }) =>
      api.get<ActivitySeries>("/insights/activity/", { period }, signal),
    placeholderData: keepPreviousData,
  });
}

export function useReadingCalendar() {
  return useQuery({
    queryKey: insightKeys.calendar,
    queryFn: ({ signal }) =>
      api.get<ReadingCalendar>("/insights/calendar/", { days: 364 }, signal),
  });
}

export function useHighlights(period: InsightPeriod) {
  return useQuery({
    queryKey: insightKeys.highlights(period),
    queryFn: ({ signal }) =>
      api.get<{ highlights: Highlight[] }>(
        "/insights/highlights/",
        { period },
        signal,
      ),
    placeholderData: keepPreviousData,
  });
}
