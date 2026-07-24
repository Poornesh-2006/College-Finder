const express = require('express');
const router = express.Router();
const db = require('../db');
const auth = require('../middleware/auth');
const { z } = require('zod');

const profileUpdateSchema = z.object({
  full_name: z.string().min(1, 'Name cannot be empty'),
  academic_history: z.object({
    gpa: z.number().min(0).max(5),
    satScore: z.number().nullable().optional(),
    actScore: z.number().nullable().optional(),
    ieltsScore: z.number().nullable().optional(),
    graduationYear: z.number(),
    curriculum: z.string()
  }),
  interests: z.array(z.string()),
  preferred_locations: z.array(z.string()),
  budget: z.number().min(0),
  career_goals: z.string().optional()
});

// GET current applicant profile
router.get('/', auth, async (req, res) => {
  try {
    const profileRes = await db.query('SELECT * FROM profiles WHERE user_id = $1', [req.user.id]);
    const profile = profileRes.rows[0];
    if (!profile) {
      return res.status(404).json({ error: 'Profile not found' });
    }

    res.json({
      ...profile,
      academic_history: JSON.parse(profile.academic_history || '{}'),
      interests: JSON.parse(profile.interests || '[]'),
      preferred_locations: JSON.parse(profile.preferred_locations || '[]')
    });
  } catch (error) {
    console.error('Fetch profile error:', error);
    res.status(500).json({ error: 'Server error retrieving profile' });
  }
});

// PUT update current applicant profile
router.put('/', auth, async (req, res) => {
  try {
    const data = profileUpdateSchema.parse(req.body);
    
    await db.query(`
      UPDATE profiles
      SET full_name = $1, academic_history = $2, interests = $3, preferred_locations = $4, budget = $5, career_goals = $6
      WHERE user_id = $7
    `, [
      data.full_name,
      JSON.stringify(data.academic_history),
      JSON.stringify(data.interests),
      JSON.stringify(data.preferred_locations),
      data.budget,
      data.career_goals || '',
      req.user.id
    ]);

    res.json({ message: 'Profile updated successfully' });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.errors[0].message });
    }
    console.error('Update profile error:', error);
    res.status(500).json({ error: 'Server error updating profile' });
  }
});

// GET list of all applicants (for counsellors)
router.get('/applicants', auth, async (req, res) => {
  try {
    if (req.user.role !== 'counsellor' && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Access denied: Counselors only' });
    }

    const applicantsRes = await db.query(`
      SELECT users.id, users.email, profiles.full_name, profiles.academic_history, profiles.career_goals
      FROM users
      JOIN profiles ON users.id = profiles.user_id
      WHERE users.role = 'applicant'
    `);
    const applicants = applicantsRes.rows;

    const formattedApplicants = applicants.map(app => ({
      ...app,
      academic_history: JSON.parse(app.academic_history || '{}')
    }));

    res.json(formattedApplicants);
  } catch (error) {
    console.error('Fetch applicants error:', error);
    res.status(500).json({ error: 'Server error fetching applicants list' });
  }
});

// GET single applicant profile (for counsellors)
router.get('/applicant/:id', auth, async (req, res) => {
  try {
    if (req.user.role !== 'counsellor' && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Access denied' });
    }

    const applicantId = req.params.id;
    const profileRes = await db.query('SELECT * FROM profiles WHERE user_id = $1', [applicantId]);
    const profile = profileRes.rows[0];
    if (!profile) {
      return res.status(404).json({ error: 'Applicant profile not found' });
    }

    const userRes = await db.query('SELECT email FROM users WHERE id = $1', [applicantId]);
    const user = userRes.rows[0];

    res.json({
      ...profile,
      email: user ? user.email : '',
      academic_history: JSON.parse(profile.academic_history || '{}'),
      interests: JSON.parse(profile.interests || '[]'),
      preferred_locations: JSON.parse(profile.preferred_locations || '[]')
    });
  } catch (error) {
    console.error('Fetch applicant profile error:', error);
    res.status(500).json({ error: 'Server error fetching applicant details' });
  }
});

module.exports = router;
