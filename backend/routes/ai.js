const express = require('express');
const router = express.Router();
const { GoogleGenerativeAI } = require('@google/generative-ai');
const db = require('../db');
const auth = require('../middleware/auth');

// Initialize Gemini API
const geminiApiKey = process.env.GEMINI_API_KEY;
let genAI;
if (geminiApiKey) {
  genAI = new GoogleGenerativeAI(geminiApiKey);
}

// Helper to get Gemini model
function getModel() {
  if (!genAI) {
    throw new Error('Gemini API key is not configured. Please add GEMINI_API_KEY to your .env file.');
  }
  return genAI.getGenerativeModel({
    model: 'gemini-1.5-flash',
    generationConfig: { responseMimeType: 'application/json' }
  });
}

// 1. Suitability analysis: compares applicant profile with college requirements (JEE / Boards)
router.post('/suitability', auth, async (req, res) => {
  try {
    const { collegeId } = req.body;
    if (!collegeId) {
      return res.status(400).json({ error: 'collegeId is required' });
    }

    // Retrieve applicant profile
    const profileRes = await db.query('SELECT * FROM profiles WHERE user_id = $1', [req.user.id]);
    const profile = profileRes.rows[0];
    if (!profile) {
      return res.status(404).json({ error: 'Please set up your profile first.' });
    }

    // Retrieve college details
    const collegeRes = await db.query('SELECT * FROM colleges WHERE id = $1', [collegeId]);
    const college = collegeRes.rows[0];
    if (!college) {
      return res.status(404).json({ error: 'College not found.' });
    }

    const academic = JSON.parse(profile.academic_history || '{}');
    const interests = JSON.parse(profile.interests || '[]');
    const locations = JSON.parse(profile.preferred_locations || '[]');
    const eligibility = JSON.parse(college.eligibility_criteria || '{}');
    const scholarships = JSON.parse(college.scholarships || '[]');

    // Check cache
    const cachedRes = await db.query('SELECT * FROM ai_analyses WHERE user_id = $1 AND college_id = $2 AND type = \'suitability\'', [req.user.id, collegeId]);
    const cached = cachedRes.rows[0];
    if (cached) {
      return res.json(JSON.parse(cached.content));
    }

    const prompt = `
      You are an expert Indian engineering admissions advisor specialized in JOSAA, CSAB, and BITS counseling.
      Compare this student's academic profile with the college's details and admission criteria.
      
      Student Profile:
      - Full Name: ${profile.full_name}
      - 12th Intermediate Board: ${academic.boardName || 'CBSE'} (${academic.boardMarks}% Marks)
      - JEE Mains Percentile: ${academic.jeePercentile || 'N/A'}%ile
      - JEE Mains Rank: CRL ${academic.jeeRank || 'N/A'}
      - JEE Advanced Rank: CRL ${academic.jeeAdvancedRank || 'Not taken'}
      - BITSAT Score: ${academic.bitsatScore || 'Not taken'}
      - Preferred Branches: ${interests.join(', ')}
      - Home State / Region: ${locations.join(', ') || 'General/All India'}
      - Annual Budget: ₹${profile.budget || 'N/A'} Lakhs/year
      - Target Career Goals: ${profile.career_goals}
      
      College Details:
      - Name: ${college.name}
      - Location: ${college.location}
      - Annual Fees: ₹${(college.fees / 100000).toFixed(2)} Lakhs/year
      - Eligibility Criteria: ${JSON.stringify(eligibility)}
      - Available Scholarships/Waivers: ${JSON.stringify(scholarships)}
      
      Analyze:
      1. Match Percentage (0-100) based on student JEE ranks, BITSAT scores, board marks, budget, and branches.
      2. Key Strengths (e.g. meeting 75% board rule, rank fits cutoffs).
      3. Key Areas of Concern / Gaps (e.g. rank is lower than typical cutoffs, BITSAT score missing, budget limits).
      4. Fee waiver / Scholarship eligibility suggestions (like MCM or income waivers).
      5. Recommendations for counseling strategy (e.g. lock specific branches, target specific rounds).
      6. A brief, prominent disclosure statement: "IMPORTANT: This suitability analysis is an advisory estimation. Seat allocations are controlled solely by JOSAA/CSAB and respective institutional counseling boards."

      Return a JSON object conforming exactly to this structure:
      {
        "matchPercentage": 75,
        "strengths": ["list of strengths"],
        "concerns": ["list of gaps"],
        "scholarshipAdvice": "suggestions regarding fee concessions/scholarships",
        "recommendations": ["step 1", "step 2"],
        "disclosure": "admissions outcomes disclosure statement"
      }
    `;

    const model = getModel();
    const result = await model.generateContent(prompt);
    const responseText = result.response.text();

    // Cache the result
    await db.query(`
      INSERT INTO ai_analyses (user_id, college_id, type, content)
      VALUES ($1, $2, 'suitability', $3)
    `, [req.user.id, collegeId, responseText]);

    res.json(JSON.parse(responseText));
  } catch (error) {
    console.error('AI Suitability Error:', error);
    res.status(500).json({ error: error.message || 'Failed to generate suitability analysis' });
  }
});

