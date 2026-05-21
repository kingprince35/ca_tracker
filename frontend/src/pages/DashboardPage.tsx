import { useEffect, useState } from "react";
import { dashboardApi, complianceApi, queriesApi } from "@/services/api";
import { useAuth } from "@/context/AuthContext";
import { MetricCard, LoadingSpinner, Badge } from "@/components/ui";
import { format, differenceInDays } from "date-fns";

interface Stats {
  total_clients: number;
  active_clients: number;
  overdue_count: number;
  pending_count: number;
  completed_this_month: number;
  open_tasks: number;
  open_queries: number;
}

export default function DashboardPage() {
  const { user, isAdmin, isClient } = useAuth();
  const [stats, setStats] = useState<Stats | null>(null);
  const [upcoming, setUpcoming] = useState<any[]>([]);
  const [recentQueries, setRecentQueries] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const [statsRes, compRes, queryRes] = await Promise.all([
          dashboardApi.stats(),
          complianceApi.list({ page_size: 5 }),
          queriesApi.list({ page_size: 5 }),
        ]);
        setStats(statsRes.data);
        setUpcoming(compRes.data.items || []);
        setRecentQueries(queryRes.data.items || []);
      } catch {
        // silent
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  if (loading) return <LoadingSpinner />;

  return (
    <div>
      <div className="mb-5">
        <p className="text-sm text-gray-500">Welcome back,</p>
        <h1 className="text-xl font-semibold text-gray-900">{user?.name}</h1>
      </div>

      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3 mb-6">
          {!isClient && <MetricCard label="Total clients" value={stats.total_clients} />}
          {!isClient && <MetricCard label="Active clients" value={stats.active_clients} />}
          <MetricCard label="Overdue filings" value={stats.overdue_count} color={stats.overdue_count > 0 ? "text-red-600" : ""} />
          <MetricCard label="Pending filings" value={stats.pending_count} color="text-amber-600" />
          <MetricCard label="Filed this month" value={stats.completed_this_month} color="text-green-600" />
          {!isClient && <MetricCard label="Open tasks" value={stats.open_tasks} />}
          <MetricCard label="Open queries" value={stats.open_queries} />
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Upcoming deadlines */}
        <div className="bg-white border border-gray-200 rounded-xl">
          <div className="px-4 py-3 border-b border-gray-100">
            <h3 className="text-sm font-semibold text-gray-800">Upcoming Deadlines</h3>
            <p className="text-xs text-gray-400 mt-0.5">Filings due soon</p>
          </div>
          <div className="divide-y divide-gray-50">
            {upcoming.length === 0 && (
              <p className="text-sm text-gray-400 px-4 py-6 text-center">All filings are up to date.</p>
            )}
            {upcoming.map((item) => {
              const daysLeft = differenceInDays(new Date(item.due_date), new Date());
              return (
                <div key={item.id} className="flex items-center justify-between px-4 py-3">
                  <div>
                    <div className="text-sm font-medium text-gray-800">{item.compliance_type}</div>
                    <div className="text-xs text-gray-400 mt-0.5">
                      {item.client?.name} &middot; {item.period}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className={`text-xs font-medium ${daysLeft < 0 ? "text-red-600" : daysLeft <= 7 ? "text-amber-600" : "text-gray-500"}`}>
                      {daysLeft < 0 ? "Overdue" : daysLeft === 0 ? "Due today" : `${daysLeft} days left`}
                    </div>
                    <div className="text-xs text-gray-400">{format(new Date(item.due_date), "dd MMM yyyy")}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Recent queries */}
        <div className="bg-white border border-gray-200 rounded-xl">
          <div className="px-4 py-3 border-b border-gray-100">
            <h3 className="text-sm font-semibold text-gray-800">Recent Queries</h3>
            <p className="text-xs text-gray-400 mt-0.5">Questions from clients</p>
          </div>
          <div className="divide-y divide-gray-50">
            {recentQueries.length === 0 && (
              <p className="text-sm text-gray-400 px-4 py-6 text-center">No queries yet.</p>
            )}
            {recentQueries.map((q) => (
              <div key={q.id} className="px-4 py-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-gray-800 truncate mr-2">{q.subject}</span>
                  <Badge label={q.status} />
                </div>
                <div className="text-xs text-gray-400 mt-0.5">
                  {q.client?.name} &middot; {format(new Date(q.created_at), "dd MMM yyyy")}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
