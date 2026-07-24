import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { 
  History as HistIcon, Award, FileText, CheckCircle2, 
  MapPin, DollarSign, Calendar, Clock, MessageSquare, AlertCircle
} from 'lucide-react';

const History = () => {
  const { user } = useAuth();
  const [shortlist, setShortlist] = useState([]);
  const [counselorNotes, setCounselorNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchHistoryData();
  }, [user]);

  const fetchHistoryData = async () => {
    setLoading(true);
    try {
      const [shortlistRes, notesRes] = await Promise.all([
        axios.get('/api/colleges/shortlist'),
        axios.get(`/api/colleges/counselor-notes/${user.id}`)
      ]);
      setShortlist(shortlistRes.data);
      setCounselorNotes(notesRes.data);
    } catch (err) {
      console.error(err);
      setError('Failed to retrieve history logs.');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <div className="w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  // Filter completed or submitted applications to show submission milestones
  const activeApplications = shortlist.filter(item => 
    ['applying', 'submitted', 'interviewing', 'accepted', 'rejected', 'enrolled'].includes(item.status)
  );

  return (
    <div className="max-w-4xl mx-auto space-y-8 animate-fadeIn">
      {/* Title */}
      <div className="flex items-center gap-3 border-b border-slate-900 pb-5">
        <div className="p-3 bg-brand-500/10 rounded-2xl text-brand-400">
          <HistIcon className="h-6 w-6" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-white">Application History & Logs</h1>
          <p className="text-xs text-slate-500 mt-1">Track submissions, scholarship outcomes, decisions, and counselor advice.</p>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-sm flex items-start gap-3">
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Submission Logs (Left Column) */}
        <div className="lg:col-span-2 space-y-6">
          <div className="glass-panel p-6 rounded-2xl border border-slate-900 space-y-5">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <CheckCircle2 className="h-4.5 w-4.5 text-brand-400" />
              <span>Application Pipelines</span>
            </h2>

            {activeApplications.length === 0 ? (
              <div className="text-center py-8 bg-slate-900/10 border border-dashed border-slate-900 rounded-xl">
                <p className="text-xs text-slate-500">No applications initiated yet.</p>
                <p className="text-[10px] text-slate-600 mt-0.5">Toggle statuses on the dashboard to start logging submission states.</p>
              </div>
            ) : (
              <div className="relative border-l border-slate-900 pl-6 ml-3 space-y-6">
                {activeApplications.map((item) => (
                  <div key={item.id} className="relative">
                    {/* Status Dot */}
                    <div className={`absolute -left-[31px] top-1.5 w-4 h-4 border-4 border-slate-950 rounded-full ${
                      item.status === 'accepted' || item.status === 'enrolled' 
                        ? 'bg-emerald-500' 
                        : item.status === 'rejected'
                        ? 'bg-rose-500'
                        : 'bg-brand-500'
                    }`}></div>

                    <div className="p-4 bg-slate-950/40 border border-slate-900 rounded-xl space-y-3">
                      <div className="flex justify-between items-start flex-wrap gap-2">
                        <div>
                          <h3 className="font-bold text-slate-200 text-sm">{item.name}</h3>
                          <p className="text-[10px] text-slate-500 flex items-center gap-1 mt-0.5">
                            <MapPin className="h-3 w-3" /> {item.location}
                          </p>
                        </div>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded border uppercase tracking-wider ${
                          item.status === 'accepted' || item.status === 'enrolled'
                            ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
                            : item.status === 'rejected'
                            ? 'bg-rose-500/10 border-rose-500/20 text-rose-400'
                            : 'bg-brand-500/10 border-brand-500/20 text-brand-400'
                        }`}>
                          {item.status}
                        </span>
                      </div>

                      <div className="border-t border-slate-900/60 pt-2.5 flex flex-wrap gap-x-4 gap-y-1.5 text-[10px] text-slate-400">
                        <span className="flex items-center gap-1">
                          <DollarSign className="h-3.5 w-3.5" /> Fees: ${item.fees.toLocaleString()}/yr
                        </span>
                        {item.deadlines.regularDecision && (
                          <span className="flex items-center gap-1">
                            <Calendar className="h-3.5 w-3.5" /> Deadline: {item.deadlines.regularDecision}
                          </span>
                        )}
                        <span className="flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" /> Logged: {new Date(item.created_at).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Counselor Guidance Notes (Right Column) */}
        <div className="lg:col-span-1 space-y-6">
          <div className="glass-panel p-6 rounded-2xl border border-slate-900 space-y-4">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <MessageSquare className="h-4.5 w-4.5 text-brand-400" />
              <span>Counselor Feedback</span>
            </h2>

            {counselorNotes.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-6">No advisor notes recorded yet.</p>
            ) : (
              <div className="space-y-4 max-h-[450px] overflow-y-auto pr-1">
                {counselorNotes.map((note) => (
                  <div key={note.id} className="p-3 bg-slate-950/60 border border-slate-900 rounded-xl space-y-2">
                    <p className="text-[11px] text-slate-300 leading-normal">{note.note_content}</p>
                    <div className="flex justify-between items-center text-[9px] text-slate-500 border-t border-slate-900/40 pt-1.5">
                      <span>Advisor: {note.counselor_email.split('@')[0]}</span>
                      <span>{new Date(note.created_at).toLocaleDateString()}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
};

export default History;
