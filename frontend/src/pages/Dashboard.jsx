import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { 
  Search, Plus, CheckCircle2, Circle, Trash2, Award, 
  MapPin, DollarSign, Calendar, Clock, ArrowUpRight, 
  BookOpen, PlusCircle, CheckSquare, MessageSquare, Save, Users
} from 'lucide-react';

const Dashboard = () => {
  const { user } = useAuth();
  
  // States
  const [colleges, setColleges] = useState([]);
  const [search, setSearch] = useState('');
  const [shortlist, setShortlist] = useState([]);
  const [selectedCollegeChecklist, setSelectedCollegeChecklist] = useState(null);
  const [checklistTasks, setChecklistTasks] = useState([]);
  const [newTaskName, setNewTaskName] = useState('');
  const [newTaskDue, setNewTaskDue] = useState('');
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [message, setMessage] = useState({ text: '', type: '' });

  // Counselor States
  const [applicants, setApplicants] = useState([]);
  const [selectedApplicant, setSelectedApplicant] = useState(null);
  const [counselorNoteText, setCounselorNoteText] = useState('');
  const [applicantNotes, setApplicantNotes] = useState([]);
  const [applicantShortlist, setApplicantShortlist] = useState([]);

  const isApplicant = user?.role === 'applicant';

  // Load Data
  useEffect(() => {
    fetchInitialData();
  }, [user]);

  const fetchInitialData = async () => {
    setLoading(true);
    try {
      if (isApplicant) {
        await Promise.all([
          fetchColleges(),
          fetchShortlist()
        ]);
      } else {
        await fetchApplicants();
      }
    } catch (err) {
      console.error(err);
      showMsg('Failed to load dashboard data', 'error');
    } finally {
      setLoading(false);
    }
  };

  const fetchColleges = async () => {
    const res = await axios.get('/api/colleges');
    setColleges(res.data);
  };

  const fetchShortlist = async () => {
    const res = await axios.get('/api/colleges/shortlist');
    setShortlist(res.data);
    
    // Auto-select first shortlisted college checklist if none selected
    if (res.data.length > 0 && !selectedCollegeChecklist) {
      handleSelectCollegeChecklist(res.data[0]);
    }
  };

  const fetchApplicants = async () => {
    const res = await axios.get('/api/profile/applicants');
    setApplicants(res.data);
  };

  const fetchChecklist = async (collegeId) => {
    try {
      const res = await axios.get(`/api/colleges/checklists/${collegeId}`);
      setChecklistTasks(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  // Helper messages
  const showMsg = (text, type = 'success') => {
    setMessage({ text, type });
    setTimeout(() => setMessage({ text: '', type: '' }), 4000);
  };

  // Shortlist action
  const handleShortlist = async (collegeId) => {
    setActionLoading(true);
    try {
      await axios.post('/api/colleges/shortlist', { collegeId });
      showMsg('College added to your shortlist!');
      await fetchShortlist();
    } catch (err) {
      showMsg(err.response?.data?.error || 'Shortlist failed', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  // Remove shortlist
  const handleRemoveShortlist = async (id) => {
    if (!window.confirm('Are you sure you want to remove this college? This will delete all checklists and drafts associated.')) return;
    try {
      await axios.delete(`/api/colleges/shortlist/${id}`);
      showMsg('College removed from shortlist.');
      if (selectedCollegeChecklist?.id === id) {
        setSelectedCollegeChecklist(null);
        setChecklistTasks([]);
      }
      await fetchShortlist();
    } catch (err) {
      showMsg('Failed to remove college', 'error');
    }
  };

  // Change shortlist status
  const handleStatusChange = async (id, status) => {
    try {
      await axios.put(`/api/colleges/shortlist/${id}`, { status });
      showMsg('Application status updated!');
      await fetchShortlist();
    } catch (err) {
      showMsg('Failed to update status', 'error');
    }
  };

  // Checklist Selection
  const handleSelectCollegeChecklist = (item) => {
    setSelectedCollegeChecklist(item);
    fetchChecklist(item.college_id);
  };

  // Toggle checklist task
  const handleToggleTask = async (task) => {
    try {
      await axios.put(`/api/colleges/checklists/${task.id}`, { isCompleted: !task.is_completed });
      fetchChecklist(task.college_id);
    } catch (err) {
      showMsg('Failed to update task', 'error');
    }
  };

  // Add custom checklist task
  const handleAddTask = async (e) => {
    e.preventDefault();
    if (!newTaskName) return;
    try {
      await axios.post(`/api/colleges/checklists/${selectedCollegeChecklist.college_id}`, {
        taskName: newTaskName,
        dueDate: newTaskDue || null
      });
      setNewTaskName('');
      setNewTaskDue('');
      fetchChecklist(selectedCollegeChecklist.college_id);
      showMsg('Custom checklist task added!');
    } catch (err) {
      showMsg('Failed to add task', 'error');
    }
  };

  // Delete checklist task
  const handleDeleteTask = async (taskId) => {
    try {
      await axios.delete(`/api/colleges/checklists/${taskId}`);
      fetchChecklist(selectedCollegeChecklist.college_id);
      showMsg('Task deleted');
    } catch (err) {
      showMsg('Failed to delete task', 'error');
    }
  };

  // Counselor workflows
  const handleSelectApplicant = async (app) => {
    setSelectedApplicant(app);
    setCounselorNoteText('');
    try {
      const [notesRes, shortlistRes] = await Promise.all([
        axios.get(`/api/colleges/counselor-notes/${app.id}`),
        axios.get(`/api/colleges/shortlist?applicantId=${app.id}`)
      ]);
      setApplicantNotes(notesRes.data);
      setApplicantShortlist(shortlistRes.data);
    } catch (err) {
      showMsg('Failed to fetch applicant data', 'error');
    }
  };

  // Add counselor note
  const handleAddCounselorNote = async (e) => {
    e.preventDefault();
    if (!counselorNoteText) return;
    try {
      await axios.post(`/api/colleges/counselor-notes/${selectedApplicant.id}`, {
        noteContent: counselorNoteText
      });
      setCounselorNoteText('');
      showMsg('Counselor note saved!');
      // Refresh notes
      const notesRes = await axios.get(`/api/colleges/counselor-notes/${selectedApplicant.id}`);
      setApplicantNotes(notesRes.data);
    } catch (err) {
      showMsg('Failed to save counselor note', 'error');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <div className="relative w-12 h-12">
          <div className="absolute inset-0 rounded-full border-4 border-brand-500/20"></div>
          <div className="absolute inset-0 rounded-full border-4 border-brand-500 border-t-transparent animate-spin"></div>
        </div>
      </div>
    );
  }

  // Filter colleges in search
  const filteredColleges = colleges.filter(c => 
    c.name.toLowerCase().includes(search.toLowerCase()) || 
    c.location.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Alert Notifications */}
      {message.text && (
        <div className={`fixed bottom-5 right-5 p-4 rounded-xl shadow-lg border z-50 text-sm font-medium transition-all ${
          message.type === 'error' 
            ? 'bg-rose-950/80 border-rose-500/30 text-rose-400' 
            : 'bg-slate-900/90 border-brand-500/30 text-brand-300'
        }`}>
          {message.text}
        </div>
      )}

      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl border border-slate-900 bg-gradient-to-br from-slate-900/50 via-slate-950 to-brand-950/20 p-8 md:p-10">
        <div className="absolute top-0 right-0 w-80 h-80 bg-brand-500/10 rounded-full blur-[100px] pointer-events-none"></div>
        <div className="relative z-10 max-w-2xl">
          <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight text-white mb-2 font-sans">
            Hello, {user.profile?.full_name || user.email}
          </h1>
          <p className="text-slate-400 text-base md:text-lg">
            {isApplicant 
              ? 'Manage your shortlisted Indian colleges, map JOSAA dates, and coordinate checklists with AI recommendations.' 
              : 'Review JEE profiles, provide branch preferences, and log guidance notes for your active students.'}
          </p>
        </div>
      </div>

      {isApplicant ? (
        /* APPLICANT DASHBOARD LAYOUT */
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* Main Shortlist & Search Column */}
          <div className="lg:col-span-2 space-y-8">
            
            {/* Shortlisted Colleges Section */}
            <div className="glass-panel rounded-2xl p-6 border border-slate-900">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h2 className="text-xl font-bold text-white">Your Shortlisted Colleges</h2>
                  <p className="text-xs text-slate-500 mt-1">Track target programs, fees, and JOSAA counseling phases.</p>
                </div>
                <span className="text-xs font-semibold px-2.5 py-1 bg-brand-500/10 text-brand-400 border border-brand-500/20 rounded-full">
                  {shortlist.length} Shortlisted
                </span>
              </div>

              {shortlist.length === 0 ? (
                <div className="text-center py-10 bg-slate-900/10 border border-dashed border-slate-900 rounded-xl">
                  <BookOpen className="h-10 w-10 text-slate-600 mx-auto mb-3" />
                  <p className="text-sm text-slate-400 font-medium">Your shortlist is empty.</p>
                  <p className="text-xs text-slate-500 mt-1">Search Indian colleges below to add them to your planner.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {shortlist.map((item) => (
                    <div 
                      key={item.id}
                      className={`p-4 rounded-xl border transition-all cursor-pointer ${
                        selectedCollegeChecklist?.id === item.id 
                          ? 'bg-brand-500/5 border-brand-500/30' 
                          : 'bg-slate-900/30 border-slate-900 hover:border-slate-800'
                      }`}
                      onClick={() => handleSelectCollegeChecklist(item)}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <h3 className="font-bold text-slate-200">{item.name}</h3>
                            <span className="text-[10px] px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-400">
                              {item.location.split(',')[1] || item.location}
                            </span>
                          </div>
                          
                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                            <span className="flex items-center gap-1">
                              <DollarSign className="h-3.5 w-3.5" /> ₹{(item.fees / 100000).toFixed(2)} Lakhs/yr
                            </span>
                            {item.deadlines.regularDecision && (
                              <span className="flex items-center gap-1">
                                <Calendar className="h-3.5 w-3.5" /> Counseling: {item.deadlines.regularDecision}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Status Select & Remove Button */}
                        <div className="flex items-center gap-3 self-end sm:self-center" onClick={e => e.stopPropagation()}>
                          <select
                            value={item.status}
                            onChange={(e) => handleStatusChange(item.id, e.target.value)}
                            className="bg-slate-950 border border-slate-800 rounded-lg text-xs font-semibold py-1.5 px-2.5 text-slate-300 focus:outline-none focus:border-brand-500/40"
                          >
                            <option value="shortlisted">Shortlisted</option>
                            <option value="applying">Choice Filling</option>
                            <option value="submitted">Seat Allocated</option>
                            <option value="interviewing">Document Upload</option>
                            <option value="accepted">Accepted</option>
                            <option value="rejected">Withdrawn / Float</option>
                            <option value="enrolled">Enrolled</option>
                          </select>

                          <button
                            onClick={() => handleRemoveShortlist(item.id)}
                            className="p-1.5 rounded-lg border border-slate-900 text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Explore Colleges Section */}
            <div className="glass-panel rounded-2xl p-6 border border-slate-900">
              <div className="mb-6">
                <h2 className="text-xl font-bold text-white">Explore Indian Engineering Colleges</h2>
                <p className="text-xs text-slate-500 mt-1">Search through IITs, NITs, BITS, and IIITs.</p>
                
                {/* Search Bar */}
                <div className="relative mt-4">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-500">
                    <Search className="h-4 w-4" />
                  </div>
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search by college name or location..."
                    className="w-full pl-9 pr-4 py-2.5 bg-slate-950 border border-slate-900 rounded-xl text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:border-brand-500/40 transition-colors"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {filteredColleges.map((college) => {
                  const isShortlisted = shortlist.some(s => s.college_id === college.id);
                  const eligibility = college.eligibility_criteria || {};
                  return (
                    <div 
                      key={college.id} 
                      className="p-4 rounded-xl border border-slate-900 bg-slate-950/40 hover:bg-slate-900/20 transition-all flex flex-col justify-between"
                    >
                      <div className="space-y-1 mb-4">
                        <h3 className="font-bold text-slate-200 text-sm leading-tight">{college.name}</h3>
                        <p className="text-xs text-slate-500 flex items-center gap-1">
                          <MapPin className="h-3 w-3" /> {college.location}
                        </p>
                        
                        <div className="pt-2 flex flex-wrap gap-2">
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-400">
                            Min Board: {eligibility.minBoardPercent}%
                          </span>
                          {eligibility.jeeAdvancedRank && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-400">
                              JEE Adv Rank: {eligibility.jeeAdvancedRank}
                            </span>
                          )}
                          {eligibility.jeeMainsRank && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-400">
                              JEE Main Rank: {eligibility.jeeMainsRank}
                            </span>
                          )}
                          {eligibility.bitsatScore && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-400">
                              BITSAT Score: {eligibility.bitsatScore}+
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between border-t border-slate-900 pt-3 mt-auto">
                        <span className="text-xs font-semibold text-brand-400/90">₹{(college.fees / 100000).toFixed(2)} Lakhs/yr</span>
                        
                        <button
                          onClick={() => handleShortlist(college.id)}
                          disabled={isShortlisted || actionLoading}
                          className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                            isShortlisted
                              ? 'bg-slate-900 text-slate-600 border border-slate-800 cursor-not-allowed'
                              : 'bg-brand-600 hover:bg-brand-500 text-white'
                          }`}
                        >
                          <Plus className="h-3 w-3" />
                          <span>{isShortlisted ? 'Added' : 'Shortlist'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

          </div>

          {/* Right Checklist Sidebar */}
          <div className="space-y-8">
            <div className="glass-panel rounded-2xl p-6 border border-slate-900 sticky top-24">
              {selectedCollegeChecklist ? (
                <>
                  <div className="border-b border-slate-900 pb-4 mb-4">
                    <span className="text-[10px] font-bold text-brand-400 uppercase tracking-widest">Counseling Checklist</span>
                    <h2 className="text-lg font-bold text-white leading-tight mt-1">{selectedCollegeChecklist.name}</h2>
                    <p className="text-xs text-slate-500 mt-0.5">Toggle and add counseling actions.</p>
                  </div>

                  {/* Tasks List */}
                  {checklistTasks.length === 0 ? (
                    <p className="text-xs text-slate-500 py-6 text-center">No tasks generated yet. Add one below!</p>
                  ) : (
                    <div className="space-y-3 max-h-[300px] overflow-y-auto pr-1">
                      {checklistTasks.map((task) => (
                        <div 
                          key={task.id} 
                          className="flex items-start justify-between gap-2 p-2 rounded-lg bg-slate-900/20 border border-slate-900 hover:border-slate-800 transition-colors"
                        >
                          <div 
                            className="flex items-start gap-2.5 cursor-pointer flex-1 select-none"
                            onClick={() => handleToggleTask(task)}
                          >
                            {task.is_completed ? (
                              <CheckCircle2 className="h-4.5 w-4.5 text-brand-500 shrink-0 mt-0.5" />
                            ) : (
                              <Circle className="h-4.5 w-4.5 text-slate-600 shrink-0 mt-0.5" />
                            )}
                            <div className="space-y-0.5">
                              <p className={`text-xs font-medium ${task.is_completed ? 'line-through text-slate-600' : 'text-slate-300'}`}>
                                {task.task_name}
                              </p>
                              {task.due_date && (
                                <p className="text-[10px] text-slate-500 flex items-center gap-1">
                                  <Clock className="h-3 w-3" /> Due: {task.due_date}
                                </p>
                              )}
                            </div>
                          </div>
                          
                          <button
                            onClick={() => handleDeleteTask(task.id)}
                            className="text-slate-600 hover:text-rose-400 p-1"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Add Task Form */}
                  <form onSubmit={handleAddTask} className="border-t border-slate-900 pt-4 mt-4 space-y-3">
                    <h3 className="text-xs font-bold text-slate-400">Add Custom counseling Task</h3>
                    <div>
                      <input
                        type="text"
                        placeholder="Task details..."
                        value={newTaskName}
                        onChange={(e) => setNewTaskName(e.target.value)}
                        className="w-full px-3 py-2 bg-slate-950 border border-slate-900 rounded-lg text-xs text-slate-300 placeholder-slate-600 focus:outline-none focus:border-brand-500/40"
                        required
                      />
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="date"
                        value={newTaskDue}
                        onChange={(e) => setNewTaskDue(e.target.value)}
                        className="flex-1 px-3 py-1.5 bg-slate-950 border border-slate-900 rounded-lg text-xs text-slate-400 focus:outline-none focus:border-brand-500/40"
                      />
                      <button
                        type="submit"
                        className="bg-brand-600 hover:bg-brand-500 text-white font-bold rounded-lg text-xs px-4 flex items-center gap-1 transition-colors"
                      >
                        <Plus className="h-3.5 w-3.5" /> Add
                      </button>
                    </div>
                  </form>
                </>
              ) : (
                <div className="text-center py-10">
                  <CheckSquare className="h-8 w-8 text-slate-600 mx-auto mb-2" />
                  <p className="text-xs text-slate-400 font-medium">Select a shortlisted college to view its counseling checklist.</p>
                </div>
              )}
            </div>
          </div>

        </div>
      ) : (
        /* COUNSELOR DASHBOARD LAYOUT */
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* Left Applicants List Column */}
          <div className="glass-panel rounded-2xl p-6 border border-slate-900 lg:col-span-1">
            <div className="flex items-center gap-2 mb-6">
              <Users className="h-5 w-5 text-brand-400" />
              <h2 className="text-lg font-bold text-white">Your Students</h2>
            </div>

            {applicants.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">No students found in the system.</p>
            ) : (
              <div className="space-y-3">
                {applicants.map((app) => (
                  <div
                    key={app.id}
                    onClick={() => handleSelectApplicant(app)}
                    className={`p-3 rounded-xl border cursor-pointer transition-all ${
                      selectedApplicant?.id === app.id
                        ? 'bg-brand-500/5 border-brand-500/40'
                        : 'bg-slate-950 border-slate-900 hover:border-slate-800'
                    }`}
                  >
                    <h3 className="font-bold text-sm text-slate-200">{app.full_name || app.email}</h3>
                    <p className="text-[10px] text-slate-500 mt-0.5">{app.email}</p>
                    
                    <div className="mt-2.5 flex items-center justify-between text-[10px] text-slate-400">
                      <span>Board: {app.academic_history?.boardMarks || 'N/A'}%</span>
                      <span>JEE CRL: {app.academic_history?.jeeRank || 'N/A'}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Right Selected Applicant Details Column */}
          <div className="lg:col-span-2 space-y-8">
            {selectedApplicant ? (
              <div className="space-y-8">
                
                {/* Academic Profile */}
                <div className="glass-panel rounded-2xl p-6 border border-slate-900">
                  <h2 className="text-lg font-bold text-white mb-4">Student Academic File</h2>
                  
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                    <div className="p-3 bg-slate-950/60 border border-slate-900 rounded-xl">
                      <span className="text-[10px] text-slate-500 uppercase font-semibold">12th Board</span>
                      <p className="text-lg font-bold text-brand-400 mt-1">{selectedApplicant.academic_history?.boardMarks || 'N/A'}%</p>
                    </div>
                    <div className="p-3 bg-slate-950/60 border border-slate-900 rounded-xl">
                      <span className="text-[10px] text-slate-500 uppercase font-semibold">JEE Main CRL</span>
                      <p className="text-lg font-bold text-brand-400 mt-1">{selectedApplicant.academic_history?.jeeRank || 'N/A'}</p>
                    </div>
                    <div className="p-3 bg-slate-950/60 border border-slate-900 rounded-xl">
                      <span className="text-[10px] text-slate-500 uppercase font-semibold">JEE Advanced CRL</span>
                      <p className="text-lg font-bold text-brand-400 mt-1">{selectedApplicant.academic_history?.jeeAdvancedRank || 'N/A'}</p>
                    </div>
                    <div className="p-3 bg-slate-950/60 border border-slate-900 rounded-xl">
                      <span className="text-[10px] text-slate-500 uppercase font-semibold">BITSAT Score</span>
                      <p className="text-lg font-bold text-brand-400 mt-1">{selectedApplicant.academic_history?.bitsatScore || 'N/A'}</p>
                    </div>
                  </div>

                  <div className="mt-4 p-4 bg-slate-950/30 border border-slate-900 rounded-xl">
                    <span className="text-[10px] text-slate-500 uppercase font-semibold">Career & Branch Preferences</span>
                    <p className="text-sm text-slate-300 mt-1 leading-relaxed">{selectedApplicant.career_goals || 'No goals specified yet.'}</p>
                  </div>
                </div>

                {/* College Shortlist Status */}
                <div className="glass-panel rounded-2xl p-6 border border-slate-900">
                  <h2 className="text-lg font-bold text-white mb-4">Application Shortlist</h2>
                  
                  {applicantShortlist.length === 0 ? (
                    <p className="text-xs text-slate-500 text-center py-4">No colleges shortlisted yet.</p>
                  ) : (
                    <div className="space-y-3">
                      {applicantShortlist.map((item) => (
                        <div key={item.id} className="p-3 bg-slate-950/40 border border-slate-900 rounded-xl flex items-center justify-between">
                          <div>
                            <h4 className="font-bold text-xs text-slate-200">{item.name}</h4>
                            <p className="text-[10px] text-slate-500 mt-0.5">{item.location}</p>
                          </div>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-brand-500/10 text-brand-400 border border-brand-500/20 uppercase tracking-wider">
                            {item.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Counselor Notes */}
                <div className="glass-panel rounded-2xl p-6 border border-slate-900 space-y-6">
                  <div className="flex items-center justify-between">
                    <h2 className="text-lg font-bold text-white">Advising & Counselor Notes</h2>
                    <span className="text-[10px] text-slate-500">Only visible to counselors and this student.</span>
                  </div>

                  {/* Add Note Form */}
                  <form onSubmit={handleAddCounselorNote} className="space-y-3">
                    <textarea
                      value={counselorNoteText}
                      onChange={(e) => setCounselorNoteText(e.target.value)}
                      placeholder="Record a summary of your counseling session or engineering recommendations here..."
                      rows="3"
                      className="w-full p-3 bg-slate-950 border border-slate-900 rounded-xl text-xs text-slate-300 placeholder-slate-600 focus:outline-none focus:border-brand-500/40"
                      required
                    ></textarea>
                    
                    <button
                      type="submit"
                      className="flex items-center gap-1.5 px-4 py-2 bg-brand-600 hover:bg-brand-500 text-white rounded-lg text-xs font-bold transition-all shadow-md"
                    >
                      <Save className="h-3.5 w-3.5" /> Save Guidance Note
                    </button>
                  </form>

                  {/* Notes Feed */}
                  <div className="border-t border-slate-900 pt-6 space-y-4">
                    <h3 className="text-xs font-bold text-slate-400">History of Sessions</h3>
                    
                    {applicantNotes.length === 0 ? (
                      <p className="text-xs text-slate-500 text-center py-4">No notes recorded yet.</p>
                    ) : (
                      <div className="space-y-4">
                        {applicantNotes.map((note) => (
                          <div key={note.id} className="p-3 bg-slate-900/10 border border-slate-900 rounded-xl space-y-1">
                            <p className="text-xs text-slate-300 leading-relaxed">{note.note_content}</p>
                            <div className="flex justify-between items-center text-[10px] text-slate-500 pt-1">
                              <span>Logged by: {note.counselor_email}</span>
                              <span>{new Date(note.created_at).toLocaleDateString()}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

              </div>
            ) : (
              <div className="glass-panel rounded-2xl p-10 border border-slate-900 text-center">
                <MessageSquare className="h-10 w-10 text-slate-600 mx-auto mb-3" />
                <p className="text-sm text-slate-400 font-semibold">Select a student from the left column.</p>
                <p className="text-xs text-slate-500 mt-1">You will be able to review their profile, branch preferences, and record guidance notes.</p>
              </div>
            )}
          </div>

        </div>
      )}
    </div>
  );
};

export default Dashboard;
