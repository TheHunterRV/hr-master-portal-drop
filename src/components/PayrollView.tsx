import { LoadingSkeleton } from './LoadingSkeleton.tsx';
import React, { useEffect, useState } from 'react';
import { 
  DollarSign, 
  Settings2, 
  Printer, 
  Check, 
  Calendar, 
  Coins, 
  HelpCircle,
  FileSpreadsheet,
  AlertCircle
} from 'lucide-react';

interface PayrollRecord {
  id: number;
  month: string;
  basicSalary: number;
  allowances: number;
  deductions: number;
  tax: number;
  netSalary: number;
  status: string;
  createdAt: string;
  employeeId: number;
  firstName: string;
  lastName: string;
  employee_id: string;
  department: string;
}

interface PayrollViewProps {
  token: string | null;
  role: string | null;
}

export const PayrollView: React.FC<PayrollViewProps> = ({ token, role }) => {
  const [payrollList, setPayrollList] = useState<PayrollRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Month processing batch state
  const [processMonth, setProcessMonth] = useState<string>('2026-06');
  const [processing, setProcessing] = useState<boolean>(false);

  // Print Slip Simulator State
  const [activeSlip, setActiveSlip] = useState<PayrollRecord | null>(null);

  const fetchPayroll = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/payroll', {
        headers: token ? { 'Authorization': `Bearer ${token}` } : {},
      });
      if (res.ok) {
        const list = await res.json();
        setPayrollList(list);
      } else {
        setError('Failed to fetch payroll history lists.');
      }
    } catch {
      setError('Connection failure.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPayroll();
  }, [token]);

  const handleProcessPayroll = async (e: React.FormEvent) => {
    e.preventDefault();
    setProcessing(true);
    try {
      const res = await fetch('/api/payroll/process', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ month: processMonth })
      });

      if (res.ok) {
        const data = await res.json();
        alert(`Payroll Processing Success!\nProcessed payslips: ${data.processed}`);
        fetchPayroll();
      } else {
        const err = await res.json();
        alert(err.error || 'Failed to process payslips');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setProcessing(false);
    }
  };

  const handleSettlePay = async (payrollId: number) => {
    const doubleCheck = confirm("Mark this salary ledger as settled/paid?");
    if (!doubleCheck) return;
    try {
      const res = await fetch(`/api/payroll/${payrollId}/pay`, {
        method: 'PUT',
        headers: token ? { 'Authorization': `Bearer ${token}` } : {},
      });

      if (res.ok) {
        fetchPayroll();
        // Update active if open
        if (activeSlip && activeSlip.id === payrollId) {
          const updated = { ...activeSlip, status: 'paid' };
          setActiveSlip(updated);
        }
      } else {
        alert('Could not update payroll ledger.');
      }
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="space-y-6">
      {/* Visual Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-gray-900 tracking-tight">Payroll Administration</h2>
          <p className="text-xs text-gray-500 mt-1">Review wage structure summaries, issue tax calculations and access printable payslips.</p>
        </div>

        {/* Process Batch trigger (Admin/HR only) */}
        {(role === 'admin' || role === 'hr') && (
          <form onSubmit={handleProcessPayroll} className="flex items-center space-x-2 bg-white p-2 rounded-sm border border-gray-100" id="payroll-process-form">
            <span className="text-[10px] uppercase font-bold text-gray-400 px-2">Cycle:</span>
            <input
              type="text"
              placeholder="YYYY-MM"
              required
              value={processMonth}
              onChange={(e) => setProcessMonth(e.target.value)}
              className="w-24 px-2.5 py-1.5 bg-slate-50 border border-slate-200 focus:outline-hidden rounded-sm font-mono text-xs font-bold"
            />
            <button
              type="submit"
              disabled={processing}
              id="btn-process-run"
              className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-sm text-xs font-bold flex items-center"
            >
              {processing ? 'Processing...' : 'Run Payroll'}
            </button>
          </form>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6">
        {/* Ledger list */}
        <div className="bg-white rounded-sm border border-gray-100 overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-100">
            <h4 className="text-sm font-bold text-gray-900 flex items-center">
              <Coins className="h-4.5 w-4.5 mr-2 text-indigo-600" />
              Payroll Ledger Logs
            </h4>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 text-gray-400 font-bold uppercase border-b border-slate-100">
                  <th className="p-4">Paid Cycle</th>
                  <th className="p-4">Employee</th>
                  <th className="p-4">Base Wage</th>
                  <th className="p-4">Adjustments (Net)</th>
                  <th className="p-4 font-bold text-indigo-600">Total Paid</th>
                  <th className="p-4">Status</th>
                  <th className="p-4 text-center">Receipts</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 font-medium">
                {loading ? (
                  <tr>
                    <td colSpan={7}><LoadingSkeleton label="Loading payroll" /></td>
                  </tr>
                ) : payrollList.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-gray-400 italic">No wage balances finalized for the active filter cycles.</td>
                  </tr>
                ) : (
                  payrollList.map((py) => (
                    <tr key={py.id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="p-4 font-bold text-gray-950 font-mono">{py.month}</td>
                      <td className="p-4">
                        <span className="font-bold text-gray-900 block">{py.firstName} {py.lastName}</span>
                        <span className="text-[10px] text-gray-400 uppercase font-mono">{py.employee_id || `EMP-${py.employeeId}`}</span>
                      </td>
                      <td className="p-4 font-mono">${py.basicSalary.toLocaleString()}</td>
                      <td className="p-4 font-mono text-gray-500">
                        +${py.allowances} &bull; -${py.deductions}
                      </td>
                      <td className="p-4 font-mono text-indigo-600 font-extrabold">${py.netSalary.toLocaleString()}</td>
                      <td className="p-4">
                        <span className={`px-2 py-0.5 text-[10px] rounded-full font-bold uppercase ${
                          py.status === 'paid' ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'
                        }`}>
                          {py.status}
                        </span>
                      </td>
                      <td className="p-4 text-center">
                        <div className="flex items-center justify-center space-x-1.5">
                          <button
                            onClick={() => setActiveSlip(py)}
                            className="p-1 hover:bg-slate-100 rounded-md text-slate-500 hover:text-slate-800"
                            title="View / Print Payslip"
                            id={`btn-view slip-${py.id}`}
                          >
                            <Printer className="h-4 w-4" />
                          </button>
                          {(role === 'admin' || role === 'hr') && py.status === 'unpaid' && (
                            <button
                              onClick={() => handleSettlePay(py.id)}
                              className="p-1 px-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded-md text-[10px] font-bold"
                              title="Mark Paid"
                              id={`btn-settle-${py.id}`}
                            >
                              Settle
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* DETAILED MODAL: FORMAL PRINTABLE PAYSLIP SIMULATOR */}
      {activeSlip && (
        <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center p-4 z-50" id="payslip-modal">
          <div className="bg-white p-6 rounded-sm border border-gray-100 max-w-md w-full space-y-6">
            <div className="flex justify-between items-center pb-3 border-b border-gray-100">
              <span className="text-xs font-mono font-bold text-indigo-600 uppercase">Interactive Salary Slip Receipt</span>
              <button 
                onClick={() => setActiveSlip(null)} 
                className="text-gray-400 hover:text-gray-600 font-extrabold text-sm"
                id="close-slip-modal"
              >
                &times;
              </button>
            </div>

            {/* Payslip sheet layout */}
            <div className="border border-slate-200 p-6 rounded-sm space-y-6 text-xs bg-slate-50" id="payslip-rendered-sheet">
              {/* Employer Details */}
              <div className="flex justify-between items-start">
                <div>
                  <h3 className="font-extrabold text-sm text-gray-950 uppercase tracking-tight">HR MASTER CORP</h3>
                  <span className="text-[9px] text-gray-400 block font-bold">100 Tech Park Way, Floor 8</span>
                </div>
                <div className="text-right">
                  <span className="text-[10px] font-mono text-gray-500 font-bold uppercase p-1 bg-white rounded-md border border-slate-100">
                    Cycle: {activeSlip.month}
                  </span>
                </div>
              </div>

              {/* Employee Details block */}
              <div className="grid grid-cols-2 gap-4 border-t border-b border-dashed border-slate-205 py-3">
                <div className="space-y-0.5">
                  <span className="text-gray-400 text-[9px] font-bold uppercase block">Employee Name</span>
                  <span className="font-bold text-gray-800">{activeSlip.firstName} {activeSlip.lastName}</span>
                </div>
                <div className="space-y-0.5">
                  <span className="text-gray-400 text-[9px] font-bold uppercase block">Staff Member ID</span>
                  <span className="font-bold text-gray-800 font-mono">{activeSlip.employee_id || `EMP-${activeSlip.employeeId}`}</span>
                </div>
                <div className="space-y-0.5">
                  <span className="text-gray-400 text-[9px] font-bold uppercase block">Department</span>
                  <span className="font-bold text-gray-800">{activeSlip.department}</span>
                </div>
                <div className="space-y-0.5">
                  <span className="text-gray-400 text-[9px] font-bold uppercase block">Payment Status</span>
                  <span className={`font-bold capitalize ${activeSlip.status === 'paid' ? 'text-emerald-700' : 'text-rose-750'}`}>
                    {activeSlip.status}
                  </span>
                </div>
              </div>

              {/* Breakdown lists */}
              <div className="space-y-2.5">
                <span className="text-gray-400 text-[9px] font-bold uppercase block">Wage Breakdown Detail</span>
                <div className="space-y-1.5 font-medium text-gray-700">
                  <div className="flex justify-between">
                    <span>Basic Base Salary</span>
                    <span className="font-mono">${activeSlip.basicSalary.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between text-emerald-700 font-bold">
                    <span>Performance Allowances (+)</span>
                    <span className="font-mono">+${activeSlip.allowances}</span>
                  </div>
                  <div className="flex justify-between text-rose-700 font-bold">
                    <span>Policy Deductions (-)</span>
                    <span className="font-mono">-${activeSlip.deductions}</span>
                  </div>
                  <div className="flex justify-between text-gray-500">
                    <span>Calculated Tax Withholding (-)</span>
                    <span className="font-mono">-${activeSlip.tax}</span>
                  </div>
                </div>
              </div>

              {/* Net Wage highlight */}
              <div className="bg-indigo-600 p-3 rounded-sm text-white flex justify-between items-center font-extrabold text-sm mb-3">
                <span>NET TAKE-HOME PAY</span>
                <span className="font-mono text-base">${activeSlip.netSalary.toLocaleString()}</span>
              </div>
            </div>

            {/* Print trigger simulator */}
            <div className="flex space-x-2">
              <button
                onClick={() => {
                  window.print();
                }}
                className="flex-1 flex items-center justify-center space-x-1 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-sm text-xs font-bold"
              >
                <Printer className="h-4 w-4" />
                <span>Print Document</span>
              </button>
              {activeSlip.status === 'unpaid' && (role === 'admin' || role === 'hr') && (
                <button
                  onClick={() => handleSettlePay(activeSlip.id)}
                  className="px-4 py-2 bg-emerald-50 hover:bg-emerald-150 text-emerald-700 rounded-sm text-xs font-bold border border-emerald-200"
                >
                  Mark Paid
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
