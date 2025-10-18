const express = require('express');
const router = express.Router();
const { ObjectId } = require('mongodb');
const AuditLogger = require('../utils/auditLogger');

let db;

function setDatabase(database) {
  db = database;
}

router.post('/submit', async (req, res) => {
  try {
    const { student_id, encrypted_answers, nonce, test_name } = req.body;

    const testRecord = {
      student_id: String(student_id),
      test_name,
      encrypted_payload: encrypted_answers,
      nonce,
      submitted_at: new Date(),
      encrypted: true
    };

    const result = await db.collection('tests').insertOne(testRecord);

    await AuditLogger.logAction(db, 'TEST_SUBMITTED_ENCRYPTED', student_id, 'STUDENT');

    console.log(`✅ Test '${test_name}' encrypted and stored`);

    return res.json({
      success: true,
      test_id: String(result.insertedId),
      message: 'Test submitted securely (encrypted)'
    });
  } catch (error) {
    console.error('❌ Submit test error:', error);
    return res.status(400).json({ error: error.message });
  }
});

router.get('/list/:studentId', async (req, res) => {
  try {
    const { studentId } = req.params;

    const tests = await db
      .collection('tests')
      .find({ student_id: String(studentId) })
      .project({ encrypted_payload: 0 })
      .sort({ submitted_at: -1 })
      .toArray();

    tests.forEach(test => {
      test._id = String(test._id);
      test.submitted_at = test.submitted_at.toISOString();
    });

    await AuditLogger.logAction(db, 'TESTS_LIST_VIEWED', studentId, 'STUDENT');

    return res.json({
      success: true,
      tests
    });
  } catch (error) {
    console.error('❌ List tests error:', error);
    return res.status(500).json({ error: error.message });
  }
});

module.exports = router;
module.exports.setDatabase = setDatabase;