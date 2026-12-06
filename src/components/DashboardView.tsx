import React, { useEffect, useState } from 'react';

import { 
  ResponsiveContainer, 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  Tooltip 
} from 'recharts';

import { LoadingSkeleton } from './LoadingSkeleton.tsx';

interface DashboardData {
  totalEmployees: number;
  pendingLeaves: number;
  activeJobs: number;
  presentToday: number;
  departmentDistribution: { department: string; count: number }[];
  recentLeaves: Array<{
    id: number;
    leaveType: string;
    startDate: string;
    endDate: string;
    status: string;
    firstName: string;
    lastName: string;
    department: string;
  }>;
}

interface DashboardViewProps {
  token: string | null;
  role: string | null;
  onNavigate?: (tab: string) => void;
  preview?: boolean;
}

const previewData: DashboardData = {
  totalEmployees: 48,
  pendingLeaves: 3,
  activeJobs: 2,
  presentToday: 43,
  departmentDistribution: [
    { department: 'Operations', count: 18 },
    { department: 'Engineering', count: 15 },
    { department: 'Finance', count: 9 },
    { department: 'People', count: 6 },
  ],
  recentLeaves: [
    { id: 1, firstName: 'Morgan', lastName: 'Lee', department: 'Operations', leaveType: 'Annual leave', status: 'pending', startDate: '2026-12-08', endDate: '2026-12-09' },
    { id: 2, firstName: 'Avery', lastName: 'Shah', department: 'Finance', leaveType: 'Annual leave', status: 'approved', startDate: '2026-12-14', endDate: '2026-12-16' },
  ],
};

export const DashboardView: React.FC<DashboardViewProps> = ({ token, role, onNavigate, preview = false }) => {
  const [data, setData] = useState<DashboardData | null>(preview ? previewData : null);
  const [loading, setLoading] = useState(!preview);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (preview) return;
    const fetchMetrics = async () => {
      try {
        const res = await fetch('/api/dashboard', {
          headers: token ? { 'Authorization': `Bearer ${token}` } : {},
        });
        if (res.ok) {
          const metrics = await res.json();
          setData(metrics);
        } else {
          setError('Failed to fetch stats');
        }
      } catch (err) {
        setError('Network error resolving statistics');
      } finally {
        setLoading(false);
      }
    };
    fetchMetrics();
  }, [token, preview]);

  if (loading) return <LoadingSkeleton label="Loading dashboard" />;

  if (error || !data) {
    return (
      <div className="p-6 bg-red-50 text-red-600 rounded-sm max-w-xl mx-auto border border-red-200 mt-10">
        <h3 className="font-semibold text-lg">Could not load the dashboard</h3>
        <p className="text-sm mt-1">{error || "Please try again."}</p>
      </div>
    );
  }

  // Attendance rate calculations
  const totalEmp = data.totalEmployees || 1;
  const attendanceRate = Math.round((data.presentToday / totalEmp) * 100);

  // Recharts department dataset formatting
  const chartData = data.departmentDistribution.map((d) => ({
    name: d.department,
    count: Number(d.count)
  }));

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="font-serif text-3xl">Workforce overview</h2>
        {onNavigate && (role === 'admin' || role === 'hr') && (
          <div className="flex flex-wrap gap-4 text-sm text-indigo-700">
            <button onClick={() => onNavigate('recruitment')} className="underline underline-offset-4">Manage job openings</button>
            <button onClick={() => onNavigate('leaves')} className="underline underline-offset-4">Review leave requests</button>
          </div>
        )}
      </header>
      <dl className="grid grid-cols-2 gap-x-5 gap-y-6 border-y border-slate-200 py-5 md:grid-cols-4">
        {[
          { label: 'Employees', value: data.totalEmployees, tab: 'employees' },
          { label: 'Attendance today', value: `${attendanceRate}%`, tab: 'attendance' },
          { label: 'Pending leave requests', value: data.pendingLeaves, tab: 'leaves' },
          { label: 'Open positions', value: data.activeJobs, tab: 'recruitment' },
        ].map(({ label, value, tab }) => (
          <div key={tab}>
            <dt className="text-sm text-slate-700">
              {onNavigate ? <button className="text-left underline underline-offset-4" onClick={() => onNavigate(tab)}>{label}</button> : label}
            </dt>
            <dd className="mt-1 font-serif text-3xl tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>

      <section className="border border-slate-200 bg-white p-5 sm:p-6">
        <h3 className="text-base font-bold">Headcount by department</h3>
          <div className="h-64 mt-2">
            {chartData.length === 0 ? (
              <div className="flex items-center justify-center h-full text-slate-400 text-sm italic">
                No departments to display.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 5 }}>
                  <XAxis dataKey="name" tick={{ fill: '#546259', fontSize: 11, fontWeight: '600' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: '#546259', fontSize: 11, fontWeight: '600' }} axisLine={false} tickLine={false} />
                  <Tooltip cursor={{ fill: '#efeee8' }} contentStyle={{ borderRadius: '8px', border: '1px solid #d5d8cb', fontSize: '12px' }} />
                  <Bar dataKey="count" name="Employees" fill="#467762" barSize={34} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
      </section>

      {/* Leave Logs & Review Board */}
      <div className="bg-white rounded-sm border border-slate-200 flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-150 flex items-center justify-between bg-slate-50/50">
          <h3 className="text-base font-bold text-slate-800">Recent leave requests</h3>
          {onNavigate && <button onClick={() => onNavigate('leaves')} className="text-sm text-indigo-700 underline underline-offset-4">View all</button>}
        </div>
        <div className="divide-y divide-slate-100">
          {data.recentLeaves.length === 0 ? (
            <div className="p-12 text-center text-slate-400 text-xs italic">
              No leave requests to display.
            </div>
          ) : (
            data.recentLeaves.map((req) => (
              <div key={req.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ">
                <div className="flex items-center space-x-3">
                  <div className="h-9 w-9 rounded-full bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center font-bold text-xs uppercase">
                    {req.firstName[0]}
                  </div>
                  <div>
                    <h5 className="text-sm font-bold text-slate-900">
                      {req.firstName} {req.lastName}
                    </h5>
                    <p className="text-xs text-slate-500 font-medium">
                      {req.department} &bull; <span className="font-semibold text-slate-600">{req.leaveType}</span>
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-between sm:justify-end gap-5">
                  <span className="text-xs font-mono text-slate-500 bg-slate-100 border border-slate-150 px-2 py-0.5 rounded">
                    {req.startDate} to {req.endDate}
                  </span>
                  <span className={`px-2.5 py-1 text-[11px] rounded-md font-bold uppercase tracking-wider ${
                    req.status === 'approved' ? 'bg-emerald-100 text-emerald-800' :
                    req.status === 'pending' ? 'bg-amber-100 text-amber-805' :
                    'bg-red-105 text-red-800'
                  }`}>
                    {req.status}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
