const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { z } = require('zod');
const db = require('../db');
const auth = require('../middleware/auth');

const JWT_SECRET = process.env.JWT_SECRET || 'fallback_secret_for_local_development_only';

// Validation schemas
const registerSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  role: z.enum(['applicant', 'counsellor']).default('applicant')
});

const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string()
});

// Register route
router.post('/register', async (req, res) => {
  try {
    const data = registerSchema.parse(req.body);
    const existingRes = await db.query('SELECT id FROM users WHERE email = $1', [data.email]);
    const existing = existingRes.rows[0];
    
    if (existing) {
      return res.status(400).json({ error: 'Email already registered' });
    }

    const salt = bcrypt.genSaltSync(10);
    const passwordHash = bcrypt.hashSync(data.password, salt);

    // Run in transaction to insert user and empty profile together
    const userId = await db.transaction(async (client) => {
      const userResult = await client.query(
        'INSERT INTO users (email, password_hash, role) VALUES ($1, $2, $3) RETURNING id',
        [data.email, passwordHash, data.role]
      );

      const uId = userResult.rows[0].id;

      // Seed an empty profile for the user
      await client.query(
        `INSERT INTO profiles (user_id, full_name, academic_history, interests, preferred_locations, budget, career_goals) 
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          uId,
          data.email.split('@')[0], // Default name
          JSON.stringify({ gpa: 4.0, satScore: null, actScore: null, ieltsScore: null, graduationYear: new Date().getFullYear() + 1, curriculum: 'High School' }),
          JSON.stringify([]),
          JSON.stringify([]),
          50000,
          ''
        ]
      );

      return uId;
    });

    const token = jwt.sign({ id: userId, email: data.email, role: data.role }, JWT_SECRET, { expiresIn: '7d' });

    res.status(201).json({
      token,
      user: { id: userId, email: data.email, role: data.role }
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.errors[0].message });
    }
    console.error('Registration error:', error);
    res.status(500).json({ error: 'Server error during registration' });
  }
});

// Login route
router.post('/login', async (req, res) => {
  try {
    const data = loginSchema.parse(req.body);
    const userRes = await db.query('SELECT * FROM users WHERE email = $1', [data.email]);
    const user = userRes.rows[0];
    
    if (!user || !bcrypt.compareSync(data.password, user.password_hash)) {
      return res.status(400).json({ error: 'Invalid email or password' });
    }

    const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, JWT_SECRET, { expiresIn: '7d' });

    res.json({
      token,
      user: { id: user.id, email: user.email, role: user.role }
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.errors[0].message });
    }
    console.error('Login error:', error);
    res.status(500).json({ error: 'Server error during login' });
  }
});

// Get current user route (protected)
router.get('/me', auth, async (req, res) => {
  try {
    const profileRes = await db.query('SELECT * FROM profiles WHERE user_id = $1', [req.user.id]);
    const profile = profileRes.rows[0];
    
    res.json({
      id: req.user.id,
      email: req.user.email,
      role: req.user.role,
      profile: profile ? {
        ...profile,
        academic_history: JSON.parse(profile.academic_history || '{}'),
        interests: JSON.parse(profile.interests || '[]'),
        preferred_locations: JSON.parse(profile.preferred_locations || '[]')
      } : null
    });
  } catch (error) {
    console.error('Fetch user details error:', error);
    res.status(500).json({ error: 'Server error retrieving details' });
  }
});

module.exports = router;
