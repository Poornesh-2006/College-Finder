const { Pool } = require('pg');
require('dotenv').config();

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  console.warn('\x1b[33m%s\x1b[0m', 'WARNING: DATABASE_URL is not set in your environment variables. Database operations will fail.');
}

const pool = new Pool({
  connectionString,
  ssl: connectionString && connectionString.includes('localhost') ? false : {
    rejectUnauthorized: false
  }
});

// Helper transaction executor
const transaction = async (callback) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
};

const initDb = async () => {
  if (!connectionString) return;
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        email VARCHAR(255) UNIQUE NOT NULL,
        password_hash VARCHAR(255) NOT NULL,
        role VARCHAR(50) NOT NULL DEFAULT 'applicant',
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS profiles (
        id SERIAL PRIMARY KEY,
        user_id INTEGER UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        full_name VARCHAR(255),
        academic_history TEXT, -- JSON string
        interests TEXT, -- JSON string
        preferred_locations TEXT, -- JSON string
        budget INTEGER,
        career_goals TEXT,
        counselor_id INTEGER REFERENCES users(id) ON DELETE SET NULL
      );

      CREATE TABLE IF NOT EXISTS colleges (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) UNIQUE NOT NULL,
        location VARCHAR(255) NOT NULL,
        eligibility_criteria TEXT, -- JSON string
        fees INTEGER,
        deadlines TEXT, -- JSON string
        documents_required TEXT, -- JSON string
        scholarships TEXT, -- JSON string
        admission_stages TEXT -- JSON string
      );

      CREATE TABLE IF NOT EXISTS shortlists (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        college_id INTEGER NOT NULL REFERENCES colleges(id) ON DELETE CASCADE,
        status VARCHAR(50) NOT NULL DEFAULT 'shortlisted',
        archived INTEGER DEFAULT 0,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT unique_user_college UNIQUE(user_id, college_id)
      );

      CREATE TABLE IF NOT EXISTS checklists (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        college_id INTEGER NOT NULL REFERENCES colleges(id) ON DELETE CASCADE,
        task_name VARCHAR(255) NOT NULL,
        due_date VARCHAR(50),
        is_completed INTEGER DEFAULT 0,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS essay_drafts (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        college_id INTEGER NOT NULL REFERENCES colleges(id) ON DELETE CASCADE,
        prompt TEXT NOT NULL,
        draft_content TEXT,
        ai_feedback TEXT,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS counselor_notes (
        id SERIAL PRIMARY KEY,
        applicant_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        counselor_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        note_content TEXT NOT NULL,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS ai_analyses (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        college_id INTEGER REFERENCES colleges(id) ON DELETE CASCADE,
        type VARCHAR(50) NOT NULL,
        content TEXT NOT NULL,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Check if old international seed data is present, clear it to force-reseed
    const checkOldRes = await pool.query("SELECT id FROM colleges WHERE name = 'Stanford University'");
    if (checkOldRes.rows.length > 0) {
      console.log('Clearing old international colleges seed data...');
      await pool.query('DELETE FROM colleges');
    }

    // Seed data
    const checkRes = await pool.query('SELECT COUNT(*) as count FROM colleges');
    const count = parseInt(checkRes.rows[0].count);
    if (count === 0) {
      const initialColleges = [
        {
          name: 'Indian Institute of Technology (IIT) Bombay',
          location: 'Mumbai, Maharashtra, India',
          eligibility_criteria: JSON.stringify({ minBoardPercent: 75, jeeAdvancedRank: 2000, mainTest: 'JEE Advanced' }),
          fees: 220000,
          deadlines: JSON.stringify({ earlyAction: null, regularDecision: 'JOSAA Round 1' }),
          documents_required: JSON.stringify(['Class 10 Marksheet', 'Class 12 Intermediate Certificate', 'JEE Advanced Admit Card', 'JEE Advanced Scorecard', 'Category Certificate (if applicable)', 'Medical Certificate']),
          scholarships: JSON.stringify([{ name: 'IITB Merit-cum-Means', amount: 150000, criteria: 'Family Income < 5 Lakhs' }]),
          admission_stages: JSON.stringify(['JEE Mains Qualification', 'JEE Advanced Examination', 'JOSAA Counseling Rounds', 'Document Verification'])
        },
        {
          name: 'Indian Institute of Technology (IIT) Madras',
          location: 'Chennai, Tamil Nadu, India',
          eligibility_criteria: JSON.stringify({ minBoardPercent: 75, jeeAdvancedRank: 2500, mainTest: 'JEE Advanced' }),
          fees: 215000,
          deadlines: JSON.stringify({ earlyAction: null, regularDecision: 'JOSAA Round 1' }),
          documents_required: JSON.stringify(['Class 10 Marksheet', 'Class 12 Intermediate Certificate', 'JEE Advanced Scorecard', 'JOSAA Seat Acceptance Letter', 'Income Certificate']),
          scholarships: JSON.stringify([{ name: 'IITM Financial Assistance', amount: 100000, criteria: 'Need-based' }]),
          admission_stages: JSON.stringify(['JEE Advanced Examination', 'JOSAA Allocation Rounds', 'Institute Physical Reporting'])
        },
        {
          name: 'National Institute of Technology (NIT) Trichy',
          location: 'Tiruchirappalli, Tamil Nadu, India',
          eligibility_criteria: JSON.stringify({ minBoardPercent: 75, jeeMainsRank: 12000, mainTest: 'JEE Mains' }),
          fees: 145000,
          deadlines: JSON.stringify({ earlyAction: null, regularDecision: 'JOSAA / CSAB Spot Round' }),
          documents_required: JSON.stringify(['Class 10 Marksheet', 'Class 12 Marksheet', 'JEE Mains Admit Card', 'JEE Mains Scorecard', 'State of Eligibility Proof']),
          scholarships: JSON.stringify([{ name: 'NITT Merit Scholarship', amount: 100000, criteria: 'Family Income < 1 Lakh (Full tuition waiver)' }]),
          admission_stages: JSON.stringify(['JEE Mains Examination', 'JOSAA Registration & Locking', 'CSAB Spot Counseling'])
        },
        {
          name: 'BITS Pilani',
          location: 'Pilani, Rajasthan, India',
          eligibility_criteria: JSON.stringify({ minBoardPercent: 75, bitsatScore: 290, mainTest: 'BITSAT' }),
          fees: 550000,
          deadlines: JSON.stringify({ earlyAction: null, regularDecision: 'BITS Admission Window' }),
          documents_required: JSON.stringify(['Class 12 Detailed Marksheet', 'BITSAT Hall Ticket', 'BITSAT Scorecard', 'Medical Fitness Certificate']),
          scholarships: JSON.stringify([{ name: 'BITS Merit-cum-Need', amount: 400000, criteria: 'BITSAT Score > 300 + Income slab limits' }]),
          admission_stages: JSON.stringify(['BITSAT Online Test', 'BITS Direct Preference Form', 'BITS Iteration Rounds'])
        },
        {
          name: 'International Institute of Information Technology (IIIT) Hyderabad',
          location: 'Hyderabad, Telangana, India',
          eligibility_criteria: JSON.stringify({ minBoardPercent: 60, jeeMainsPercentile: 99.4, mainTest: 'JEE Mains / UGEE' }),
          fees: 360000,
          deadlines: JSON.stringify({ earlyAction: null, regularDecision: 'IIITH Portal Deadline' }),
          documents_required: JSON.stringify(['Class 10 Marksheet', 'Class 12 Marksheet', 'JEE Mains Scorecard']),
          scholarships: JSON.stringify([{ name: 'Pratibha Tuition Waiver', amount: 180000, criteria: 'JEE Mains Rank < 1000' }]),
          admission_stages: JSON.stringify(['IIITH Portal Application', 'Rank-based Merit list release', 'Seat Booking'])
        },
        {
          name: 'Vellore Institute of Technology (VIT)',
          location: 'Vellore, Tamil Nadu, India',
          eligibility_criteria: JSON.stringify({ minBoardPercent: 60, viteeeRank: 25000, mainTest: 'VITEEE' }),
          fees: 198000,
          deadlines: JSON.stringify({ earlyAction: null, regularDecision: 'VITEEE Counseling Weeks' }),
          documents_required: JSON.stringify(['Class 12 Admit Card', 'Class 12 Board Results', 'VITEEE Rank Card', 'Transfer Certificate']),
          scholarships: JSON.stringify([{ name: 'GV School Development Program', amount: 198000, criteria: 'State Board/CBSE Toppers' }]),
          admission_stages: JSON.stringify(['VITEEE Computer Based Test', 'VIT Online Counseling Category Allocation', 'Hostel Booking'])
        },
        {
          name: 'Delhi Technological University (DTU)',
          location: 'New Delhi, Delhi, India',
          eligibility_criteria: JSON.stringify({ minBoardPercent: 60, jeeMainsRank: 22000, mainTest: 'JEE Mains' }),
          fees: 219000,
          deadlines: JSON.stringify({ earlyAction: null, regularDecision: 'JAC Delhi Counseling' }),
          documents_required: JSON.stringify(['Class 10 Marksheet', 'Class 12 Board marksheet', 'JEE Mains Scorecard', 'Delhi Region Domicile Proof']),
          scholarships: JSON.stringify([{ name: 'DTU Fee Concession', amount: 150000, criteria: 'Orphaned/Single Parent or Low Income' }]),
          admission_stages: JSON.stringify(['JEE Mains Exam', 'JAC Delhi Joint Counseling Registration', 'JAC Document Verification'])
        }
      ];

      for (const college of initialColleges) {
        await pool.query(`
          INSERT INTO colleges (name, location, eligibility_criteria, fees, deadlines, documents_required, scholarships, admission_stages)
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        `, [
          college.name,
          college.location,
          college.eligibility_criteria,
          college.fees,
          college.deadlines,
          college.documents_required,
          college.scholarships,
          college.admission_stages
        ]);
      }
      console.log('Seeded database with Indian colleges list.');
    }
  } catch (err) {
    console.error('Failed to initialize database tables:', err);
  }
};

module.exports = {
  pool,
  query: (text, params) => pool.query(text, params),
  transaction,
  initDb
};
