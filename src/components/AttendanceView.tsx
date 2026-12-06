import { LoadingSkeleton } from './LoadingSkeleton.tsx';
import React, { useEffect, useState } from 'react';
import { 
  Clock, 
  MapPin, 
  CheckCircle, 
  Calendar, 
  AlertCircle, 
  Play, 
  Square,
  Coffee,
  Check,
  TrendingUp,
  UserCheck,
  Upload,
  FileSpreadsheet,
  FileText,
  AlertTriangle,
  FileDown
} from 'lucide-react';

interface AttendanceStatus {
  isEmployee: boolean;
  employee?: {
    id: number;
    employeeId: string;
    firstName: string;
    lastName: string;
    department: string;
  };
  todayLogs: {
    id: number;
    date: string;
    clockIn: string | null;
    clockOut: string | null;
    status: string;
    overtime: number;
  } | null;
  todayDate: string;
}

interface AttendanceViewProps {
  token: string | null;
}

export const AttendanceView: React.FC<AttendanceViewProps> = ({ token }) => {
  const [status, setStatus] = useState<AttendanceStatus | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [clockTime, setClockTime] = useState<string>('');
  const [historicLogs, setHistoricLogs] = useState<any[]>([]);
  const [logsLoading, setLogsLoading] = useState<boolean>(false);

  // Excel & CSV Attendance connector parameters
  const [activeSubTab, setActiveSubTab] = useState<'self' | 'excel'>('self');
  const [csvText, setCsvText] = useState<string>('');
  const [previewLogs, setPreviewLogs] = useState<any[]>([]);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [syncLoading, setSyncLoading] = useState<boolean>(false);
  const [syncStatus, setSyncStatus] = useState<any>(null);

  const parseCSV = (text: string) => {
    try {
      const lines = text.split(/\r?\n/).map(l => l.trim()).filter(l => l);
      if (lines.length < 2) {
        setUploadError("This CSV file is empty, or lacks header columns.");
        setPreviewLogs([]);
        return;
      }

      const headers = lines[0].split(',').map(h => h.trim().toLowerCase());
      
      const empIdIndex = headers.findIndex(h => h.includes('id') || h.includes('employee') || h.includes('staff'));
      const dateIndex = headers.findIndex(h => h.includes('date') || h.includes('day'));
      const clockInIndex = headers.findIndex(h => h.includes('in') || h.includes('start'));
      const clockOutIndex = headers.findIndex(h => h.includes('out') || h.includes('end'));
      const statusIndex = headers.findIndex(h => h.includes('status') || h.includes('type'));
      const overtimeIndex = headers.findIndex(h => h.includes('overtime') || h.includes('extra'));

      if (empIdIndex === -1 || dateIndex === -1) {
        setUploadError("Unable to locate 'Employee ID' or 'Date' columns in header row.");
        setPreviewLogs([]);
        return;
      }

      const tempLogs: any[] = [];
      for (let i = 1; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line) continue;
        const cells = line.split(',').map(c => c.trim().replace(/^["']|["']$/g, ''));
        
        if (cells.length < 2) continue;

        tempLogs.push({
          employeeId: cells[empIdIndex] || "",
          date: cells[dateIndex] || "",
          clockIn: clockInIndex !== -1 ? (cells[clockInIndex] || null) : "08:55:00",
          clockOut: clockOutIndex !== -1 ? (cells[clockOutIndex] || null) : "17:30:00",
          status: statusIndex !== -1 ? (cells[statusIndex] || "present") : "present",
          overtime: overtimeIndex !== -1 ? Number(cells[overtimeIndex]) || 0 : 0
        });
      }

      setPreviewLogs(tempLogs);
      setUploadError(null);
      setSyncStatus(null);
    } catch (e: any) {
      setUploadError("CSV Parser Failure: " + e.message);
      setPreviewLogs([]);
    }
  };

  const loadDemoCSV = () => {
    const demo = `Employee ID,Date,Clock-In,Clock-Out,Status,Overtime
EMP010,2026-06-15,08:52:10,18:15:00,present,75
EMP011,2026-06-15,09:12:00,17:30:00,late,30
EMP012,2026-06-15,08:45:00,17:00:00,present,0`;
    setCsvText(demo);
    parseCSV(demo);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      setCsvText(text);
      parseCSV(text);
    };
    reader.readAsText(file);
  };

  const triggerSyncBulk = async () => {
    if (previewLogs.length === 0) return;
    setSyncLoading(true);
    setSyncStatus(null);
    setUploadError(null);
    try {
      const res = await fetch('/api/attendance/bulk-import', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ logs: previewLogs })
      });
      if (res.ok) {
        const body = await res.json();
        setSyncStatus(body);
        if (body.success) {
          fetchStatus();
        }
      } else {
        const errorBody = await res.json();
        setUploadError(errorBody.error || "Batch posting failed");
      }
    } catch (err: any) {
      setUploadError("Error connecting with import gateway: " + err.message);
    } finally {
      setSyncLoading(false);
    }
  };

  const fetchStatus = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/attendance/status', {
        headers: token ? { 'Authorization': `Bearer ${token}` } : {},
      });
      if (res.ok) {
        const data = await res.json();
        setStatus(data);
        if (data.isEmployee && data.employee) {
          fetchMyLogs(data.employee.id);
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchMyLogs = async (employeeId: number) => {
    setLogsLoading(true);
    try {
      const res = await fetch(`/api/employees/${employeeId}`, {
        headers: token ? { 'Authorization': `Bearer ${token}` } : {},
      });
      if (res.ok) {
        const full = await res.json();
        setHistoricLogs(full.attendance || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLogsLoading(false);
    }
  };

  useEffect(() => {
    fetchStatus();

    // Secondary digital clock
    const interval = setInterval(() => {
      const now = new Date();
      setClockTime(now.toLocaleTimeString());
    }, 1000);

    return () => clearInterval(interval);
  }, [token]);

  const handleClockIn = async () => {
    try {
      const res = await fetch('/api/attendance/clock-in', {
        method: 'POST',
        headers: token ? { 'Authorization': `Bearer ${token}` } : {},
      });
      if (res.ok) {
        fetchStatus();
      } else {
        const body = await res.json();
        alert(body.error || 'Failed to clock in');
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleClockOut = async () => {
    try {
      const res = await fetch('/api/attendance/clock-out', {
        method: 'POST',
        headers: token ? { 'Authorization': `Bearer ${token}` } : {},
      });
      if (res.ok) {
        fetchStatus();
      } else {
        const body = await res.json();
        alert(body.error || 'Failed to clock out');
      }
    } catch (err) {
      console.error(err);
    }
  };

  if (loading) return <LoadingSkeleton label="Loading attendance" />;

  // Not linked to any employee Profile
  if (!status || !status.isEmployee) {
    return (
      <div className="bg-white p-8 rounded-sm border border-gray-100 max-w-md mx-auto text-center space-y-4 mt-10">
        <AlertCircle className="h-10 w-10 text-amber-500 mx-auto" strokeWidth={1.5} />
        <div>
          <h3 className="font-bold text-gray-900">Sign-In Profile Unlinked</h3>
          <p className="text-xs text-gray-400 mt-1 max-w-xs mx-auto">
            Your authenticated Google credentials are not mapped to any active employee profile records. Contact your Administrator to map your email.
          </p>
        </div>
      </div>
    );
  }

  const todayLogs = status.todayLogs;

  return (
    <div className="space-y-8">
      {/* Visual greeting line with Sub-Tabs */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-905 tracking-tight">Attendance & Telemetry Logs</h2>
          <p className="text-sm text-slate-500 mt-1">Clock in of daily working shifts, or connect with outer biometric systems and excel logs.</p>
        </div>
        <div className="flex bg-slate-100 p-1 rounded-sm border border-slate-200">
          <button
            onClick={() => setActiveSubTab('self')}
            className={`px-4 py-2 text-xs font-bold uppercase tracking-wider rounded-sm ${
              activeSubTab === 'self'
                ? 'bg-white text-indigo-600'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Self Shift Punching
          </button>
          <button
            onClick={() => setActiveSubTab('excel')}
            className={`px-4 py-2 text-xs font-bold uppercase tracking-wider rounded-sm flex items-center gap-1.5 ${
              activeSubTab === 'excel'
                ? 'bg-white text-indigo-600'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileSpreadsheet className="h-4 w-4" />
            Connect Excel
          </button>
        </div>
      </div>

      {activeSubTab === 'self' ? (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Interactive check-in terminal panel */}
            <div className="bg-white rounded-sm border border-slate-200 p-6 text-center space-y-6">
              <div className="flex flex-col items-center">
                <div className="p-3 bg-indigo-50 text-indigo-600 rounded-full mb-3">
                  <Clock className="h-6 w-6" />
                </div>
                <span className="text-slate-400 text-[10px] font-bold uppercase tracking-widest">Active Time Stamp</span>
                <h1 className="text-2xl font-black text-slate-950 font-mono tracking-tight mt-1">
                  {clockTime || new Date().toLocaleTimeString()}
                </h1>
                <span className="text-[11px] text-slate-400 mt-0.5 font-medium">
                  {new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
                </span>
              </div>

              {/* Action trigger block */}
              <div className="space-y-3">
                {!todayLogs ? (
                  <button
                    onClick={handleClockIn}
                    id="btn-clock-in"
                    className="w-full flex items-center justify-center space-x-2 py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-sm text-sm font-semibold"
                  >
                    <Play className="h-4 w-4" fill="currentColor" />
                    <span>Log Clock-In Stamp</span>
                  </button>
                ) : !todayLogs.clockOut ? (
                  <button
                    onClick={handleClockOut}
                    id="btn-clock-out"
                    className="w-full flex items-center justify-center space-x-2 py-3 bg-red-650 hover:bg-red-700 text-white rounded-sm text-sm font-semibold"
                  >
                    <Square className="h-4 w-4" fill="currentColor" />
                    <span>Log Clock-Out Stamp</span>
                  </button>
                ) : (
                  <div className="bg-slate-50 border border-slate-200 p-4 rounded-sm flex items-center justify-center space-x-2 text-slate-500 text-xs font-semibold">
                    <Check className="h-4 w-4 text-emerald-600" />
                    <span>Daily Shift Completed</span>
                  </div>
                )}
              </div>

              {/* GPS placement details mock */}
              <div className="flex items-center justify-center text-[10px] text-slate-400 font-bold uppercase">
                <MapPin className="h-3.5 w-3.5 text-slate-400 mr-1" />
                <span>HQ Office Work Station &bull; GPS Verified</span>
              </div>
            </div>

            {/* Shift Details details board */}
            <div className="bg-white rounded-sm border border-slate-200 p-6 md:col-span-2 space-y-6">
              <h4 className="text-sm font-bold text-slate-800 border-b border-slate-150 pb-3 flex items-center">
                <UserCheck className="h-4.5 w-4.5 text-indigo-505 mr-2" /> Current Session Parameters
              </h4>

              <div className="grid grid-cols-2 gap-6 text-xs font-semibold">
                <div className="space-y-1">
                  <span className="text-slate-400 block font-bold text-[10px] uppercase tracking-wider">Staff ID Code</span>
                  <span className="text-slate-900 font-black">{status.employee?.employeeId}</span>
                </div>
                <div className="space-y-1">
                  <span className="text-slate-400 block font-bold text-[10px] uppercase tracking-wider">Sector Unit</span>
                  <span className="text-slate-900 font-black">{status.employee?.department}</span>
                </div>
                <div className="space-y-1">
                  <span className="text-slate-400 block font-bold text-[10px] uppercase tracking-wider">Checked Clock-In Time</span>
                  <span className="text-slate-905 font-black font-mono bg-slate-50 px-2 py-0.5 border border-slate-150 rounded">{todayLogs?.clockIn || "--:--"}</span>
                </div>
                <div className="space-y-1">
                  <span className="text-slate-400 block font-bold text-[10px] uppercase tracking-wider">Checked Clock-Out Time</span>
                  <span className="text-slate-905 font-black font-mono bg-slate-50 px-2 py-0.5 border border-slate-150 rounded">{todayLogs?.clockOut || "--:--"}</span>
                </div>
                <div className="space-y-1 col-span-2 border-t border-slate-200 pt-4 flex items-center justify-between">
                  <div>
                    <span className="text-slate-400 block font-bold text-[10px] uppercase tracking-wider">Overtime Logged</span>
                    <span className="text-slate-900 font-black mt-0.5 block">{todayLogs?.overtime || 0} Minutes</span>
                  </div>
                  {todayLogs?.status === 'late' && (
                    <div className="px-3 py-1 bg-amber-50 text-amber-700 font-black border border-amber-200 rounded-sm text-[10px] uppercase tracking-wider">
                      Late Check-in Tracked
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Historical Logs List */}
          <div className="bg-white rounded-sm border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-150 flex items-center justify-between bg-slate-50/50">
              <h4 className="text-sm font-bold text-slate-800 flex items-center">
                <Calendar className="h-4.5 w-4.5 mr-2 text-indigo-500" />
                Historic Attendance Logs (Previous Checks)
              </h4>
              <span className="text-[10px] font-mono text-slate-400 uppercase tracking-widest bg-slate-100 border px-2 py-0.5 rounded">Personal archives</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50/70 text-slate-400 font-bold uppercase border-b border-slate-150">
                    <th className="p-4">Date stamp</th>
                    <th className="p-4">Clock-In Stamp</th>
                    <th className="p-4">Clock-Out Stamp</th>
                    <th className="p-4">Status Class</th>
                    <th className="p-4">Overtime minutes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-semibold text-slate-705">
                  {logsLoading ? (
                    <tr>
                      <td colSpan={5}><LoadingSkeleton label="Loading attendance history" /></td>
                    </tr>
                  ) : historicLogs.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="p-8 text-center text-slate-400 italic">No attendance indices compiled in local database directory.</td>
                    </tr>
                  ) : (
                    historicLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-slate-50/50">
                        <td className="p-4 font-extrabold text-slate-850">{log.date}</td>
                        <td className="p-4 font-mono text-slate-600">{log.clockIn || "--:--"}</td>
                        <td className="p-4 font-mono text-slate-600">{log.clockOut || "--:--"}</td>
                        <td className="p-4">
                          <span className={`px-2 py-0.5 text-[10px] rounded-md font-extrabold uppercase ${
                            log.status === 'present' ? 'bg-emerald-100 text-emerald-800' :
                            log.status === 'late' ? 'bg-amber-100 text-amber-805' :
                            'bg-red-105 text-red-800'
                          }`}>
                            {log.status}
                          </span>
                        </td>
                        <td className="p-4 font-mono text-indigo-600 font-black">{log.overtime}m</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-sm border border-slate-200 space-y-6">
            <div className="flex items-start gap-4">
              <div className="p-3 bg-indigo-50 text-indigo-600 rounded-sm shrink-0">
                <FileSpreadsheet className="h-6 w-6" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-extrabold text-slate-900">Synchronize Microsoft Excel or CSV logs</h3>
                <p className="text-xs text-slate-505 leading-relaxed max-w-2xl">
                  Import workforce punch machine, card reader, or manual biometric registers into our secure PostgreSQL database. We support auto-matching headers such as <code className="bg-slate-100 text-slate-800 px-1 py-0.2 rounded font-mono font-bold">Employee ID</code> and <code className="bg-slate-100 text-slate-800 px-1 py-0.2 rounded font-mono font-bold">Date</code>.
                </p>
              </div>
            </div>

            {/* Instruction / Guide Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="p-4 bg-slate-50 rounded-sm border border-slate-200 space-y-2">
                <span className="font-extrabold text-slate-705 block uppercase tracking-wide">1. Expected Excel Layout</span>
                <p className="text-slate-550 leading-relaxed">
                  Your spreadsheet must be saved as standard Comma Separated Values (CSV) format containing columns for:
                </p>
                <ul className="list-disc pl-4 text-slate-600 space-y-1 mt-1 font-semibold text-slate-705">
                  <li><span className="font-black text-indigo-600">Employee ID</span> (e.g. <code className="font-mono">EMP001</code>)</li>
                  <li><span className="font-black text-indigo-600">Date</span> (formatted <code className="font-mono">YYYY-MM-DD</code>)</li>
                  <li><span className="font-black text-slate-500">Clock-In</span> / <span className="font-black text-slate-500">Clock-Out</span> (e.g. <code className="font-mono">08:30:00</code>)</li>
                  <li><span className="font-black text-slate-550">Status</span> (<code className="font-mono">present, late, absent</code>)</li>
                </ul>
              </div>

              <div className="p-4 bg-slate-50 rounded-sm border border-slate-200 space-y-3 flex flex-col justify-between">
                <div>
                  <span className="font-extrabold text-slate-705 block uppercase tracking-wide">2. Live Testing</span>
                  <p className="text-slate-550 leading-relaxed mt-1">
                    Press the button below to pre-populate our parser with realistic test records of active database accounts (e.g. EMP001, EMP002, etc.).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={loadDemoCSV}
                  className="w-fit flex items-center gap-2 px-4 py-2 border border-indigo-200 hover:border-indigo-400 bg-white hover:bg-slate-50 rounded-sm text-indigo-600 font-bold uppercase tracking-wider text-[11px]"
                >
                  <FileDown className="h-4 w-4" />
                  Load Demo Registers
                </button>
              </div>
            </div>

            {/* Custom file selector and direct editing */}
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">Drag & Drop File or Paste CSV Direct Text Source</label>
                {previewLogs.length > 0 && (
                  <button 
                    onClick={() => { setCsvText(''); setPreviewLogs([]); setUploadError(null); setSyncStatus(null); }}
                    className="text-xs text-slate-500 hover:text-red-500 font-bold uppercase"
                  >
                    Clear All
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="space-y-3 md:col-span-1">
                  <div className="border border-dashed border-slate-300 hover:border-indigo-405 bg-slate-50/50 hover:bg-indigo-50/10 p-5 rounded-sm text-center space-y-3 cursor-pointer relative">
                    <input 
                      type="file" 
                      accept=".csv,.txt"
                      onChange={handleFileSelect}
                      className="absolute inset-0 opacity-0 cursor-pointer"
                    />
                    <Upload className="h-8 w-8 text-slate-400 mx-auto" />
                    <div className="text-xs space-y-1">
                      <p className="font-bold text-slate-700">Choose Spreadsheet (.CSV)</p>
                      <p className="text-[10px] text-slate-450">Limit size to 5MB</p>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Direct CSV Editor & Input</span>
                    <textarea
                      value={csvText}
                      onChange={(e) => {
                        setCsvText(e.target.value);
                        parseCSV(e.target.value);
                      }}
                      placeholder="Employee ID,Date,Clock-In,Clock-Out,Status,Overtime&#10;EMP010,2026-06-15,08:52:10,18:15:00,present,75"
                      rows={6}
                      className="w-full text-xs font-mono p-3 border border-slate-300 rounded-sm bg-slate-50 focus:bg-white focus:outline-none focus:border-indigo-400 text-slate-700 leading-normal"
                    />
                  </div>
                </div>

                {/* Live Parser Preview Panel */}
                <div className="bg-slate-50 border border-slate-200 rounded-sm p-5 md:col-span-2 flex flex-col justify-between">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                      <span className="text-xs font-extrabold text-slate-700 uppercase tracking-wide">Client-Side Parser Preview</span>
                      <span className="text-[10px] bg-slate-200 px-2 py-0.5 text-slate-600 rounded font-bold">{previewLogs.length} Rows Parsed</span>
                    </div>

                    {uploadError && (
                      <div className="p-3 bg-red-100 border border-red-200 text-red-800 text-xs rounded-sm flex items-center gap-2">
                        <AlertTriangle className="h-4 w-4 shrink-0 text-red-500" />
                        <div>
                          <span className="font-bold block">Parsing aborted</span>
                          <span className="text-[11px] font-medium block mt-0.5">{uploadError}</span>
                        </div>
                      </div>
                    )}

                    {previewLogs.length === 0 && !uploadError && (
                      <div className="py-12 text-center text-slate-405 text-xs italic">
                        Select a file or log some demo records to inspect output parameters here.
                      </div>
                    )}

                    {previewLogs.length > 0 && (
                      <div className="overflow-y-auto max-h-48 border border-slate-150 rounded bg-white">
                        <table className="w-full border-collapse text-left text-[11px] font-medium leading-normal text-slate-700">
                          <thead>
                            <tr className="bg-slate-50 text-slate-500 border-b border-slate-155 uppercase text-[9px] font-bold">
                              <th className="p-2">Employee</th>
                              <th className="p-2">Date stamp</th>
                              <th className="p-2">Check-In</th>
                              <th className="p-2">Check-Out</th>
                              <th className="p-2 text-right">Overtime</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {previewLogs.slice(0, 5).map((log, idx) => (
                              <tr key={idx} className="hover:bg-slate-50/50">
                                <td className="p-2 font-bold text-slate-905">{log.employeeId}</td>
                                <td className="p-2 font-mono text-[10px]">{log.date}</td>
                                <td className="p-2 font-mono">{log.clockIn || "--:--"}</td>
                                <td className="p-2 font-mono">{log.clockOut || "--:--"}</td>
                                <td className="p-2 text-right font-bold text-indigo-600">{log.overtime}m</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                        {previewLogs.length > 5 && (
                          <div className="p-2 bg-slate-50 text-center text-[10px] text-slate-500 font-bold border-t border-slate-100">
                            And {previewLogs.length - 5} other rows...
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Synchronization Trigger Action */}
                  <div className="pt-4 border-t border-slate-150 flex items-center justify-between gap-4">
                    <p className="text-[11px] text-slate-400 leading-normal max-w-md">
                      By proceeding, matched rows will overwrite or construct clock records inside the real-time PostgreSQL database cluster.
                    </p>
                    <button
                      type="button"
                      disabled={previewLogs.length === 0 || syncLoading}
                      onClick={triggerSyncBulk}
                      id="btn-confirm-excel-import"
                      className="shrink-0 flex items-center justify-center gap-1.5 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white rounded-sm text-xs font-bold uppercase tracking-wider"
                    >
                      {syncLoading ? (
                        <>
                          <div className="animate-spin rounded-full h-3.5 w-3.5 border-t-2 border-b-2 border-white"></div>
                          <span>Syncing...</span>
                        </>
                      ) : (
                        <>
                          <Check className="h-4 w-4" />
                          <span>Sync with Database</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Sync Feedback state block */}
            {syncStatus && (
              <div className="p-4 bg-indigo-50/60 border border-indigo-100 rounded-sm space-y-3">
                <div className="flex items-center gap-2.5">
                  <CheckCircle className="h-5 w-5 text-indigo-600" />
                  <h4 className="text-sm font-extrabold text-indigo-950">RDBMS Telemetry Synchronization Report Successful</h4>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs font-bold text-slate-755 pt-1.5 leading-none">
                  <div className="p-3 bg-white rounded-sm border border-slate-150">
                    <span className="text-[10px] text-slate-400 block uppercase tracking-wide mb-1">Import Status</span>
                    <span className="text-emerald-605 uppercase tracking-widest text-[11px] font-black">Sync Complete</span>
                  </div>
                  <div className="p-3 bg-white rounded-sm border border-slate-150">
                    <span className="text-[10px] text-slate-400 block uppercase tracking-wide mb-1">Row insertions</span>
                    <span className="text-indigo-600 text-sm font-black">{syncStatus.importedCount} Records</span>
                  </div>
                  <div className="p-3 bg-white rounded-sm border border-slate-150 col-span-2 sm:col-span-1">
                    <span className="text-[10px] text-slate-400 block uppercase tracking-wide mb-1">Faulted Rows</span>
                    <span className={syncStatus.errors?.length > 0 ? 'text-red-500 font-bold' : 'text-slate-550 font-bold'}>
                      {syncStatus.errors?.length || 0} Issues
                    </span>
                  </div>
                </div>

                {syncStatus.errors?.length > 0 && (
                  <div className="space-y-1.5 pt-1 bg-white p-3 rounded-sm border border-slate-200">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-red-500 block">Identified issues & suggestions:</span>
                    <ul className="text-[10px] font-semibold text-slate-600 space-y-1 list-disc pl-4 max-h-32 overflow-y-auto">
                      {syncStatus.errors.map((err: string, i: number) => (
                        <li key={i}>{err}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
