import { BrandLogo } from './components/BrandLogo.tsx';
import React, { useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext.tsx';
import { DashboardView } from './components/DashboardView.tsx';
import { EmployeesView } from './components/EmployeesView.tsx';
import { AttendanceView } from './components/AttendanceView.tsx';
import { LeavesView } from './components/LeavesView.tsx';
import { RecruitmentView } from './components/RecruitmentView.tsx';
import { PayrollView } from './components/PayrollView.tsx';
import { ChatbotView } from './components/ChatbotView.tsx';
import { LoadingSkeleton } from './components/LoadingSkeleton.tsx';
import { PolicyLinks, PolicyPage } from './components/PolicyPages.tsx';
import { LoginView } from './components/LoginView.tsx';

import { LogOut, Menu, X } from 'lucide-react';

declare const __HOSTED_PORTAL__: boolean;

function AppContent() {
  const { user, dbUser, token, loading, logout, updateRole } = useAuth();
  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);

  const [authReady, setAuthReady] = useState(false);
  useEffect(() => {
    if (!loading) setAuthReady(true);
  }, [loading]);

  if (loading && !authReady) {
    return <main className="mx-auto max-w-2xl pt-20"><LoadingSkeleton label="Loading the portal" /></main>;
  }

  if (!user || !dbUser) {
    return <LoginView />;
  }

  // Logged in: Main Shell Frame
  const navItems = [
    { id: 'dashboard', label: 'Console' },
    { id: 'employees', label: 'Staff Directory' },
    { id: 'attendance', label: 'Attendance logs' },
    { id: 'leaves', label: 'Leave Requests' },
    { id: 'payroll', label: 'Payroll Ledger' },
    { id: 'recruitment', label: 'Recruiting ATS' },
    { id: 'chat', label: 'HR Concierge' },
  ];

  const currentRole = dbUser.role || 'employee';

  return (
    <div className="min-h-screen bg-slate-50 flex font-sans select-none antialiased text-slate-900">
      
      {/* 1. LEFT SIDEBAR (Desktop) */}
      <aside className="hidden lg:flex flex-col w-64 bg-slate-900 border-r border-slate-800 py-6 shrink-0 justify-between">
        <div className="space-y-6 flex flex-col flex-1 h-full">
          {/* Brand Logo header */}
          <div className="flex items-center gap-3 px-6 mb-2">
            <BrandLogo />
          </div>

          {/* User quick profile capsule info */}
          <div className="px-4">
            <div className="bg-slate-800/40 border border-slate-700/50 p-3 rounded-sm space-y-2">
              <div className="flex items-center space-x-2.5">
                <div className="h-7 w-7 bg-indigo-500 text-white text-xs font-bold rounded-sm flex items-center justify-center shrink-0">
                  {dbUser.name ? dbUser.name[0].toUpperCase() : dbUser.email[0].toUpperCase()}
                </div>
                <div className="truncate flex-1">
                  <span className="text-xs font-bold text-white block truncate leading-none">
                    {dbUser.name || "Personnel Member"}
                  </span>
                  <span className="text-[9px] text-indigo-400 font-bold uppercase tracking-wider block mt-1 leading-none">
                    Workspace Role
                  </span>
                </div>
              </div>
              <div className="pt-1.5 border-t border-slate-700/30">
                {__HOSTED_PORTAL__ ? <p className="text-xs capitalize text-slate-300">{currentRole}</p> : <select
                  value={currentRole}
                  onChange={async (e) => {
                    await updateRole(e.target.value);
                  }}
                  className="w-full bg-slate-900 border border-slate-750/75 rounded-sm text-[10px] py-1 px-1.5 text-slate-300 font-bold uppercase focus:outline-none transition-colors cursor-pointer"
                  id="role-switcher-desktop"
                >
                  <option value="employee">Employee View</option>
                  <option value="hr">HR Specialist</option>
                  <option value="admin">Admin Level</option>
                </select>}
              </div>
            </div>
          </div>

          {/* Side menu links */}
          <nav className="flex-1 px-4 space-y-1">
            {navItems.map((item) => {
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveTab(item.id);
                  }}
                  id={`side-nav-${item.id}`}
                  className={`w-full flex items-center gap-3 px-3 py-2 rounded-md transition-colors text-xs font-bold uppercase tracking-wider text-left ${
                    activeTab === item.id 
                    ? 'bg-indigo-600/20 text-indigo-400 font-black' 
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/30'
                  }`}
                >
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

        </div>

        {/* System footer & logout */}
        <div className="px-4 mt-4 pt-4 border-t border-slate-850">
          <button
            onClick={logout}
            id="btn-logout-sidebar"
            className="w-full flex items-center gap-3 px-3 py-2 rounded-md transition-colors text-xs font-bold uppercase tracking-wider text-left text-slate-500 hover:text-red-400 hover:bg-slate-800/30"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            <span>Exit Account</span>
          </button>
        </div>
      </aside>

      {/* 2. MOBILE HEADER & NAVIGATION DRAWER */}
      <div className="lg:hidden fixed top-0 left-0 right-0 h-14 bg-slate-900 border-b border-slate-800 z-40 flex items-center justify-between px-4 text-white">
        <div className="flex items-center space-x-2.5">
          <BrandLogo />
        </div>
        <button onClick={() => setMobileMenuOpen(!mobileMenuOpen)} className="p-2 text-slate-400" id="btn-toggle-mobile-menu">
          {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 top-14 bg-slate-900 z-35 p-6 space-y-6 flex flex-col justify-between text-white">
          <div className="space-y-6">
            <div className="bg-slate-800 border border-slate-750 p-3 rounded-sm space-y-2">
              <div className="flex items-center space-x-2.5 font-bold">
                <div className="h-7 w-7 bg-indigo-500 text-white text-xs rounded-sm flex items-center justify-center shrink-0">
                  {dbUser.name ? dbUser.name[0].toUpperCase() : dbUser.email[0].toUpperCase()}
                </div>
                <div className="truncate flex-1">
                  <span className="text-xs font-bold text-white block truncate leading-none">
                    {dbUser.name || "Personnel Member"}
                  </span>
                  <span className="text-[9px] text-indigo-400 font-bold uppercase tracking-wider block mt-1 leading-none">
                    Workspace Role
                  </span>
                </div>
              </div>
              <div className="pt-1.5 border-t border-slate-750">
                {__HOSTED_PORTAL__ ? <p className="text-xs capitalize text-slate-300">{currentRole}</p> : <select
                  value={currentRole}
                  onChange={async (e) => {
                    await updateRole(e.target.value);
                  }}
                  className="w-full bg-slate-900 border border-slate-700 rounded-sm text-[10px] py-1 px-1.5 text-slate-300 font-bold uppercase focus:outline-none cursor-pointer"
                  id="role-switcher-mobile"
                >
                  <option value="employee">Employee View</option>
                  <option value="hr">HR Specialist</option>
                  <option value="admin">Admin Level</option>
                </select>}
              </div>
            </div>

            <nav className="space-y-1">
              {navItems.map((item) => {
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center space-x-2.5 px-3 py-2.5 rounded-sm text-left text-xs font-bold uppercase tracking-wider ${
                      activeTab === item.id 
                      ? 'bg-indigo-600 text-white' 
                      : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>
          <button
            onClick={() => {
              setMobileMenuOpen(false);
              logout();
            }}
            className="w-full flex items-center space-x-2.5 px-3 py-2.5 text-slate-500 hover:text-red-400 font-bold text-xs uppercase tracking-wider"
          >
            <LogOut className="h-4.5 w-4.5" />
            <span>Sign Out</span>
          </button>
        </div>
      )}

      {/* 3. MAIN WORKSPACE STAGE CONTENT */}
      <div className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden">
        {/* HEADER */}
        <header className="h-16 bg-white border-b border-slate-200 mt-14 lg:mt-0 flex items-center justify-between px-8 shrink-0 z-10">
          <div className="flex items-center gap-4">
            <h1 className="text-xs font-bold text-slate-500 uppercase tracking-widest hidden sm:block">
              {activeTab === 'dashboard' && 'Operations Dashboard'}
              {activeTab === 'employees' && 'Staff Directory Ledger'}
              {activeTab === 'attendance' && 'Schedules & Clocking'}
              {activeTab === 'leaves' && 'Leave Submission Logs'}
              {activeTab === 'payroll' && 'Payroll Ledger'}
              {activeTab === 'recruitment' && 'ATS Recruitment Screen'}
              {activeTab === 'chat' && 'HR Concierge Assistant'}
            </h1>
          </div>
          <div className="flex items-center gap-6">
            
            <div className="flex items-center gap-3">
              <div className="text-right hidden sm:block">
                <div className="text-sm font-bold text-slate-800">{dbUser.name || dbUser.email}</div>
                <div className="text-[10px] text-slate-500 font-medium uppercase tracking-wider">{currentRole} role</div>
              </div>
              <div className="w-9 h-9 rounded-full bg-slate-300 border border-slate-200 overflow-hidden flex items-center justify-center">
                <div className="w-full h-full bg-indigo-700 flex items-center justify-center text-white font-black text-xs">
                  {dbUser.name ? dbUser.name[0].toUpperCase() : dbUser.email[0].toUpperCase()}
                </div>
              </div>
            </div>
          </div>
        </header>

        {/* VIEWPORT STAGE */}
        <div className="flex-1 overflow-y-auto p-8 bg-slate-50">

            <div
              key={activeTab}




              className="space-y-6 max-w-7xl mx-auto"
            >
              {activeTab === 'dashboard' && (
                <DashboardView token={token} role={currentRole} onNavigate={(tab) => setActiveTab(tab)} />
              )}
              {activeTab === 'employees' && (
                <EmployeesView token={token} role={currentRole} />
              )}
              {activeTab === 'attendance' && (
                <AttendanceView token={token} />
              )}
              {activeTab === 'leaves' && (
                <LeavesView token={token} role={currentRole} />
              )}
              {activeTab === 'payroll' && (
                <PayrollView token={token} role={currentRole} />
              )}
              {activeTab === 'recruitment' && (
                <RecruitmentView token={token} role={currentRole} />
              )}
              {activeTab === 'chat' && (
                <ChatbotView token={token} />
              )}
            </div>

        </div>

        <footer className="shrink-0 border-t border-slate-200 bg-white px-5 py-3 text-slate-700 sm:px-8">
          <PolicyLinks />
        </footer>
      </div>
    </div>
  );
}

export default function App() {
  const pathname = window.location.pathname.replace(/\/$/, '');
  if (pathname === '/terms' || pathname === '/privacy') {
    return <PolicyPage privacy={pathname === '/privacy'} />;
  }
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}
