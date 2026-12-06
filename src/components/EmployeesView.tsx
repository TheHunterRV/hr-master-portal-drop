import { LoadingSkeleton } from './LoadingSkeleton.tsx';
import React, { useEffect, useState } from 'react';
import { 
  Search, 
  UserPlus, 
  FileText, 
  Trash2, 
  Mail, 
  Phone, 
  MapPin, 
  Building2, 
  Lock, 
  Clock, 
  DollarSign, 
  Info,
  ChevronRight,
  UserCheck,
  Download,
  AlertTriangle,
  UploadCloud,
  FileBadge
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';

interface Employee {
  id: number;
  employeeId: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  department: string;
  designation: string;
  status: string;
  joiningDate: string;
  salary: number;
  emergencyContactName: string | null;
  emergencyContactPhone: string | null;
}

interface DocumentModel {
  id: number;
  name: string;
  type: string;
  content: string | null;
  createdAt: string;
}

interface AttendanceModel {
  id: number;
  date: string;
  clockIn: string | null;
  clockOut: string | null;
  status: string;
  overtime: number;
}

interface DetailedEmployeeData {
  details: Employee;
  attendance: AttendanceModel[];
  leaves: any[];
  payroll: any[];
  documents: DocumentModel[];
}

interface EmployeesViewProps {
  token: string | null;
  role: string | null;
}

export const EmployeesView: React.FC<EmployeesViewProps> = ({ token, role }) => {
  const [employeesList, setEmployeesList] = useState<Employee[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Filter conditions
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [deptFilter, setDeptFilter] = useState<string>('all');

  // Detail view state
  const [selectedEmp, setSelectedEmp] = useState<Employee | null>(null);
  const [detailedData, setDetailedData] = useState<DetailedEmployeeData | null>(null);
  const [detailLoading, setDetailLoading] = useState<boolean>(false);

  // Add state
  const [isAddOpen, setIsAddOpen] = useState<boolean>(false);
  const [newEmployeeFormData, setNewEmployeeFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    department: 'Engineering',
    designation: '',
    joiningDate: new Date().toISOString().split('T')[0],
    salary: '6500',
    emergencyContactName: '',
    emergencyContactPhone: '',
  });

  // Attach Document State
  const [isDocOpen, setIsDocOpen] = useState<boolean>(false);
  const [newDocData, setNewDocData] = useState({
    name: '',
    type: 'Contract',
    content: ''
  });

  const fetchEmployees = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/employees', {
        headers: token ? { 'Authorization': `Bearer ${token}` } : {},
      });
      if (res.ok) {
        const list = await res.json();
        setEmployeesList(list);
      } else {
        setError('Failed to fetch workforce directory.');
      }
    } catch {
      setError('Network connection failure.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEmployees();
  }, [token]);

  const handleSelectEmployee = async (emp: Employee) => {
    setSelectedEmp(emp);
    setDetailLoading(true);
    try {
      const res = await fetch(`/api/employees/${emp.id}`, {
        headers: token ? { 'Authorization': `Bearer ${token}` } : {},
      });
      if (res.ok) {
        const fullDetails = await res.json();
        setDetailedData(fullDetails);
      } else {
        console.error('Failed to load employee details');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setDetailLoading(false);
    }
  };

  const handleAddEmployeeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const response = await fetch('/api/employees', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(newEmployeeFormData),
      });

      if (response.ok) {
        setIsAddOpen(false);
        setNewEmployeeFormData({
          firstName: '',
          lastName: '',
          email: '',
          phone: '',
          department: 'Engineering',
          designation: '',
          joiningDate: new Date().toISOString().split('T')[0],
          salary: '6500',
          emergencyContactName: '',
          emergencyContactPhone: '',
        });
        fetchEmployees();
      } else {
        const errJson = await response.json();
        alert(errJson.error || 'Failed to submit applicant data.');
      }
    } catch (err) {
      console.error(err);
      alert('Error creating profile');
    }
  };

  const handleAttachDocSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEmp) return;
    try {
      const res = await fetch('/api/documents', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          employeeId: selectedEmp.id,
          name: newDocData.name || 'Personal_Doc.pdf',
          type: newDocData.type,
          content: newDocData.content || 'Digitally signed and saved virtual scan format.',
        })
      });

      if (res.ok) {
        setIsDocOpen(false);
        setNewDocData({ name: '', type: 'Contract', content: '' });
        // Refresh details
        handleSelectEmployee(selectedEmp);
      } else {
        alert('Could not upload document attachment.');
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleOffboard = async (empId: number) => {
    const check = confirm("Are you sure you want to offboard this worker? Their status will transition securely to offboarded.");
    if (!check) return;
    try {
      const res = await fetch(`/api/employees/${empId}`, {
        method: 'DELETE',
        headers: token ? { 'Authorization': `Bearer ${token}` } : {},
      });
      if (res.ok) {
        setSelectedEmp(null);
        setDetailedData(null);
        fetchEmployees();
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Filter applications
  const filteredEmployees = employeesList.filter((emp) => {
    const full = `${emp.firstName} ${emp.lastName}`.toLowerCase();
    const matchesSearch = full.includes(searchQuery.toLowerCase()) || 
                          emp.employeeId.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          emp.designation.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesDept = deptFilter === 'all' || emp.department === deptFilter;
    return matchesSearch && matchesDept;
  });

  const departmentList = ['Engineering', 'HR', 'Sales', 'Marketing', 'Operations', 'Product'];

  return (
    <div className="space-y-6">
      {/* Title block */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">Staff Directory</h2>
          <p className="text-sm text-slate-500 mt-1">Configure active user statuses, access credentials, and employee documents.</p>
        </div>
        {(role === 'admin' || role === 'hr') && (
          <button
            onClick={() => setIsAddOpen(true)}
            id="btn-add-employee"
            className="flex items-center justify-center space-x-1.5 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-sm text-xs font-bold uppercase tracking-wider transition-colors"
          >
            <UserPlus className="h-4 w-4" />
            <span>Add Workforce Record</span>
          </button>
        )}
      </div>

      {/* Query Filter and Search inputs */}
      <div className="bg-white p-4 rounded-sm border border-slate-250 flex flex-col sm:flex-row space-y-3 sm:space-y-0 sm:space-x-3 items-center">
        <div className="relative flex-1 w-full" id="search-container">
          <Search className="absolute left-3.5 top-3.5 h-4.5 w-4.5 text-slate-400" />
          <input
            type="text"
            placeholder="Search by name, position or employee ID..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-11 pr-4 py-3 bg-slate-50 border border-slate-150 focus:border-indigo-400 focus:bg-white focus:outline-hidden rounded-sm text-sm font-semibold"
          />
        </div>
        <div className="flex space-x-2 w-full sm:w-auto">
          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="w-full sm:w-44 px-3 py-3 bg-slate-50 border border-slate-150 focus:border-indigo-400 focus:bg-white focus:outline-hidden rounded-sm text-sm font-bold text-slate-700"
          >
            <option value="all">All Departments</option>
            {departmentList.map(dept => (
              <option key={dept} value={dept}>{dept}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Employee Grid Directory lists */}
        <div className="bg-white rounded-sm border border-slate-250 divide-y divide-slate-100 lg:col-span-2 overflow-hidden">
          {loading ? (
            <LoadingSkeleton label="Loading employee records" />
          ) : filteredEmployees.length === 0 ? (
            <div className="p-12 text-center text-sm text-slate-400 italic font-medium">
              No employees match the filter requirements.
            </div>
          ) : (
            filteredEmployees.map((emp) => (
              <div 
                key={emp.id} 
                onClick={() => handleSelectEmployee(emp)}
                className={`p-4 flex items-center justify-between cursor-pointer hover:bg-slate-50 ${
                  selectedEmp?.id === emp.id ? 'bg-indigo-50/55 font-bold' : ''
                }`}
                id={`emp-row-${emp.id}`}
              >
                <div className="flex items-center space-x-3">
                  <div className={`h-10 w-10 rounded-full flex items-center justify-center font-bold text-sm text-white ${
                    emp.status === 'offboarded' ? 'bg-slate-400' : 'bg-indigo-700'
                  }`}>
                    {emp.firstName[0]}{emp.lastName[0]}
                  </div>
                  <div>
                    <div className="flex items-center space-x-2">
                       <span className={`text-sm font-bold ${selectedEmp?.id === emp.id ? 'text-indigo-950' : 'text-slate-800'}`}>{emp.firstName} {emp.lastName}</span>
                      <span className="text-[10px] font-mono bg-slate-100 border border-slate-150 text-slate-500 px-1.5 py-0.5 rounded-sm font-bold">
                        {emp.employeeId}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 font-semibold">{emp.designation} &bull; <span className="font-bold text-indigo-600">{emp.department}</span></p>
                  </div>
                </div>
                <div className="flex items-center space-x-3.5">
                  <span className={`px-2 py-0.5 text-[10px] rounded-md font-extrabold uppercase tracking-wider ${
                    emp.status === 'active' ? 'bg-emerald-100 text-emerald-800' :
                    emp.status === 'onboarding' ? 'bg-amber-100 text-amber-805' :
                    'bg-slate-100 text-slate-600'
                  }`}>
                    {emp.status}
                  </span>
                  <ChevronRight className="h-4.5 w-4.5 text-slate-300" />
                </div>
              </div>
            ))
          )}
        </div>

        {/* Detailed Profile file panel */}
        <div className="bg-white rounded-sm border border-slate-250 p-6 h-fit" id="employee-profile-detail">
          {selectedEmp ? (
            detailLoading ? (
              <div className="flex flex-col items-center justify-center space-y-3 py-16 text-slate-400">
                <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-indigo-600"></div>
                <span className="text-xs font-semibold">Filing related profile segments...</span>
              </div>
            ) : (
              <div className="space-y-6">
                {/* Visual header */}
                <div className="text-center pb-4 border-b border-slate-150">
                  <div className="h-16 w-16 mx-auto rounded-full bg-indigo-700 text-white flex items-center justify-center text-xl font-bold">
                    {selectedEmp.firstName[0]}{selectedEmp.lastName[0]}
                  </div>
                  <h3 className="text-base font-extrabold text-slate-900 mt-2">
                    {selectedEmp.firstName} {selectedEmp.lastName}
                  </h3>
                  <p className="text-xs text-slate-500 font-bold uppercase tracking-wider">{selectedEmp.designation}</p>
                </div>

                {/* Info block */}
                <div className="space-y-3.5">
                  <h4 className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest flex items-center">
                    <Info className="h-3.5 w-3.5 mr-1" /> Profile Parameters
                  </h4>
                  <div className="grid grid-cols-1 gap-2.5 text-xs text-slate-650 font-semibold">
                    <div className="flex items-center space-x-2 justify-between">
                      <span className="text-slate-400 text-[11px]">Email Address</span>
                      <span className="text-slate-800 font-bold truncate">{selectedEmp.email}</span>
                    </div>
                    <div className="flex items-center space-x-2 justify-between">
                      <span className="text-slate-400 text-[11px]">Phone Line</span>
                      <span className="text-slate-850 font-bold">{selectedEmp.phone || "Not on file"}</span>
                    </div>
                    <div className="flex items-center space-x-2 justify-between">
                      <span className="text-slate-400 text-[11px]">Joining Date</span>
                      <span className="text-slate-805 font-bold">{selectedEmp.joiningDate}</span>
                    </div>
                    <div className="flex items-center space-x-2 justify-between">
                      <span className="text-slate-400 text-[11px]">Departmental Sector</span>
                      <span className="text-indigo-600 font-extrabold bg-indigo-50 border border-indigo-100 px-2 py-0.5 rounded-md">{selectedEmp.department}</span>
                    </div>
                    {(role === 'admin' || role === 'hr') && (
                      <div className="flex items-center space-x-2 justify-between border-t border-dashed border-slate-200 pt-2 font-bold">
                        <span className="text-slate-400 text-[11px]">Regular Salary</span>
                        <span className="text-indigo-600 font-black">${selectedEmp.salary.toLocaleString()}/mo</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Emergency Contact */}
                <div className="bg-slate-50 p-3 rounded-sm text-xs space-y-1.5 border border-slate-150">
                  <span className="text-slate-400 uppercase text-[9px] block font-bold tracking-widest">Emergency Contact</span>
                  <div className="flex justify-between font-bold text-slate-700">
                    <span>{selectedEmp.emergencyContactName || "Not provided"}</span>
                    <span className="font-mono text-slate-650">{selectedEmp.emergencyContactPhone || ""}</span>
                  </div>
                </div>

                {/* Legal Documents Listing */}
                <div className="border-t border-slate-150 pt-4">
                  <div className="flex justify-between items-center mb-2.5">
                    <h4 className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest flex items-center">
                      <FileText className="h-4 w-4 mr-1 text-slate-400" /> Legal Documents
                    </h4>
                    {(role === 'admin' || role === 'hr') && (
                      <button
                        onClick={() => setIsDocOpen(true)}
                        id="btn-upload-doc"
                        className="text-[10px] text-indigo-600 font-bold flex items-center space-x-1.5 hover:underline"
                      >
                        <UploadCloud className="h-3 w-3" />
                        <span>Upload</span>
                      </button>
                    )}
                  </div>
                  <div className="space-y-2">
                    {detailedData?.documents.length === 0 ? (
                      <span className="text-xs text-slate-400 italic">No associated document files loaded in database.</span>
                    ) : (
                      detailedData?.documents.map(doc => (
                        <div key={doc.id} className="p-2 border border-slate-150 rounded-sm flex items-center justify-between text-xs hover:bg-slate-50">
                          <div className="flex items-center space-x-2">
                            <FileBadge className="h-4 w-4 text-slate-400" />
                            <div className="truncate w-36">
                              <span className="font-bold text-slate-750 block truncate leading-tight">{doc.name}</span>
                              <span className="text-[9px] text-slate-450 uppercase tracking-wider font-extrabold">{doc.type}</span>
                            </div>
                          </div>
                          <button
                            onClick={() => alert(`Simulating file download of: ${doc.name}\n\nContents:\n${doc.content}`)}
                            className="p-1 hover:bg-slate-150 hover:text-indigo-600 rounded-md text-slate-455 transition-colors"
                            title="Download document"
                            id={`dl-doc-${doc.id}`}
                          >
                            <Download className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Offboarding action */}
                {(role === 'admin' || role === 'hr') && selectedEmp.status !== 'offboarded' && (
                  <button
                    onClick={() => handleOffboard(selectedEmp.id)}
                    id="btn-terminate-profile"
                    className="w-full flex items-center justify-center space-x-2 py-2 bg-red-50 hover:bg-red-100 text-red-650 rounded-sm text-xs font-bold border border-red-200 uppercase tracking-widest"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Offboard This Employee</span>
                  </button>
                )}
              </div>
            )
          ) : (
            <div className="text-center py-20 text-slate-400">
              <Info className="h-8 w-8 mx-auto text-slate-300 mb-2" />
              <p className="text-sm font-bold text-slate-700">No Staff Member Selected</p>
              <p className="text-xs text-slate-400 mt-1">Select an employee from the list to populate the detail card and documents.</p>
            </div>
          )}
        </div>
      </div>

      {/* MODAL: ADD RECORD */}
      {isAddOpen && (
        <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center p-4 z-50">
          <div className="bg-white p-6 rounded-sm border border-gray-100 max-w-lg w-full max-h-[90vh] overflow-y-auto space-y-4">
            <div className="flex justify-between items-center pb-3 border-b border-gray-100">
              <h3 className="text-lg font-bold text-gray-900 flex items-center">
                <UserCheck className="h-5 w-5 text-indigo-600 mr-2" />
                Initialize Employee Record
              </h3>
              <button onClick={() => setIsAddOpen(false)} className="text-gray-400 hover:text-gray-600 font-semibold" id="close-add-modal">
                Cancel
              </button>
            </div>
            
            <form onSubmit={handleAddEmployeeSubmit} className="space-y-4 text-xs font-semibold">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-gray-600 text-[10px] font-bold">First Name</label>
                  <input
                    type="text"
                    required
                    value={newEmployeeFormData.firstName}
                    onChange={(e) => setNewEmployeeFormData({...newEmployeeFormData, firstName: e.target.value})}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-sm focus:outline-hidden focus:border-indigo-500 font-medium"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-gray-600 text-[10px] font-bold">Last Name</label>
                  <input
                    type="text"
                    required
                    value={newEmployeeFormData.lastName}
                    onChange={(e) => setNewEmployeeFormData({...newEmployeeFormData, lastName: e.target.value})}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-sm focus:outline-hidden focus:border-indigo-500 font-medium"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-gray-600 text-[10px] font-bold">Work Email</label>
                  <input
                    type="email"
                    required
                    value={newEmployeeFormData.email}
                    onChange={(e) => setNewEmployeeFormData({...newEmployeeFormData, email: e.target.value})}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-sm focus:outline-hidden focus:border-indigo-500 font-medium"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-gray-600 text-[10px] font-bold">Phone Number</label>
                  <input
                    type="text"
                    value={newEmployeeFormData.phone}
                    onChange={(e) => setNewEmployeeFormData({...newEmployeeFormData, phone: e.target.value})}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-sm focus:outline-hidden focus:border-indigo-500 font-medium"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-gray-600 text-[10px] font-bold">Department</label>
                  <select
                    value={newEmployeeFormData.department}
                    onChange={(e) => setNewEmployeeFormData({...newEmployeeFormData, department: e.target.value})}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-sm focus:outline-hidden focus:border-indigo-500 font-medium"
                  >
                    {departmentList.map(dept => (
                      <option key={dept} value={dept}>{dept}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-gray-600 text-[10px] font-bold">Designation (Role Position)</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Frontend Engineer"
                    value={newEmployeeFormData.designation}
                    onChange={(e) => setNewEmployeeFormData({...newEmployeeFormData, designation: e.target.value})}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-sm focus:outline-hidden focus:border-indigo-500 font-medium"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-gray-600 text-[10px] font-bold">Joining Date</label>
                  <input
                    type="date"
                    required
                    value={newEmployeeFormData.joiningDate}
                    onChange={(e) => setNewEmployeeFormData({...newEmployeeFormData, joiningDate: e.target.value})}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-sm focus:outline-hidden focus:border-indigo-500 font-medium"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-gray-600 text-[10px] font-bold">Starting Base Salary ($/mo)</label>
                  <input
                    type="number"
                    required
                    value={newEmployeeFormData.salary}
                    onChange={(e) => setNewEmployeeFormData({...newEmployeeFormData, salary: e.target.value})}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-sm focus:outline-hidden focus:border-indigo-500 font-medium"
                  />
                </div>
              </div>

              <div className="bg-indigo-50/50 p-3 rounded-sm space-y-3.5 border border-indigo-100">
                <span className="text-[10px] text-indigo-700 font-bold uppercase tracking-wide flex items-center">
                  <AlertTriangle className="h-3 w-3 mr-1" /> Emergency Contact Identification
                </span>
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label className="text-gray-600 text-[10px] font-bold">Full Name</label>
                    <input
                      type="text"
                      value={newEmployeeFormData.emergencyContactName}
                      onChange={(e) => setNewEmployeeFormData({...newEmployeeFormData, emergencyContactName: e.target.value})}
                      className="w-full p-2 bg-white border border-slate-200 rounded-sm focus:outline-hidden focus:border-indigo-500 font-medium"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-gray-600 text-[10px] font-bold">Phone Connection</label>
                    <input
                      type="text"
                      value={newEmployeeFormData.emergencyContactPhone}
                      onChange={(e) => setNewEmployeeFormData({...newEmployeeFormData, emergencyContactPhone: e.target.value})}
                      className="w-full p-2 bg-white border border-slate-200 rounded-sm focus:outline-hidden focus:border-indigo-500 font-medium"
                    />
                  </div>
                </div>
              </div>

              <button
                type="submit"
                id="btn-add-profile-submit"
                className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-sm font-bold text-xs tracking-wide"
              >
                Assemble Workforce File
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: UPLOAD LEGAL DOCUMENT */}
      {isDocOpen && (
        <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center p-4 z-50">
          <div className="bg-white p-6 rounded-sm border border-gray-100 max-w-sm w-full space-y-4">
            <div className="flex justify-between items-center pb-3 border-b border-gray-100">
              <h3 className="text-md font-bold text-gray-900">Attach Personnel Legal Document</h3>
              <button onClick={() => setIsDocOpen(false)} className="text-gray-400 hover:text-gray-600 font-semibold" id="close-doc-modal">
                Cancel
              </button>
            </div>
            <form onSubmit={handleAttachDocSubmit} className="space-y-4 text-xs font-semibold">
              <div className="space-y-1">
                <label className="text-gray-600 text-[10px] font-bold">Document Title (include extension)</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Liam_Signed_NDA.pdf"
                  value={newDocData.name}
                  onChange={(e) => setNewDocData({...newDocData, name: e.target.value})}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-sm focus:outline-hidden font-medium"
                />
              </div>

              <div className="space-y-1">
                <label className="text-gray-600 text-[10px] font-bold">MIME / Document Segment Type</label>
                <select
                  value={newDocData.type}
                  onChange={(e) => setNewDocData({...newDocData, type: e.target.value})}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-sm focus:outline-hidden font-medium"
                >
                  <option value="Contract">Employment Contract</option>
                  <option value="ID">Government Identity Card</option>
                  <option value="Degree">Educational Degree</option>
                  <option value="Certificate">Certification/Skills</option>
                  <option value="Other">Other Reference</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-gray-600 text-[10px] font-bold">Detailed Document Notes (Verified Contents)</label>
                <textarea
                  placeholder="Summarize metadata contents or write the contract verification hash index..."
                  value={newDocData.content}
                  rows={3}
                  onChange={(e) => setNewDocData({...newDocData, content: e.target.value})}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-sm focus:outline-hidden font-medium"
                />
              </div>

              <button
                type="submit"
                id="btn-upload-doc-submit"
                className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-sm font-bold"
              >
                Store Document Attachment
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