// 2. Timeline and milestone generator: JOSAA rounds timeline
router.post('/timeline', auth, async (req, res) => {
  try {
    const { collegeId } = req.body;
    if (!collegeId) {
      return res.status(400).json({ error: 'collegeId is required' });
    }

    const collegeRes = await db.query('SELECT * FROM colleges WHERE id = $1', [collegeId]);
    const college = collegeRes.rows[0];
    if (!college) {
      return res.status(404).json({ error: 'College not found.' });
    }

    // Check cache
    const cachedRes = await db.query('SELECT * FROM ai_analyses WHERE user_id = $1 AND college_id = $2 AND type = \'timeline\'', [req.user.id, collegeId]);
    const cached = cachedRes.rows[0];
    if (cached) {
      return res.json(JSON.parse(cached.content));
    }

    const deadlines = JSON.parse(college.deadlines || '{}');

    const prompt = `
      You are an expert Indian college admissions assistant.
      Create a step-by-step counseling timeline plan with specific deadlines leading up to seat acceptance for ${college.name}.
      
      Target College Counseling Stage:
      - Deadlines/Rounds: ${JSON.stringify(deadlines)}
      
      Generate 4-6 specific preparation milestones (e.g. JOSAA registration, mock seat allocation, locking preferences, payment of seat acceptance fees, physical reporting). For each, give a relative recommendation date (assume current date is today, July 24, 2026).
      
      Return a JSON object conforming exactly to this structure:
      {
        "milestones": [
          { "task": "Task description", "dueDate": "YYYY-MM-DD", "importance": "High/Medium" }
        ],
        "generalTips": "Additional advice on JOSAA slide/float options and document verification"
      }
    `;

    const model = getModel();
    const result = await model.generateContent(prompt);
    const responseText = result.response.text();

    await db.query(`
      INSERT INTO ai_analyses (user_id, college_id, type, content)
      VALUES ($1, $2, 'timeline', $3)
    `, [req.user.id, collegeId, responseText]);

    res.json(JSON.parse(responseText));
  } catch (error) {
    console.error('AI Timeline Error:', error);
    res.status(500).json({ error: error.message || 'Failed to generate application timeline' });
  }
});

