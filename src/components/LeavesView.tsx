import { LoadingSkeleton } from './LoadingSkeleton.tsx';
import React, { useEffect, useState } from 'react';
import { 
  CalendarDays, 
  Plus, 
  Send, 
  Check, 
  X, 
  Clock, 
  AlertCircle,
  FileQuestion,
  User
} from 'lucide-react';

interface LeaveRequest {
  id: number;
  leaveType: string;
  startDate: string;
  endDate: string;
  reason: string;
  status: string;
  createdAt: string;
  employeeId?: number;
  firstName?: string;
  lastName?: string;
  department?: string;
  designation?: string;
}

interface LeavesViewProps {
  token: string | null;
  role: string | null;
}

export const LeavesView: React.FC<LeavesViewProps> = ({ token, role }) => {
  const [leavesList, setLeavesList] = useState<LeaveRequest[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Form states
  const [isApplyOpen, setIsApplyOpen] = useState<boolean>(false);
  const [formData, setFormData] = useState({
    leaveType: 'Annual Leave',
    startDate: new Date().toISOString().split('T')[0],
    endDate: new Date().toISOString().split('T')[0],
    reason: '',
  });

  const fetchLeaves = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/leaves', {
        headers: token ? { 'Authorization': `Bearer ${token}` } : {},
      });
      if (res.ok) {
        const list = await res.json();
        setLeavesList(list);
      } else {
        setError('Failed to fetch leave ledger list.');
      }
    } catch {
      setError('Connection failure.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLeaves();
  }, [token]);

  const handleApplySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/leaves', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(formData),
      });

      if (res.ok) {
        setIsApplyOpen(false);
        setFormData({
          leaveType: 'Annual Leave',
          startDate: new Date().toISOString().split('T')[0],
          endDate: new Date().toISOString().split('T')[0],
          reason: '',
        });
        fetchLeaves();
      } else {
        const body = await res.json();
        alert(body.error || 'Failed to file leave application');
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleDecision = async (leaveId: number, status: 'approved' | 'rejected') => {
    try {
      const res = await fetch(`/api/leaves/${leaveId}/approve`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ status })
      });

      if (res.ok) {
        fetchLeaves();
      } else {
        alert('Could not update leave decision.');
      }
    } catch (err) {
      console.error(err);
    }
  };

  const leaveTypes = ['Annual Leave', 'Sick Leave', 'Casual Leave', 'Maternity Leave', 'Unpaid Leave'];

  return (
    <div className="space-y-6">
      {/* Title Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-gray-900 tracking-tight">Leave Requisitions</h2>
          <p className="text-xs text-gray-500 mt-1">
            {role === 'admin' || role === 'hr' 
              ? 'Evaluate, approve, or decline employee leave applications.' 
              : 'Submit applications for holiday, casual, or medical leaves.'
            }
          </p>
        </div>
        {role !== 'admin' && role !== 'hr' && (
          <button
            onClick={() => setIsApplyOpen(true)}
            id="btn-apply-leave"
            className="flex items-center space-x-1.5 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-sm text-sm font-semibold transition-colors"
          >
            <Plus className="h-4.5 w-4.5" />
            <span>Apply For Leave</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6">
        {/* Main applications table/list */}
        <div className="bg-white rounded-sm border border-gray-100 overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-100">
            <h4 className="text-sm font-bold text-gray-900 flex items-center">
              <CalendarDays className="h-4.5 w-4.5 mr-2 text-indigo-600" />
              Reconciliation List (Requisitions)
            </h4>
          </div>
          
          <div className="divide-y divide-gray-100">
            {loading ? (
              <LoadingSkeleton label="Loading leave requests" />
            ) : leavesList.length === 0 ? (
              <div className="p-12 text-center text-sm text-gray-400 italic flex flex-col items-center">
                <FileQuestion className="h-10 w-10 text-gray-200 mb-2" />
                <span>No leave applications active on the registry.</span>
              </div>
            ) : (
              leavesList.map((leave) => (
                <div key={leave.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/50 transition-colors">
                  <div className="space-y-1">
                    <div className="flex items-center space-x-2">
                      <span className={`px-2 py-0.5 text-[9px] rounded-md font-bold text-slate-700 ${
                        leave.leaveType === 'Sick Leave' ? 'bg-rose-100 text-rose-800' :
                        leave.leaveType === 'Annual Leave' ? 'bg-indigo-100 text-indigo-800' :
                        'bg-slate-100'
                      }`}>
                        {leave.leaveType}
                      </span>
                      <span className="text-xs font-bold text-slate-800">
                        {leave.startDate} to {leave.endDate}
                      </span>
                    </div>
                    {/* If Admin/HR: show Employee metadata */}
                    {(role === 'admin' || role === 'hr') && (
                      <div className="flex items-center space-x-1.5 text-xs text-slate-400 font-semibold">
                        <User className="h-3 w-3" />
                        <span>{leave.firstName} {leave.lastName} &bull; {leave.department}</span>
                      </div>
                    )}
                    <p className="text-xs text-gray-500 font-medium max-w-lg mt-1 italic">
                      "{leave.reason}"
                    </p>
                  </div>

                  <div className="flex items-center space-x-4 self-end sm:self-center">
                    <span className={`px-2.5 py-1 text-xs rounded-full font-bold uppercase ${
                      leave.status === 'approved' ? 'bg-emerald-50 text-emerald-700' :
                      leave.status === 'rejected' ? 'bg-red-50 text-red-700' :
                      'bg-amber-50 text-amber-800'
                    }`}>
                      {leave.status}
                    </span>

                    {/* Decisions buttons (Admin/HR only, in pending status) */}
                    {(role === 'admin' || role === 'hr') && leave.status === 'pending' && (
                      <div className="flex space-x-1">
                        <button
                          onClick={() => handleDecision(leave.id, 'approved')}
                          className="p-1 px-2.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded-sm text-xs font-bold flex items-center"
                          title="Approve Leave"
                          id={`btn-approve-${leave.id}`}
                        >
                          <Check className="h-3.5 w-3.5 mr-1" /> Approve
                        </button>
                        <button
                          onClick={() => handleDecision(leave.id, 'rejected')}
                          className="p-1 px-2.5 bg-red-50 hover:bg-red-100 text-red-700 rounded-sm text-xs font-bold flex items-center"
                          title="Reject Leave"
                          id={`btn-reject-${leave.id}`}
                        >
                          <X className="h-3.5 w-3.5 mr-1" /> Decline
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* FORM MODAL: APPLY LEAVE */}
      {isApplyOpen && (
        <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center p-4 z-50">
          <div className="bg-white p-6 rounded-sm border border-gray-100 max-w-sm w-full space-y-4">
            <div className="flex justify-between items-center pb-3 border-b border-gray-100">
              <h3 className="text-md font-bold text-gray-900 flex items-center">
                <CalendarDays className="h-4.5 w-4.5 text-indigo-600 mr-1.5" />
                Submit Leave Form
              </h3>
              <button onClick={() => setIsApplyOpen(false)} className="text-gray-400 hover:text-gray-600 text-xs font-bold" id="close-apply-modal">
                Cancel
              </button>
            </div>

            <form onSubmit={handleApplySubmit} className="space-y-4 text-xs font-semibold">
              <div className="space-y-1">
                <label className="text-gray-650 text-[10px] font-bold">Leave Requisition Class</label>
                <select
                  value={formData.leaveType}
                  onChange={(e) => setFormData({...formData, leaveType: e.target.value})}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-sm focus:outline-hidden font-medium"
                >
                  {leaveTypes.map(type => (
                    <option key={type} value={type}>{type}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-gray-650 text-[10px] font-bold">Start Date</label>
                  <input
                    type="date"
                    required
                    value={formData.startDate}
                    onChange={(e) => setFormData({...formData, startDate: e.target.value})}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-sm focus:outline-hidden font-medium"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-gray-650 text-[10px] font-bold">End Date</label>
                  <input
                    type="date"
                    required
                    value={formData.endDate}
                    onChange={(e) => setFormData({...formData, endDate: e.target.value})}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-sm focus:outline-hidden font-medium"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-gray-650 text-[10px] font-bold">Justification & Comments</label>
                <textarea
                  required
                  placeholder="Specify brief reasoning on why you are applying (e.g. medical reason, holiday, bank check)..."
                  value={formData.reason}
                  rows={3}
                  onChange={(e) => setFormData({...formData, reason: e.target.value})}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-sm focus:outline-hidden font-medium"
                />
              </div>

              <button
                type="submit"
                id="btn-apply-submit"
                className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-sm font-bold flex items-center justify-center space-x-1.5"
              >
                <Send className="h-3.5 w-3.5" />
                <span>Submit Requisition</span>
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
