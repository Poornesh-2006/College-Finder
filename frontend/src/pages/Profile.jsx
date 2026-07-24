import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { Save, AlertCircle, CheckCircle2, User, BookOpen, GraduationCap, DollarSign } from 'lucide-react';

const Profile = () => {
  const { user, refreshUser } = useAuth();
  
  // Indian Academic Fields
  const [fullName, setFullName] = useState('');
  const [boardMarks, setBoardMarks] = useState(75.0);
  const [boardName, setBoardName] = useState('CBSE');
  const [jeePercentile, setJeePercentile] = useState('');
  const [jeeRank, setJeeRank] = useState('');
  const [jeeAdvancedRank, setJeeAdvancedRank] = useState('');
  const [bitsatScore, setBitsatScore] = useState('');
  const [graduationYear, setGraduationYear] = useState(new Date().getFullYear() + 1);
  const [budget, setBudget] = useState(2); // in Lakhs INR
  const [careerGoals, setCareerGoals] = useState('');
  
  // Preferred regions and branches
  const [selectedInterests, setSelectedInterests] = useState([]);
  const [selectedLocations, setSelectedLocations] = useState([]);

  // States
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Options
  const branchesOptions = ['Computer Science (CSE)', 'Electronics (ECE)', 'Electrical (EEE)', 'Mechanical (ME)', 'Civil Engineering', 'Chemical Engineering', 'Aerospace Engineering', 'Information Technology (IT)'];
  const regionsOptions = ['South India', 'North India', 'West India', 'East India', 'Central India'];

  // Load existing profile values
  useEffect(() => {
    if (user?.profile) {
      const p = user.profile;
      const acad = p.academic_history || {};
      
      setFullName(p.full_name || '');
      setBoardMarks(acad.boardMarks !== undefined ? acad.boardMarks : 75.0);
      setBoardName(acad.boardName || 'CBSE');
      setJeePercentile(acad.jeePercentile || '');
      setJeeRank(acad.jeeRank || '');
      setJeeAdvancedRank(acad.jeeAdvancedRank || '');
      setBitsatScore(acad.bitsatScore || '');
      setGraduationYear(acad.graduationYear || new Date().getFullYear() + 1);
      setBudget(p.budget !== undefined ? p.budget : 2);
      setCareerGoals(p.career_goals || '');
      setSelectedInterests(p.interests || []);
      setSelectedLocations(p.preferred_locations || []);
    }
  }, [user]);

  const toggleInterest = (interest) => {
    setSelectedInterests(prev => 
      prev.includes(interest) ? prev.filter(i => i !== interest) : [...prev, interest]
    );
  };

  const toggleLocation = (loc) => {
    setSelectedLocations(prev => 
      prev.includes(loc) ? prev.filter(l => l !== loc) : [...prev, loc]
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);

    const parsedBoardMarks = parseFloat(boardMarks);
    if (isNaN(parsedBoardMarks) || parsedBoardMarks < 0 || parsedBoardMarks > 100) {
      setError('Intermediate Board Marks must be a percentage between 0 and 100');
      setLoading(false);
      return;
    }

    try {
      await axios.put('/api/profile', {
        full_name: fullName,
        academic_history: {
          boardMarks: parsedBoardMarks,
          boardName,
          jeePercentile: jeePercentile ? parseFloat(jeePercentile) : null,
          jeeRank: jeeRank ? parseInt(jeeRank) : null,
          jeeAdvancedRank: jeeAdvancedRank ? parseInt(jeeAdvancedRank) : null,
          bitsatScore: bitsatScore ? parseInt(bitsatScore) : null,
          graduationYear: parseInt(graduationYear),
          curriculum: `Indian Board (${boardName})`
        },
        interests: selectedInterests,
        preferred_locations: selectedLocations,
        budget: parseFloat(budget) || 0,
        career_goals: careerGoals
      });

      setSuccess('Profile updated successfully!');
      await refreshUser();
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.error || 'Failed to update profile.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8 animate-fadeIn">
      {/* Messages */}
      {error && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-sm flex items-start gap-3">
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}
      {success && (
        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-sm flex items-start gap-3">
          <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5" />
          <span>{success}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-8">
        
        {/* Profile Details Block */}
        <div className="glass-panel rounded-2xl p-6 border border-slate-900 space-y-6">
          <div className="flex items-center gap-2.5 border-b border-slate-900 pb-4">
            <div className="p-2 bg-brand-500/10 rounded-lg text-brand-400">
              <User className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white">General Information</h2>
              <p className="text-xs text-slate-500 mt-0.5">Basic details to personalize your advisor matches.</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider">Student Full Name</label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Poornesh Kumar"
                className="w-full px-4 py-2.5 bg-slate-950 border border-slate-900 rounded-xl text-sm text-slate-200 focus:outline-none focus:border-brand-500/40"
                required
              />
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider">Admission Year</label>
              <input
                type="number"
                value={graduationYear}
                onChange={(e) => setGraduationYear(e.target.value)}
                placeholder="e.g. 2026"
                className="w-full px-4 py-2.5 bg-slate-950 border border-slate-900 rounded-xl text-sm text-slate-200 focus:outline-none focus:border-brand-500/40"
                required
              />
            </div>
          </div>
        </div>

        {/* Indian Academics Block */}
        <div className="glass-panel rounded-2xl p-6 border border-slate-900 space-y-6">
          <div className="flex items-center gap-2.5 border-b border-slate-900 pb-4">
            <div className="p-2 bg-brand-500/10 rounded-lg text-brand-400">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white">Indian Board & Entrance Exam Results</h2>
              <p className="text-xs text-slate-500 mt-0.5">JEE percentile, rank, and Class 12 marks are used for seat suitability.</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider">12th Intermediate Board (%)</label>
              <input
                type="number"
                step="0.1"
                min="0"
                max="100"
                value={boardMarks}
                onChange={(e) => setBoardMarks(e.target.value)}
                placeholder="e.g. 92.5"
                className="w-full px-4 py-2.5 bg-slate-950 border border-slate-900 rounded-xl text-sm text-slate-200 focus:outline-none focus:border-brand-500/40"
                required
              />
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider">Board Name</label>
              <select
                value={boardName}
                onChange={(e) => setBoardName(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-950 border border-slate-900 rounded-xl text-sm text-slate-200 focus:outline-none focus:border-brand-500/40"
              >
                <option value="CBSE">CBSE Board</option>
                <option value="ICSE / ISC">ICSE / ISC Board</option>
                <option value="State Board (TS / AP)">State Board (TS / AP)</option>
                <option value="State Board (Other)">State Board (Other)</option>
              </select>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider">JEE Mains Percentile</label>
              <input
                type="number"
                step="0.0001"
                value={jeePercentile}
                onChange={(e) => setJeePercentile(e.target.value)}
                placeholder="e.g. 98.45"
                className="w-full px-4 py-2.5 bg-slate-950 border border-slate-900 rounded-xl text-sm text-slate-200 focus:outline-none focus:border-brand-500/40"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider">JEE Mains CRL Rank</label>
              <input
                type="number"
                value={jeeRank}
                onChange={(e) => setJeeRank(e.target.value)}
                placeholder="e.g. 15000"
                className="w-full px-4 py-2.5 bg-slate-950 border border-slate-900 rounded-xl text-sm text-slate-200 focus:outline-none focus:border-brand-500/40"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider">JEE Advanced CRL Rank (Optional)</label>
              <input
                type="number"
                value={jeeAdvancedRank}
                onChange={(e) => setJeeAdvancedRank(e.target.value)}
                placeholder="e.g. 4500"
                className="w-full px-4 py-2.5 bg-slate-950 border border-slate-900 rounded-xl text-sm text-slate-200 focus:outline-none focus:border-brand-500/40"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider">BITSAT Score (Optional)</label>
              <input
                type="number"
                value={bitsatScore}
                onChange={(e) => setBitsatScore(e.target.value)}
                placeholder="e.g. 310"
                className="w-full px-4 py-2.5 bg-slate-950 border border-slate-900 rounded-xl text-sm text-slate-200 focus:outline-none focus:border-brand-500/40"
              />
            </div>
          </div>
        </div>

        {/* Preferences & Indian Finance Block */}
        <div className="glass-panel rounded-2xl p-6 border border-slate-900 space-y-6">
          <div className="flex items-center gap-2.5 border-b border-slate-900 pb-4">
            <div className="p-2 bg-brand-500/10 rounded-lg text-brand-400">
              <DollarSign className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white">Preferences & Counseling Budget</h2>
              <p className="text-xs text-slate-500 mt-0.5">Preferences assist in matching JOSAA streams and BITS iterations.</p>
            </div>
          </div>

          <div className="space-y-5">
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider">Annual Education Budget (₹ Lakhs Per Year)</label>
              <input
                type="number"
                step="0.1"
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                placeholder="e.g. 2.5"
                className="w-full px-4 py-2.5 bg-slate-950 border border-slate-900 rounded-xl text-sm text-slate-200 focus:outline-none focus:border-brand-500/40"
                required
              />
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider">Preferred Regions in India</label>
              <div className="flex flex-wrap gap-2 pt-1">
                {regionsOptions.map(loc => (
                  <button
                    key={loc}
                    type="button"
                    onClick={() => toggleLocation(loc)}
                    className={`px-3.5 py-1.5 rounded-xl border text-xs font-medium transition-all ${
                      selectedLocations.includes(loc)
                        ? 'bg-brand-500/10 border-brand-500 text-brand-400'
                        : 'bg-slate-900/40 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {loc}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider">Preferred Engineering Branches</label>
              <div className="flex flex-wrap gap-2 pt-1">
                {branchesOptions.map(interest => (
                  <button
                    key={interest}
                    type="button"
                    onClick={() => toggleInterest(interest)}
                    className={`px-3.5 py-1.5 rounded-xl border text-xs font-medium transition-all ${
                      selectedInterests.includes(interest)
                        ? 'bg-brand-500/10 border-brand-500 text-brand-400'
                        : 'bg-slate-900/40 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {interest}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider">Career Goals & Aspirations</label>
              <textarea
                value={careerGoals}
                onChange={(e) => setCareerGoals(e.target.value)}
                placeholder="Describe your engineering and long term aspirations (e.g. Specialize in Artificial Intelligence, clear Civil Services, join PSU)..."
                rows="3"
                className="w-full p-3 bg-slate-950 border border-slate-900 rounded-xl text-xs text-slate-300 placeholder-slate-600 focus:outline-none focus:border-brand-500/40"
              />
            </div>
          </div>
        </div>

        {/* Submit button */}
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={loading}
            className="flex items-center gap-1.5 px-6 py-3 bg-brand-600 hover:bg-brand-500 text-white rounded-xl font-bold transition-all disabled:opacity-50 shadow-lg shadow-brand-600/10"
          >
            {loading ? (
              <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
            ) : (
              <>
                <Save className="h-4.5 w-4.5" />
                <span>Save Profile Information</span>
              </>
            )}
          </button>
        </div>

      </form>
    </div>
  );
};

export default Profile;
