const express = require('express');
const router = express.Router();
const db = require('../db');
const auth = require('../middleware/auth');

// GET all colleges (with optional search query)
router.get('/', auth, async (req, res) => {
  try {
    const { search, maxFees, location } = req.query;
    let query = 'SELECT * FROM colleges WHERE 1=1';
    const params = [];
    let pIndex = 1;

    if (search) {
      query += ` AND (name ILIKE $${pIndex} OR location ILIKE $${pIndex + 1})`;
      params.push(`%${search}%`, `%${search}%`);
      pIndex += 2;
    }

    if (maxFees) {
      query += ` AND fees <= $${pIndex}`;
      params.push(Number(maxFees));
      pIndex += 1;
    }

    if (location) {
      query += ` AND location ILIKE $${pIndex}`;
      params.push(`%${location}%`);
      pIndex += 1;
    }

    const collegesRes = await db.query(query, params);
    const colleges = collegesRes.rows;

    const formattedColleges = colleges.map(col => ({
      ...col,
      eligibility_criteria: JSON.parse(col.eligibility_criteria || '{}'),
      deadlines: JSON.parse(col.deadlines || '{}'),
      documents_required: JSON.parse(col.documents_required || '[]'),
      scholarships: JSON.parse(col.scholarships || '[]'),
      admission_stages: JSON.parse(col.admission_stages || '[]')
    }));

    res.json(formattedColleges);
  } catch (error) {
    console.error('Fetch colleges error:', error);
    res.status(500).json({ error: 'Server error retrieving colleges' });
  }
});