// 3. Essay/SOP Brainstorming and branch outline suggestions
router.post('/essays', auth, async (req, res) => {
  try {
    const { collegeId, promptText } = req.body;
    if (!collegeId || !promptText) {
      return res.status(400).json({ error: 'collegeId and promptText are required' });
    }

    const profileRes = await db.query('SELECT * FROM profiles WHERE user_id = $1', [req.user.id]);
    const profile = profileRes.rows[0];
    const academic = profile ? JSON.parse(profile.academic_history || '{}') : {};
    const interests = profile ? JSON.parse(profile.interests || '[]') : [];

    const prompt = `
      You are a writing coach and college admissions advisor.
      The applicant is writing a Statement of Purpose (SOP) or a Branch preference justification for their admission counseling.
      
      Applicant interests: ${interests.join(', ')}
      Applicant career goals: ${profile ? profile.career_goals : ''}
      
      SOP/Essay Topic: "${promptText}"
      
      Brainstorm:
      1. Outline: A structured 3-part layout (Introduction, Body Paragraphs, Conclusion) explaining interest in specific branches (e.g. CSE, ECE) and target goals.
      2. Talking Points: Core engineering achievements or projects the student should highlight.
      3. Pitfalls to Avoid: Common clichés (e.g. "I love computers since childhood") to avoid.
      
      Return a JSON object conforming exactly to this structure:
      {
        "outline": ["Section 1 description", "Section 2 description", "Section 3 description"],
        "talkingPoints": ["Point A", "Point B"],
        "pitfallsToAvoid": ["Mistake X", "Mistake Y"]
      }
    `;

    const model = getModel();
    const result = await model.generateContent(prompt);
    const responseText = result.response.text();

    // Store draft reference in essay_drafts
    await db.query(`
      INSERT INTO essay_drafts (user_id, college_id, prompt, draft_content, ai_feedback)
      VALUES ($1, $2, $3, '', $4)
    `, [req.user.id, collegeId, promptText, responseText]);

    res.json(JSON.parse(responseText));
  } catch (error) {
    console.error('AI Essay Error:', error);
    res.status(500).json({ error: error.message || 'Failed to generate essay feedback' });
  }
});

// 4. Clarification questions based on profile gaps (Category, State quotas, board limits)
router.post('/clarify', auth, async (req, res) => {
  try {
    const profileRes = await db.query('SELECT * FROM profiles WHERE user_id = $1', [req.user.id]);
    const profile = profileRes.rows[0];
    if (!profile) {
      return res.status(404).json({ error: 'Please set up your profile first.' });
    }

    const academic = JSON.parse(profile.academic_history || '{}');
    const interests = JSON.parse(profile.interests || '[]');
    const locations = JSON.parse(profile.preferred_locations || '[]');

    const prompt = `
      You are an Admissions Officer reviewing an Indian student's portfolio.
      Review the details and identify 3-4 specific gaps or preferences you would need to clarify to make the best recommendations.
      
      Profile:
      - 12th Board: ${academic.boardName || 'Not specified'} (${academic.boardMarks || 0}% Marks)
      - JEE Mains Percentile: ${academic.jeePercentile || 'Not specified'}
      - JEE Mains Rank: CRL ${academic.jeeRank || 'Not specified'}
      - JEE Advanced Rank: CRL ${academic.jeeAdvancedRank || 'Not specified'}
      - BITSAT Score: ${academic.bitsatScore || 'Not specified'}
      - Preferred Branches: ${interests.join(', ')}
      - Home State: ${locations.join(', ') || 'Not specified'}
      - Budget: ₹${profile.budget || 0} Lakhs/year
      
      Formulate 3-4 clarification questions. Focus on category status (General/EWS/OBC/SC/ST), eligibility for home-state quotas, BITSAT score availability, and cutoff suitability. For example:
      - "Since you are from Telangana, you get Home State quota for NIT Warangal. Do you want to consider this in your list?"
      - "Your budget is 1 Lakh/year but BITS Pilani fees are 5.5 Lakhs. Will you apply for the BITS MCN scholarship?"
      
      Return a JSON object conforming exactly to this structure:
      {
        "questions": [
          { "id": 1, "topic": "Short topic name", "question": "The question text?" }
        ]
      }
    `;

    const model = getModel();
    const result = await model.generateContent(prompt);
    const responseText = result.response.text();

    res.json(JSON.parse(responseText));
  } catch (error) {
    console.error('AI Clarify Error:', error);
    res.status(500).json({ error: error.message || 'Failed to generate clarification questions' });
  }
});

