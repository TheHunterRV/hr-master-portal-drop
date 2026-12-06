import { LoadingSkeleton } from './LoadingSkeleton.tsx';
import React, { useEffect, useState } from 'react';
import { 
  Briefcase, 
  Plus, 
  Send, 
  User, 
  Clock, 
  Cpu, 
  ChevronRight, 
  TrendingUp, 
  CalendarDays, 
  ThumbsUp, 
  ThumbsDown,
  Mail,
  AlertCircle,
  FileText
} from 'lucide-react';

interface JobOpening {
  id: number;
  title: string;
  department: string;
  description: string;
  status: string;
  createdAt: string;
}

interface Candidate {
  id: number;
  jobId: number;
  name: string;
  email: string;
  resumeContent: string | null;
  status: string;
  aiScore: number | null;
  aiFeedback: string | null;
  interviewDate: string | null;
  createdAt: string;
}

interface RecruitmentViewProps {
  token: string | null;
  role: string | null;
}

export const RecruitmentView: React.FC<RecruitmentViewProps> = ({ token, role }) => {
  const [jobs, setJobs] = useState<JobOpening[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Non-blocking custom toast/banner notifications
  const [globalFeedback, setGlobalFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Form states and submission indicators
  const [addJobModalError, setAddJobModalError] = useState<string | null>(null);
  const [addJobModalSubmitting, setAddJobModalSubmitting] = useState<boolean>(false);

  const [applyModalError, setApplyModalError] = useState<string | null>(null);
  const [applyModalSuccess, setApplyModalSuccess] = useState<boolean>(false);
  const [applyModalSubmitting, setApplyModalSubmitting] = useState<boolean>(false);

  // Active Selected Job
  const [activeJob, setActiveJob] = useState<JobOpening | null>(null);
  const [applicants, setApplicants] = useState<Candidate[]>([]);
  const [applicantsLoading, setApplicantsLoading] = useState<boolean>(false);

  // Active Selected Candidate detail
  const [selectedCand, setSelectedCand] = useState<Candidate | null>(null);
  const [screening, setScreening] = useState<boolean>(false);

  // Modals state
  const [isAddJobOpen, setIsAddJobOpen] = useState<boolean>(false);
  const [newJobData, setNewJobData] = useState({ title: '', department: 'Engineering', description: '' });

  const [isApplyOpen, setIsApplyOpen] = useState<boolean>(false);
  const [applyFormData, setApplyFormData] = useState({ name: '', email: '', resumeContent: '' });

  const showGlobalMessage = (type: 'success' | 'error', text: string) => {
    setGlobalFeedback({ type, text });
    setTimeout(() => {
      setGlobalFeedback(null);
    }, 6000);
  };

  const fetchJobs = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/recruitment');
      if (res.ok) {
        const list = await res.json();
        setJobs(list);
        if (list.length > 0 && !activeJob) {
          // Default select first
          handleSelectJob(list[0]);
        }
      } else {
        setError('Failed to fetch job openings.');
      }
    } catch {
      setError('Connection failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleSelectJob = async (job: JobOpening) => {
    setActiveJob(job);
    setSelectedCand(null);
    setApplicantsLoading(true);
    try {
      // If unauthorized (e.g. not logged in), backend might reject but directory listings is public.
      // So fetch applicants only if they have token.
      const res = await fetch(`/api/recruitment/${job.id}/candidates`, {
        headers: token ? { 'Authorization': `Bearer ${token}` } : {},
      });
      if (res.ok) {
        const list = await res.json();
        setApplicants(list);
      } else {
        setApplicants([]);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setApplicantsLoading(false);
    }
  };

  useEffect(() => {
    fetchJobs();
  }, [token]);

  const handleAddJobSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddJobModalError(null);
    setAddJobModalSubmitting(true);
    try {
      const res = await fetch('/api/recruitment', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(newJobData),
      });

      if (res.ok) {
        setIsAddJobOpen(false);
        setNewJobData({ title: '', department: 'Engineering', description: '' });
        showGlobalMessage('success', 'Job posting created successfully! It is now listed in the openings directory.');
        fetchJobs();
      } else {
        const parsed = await res.json().catch(() => ({}));
        setAddJobModalError(parsed.error || 'Failed to post job listing.');
      }
    } catch (err) {
      console.error(err);
      setAddJobModalError('Network connection failed.');
    } finally {
      setAddJobModalSubmitting(false);
    }
  };

  // Simulate applicant applying to clicked role
  const handleApplySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeJob) return;
    setApplyModalError(null);
    setApplyModalSubmitting(true);
    try {
      const res = await fetch(`/api/recruitment/${activeJob.id}/candidates`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(applyFormData),
      });

      if (res.ok) {
        setApplyModalSuccess(true);
        setApplyFormData({ name: '', email: '', resumeContent: '' });
        showGlobalMessage('success', 'Application received! Your details are stored in applicant tracks.');
        handleSelectJob(activeJob);
        setTimeout(() => {
          setIsApplyOpen(false);
          setApplyModalSuccess(false);
        }, 1500);
      } else {
        const parsed = await res.json().catch(() => ({}));
        setApplyModalError(parsed.error || 'Failed to register candidacy.');
      }
    } catch (err) {
      console.error(err);
      setApplyModalError('Connection failed.');
    } finally {
      setApplyModalSubmitting(false);
    }
  };

  // Screen applicant resume
  const handleScreenResume = async (candId: number) => {
    setScreening(true);
    try {
      const res = await fetch(`/api/candidates/${candId}/evaluate`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        },
      });

      if (res.ok) {
        const updatedCandidateObj = await res.json();
        setSelectedCand(updatedCandidateObj);
        showGlobalMessage('success', 'Evaluation complete: Suitability score generated.');
        // Refresh applicants lists
        if (activeJob) {
          handleSelectJob(activeJob);
        }
      } else {
        const parsed = await res.json().catch(() => ({}));
        showGlobalMessage('error', parsed.error || 'Resume evaluation failed.');
      }
    } catch (err) {
      console.error(err);
      showGlobalMessage('error', 'Failed to connect to resume evaluator.');
    } finally {
      setScreening(false);
    }
  };

  const handleCandidacySettle = async (candId: number, status: string) => {
    try {
      const res = await fetch(`/api/candidates/${candId}/status`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ status })
      });

      if (res.ok) {
        const u = await res.json();
        setSelectedCand(u);
        showGlobalMessage('success', `Candidate pipeline status changed to: ${status}`);
        if (activeJob) handleSelectJob(activeJob);
      } else {
        showGlobalMessage('error', 'Failed to change candidate status.');
      }
    } catch (err) {
      console.error(err);
      showGlobalMessage('error', 'Connection failed.');
    }
  };

  const depts = ['Engineering', 'HR', 'Sales', 'Marketing', 'Operations', 'Product'];

  return (
    <div className="space-y-6">
      {/* Global Feedback Banner */}
      {globalFeedback && (
        <div className={`p-4 rounded-sm border flex items-center justify-between text-xs font-semibold ${
          globalFeedback.type === 'success' 
            ? 'bg-emerald-50 border-emerald-250 text-emerald-800' 
            : 'bg-red-50 border-red-250 text-red-800'
        }`} id="global-feedback-banner">
          <div className="flex items-center space-x-2">
            <span className="w-2 h-2 rounded-full bg-current shrink-0"></span>
            <span>{globalFeedback.text}</span>
          </div>
          <button onClick={() => setGlobalFeedback(null)} className="font-extrabold hover:opacity-80 ml-2 text-md transition-opacity leading-none">&times;</button>
        </div>
      )}

      {/* Title */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-gray-900 tracking-tight">Recruiting & ATS Board</h2>
          <p className="text-xs text-gray-500 mt-1">Review active talent pipelines, submit mock resumes, and run candidate evaluations.</p>
        </div>
        {(role === 'admin' || role === 'hr') && (
          <button
            onClick={() => setIsAddJobOpen(true)}
            id="btn-add-job"
            className="flex items-center space-x-1.5 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-sm text-sm font-semibold"
          >
            <Plus className="h-4.5 w-4.5" />
            <span>Create Job Posting</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* LEFT COLUMN: Open Positions listings */}
        <div className="bg-white rounded-sm border border-gray-100 p-5 space-y-4 h-fit">
          <h4 className="text-xs font-bold text-gray-400 uppercase tracking-widest flex items-center">
            <Briefcase className="h-3.5 w-3.5 mr-1" /> Active Openings
          </h4>
          <div className="space-y-2">
            {loading ? (
              <LoadingSkeleton label="Loading job openings" rows={3} />
            ) : jobs.length === 0 ? (
              <div className="space-y-3 py-2 text-center">
                <p className="text-xs text-gray-400 italic">No job postings created.</p>
                {(role === 'admin' || role === 'hr') && (
                  <button
                    onClick={() => setIsAddJobOpen(true)}
                    className="w-full text-[10px] py-1.5 bg-indigo-50 text-indigo-700 rounded-sm font-bold border border-indigo-150 hover:bg-indigo-100 transition-colors"
                  >
                    Post First Opening
                  </button>
                )}
              </div>
            ) : (
              jobs.map(job => (
                <div
                  key={job.id}
                  onClick={() => handleSelectJob(job)}
                  className={`p-3 border rounded-sm cursor-pointer text-xs ${
                    activeJob?.id === job.id 
                      ? 'border-indigo-600 bg-indigo-50/50' 
                      : 'border-slate-150 hover:bg-slate-50'
                  }`}
                  id={`job-item-${job.id}`}
                >
                  <h5 className="font-bold text-gray-900">{job.title}</h5>
                  <div className="flex justify-between text-[10px] text-gray-400 mt-1 font-semibold">
                    <span>{job.department}</span>
                    <span className="capitalize">{job.status}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* CENTER COLUMN: Job specification details & Applicant lists */}
        <div className="bg-white rounded-sm border border-gray-100 lg:col-span-2 overflow-hidden flex flex-col">
          {activeJob ? (
            <div className="p-6 space-y-6 flex-1 flex flex-col">
              {/* Job Info block */}
              <div className="border-b border-gray-100 pb-4">
                <div className="flex justify-between items-start">
                  <div>
                    <span className="text-[10px] font-bold text-indigo-600 uppercase bg-indigo-50 px-2 py-0.5 rounded-md">
                      {activeJob.department} Sector
                    </span>
                    <h3 className="text-lg font-bold text-gray-900 mt-2">{activeJob.title}</h3>
                  </div>
                  <button
                    onClick={() => setIsApplyOpen(true)}
                    id="btn-simulate-apply"
                    className="px-3.5 py-1.5 bg-orange-50 hover:bg-orange-100 text-orange-700 rounded-sm text-xs font-bold flex items-center border border-orange-200"
                  >
                    Apply (Simulate)
                  </button>
                </div>
                <p className="text-xs font-semibold text-slate-500 mt-2 line-clamp-3">
                  {activeJob.description}
                </p>
              </div>

              {/* Applicant list table */}
              <div className="space-y-3.5 flex-1 flex flex-col">
                <h4 className="text-xs font-bold text-gray-400 uppercase tracking-widest flex items-center">
                  <User className="h-3.5 w-3.5 mr-1" /> Applied Pipeline ({applicants.length})
                </h4>

                <div className="divide-y divide-gray-100 flex-1 overflow-y-auto">
                  {applicantsLoading ? (
                    <LoadingSkeleton label="Loading applicants" rows={3} />
                  ) : applicants.length === 0 ? (
                    <div className="p-8 text-center text-xs text-gray-400">
                      No candidates have applied to this post opening yet.
                    </div>
                  ) : (
                    applicants.map(cand => (
                      <div
                        key={cand.id}
                        onClick={() => setSelectedCand(cand)}
                        className={`p-3.5 flex items-center justify-between cursor-pointer rounded-sm hover:bg-slate-50/70 ${
                          selectedCand?.id === cand.id ? 'bg-slate-50 border border-slate-200' : ''
                        }`}
                        id={`cand-item-${cand.id}`}
                      >
                        <div>
                          <span className="text-xs font-bold text-gray-900 block">{cand.name}</span>
                          <span className="text-[10px] text-gray-400 font-medium block">{cand.email}</span>
                        </div>
                        <div className="flex items-center space-x-3">
                          {cand.aiScore !== null ? (
                            <span className="text-xs font-black font-mono px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200">
                              Score: {cand.aiScore}%
                            </span>
                          ) : (
                            <span className="text-[10px] text-slate-400 font-bold block">Not screened</span>
                          )}
                          <span className={`px-2 py-0.5 text-[9px] rounded-full font-bold uppercase ${
                            cand.status === 'hired' ? 'bg-emerald-50 text-emerald-700' :
                            cand.status === 'screening' ? 'bg-indigo-50 text-indigo-700' :
                            cand.status === 'rejected' ? 'bg-red-50 text-red-700' :
                            'bg-slate-100 text-slate-700'
                          }`}>
                            {cand.status}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="p-16 text-center text-slate-400 space-y-2">
              <AlertCircle className="h-10 w-10 mx-auto text-slate-350" />
              <p className="text-sm font-bold">Select position open to load resume logs</p>
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: Screening Details & Server-side parser response */}
        <div className="bg-white rounded-sm border border-gray-100 p-5 h-fit text-xs space-y-4">
          <h4 className="text-xs font-bold text-gray-400 uppercase tracking-widest flex items-center">
            <Cpu className="h-3.5 w-3.5 mr-1" /> Resume Analysis Suite
          </h4>

          {selectedCand ? (
            <div className="space-y-4">
              {/* Info summary */}
              <div className="pb-3 border-b border-gray-150">
                <h5 className="font-bold text-gray-950 text-sm leading-tight">{selectedCand.name}</h5>
                <span className="text-gray-400 text-[10px] block mt-0.5">{selectedCand.email}</span>
                <span className="text-[10px] text-slate-500 font-bold mt-1 block uppercase">Status: {selectedCand.status}</span>
              </div>

              {/* Resume Text body */}
              <div className="bg-slate-50 p-3 rounded-sm border border-slate-100 max-h-32 overflow-y-auto text-slate-600 space-y-1">
                <span className="text-gray-400 uppercase text-[8px] font-bold block tracking-wider">Applicant's Submitted Text</span>
                <p className="font-semibold">{selectedCand.resumeContent || "No profile details."}</p>
              </div>

              {/* Screen trigger / score visualization */}
              <div className="space-y-3 pt-2">
                {selectedCand.aiScore !== null ? (
                  <div className="space-y-2.5 bg-indigo-50/50 p-4 rounded-sm border border-indigo-200">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold text-indigo-700 uppercase tracking-widest">Suitability Score</span>
                      <span className="text-lg font-black font-mono text-indigo-800">{selectedCand.aiScore}%</span>
                    </div>
                    {/* Visual bar */}
                    <div className="w-full bg-slate-200 rounded-full h-2">
                      <div className="bg-indigo-600 h-2 rounded-full" style={{ width: `${selectedCand.aiScore}%` }} />
                    </div>
                    <div className="space-y-1">
                      <span className="text-gray-450 text-[9px] font-bold uppercase block">Match Synthesis</span>
                      <p className="text-gray-700 font-semibold leading-relaxed break-words italic">
                        "{selectedCand.aiFeedback}"
                      </p>
                    </div>
                  </div>
                ) : (
                  <button
                    onClick={() => handleScreenResume(selectedCand.id)}
                    disabled={screening}
                    id="btn-evaluate-resume"
                    className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-sm font-bold text-xs flex items-center justify-center space-x-1.5 disabled:opacity-50"
                  >
                    <Cpu className="h-4 w-4" />
                    <span>{screening ? "Evaluating Resume..." : "Screen Resume"}</span>
                  </button>
                )}

                {/* Candidate workflows transition buttons (Hired, Rejected, Schedule Interview) */}
                <div className="grid grid-cols-2 gap-2 pt-2">
                  <button
                    onClick={() => handleCandidacySettle(selectedCand.id, 'shortlisted')}
                    id="btn-shortlist"
                    className="p-1.5 bg-slate-100 hover:bg-slate-200 rounded-sm font-bold text-center text-slate-700 text-[11px]"
                  >
                    Shortlist Candidate
                  </button>
                  <button
                    onClick={() => handleCandidacySettle(selectedCand.id, 'rejected')}
                    id="btn-reject-cand"
                    className="p-1.5 bg-red-50 hover:bg-red-100 rounded-sm font-bold text-center text-red-650 text-[11px]"
                  >
                    Reject Candidate
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="text-center py-12 text-slate-350 italic">
              <FileText className="h-8 w-8 mx-auto text-slate-200 mb-2" />
              <span>Select candidate to view resume review score.</span>
            </div>
          )}
        </div>
      </div>

      {/* MODAL: POST JOB */}
      {isAddJobOpen && (
        <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center p-4 z-50">
          <div className="bg-white p-6 rounded-sm border border-gray-100 max-w-sm w-full space-y-4">
            <div className="flex justify-between items-center pb-3 border-b border-gray-100">
              <h3 className="text-md font-bold text-gray-900">Declare Job Requisition</h3>
              <button onClick={() => setIsAddJobOpen(false)} className="text-gray-400 hover:text-gray-600 font-extrabold text-sm" id="close-job-modal">
                &times;
              </button>
            </div>

            {addJobModalError && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-sm text-[11px] leading-relaxed font-semibold">
                {addJobModalError}
              </div>
            )}

            <form onSubmit={handleAddJobSubmit} className="space-y-4 text-xs font-semibold">
              <div className="space-y-1">
                <label className="text-gray-650 text-[10px] font-bold">Role Title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Senior Java Architect"
                  value={newJobData.title}
                  onChange={(e) => setNewJobData({...newJobData, title: e.target.value})}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-sm focus:outline-hidden font-medium focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-gray-655 text-[10px] font-bold">Target Department</label>
                <select
                  value={newJobData.department}
                  onChange={(e) => setNewJobData({...newJobData, department: e.target.value})}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-sm focus:outline-hidden font-medium focus:ring-1 focus:ring-indigo-500 font-sans"
                >
                  {depts.map(d => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-gray-655 text-[10px] font-bold">Full Role Specifications</label>
                <textarea
                  required
                  placeholder="Write mandatory requirements, tech stack details, key deliverables..."
                  value={newJobData.description}
                  rows={4}
                  onChange={(e) => setNewJobData({...newJobData, description: e.target.value})}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-sm focus:outline-hidden font-medium focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <button
                type="submit"
                id="btn-post-job-submit"
                disabled={addJobModalSubmitting}
                className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-sm font-bold disabled:opacity-50 flex items-center justify-center text-xs"
              >
                {addJobModalSubmitting ? "Creating opening..." : "Post Job Opening"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: SIMULATE APPLY FORM */}
      {isApplyOpen && activeJob && (
        <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center p-4 z-50">
          <div className="bg-white p-6 rounded-sm border border-gray-100 max-w-sm w-full space-y-4">
            <div className="flex justify-between items-center pb-3 border-b border-gray-100 font-bold">
              <span className="text-indigo-600">Post Application for: {activeJob.title}</span>
              <button onClick={() => setIsApplyOpen(false)} className="text-gray-400 hover:text-gray-600 text-sm" id="close-apply-rec-modal">
                &times;
              </button>
            </div>

            {applyModalError && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-sm text-[11px] leading-relaxed font-semibold">
                {applyModalError}
              </div>
            )}

            {applyModalSuccess && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-sm text-[11px] leading-relaxed font-semibold flex items-center space-x-2">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0"></span>
                <span>Candidacy registered successfully! Closing form...</span>
              </div>
            )}

            <form onSubmit={handleApplySubmit} className="space-y-4 text-xs font-semibold">
              <div className="space-y-1">
                <label className="text-gray-605 text-[10px]">Candidate Full Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Jane Doe"
                  value={applyFormData.name}
                  onChange={(e) => setApplyFormData({...applyFormData, name: e.target.value})}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-sm focus:outline-hidden font-medium focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-gray-605 text-[10px]">Candidate Contact Email</label>
                <input
                  type="email"
                  required
                  placeholder="e.g. jane.doe@example.com"
                  value={applyFormData.email}
                  onChange={(e) => setApplyFormData({...applyFormData, email: e.target.value})}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-sm focus:outline-hidden font-medium focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-gray-605 text-[10px]">Resume Text / Bio Profile</label>
                <textarea
                  required
                  placeholder="Paste or write background, years of experience, core technologies masteries..."
                  value={applyFormData.resumeContent}
                  rows={4}
                  onChange={(e) => setApplyFormData({...applyFormData, resumeContent: e.target.value})}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-sm focus:outline-hidden font-medium focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <button
                type="submit"
                id="btn-simulate-apply-submit"
                disabled={applyModalSubmitting || applyModalSuccess}
                className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-sm font-bold disabled:opacity-50 flex items-center justify-center text-xs"
              >
                {applyModalSubmitting ? "Registering Candidacy..." : "Submit Candidacy Requisition"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
