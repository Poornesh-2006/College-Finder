import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { 
  BrainCircuit, Compass, AlertCircle, FileText, Calendar, 
  MapPin, Sparkles, CheckCircle2, ChevronRight, HelpCircle, GraduationCap
} from 'lucide-react';

const Advisor = () => {
  const { user } = useAuth();
  
  // Selected tab
  const [activeTab, setActiveTab] = useState('matcher');
  const [shortlist, setShortlist] = useState([]);
  const [selectedCollegeId, setSelectedCollegeId] = useState('');
  const [loading, setLoading] = useState(false);
  const [shortlistLoading, setShortlistLoading] = useState(true);

  // AI results states
  const [suitabilityResult, setSuitabilityResult] = useState(null);
  const [timelineResult, setTimelineResult] = useState(null);
  const [essayPrompt, setEssayPrompt] = useState('');
  const [essayResult, setEssayResult] = useState(null);
  const [clarifyResult, setClarifyResult] = useState(null);
  const [matchesResult, setMatchesResult] = useState(null);
  const [roadmapResult, setRoadmapResult] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchShortlist();
  }, []);

  const fetchShortlist = async () => {
    try {
      const res = await axios.get('/api/colleges/shortlist');
      setShortlist(res.data);
      if (res.data.length > 0) {
        setSelectedCollegeId(res.data[0].college_id.toString());
      }
    } catch (err) {
      console.error(err);
      setError('Could not fetch shortlisted colleges.');
    } finally {
      setShortlistLoading(false);
    }
  };

  // 1. Analyze suitability
  const handleAnalyzeSuitability = async () => {
    if (!selectedCollegeId) return;
    setLoading(true);
    setError('');
    setSuitabilityResult(null);
    try {
      const res = await axios.post('/api/ai/suitability', { collegeId: parseInt(selectedCollegeId) });
      setSuitabilityResult(res.data);
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.error || 'AI Suitability generation failed. Please verify your GEMINI_API_KEY.');
    } finally {
      setLoading(false);
    }
  };

  // 2. Generate timeline
  const handleGenerateTimeline = async () => {
    if (!selectedCollegeId) return;
    setLoading(true);
    setError('');
    setTimelineResult(null);
    try {
      const res = await axios.post('/api/ai/timeline', { collegeId: parseInt(selectedCollegeId) });
      setTimelineResult(res.data);
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.error || 'AI Timeline generation failed.');
    } finally {
      setLoading(false);
    }
  };

  // 3. Brainstorm SOP / Branch preference
  const handleBrainstormEssay = async (e) => {
    e.preventDefault();
    if (!selectedCollegeId || !essayPrompt) return;
    setLoading(true);
    setError('');
    setEssayResult(null);
    try {
      const res = await axios.post('/api/ai/essays', { 
        collegeId: parseInt(selectedCollegeId),
        promptText: essayPrompt
      });
      setEssayResult(res.data);
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.error || 'SOP brainstorming failed.');
    } finally {
      setLoading(false);
    }
  };

  // 4. Clarification questions
  const handleGetClarifications = async () => {
    setLoading(true);
    setError('');
    setClarifyResult(null);
    try {
      const res = await axios.post('/api/ai/clarify');
      setClarifyResult(res.data);
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.error || 'Portfolio gap analysis failed.');
    } finally {
      setLoading(false);
    }
  };

  // 5. Matches and scholarships
  const handleGetMatches = async () => {
    setLoading(true);
    setError('');
    setMatchesResult(null);
    try {
      const res = await axios.post('/api/ai/match-suggestions');
      setMatchesResult(res.data);
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.error || 'Program suggestions failed.');
    } finally {
      setLoading(false);
    }
  };

  // 6. Prep Roadmap
  const handleGetRoadmap = async () => {
    setLoading(true);
    setError('');
    setRoadmapResult(null);
    try {
      const res = await axios.post('/api/ai/roadmap');
      setRoadmapResult(res.data);
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.error || 'Roadmap generation failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Title */}
      <div className="flex items-center gap-3 border-b border-slate-900 pb-5">
        <div className="p-3 bg-brand-500/10 rounded-2xl text-brand-400">
          <BrainCircuit className="h-6 w-6" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-white">AI Counseling Advisor</h1>
          <p className="text-xs text-slate-500 mt-1">Leverage Gemini intelligence to benchmark JEE/Board compatibility, JOSAA milestones, and BITS preferences.</p>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-sm flex items-start gap-3">
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold">Operation Failed</p>
            <p className="text-xs text-rose-500">{error}</p>
          </div>
        </div>
      )}

      {/* Tabs list */}
      <div className="flex flex-wrap gap-2 border-b border-slate-900 pb-3">
        {[
          { id: 'matcher', label: 'JEE / BITSAT Cutoff Matcher', icon: Compass },
          { id: 'timeline', label: 'JOSAA Counseling Milestones', icon: Calendar },
          { id: 'essay', label: 'SOP & Branch Justification Coach', icon: FileText },
          { id: 'matches', label: 'Suggested Matches & Waivers', icon: Sparkles },
          { id: 'clarify', label: 'Category & Quota Gap Analysis', icon: HelpCircle },
          { id: 'roadmap', label: 'JEE / Board Prep Roadmap', icon: GraduationCap }
        ].map(tab => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => {
                setActiveTab(tab.id);
                setError('');
              }}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all border ${
                activeTab === tab.id
                  ? 'bg-brand-500/10 border-brand-500/30 text-brand-400'
                  : 'bg-slate-950 border-slate-900 text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Active Tab View */}
      {shortlistLoading ? (
        <div className="flex items-center justify-center py-10">
          <div className="w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full animate-spin"></div>
        </div>
      ) : (
        <div className="space-y-6">
          
          {/* 1. College Compatibility Matcher */}
          {activeTab === 'matcher' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-start">
              <div className="glass-panel p-6 rounded-2xl border border-slate-900 md:col-span-1 space-y-4">
                <h3 className="text-sm font-bold text-white uppercase tracking-wider">Select College</h3>
                
                {shortlist.length === 0 ? (
                  <p className="text-xs text-slate-500">Shortlist engineering colleges on the dashboard to run matches.</p>
                ) : (
                  <>
                    <select
                      value={selectedCollegeId}
                      onChange={(e) => {
                        setSelectedCollegeId(e.target.value);
                        setSuitabilityResult(null);
                      }}
                      className="w-full px-3 py-2.5 bg-slate-950 border border-slate-900 rounded-xl text-xs text-slate-300 focus:outline-none focus:border-brand-500/40"
                    >
                      {shortlist.map(item => (
                        <option key={item.id} value={item.college_id}>{item.name}</option>
                      ))}
                    </select>

                    <button
                      onClick={handleAnalyzeSuitability}
                      disabled={loading}
                      className="w-full py-2.5 bg-brand-600 hover:bg-brand-500 text-white text-xs font-bold rounded-xl transition-all shadow-md flex items-center justify-center gap-1"
                    >
                      {loading ? (
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                      ) : 'Analyze Cutoff Compatibility'}
                    </button>
                  </>
                )}
              </div>

              <div className="md:col-span-2 space-y-6">
                {suitabilityResult ? (
                  <div className="glass-panel p-6 rounded-2xl border border-slate-900 space-y-6 animate-fadeIn">
                    <div className="flex items-center justify-between border-b border-slate-900 pb-4">
                      <div>
                        <h2 className="text-lg font-bold text-white">Suitability & Cutoff Report</h2>
                        <p className="text-xs text-slate-500 mt-0.5">Benchmarked against previous year CRL and category cutoffs.</p>
                      </div>

                      {/* Percentage Ring */}
                      <div className="flex items-center gap-2">
                        <span className="text-3xl font-extrabold text-brand-400">{suitabilityResult.matchPercentage}%</span>
                        <span className="text-xs font-bold text-slate-500 uppercase tracking-widest">Match</span>
                      </div>
                    </div>

                    {/* Disclosures Warning */}
                    <div className="p-3.5 bg-slate-950/60 border border-slate-900 rounded-xl text-xs text-slate-400 flex items-start gap-2">
                      <AlertCircle className="h-4.5 w-4.5 text-brand-400 shrink-0 mt-0.5" />
                      <span>{suitabilityResult.disclosure}</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                      <div className="space-y-3">
                        <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Key Strengths</h4>
                        <ul className="space-y-2">
                          {suitabilityResult.strengths?.map((str, idx) => (
                            <li key={idx} className="text-xs text-slate-300 flex items-start gap-2">
                              <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                              <span>{str}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="space-y-3">
                        <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Gaps & Concerns</h4>
                        <ul className="space-y-2">
                          {suitabilityResult.concerns?.map((con, idx) => (
                            <li key={idx} className="text-xs text-slate-300 flex items-start gap-2">
                              <AlertCircle className="h-4 w-4 text-orange-400 shrink-0 mt-0.5" />
                              <span>{con}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    <div className="border-t border-slate-900 pt-5 space-y-4">
                      <div className="space-y-1">
                        <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Fee waivers & Concessions</h4>
                        <p className="text-xs text-slate-300 leading-relaxed">{suitabilityResult.scholarshipAdvice}</p>
                      </div>

                      <div className="space-y-2">
                        <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Counseling Action Steps</h4>
                        <div className="space-y-2">
                          {suitabilityResult.recommendations?.map((rec, idx) => (
                            <div key={idx} className="p-3 bg-slate-950 border border-slate-900 rounded-xl text-xs text-slate-300 flex items-start gap-2">
                              <ChevronRight className="h-4 w-4 text-brand-400 shrink-0 mt-0.5" />
                              <span>{rec}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                  </div>
                ) : (
                  <div className="glass-panel p-10 rounded-2xl border border-slate-900 text-center">
                    <Compass className="h-10 w-10 text-slate-700 mx-auto mb-3" />
                    <p className="text-sm text-slate-400 font-semibold">Ready for Cutoff Match Analysis</p>
                    <p className="text-xs text-slate-500 mt-1">Select an Indian college and click "Analyze Cutoff Compatibility" to run suitability models.</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 2. JOSAA Counseling Milestones */}
          {activeTab === 'timeline' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-start">
              <div className="glass-panel p-6 rounded-2xl border border-slate-900 md:col-span-1 space-y-4">
                <h3 className="text-sm font-bold text-white uppercase tracking-wider">Select College</h3>
                
                {shortlist.length === 0 ? (
                  <p className="text-xs text-slate-500">Shortlist colleges on the dashboard to build JOSAA timelines.</p>
                ) : (
                  <>
                    <select
                      value={selectedCollegeId}
                      onChange={(e) => {
                        setSelectedCollegeId(e.target.value);
                        setTimelineResult(null);
                      }}
                      className="w-full px-3 py-2.5 bg-slate-950 border border-slate-900 rounded-xl text-xs text-slate-300 focus:outline-none focus:border-brand-500/40"
                    >
                      {shortlist.map(item => (
                        <option key={item.id} value={item.college_id}>{item.name}</option>
                      ))}
                    </select>

                    <button
                      onClick={handleGenerateTimeline}
                      disabled={loading}
                      className="w-full py-2.5 bg-brand-600 hover:bg-brand-500 text-white text-xs font-bold rounded-xl transition-all shadow-md flex items-center justify-center gap-1"
                    >
                      {loading ? (
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                      ) : 'Generate JOSAA Timelines'}
                    </button>
                  </>
                )}
              </div>

              <div className="md:col-span-2">
                {timelineResult ? (
                  <div className="glass-panel p-6 rounded-2xl border border-slate-900 space-y-6 animate-fadeIn">
                    <div>
                      <h2 className="text-lg font-bold text-white">Counseling Timeline Plan</h2>
                      <p className="text-xs text-slate-500 mt-0.5">Critical registration, locking, and reporting milestones.</p>
                    </div>

                    <div className="relative border-l border-slate-900 pl-6 ml-3 space-y-6">
                      {timelineResult.milestones?.map((milestone, idx) => (
                        <div key={idx} className="relative">
                          {/* Dot indicator */}
                          <div className="absolute -left-[31px] top-1.5 w-4 h-4 bg-brand-600 border-4 border-slate-950 rounded-full"></div>
                          
                          <div className="p-4 bg-slate-950/60 border border-slate-900 rounded-xl space-y-1.5">
                            <div className="flex justify-between items-center flex-wrap gap-2">
                              <h4 className="font-bold text-slate-200 text-xs">{milestone.task}</h4>
                              <span className="text-[10px] px-2 py-0.5 bg-brand-500/10 text-brand-400 border border-brand-500/20 rounded font-semibold uppercase">
                                {milestone.importance} Importance
                              </span>
                            </div>
                            <p className="text-[10px] text-slate-400 font-medium">Target due date: {milestone.dueDate}</p>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="border-t border-slate-900 pt-4 mt-4">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Additional Slide / Float Advice</span>
                      <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">{timelineResult.generalTips}</p>
                    </div>

                  </div>
                ) : (
                  <div className="glass-panel p-10 rounded-2xl border border-slate-900 text-center">
                    <Calendar className="h-10 w-10 text-slate-700 mx-auto mb-3" />
                    <p className="text-sm text-slate-400 font-semibold">Ready for JOSAA Counseling Timeline</p>
                    <p className="text-xs text-slate-500 mt-1">Click "Generate JOSAA Timelines" to compile mock seat locking checklists.</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 3. SOP & Branch Justification Coach */}
          {activeTab === 'essay' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-start">
              <div className="glass-panel p-6 rounded-2xl border border-slate-900 md:col-span-1 space-y-4">
                <h3 className="text-sm font-bold text-white uppercase tracking-wider">Branch Coach</h3>
                
                {shortlist.length === 0 ? (
                  <p className="text-xs text-slate-500">Shortlist colleges on the dashboard to plan branch statements.</p>
                ) : (
                  <form onSubmit={handleBrainstormEssay} className="space-y-4">
                    <div className="space-y-1.5">
                      <label className="block text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Select College Context</label>
                      <select
                        value={selectedCollegeId}
                        onChange={(e) => setSelectedCollegeId(e.target.value)}
                        className="w-full px-3 py-2 bg-slate-950 border border-slate-900 rounded-xl text-xs text-slate-300 focus:outline-none"
                      >
                        {shortlist.map(item => (
                          <option key={item.id} value={item.college_id}>{item.name}</option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Statement / preference topic</label>
                      <textarea
                        value={essayPrompt}
                        onChange={(e) => setEssayPrompt(e.target.value)}
                        placeholder="e.g. Why I want to study Computer Science at IIT Bombay..."
                        rows="4"
                        className="w-full p-3 bg-slate-950 border border-slate-900 rounded-xl text-xs text-slate-300 placeholder-slate-600 focus:outline-none focus:border-brand-500/40"
                        required
                      ></textarea>
                    </div>

                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full py-2.5 bg-brand-600 hover:bg-brand-500 text-white text-xs font-bold rounded-xl transition-all shadow-md flex items-center justify-center gap-1"
                    >
                      {loading ? (
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                      ) : 'Brainstorm Branch statement'}
                    </button>
                  </form>
                )}
              </div>

              <div className="md:col-span-2">
                {essayResult ? (
                  <div className="glass-panel p-6 rounded-2xl border border-slate-900 space-y-6 animate-fadeIn">
                    <div>
                      <h2 className="text-lg font-bold text-white">SOP & Branch Justification Coach</h2>
                      <p className="text-xs text-slate-500 mt-0.5">Brainstorming layout, preference structure, and arguments.</p>
                    </div>

                    <div className="space-y-4">
                      <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Proposed Layout & Argument Outline</h4>
                      <div className="space-y-3">
                        {essayResult.outline?.map((section, idx) => (
                          <div key={idx} className="p-3 bg-slate-950/60 border border-slate-900 rounded-xl flex gap-3 items-start">
                            <span className="h-5 w-5 bg-brand-500/10 border border-brand-500/20 text-brand-400 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0">
                              {idx + 1}
                            </span>
                            <p className="text-xs text-slate-300 leading-relaxed">{section}</p>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 border-t border-slate-900 pt-5">
                      <div className="space-y-3">
                        <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Key Points to Highlight</h4>
                        <ul className="space-y-2">
                          {essayResult.talkingPoints?.map((tp, idx) => (
                            <li key={idx} className="text-xs text-slate-300 flex items-start gap-2">
                              <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                              <span>{tp}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="space-y-3">
                        <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Common Clichés to Avoid</h4>
                        <ul className="space-y-2">
                          {essayResult.pitfallsToAvoid?.map((pf, idx) => (
                            <li key={idx} className="text-xs text-slate-300 flex items-start gap-2">
                              <AlertCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
                              <span>{pf}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>

                  </div>
                ) : (
                  <div className="glass-panel p-10 rounded-2xl border border-slate-900 text-center">
                    <FileText className="h-10 w-10 text-slate-700 mx-auto mb-3" />
                    <p className="text-sm text-slate-400 font-semibold">Ready for Statement Coach</p>
                    <p className="text-xs text-slate-500 mt-1">Describe your target branch interest on the left to structure justifications.</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 4. Suggested Matches & Waivers */}
          {activeTab === 'matches' && (
            <div className="space-y-6">
              <div className="flex justify-between items-center flex-wrap gap-4 border-b border-slate-900 pb-4">
                <div>
                  <h2 className="text-lg font-bold text-white">Suggested Indian engineering Matches</h2>
                  <p className="text-xs text-slate-500 mt-0.5">IIT, NIT, and IIIT programs matching your JEE score, home state, and budget.</p>
                </div>
                <button
                  onClick={handleGetMatches}
                  disabled={loading}
                  className="px-4 py-2 bg-brand-600 hover:bg-brand-500 text-white text-xs font-bold rounded-xl transition-all shadow-md flex items-center gap-1.5"
                >
                  {loading ? (
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  ) : 'Suggest Matches'}
                </button>
              </div>

              {matchesResult ? (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 animate-fadeIn">
                  {matchesResult.suggestions?.map((item, idx) => (
                    <div key={idx} className="glass-panel p-5 rounded-2xl border border-slate-900 flex flex-col justify-between">
                      <div className="space-y-3">
                        <div className="p-2 bg-brand-500/10 border border-brand-500/20 text-brand-400 rounded-lg w-max">
                          <GraduationCap className="h-5 w-5" />
                        </div>
                        <div>
                          <h3 className="font-bold text-white text-sm leading-snug">{item.college}</h3>
                          <p className="text-xs text-brand-400 font-semibold mt-0.5">{item.program}</p>
                        </div>
                        <p className="text-xs text-slate-300 leading-relaxed border-t border-slate-900 pt-3">{item.reason}</p>
                      </div>

                      <div className="bg-slate-950/60 border border-slate-900 p-3 rounded-xl mt-4 text-[11px] text-slate-400 leading-normal">
                        <span className="font-bold text-slate-300 block mb-0.5">Matching Waivers / MCM:</span>
                        {item.scholarships}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="glass-panel p-10 rounded-2xl border border-slate-900 text-center">
                  <Sparkles className="h-10 w-10 text-slate-700 mx-auto mb-3" />
                  <p className="text-sm text-slate-400 font-semibold">Suggested Programs & Concessions</p>
                  <p className="text-xs text-slate-500 mt-1">Review personalized cutoffs aligned with JEE ranks.</p>
                </div>
              )}
            </div>
          )}

          {/* 5. Category & Quota Gap Analysis */}
          {activeTab === 'clarify' && (
            <div className="space-y-6">
              <div className="flex justify-between items-center flex-wrap gap-4 border-b border-slate-900 pb-4">
                <div>
                  <h2 className="text-lg font-bold text-white">Counseling Gap Clarifications</h2>
                  <p className="text-xs text-slate-500 mt-0.5">Category quota gaps or board percentage checks JOSAA advisors would inspect.</p>
                </div>
                <button
                  onClick={handleGetClarifications}
                  disabled={loading}
                  className="px-4 py-2 bg-brand-600 hover:bg-brand-500 text-white text-xs font-bold rounded-xl transition-all shadow-md flex items-center gap-1.5"
                >
                  {loading ? (
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  ) : 'Find Counseling Gaps'}
                </button>
              </div>

              {clarifyResult ? (
                <div className="space-y-4 max-w-3xl animate-fadeIn">
                  {clarifyResult.questions?.map((item, idx) => (
                    <div key={idx} className="glass-panel p-4 rounded-xl border border-slate-900 flex gap-4 items-start">
                      <div className="h-6 w-6 bg-brand-500/10 border border-brand-500/20 text-brand-400 rounded-full flex items-center justify-center text-xs font-bold shrink-0">
                        {idx + 1}
                      </div>
                      <div className="space-y-1">
                        <span className="text-[10px] font-bold text-brand-400 uppercase tracking-widest">{item.topic}</span>
                        <p className="text-xs text-slate-200 leading-relaxed font-semibold">{item.question}</p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="glass-panel p-10 rounded-2xl border border-slate-900 text-center">
                  <HelpCircle className="h-10 w-10 text-slate-700 mx-auto mb-3" />
                  <p className="text-sm text-slate-400 font-semibold">Assess counseling Completeness</p>
                  <p className="text-xs text-slate-500 mt-1">Review category quotas, home-state eligibility, or BITSAT scores.</p>
                </div>
              )}
            </div>
          )}

          {/* 6. Preparation Roadmap */}
          {activeTab === 'roadmap' && (
            <div className="space-y-6">
              <div className="flex justify-between items-center flex-wrap gap-4 border-b border-slate-900 pb-4">
                <div>
                  <h2 className="text-lg font-bold text-white">JEE & Board Prep Roadmap</h2>
                  <p className="text-xs text-slate-500 mt-0.5">Month by month action plans for JEE Mains/Advanced and 12th Board.</p>
                </div>
                <button
                  onClick={handleGetRoadmap}
                  disabled={loading}
                  className="px-4 py-2 bg-brand-600 hover:bg-brand-500 text-white text-xs font-bold rounded-xl transition-all shadow-md flex items-center gap-1.5"
                >
                  {loading ? (
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  ) : 'Build JEE Prep Roadmap'}
                </button>
              </div>

              {roadmapResult ? (
                <div className="space-y-6 max-w-3xl animate-fadeIn">
                  {roadmapResult.stages?.map((stage, idx) => (
                    <div key={idx} className="glass-panel p-5 rounded-2xl border border-slate-900 space-y-3 relative">
                      <div className="flex items-center justify-between flex-wrap gap-2 border-b border-slate-900 pb-2.5">
                        <h4 className="font-bold text-slate-200 text-sm">{stage.stageName}</h4>
                        <span className="text-[10px] px-2 py-0.5 bg-brand-500/10 text-brand-400 border border-brand-500/20 rounded font-semibold uppercase">
                          {stage.timeline}
                        </span>
                      </div>
                      
                      <ul className="space-y-2">
                        {stage.actions?.map((act, actIdx) => (
                          <li key={actIdx} className="text-xs text-slate-300 flex items-start gap-2">
                            <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                            <span>{act}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="glass-panel p-10 rounded-2xl border border-slate-900 text-center">
                  <GraduationCap className="h-10 w-10 text-slate-700 mx-auto mb-3" />
                  <p className="text-sm text-slate-400 font-semibold">Generate JEE/Board Roadmap</p>
                  <p className="text-xs text-slate-500 mt-1">Construct study steps leading up to counseling registration.</p>
                </div>
              )}
            </div>
          )}

        </div>
      )}
    </div>
  );
};

export default Advisor;