// 5. General program/match and scholarship suggestions
router.post('/match-suggestions', auth, async (req, res) => {
  try {
    const profileRes = await db.query('SELECT * FROM profiles WHERE user_id = $1', [req.user.id]);
    const profile = profileRes.rows[0];
    if (!profile) {
      return res.status(404).json({ error: 'Please set up your profile first.' });
    }

    const academic = JSON.parse(profile.academic_history || '{}');
    const interests = JSON.parse(profile.interests || '[]');
    const locations = JSON.parse(profile.preferred_locations || '[]');

    const prompt = `
      You are an Indian college matcher. Suggest 3 college/program combinations and scholarship matches suited for this student based on JEE/BITSAT scores.
      
      Profile:
      - Board Marks: ${academic.boardMarks || 0}%
      - JEE Mains CRL: ${academic.jeeRank || 'N/A'}
      - JEE Advanced CRL: ${academic.jeeAdvancedRank || 'N/A'}
      - BITSAT Score: ${academic.bitsatScore || 'N/A'}
      - Annual Budget: ₹${profile.budget || 0} Lakhs/year
      - Target Branches: ${interests.join(', ')}
      - Home Region: ${locations.join(', ')}
      
      Return a JSON object conforming exactly to this structure:
      {
        "suggestions": [
          {
            "college": "University Name (e.g. NIT Trichy)",
            "program": "Major Program Name (e.g. Computer Science Engineering)",
            "reason": "Why this matches their JEE ranks and cutoffs",
            "scholarships": "Potential fee waiver programs to target"
          }
        ]
      }
    `;

    const model = getModel();
    const result = await model.generateContent(prompt);
    const responseText = result.response.text();

    res.json(JSON.parse(responseText));
  } catch (error) {
    console.error('AI Matches Error:', error);
    res.status(500).json({ error: error.message || 'Failed to generate match suggestions' });
  }
});

// 6. Roadmap: Multi-year/monthly high school prep roadmap (IIT-JEE prep stages)
router.post('/roadmap', auth, async (req, res) => {
  try {
    const profileRes = await db.query('SELECT * FROM profiles WHERE user_id = $1', [req.user.id]);
    const profile = profileRes.rows[0];
    if (!profile) {
      return res.status(404).json({ error: 'Please set up your profile first.' });
    }

    const academic = JSON.parse(profile.academic_history || '{}');
    const interests = JSON.parse(profile.interests || '[]');

    const prompt = `
      You are an admissions advisor. Create a personalized preparation roadmap for IIT-JEE/BITSAT and Class 12 board preparations.
      
      Student State:
      - Target Graduation: Year ${academic.graduationYear || 2027}
      - Academic Major Target: ${interests.join(', ') || 'Engineering'}
      
      Provide 4 stages of development (Concept Building (Class 11), Mock Exams & Boards (Class 12), JEE Mains & Advanced Phase, and JOSAA counseling prep) with key actions for each stage.
      
      Return a JSON object conforming exactly to this structure:
      {
        "stages": [
          {
            "stageName": "Stage Title",
            "timeline": "e.g., Class 11 Fall, Class 12 Spring",
            "actions": ["action item 1", "action item 2"]
          }
        ]
      }
    `;

    const model = getModel();
    const result = await model.generateContent(prompt);
    const responseText = result.response.text();

    res.json(JSON.parse(responseText));
  } catch (error) {
    console.error('AI Roadmap Error:', error);
    res.status(500).json({ error: error.message || 'Failed to generate preparation roadmap' });
  }
});

// Export helper to reload Gemini API if key is updated at runtime
router.post('/reload-key', (req, res) => {
  const { apiKey } = req.body;
  if (apiKey) {
    genAI = new GoogleGenerativeAI(apiKey);
    return res.json({ message: 'Gemini API key reloaded successfully.' });
  }
  res.status(400).json({ error: 'apiKey is required.' });
});

module.exports = router;