// GET single college details
router.get('/college/:id', auth, async (req, res) => {
  try {
    const collegeRes = await db.query('SELECT * FROM colleges WHERE id = $1', [req.params.id]);
    const college = collegeRes.rows[0];
    if (!college) {
      return res.status(404).json({ error: 'College not found' });
    }
    res.json({
      ...college,
      eligibility_criteria: JSON.parse(college.eligibility_criteria || '{}'),
      deadlines: JSON.parse(college.deadlines || '{}'),
      documents_required: JSON.parse(college.documents_required || '[]'),
      scholarships: JSON.parse(college.scholarships || '[]'),
      admission_stages: JSON.parse(college.admission_stages || '[]')
    });
  } catch (error) {
    console.error('Fetch college details error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// GET applicant's shortlist (works for current user or for counselor looking at applicant's shortlist)
router.get('/shortlist', auth, async (req, res) => {
  try {
    const userId = req.query.applicantId && (req.user.role === 'counsellor' || req.user.role === 'admin')
      ? req.query.applicantId
      : req.user.id;

    const shortlistRes = await db.query(`
      SELECT shortlists.*, colleges.name, colleges.location, colleges.fees, colleges.deadlines, colleges.eligibility_criteria
      FROM shortlists
      JOIN colleges ON shortlists.college_id = colleges.id
      WHERE shortlists.user_id = $1
    `, [userId]);
    const shortlist = shortlistRes.rows;

    const formatted = shortlist.map(item => ({
      ...item,
      deadlines: JSON.parse(item.deadlines || '{}'),
      eligibility_criteria: JSON.parse(item.eligibility_criteria || '{}'),
      archived: !!item.archived
    }));

    res.json(formatted);
  } catch (error) {
    console.error('Fetch shortlist error:', error);
    res.status(500).json({ error: 'Server error retrieving shortlist' });
  }
});

// POST add college to shortlist
router.post('/shortlist', auth, async (req, res) => {
  try {
    const { collegeId } = req.body;
    if (!collegeId) {
      return res.status(400).json({ error: 'collegeId is required' });
    }

    const collegeRes = await db.query('SELECT * FROM colleges WHERE id = $1', [collegeId]);
    const college = collegeRes.rows[0];
    if (!college) {
      return res.status(404).json({ error: 'College does not exist' });
    }

    // Auto-create checklist tasks based on college documents and deadlines
    const docs = JSON.parse(college.documents_required || '[]');
    const deadlines = JSON.parse(college.deadlines || '{}');
    const rdDeadline = deadlines.regularDecision || '2027-01-15';

    const defaultTasks = [
      { name: 'Request official high school transcripts', due: '2026-10-01' },
      { name: 'Request teacher Letters of Recommendation (LORs)', due: '2026-10-15' },
      { name: 'Write and draft Personal Statement / Essay', due: '2026-11-01' },
      ...docs.map(doc => ({ name: `Submit document: ${doc}`, due: rdDeadline })),
      { name: 'Submit final application form', due: rdDeadline }
    ];

    let shortlistId;
    try {
      shortlistId = await db.transaction(async (client) => {
        const result = await client.query(`
          INSERT INTO shortlists (user_id, college_id, status)
          VALUES ($1, $2, 'shortlisted')
          RETURNING id
        `, [req.user.id, collegeId]);
        
        const sId = result.rows[0].id;

        for (const t of defaultTasks) {
          await client.query(`
            INSERT INTO checklists (user_id, college_id, task_name, due_date, is_completed)
            VALUES ($1, $2, $3, $4, 0)
          `, [req.user.id, collegeId, t.name, t.due]);
        }
        return sId;
      });
    } catch (err) {
      if (err.code === '23505') { // UNIQUE constraint code for PostgreSQL
        return res.status(400).json({ error: 'College is already in your shortlist' });
      }
      throw err;
    }

    res.status(201).json({ message: 'College shortlisted and default checklists initialized', shortlistId });
  } catch (error) {
    console.error('Shortlist addition error:', error);
    res.status(500).json({ error: 'Server error shortlisting college' });
  }
});

// PUT update shortlist entry status
router.put('/shortlist/:id', auth, async (req, res) => {
  try {
    const shortlistId = req.params.id;
    const { status, archived } = req.body;

    const shortlistRes = await db.query('SELECT * FROM shortlists WHERE id = $1', [shortlistId]);
    const shortlist = shortlistRes.rows[0];
    if (!shortlist) {
      return res.status(404).json({ error: 'Shortlist entry not found' });
    }

    if (req.user.role === 'applicant' && shortlist.user_id !== req.user.id) {
      return res.status(403).json({ error: 'Unauthorized to modify this shortlist' });
    }

    let query = 'UPDATE shortlists SET updated_at = CURRENT_TIMESTAMP';
    const params = [];
    let pIndex = 1;

    if (status !== undefined) {
      query += `, status = $${pIndex}`;
      params.push(status);
      pIndex++;
    }

    if (archived !== undefined) {
      query += `, archived = $${pIndex}`;
      params.push(archived ? 1 : 0);
      pIndex++;
    }

    query += ` WHERE id = $${pIndex}`;
    params.push(shortlistId);

    await db.query(query, params);

    res.json({ message: 'Shortlist updated successfully' });
  } catch (error) {
    console.error('Update shortlist error:', error);
    res.status(500).json({ error: 'Server error updating shortlist' });
  }
});

// DELETE remove college from shortlist
router.delete('/shortlist/:id', auth, async (req, res) => {
  try {
    const shortlistId = req.params.id;
    const shortlistRes = await db.query('SELECT * FROM shortlists WHERE id = $1', [shortlistId]);
    const shortlist = shortlistRes.rows[0];
    if (!shortlist) {
      return res.status(404).json({ error: 'Shortlist entry not found' });
    }

    if (shortlist.user_id !== req.user.id) {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    await db.transaction(async (client) => {
      // Remove checklists
      await client.query('DELETE FROM checklists WHERE user_id = $1 AND college_id = $2', [req.user.id, shortlist.college_id]);
      // Remove essay drafts
      await client.query('DELETE FROM essay_drafts WHERE user_id = $1 AND college_id = $2', [req.user.id, shortlist.college_id]);
      // Delete shortlist
      await client.query('DELETE FROM shortlists WHERE id = $1', [shortlistId]);
    });

    res.json({ message: 'College removed from shortlist' });
  } catch (error) {
    console.error('Delete shortlist error:', error);
    res.status(500).json({ error: 'Server error removing college' });
  }
});

// GET checklist items for college
router.get('/checklists/:collegeId', auth, async (req, res) => {
  try {
    const userId = req.query.applicantId && (req.user.role === 'counsellor' || req.user.role === 'admin')
      ? req.query.applicantId
      : req.user.id;

    const tasksRes = await db.query(`
      SELECT * FROM checklists WHERE user_id = $1 AND college_id = $2 ORDER BY due_date ASC
    `, [userId, req.params.collegeId]);
    const tasks = tasksRes.rows;

    res.json(tasks.map(t => ({ ...t, is_completed: !!t.is_completed })));
  } catch (error) {
    console.error('Get checklists error:', error);
    res.status(500).json({ error: 'Server error retrieving checklist' });
  }
});

// PUT update checklist task status
router.put('/checklists/:taskId', auth, async (req, res) => {
  try {
    const { isCompleted, dueDate, taskName } = req.body;
    const taskId = req.params.taskId;

    const taskRes = await db.query('SELECT * FROM checklists WHERE id = $1', [taskId]);
    const task = taskRes.rows[0];
    if (!task) {
      return res.status(404).json({ error: 'Checklist task not found' });
    }

    if (req.user.role === 'applicant' && task.user_id !== req.user.id) {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    let query = 'UPDATE checklists SET updated_at = CURRENT_TIMESTAMP';
    const params = [];
    let pIndex = 1;

    if (isCompleted !== undefined) {
      query += `, is_completed = $${pIndex}`;
      params.push(isCompleted ? 1 : 0);
      pIndex++;
    }
    if (dueDate !== undefined) {
      query += `, due_date = $${pIndex}`;
      params.push(dueDate);
      pIndex++;
    }
    if (taskName !== undefined) {
      query += `, task_name = $${pIndex}`;
      params.push(taskName);
      pIndex++;
    }

    query += ` WHERE id = $${pIndex}`;
    params.push(taskId);

    await db.query(query, params);
    res.json({ message: 'Task updated successfully' });
  } catch (error) {
    console.error('Update checklist error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// POST add custom checklist task
router.post('/checklists/:collegeId', auth, async (req, res) => {
  try {
    const { taskName, dueDate } = req.body;
    if (!taskName) {
      return res.status(400).json({ error: 'taskName is required' });
    }

    const result = await db.query(`
      INSERT INTO checklists (user_id, college_id, task_name, due_date, is_completed)
      VALUES ($1, $2, $3, $4, 0)
      RETURNING id
    `, [req.user.id, req.params.collegeId, taskName, dueDate || null]);

    res.status(201).json({ id: result.rows[0].id, task_name: taskName, due_date: dueDate, is_completed: false });
  } catch (error) {
    console.error('Add custom task error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// DELETE checklist task
router.delete('/checklists/:taskId', auth, async (req, res) => {
  try {
    const taskRes = await db.query('SELECT * FROM checklists WHERE id = $1', [req.params.taskId]);
    const task = taskRes.rows[0];
    if (!task) {
      return res.status(404).json({ error: 'Task not found' });
    }
    if (task.user_id !== req.user.id) {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    await db.query('DELETE FROM checklists WHERE id = $1', [req.params.taskId]);
    res.json({ message: 'Task deleted' });
  } catch (error) {
    console.error('Delete task error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// GET counselor notes
router.get('/counselor-notes/:applicantId', auth, async (req, res) => {
  try {
    const notesRes = await db.query(`
      SELECT counselor_notes.*, users.email as counselor_email
      FROM counselor_notes
      JOIN users ON counselor_notes.counselor_id = users.id
      WHERE counselor_notes.applicant_id = $1
      ORDER BY counselor_notes.created_at DESC
    `, [req.params.applicantId]);
    const notes = notesRes.rows;

    res.json(notes);
  } catch (error) {
    console.error('Get counselor notes error:', error);
    res.status(500).json({ error: 'Server error retrieving notes' });
  }
});

// POST counselor note
router.post('/counselor-notes/:applicantId', auth, async (req, res) => {
  try {
    if (req.user.role !== 'counsellor' && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Access denied: Counselors only' });
    }

    const { noteContent } = req.body;
    if (!noteContent) {
      return res.status(400).json({ error: 'noteContent is required' });
    }

    await db.query(`
      INSERT INTO counselor_notes (applicant_id, counselor_id, note_content)
      VALUES ($1, $2, $3)
    `, [req.params.applicantId, req.user.id, noteContent]);

    res.status(201).json({ message: 'Counselor note added successfully' });
  } catch (error) {
    console.error('Add counselor note error:', error);
    res.status(500).json({ error: 'Server error saving note' });
  }
});

module.exports = router;
