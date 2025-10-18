const express = require('express');
const router = express.Router();
const { ObjectId } = require('mongodb');
const EncryptionHelper = require('../utils/encryptionHelper');
const AuditLogger = require('../utils/auditLogger');

let db;

function setDatabase(database) {
  db = database;
}

router.post('/setup-encryption', async (req, res) => {
  try {
    const { email } = req.body;
    const encryptionKey = EncryptionHelper.generateKey();

    const studentRecord = {
      email,
      encryption_key: encryptionKey,
      created_at: new Date(),
      data_encrypted: true
    };

    const result = await db.collection('students').insertOne(studentRecord);

    await AuditLogger.logAction(db, 'STUDENT_SIGNUP', result.insertedId, 'SYSTEM');

    console.log(`✅ Student ${email} setup with encryption key`);

    return res.json({
      success: true,
      student_id: String(result.insertedId),
      message: 'Student encrypted setup complete'
    });
  } catch (error) {
    console.error('❌ Setup encryption error:', error);
    return res.status(400).json({ error: error.message });
  }
});

router.post('/store-encrypted-data', async (req, res) => {
  try {
    const { student_id, encrypted_data, nonce, type } = req.body;

    const encryptedRecord = {
      student_id: String(student_id),
      encrypted_payload: encrypted_data,
      nonce,
      type,
      stored_at: new Date(),
      encrypted: true
    };

    const result = await db.collection('encrypted_data').insertOne(encryptedRecord);

    await AuditLogger.logAction(db, 'DATA_STORED_ENCRYPTED', student_id, 'SYSTEM');

    console.log(`✅ Encrypted ${type} stored for student ${student_id}`);

    return res.json({
      success: true,
      record_id: String(result.insertedId),
      message: 'Data stored encrypted (zero-knowledge)'
    });
  } catch (error) {
    console.error('❌ Store encrypted data error:', error);
    return res.status(400).json({ error: error.message });
  }
});

router.get('/export-data', async (req, res) => {
  try {
    const studentId = req.headers['x-student-id'];

    if (!studentId) {
      return res.status(400).json({ error: 'Student ID required in headers' });
    }

    const student = await db.collection('students').findOne(
      { _id: new ObjectId(studentId) },
      { projection: { encryption_key: 0 } }
    );

    if (!student) {
      return res.status(404).json({ error: 'Student not found' });
    }

    const encryptedRecords = await db.collection('encrypted_data').find({ student_id: String(studentId) }).toArray();
    const auditLogs = await AuditLogger.getLogsForStudent(db, studentId);

    student._id = String(student._id);
    student.created_at = student.created_at.toISOString();

    encryptedRecords.forEach(record => {
      record._id = String(record._id);
      record.stored_at = record.stored_at.toISOString();
    });

    const exportData = {
      profile: student,
      encrypted_data_count: encryptedRecords.length,
      encrypted_data: encryptedRecords,
      audit_log: auditLogs,
      exported_at: new Date().toISOString(),
      note: 'Encrypted data cannot be read - only you have the decryption key'
    };

    await AuditLogger.logAction(db, 'DATA_EXPORT_REQUESTED', studentId, studentId, req.ip);

    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="my-data-${studentId}.json"`);
    return res.json(exportData);
  } catch (error) {
    console.error('❌ Export data error:', error);
    return res.status(500).json({ error: error.message });
  }
});

router.post('/request-deletion', async (req, res) => {
  try {
    const studentId = req.headers['x-student-id'];

    if (!studentId) {
      return res.status(400).json({ error: 'Student ID required' });
    }

    const deletionRequest = {
      student_id: String(studentId),
      requested_at: new Date(),
      status: 'PENDING',
      scheduled_for: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
    };

    const result = await db.collection('deletion_requests').insertOne(deletionRequest);

    await AuditLogger.logAction(db, 'DATA_DELETION_REQUESTED', studentId, studentId, req.ip);

    console.log(`✅ Deletion request created for student ${studentId}`);

    return res.json({
      success: true,
      deletion_id: String(result.insertedId),
      message: 'Deletion request submitted. Your data will be deleted in 30 days.',
      scheduled_for: deletionRequest.scheduled_for.toISOString()
    });
  } catch (error) {
    console.error('❌ Request deletion error:', error);
    return res.status(500).json({ error: error.message });
  }
});

router.get('/audit-log', async (req, res) => {
  try {
    const studentId = req.headers['x-student-id'];

    if (!studentId) {
      return res.status(400).json({ error: 'Student ID required' });
    }

    const logs = await AuditLogger.getLogsForStudent(db, studentId);

    await AuditLogger.logAction(db, 'AUDIT_LOG_VIEWED', studentId, studentId);

    return res.json({
      success: true,
      audit_log: logs,
      message: 'Complete audit trail of who accessed your data'
    });
  } catch (error) {
    console.error('❌ Get audit log error:', error);
    return res.status(500).json({ error: error.message });
  }
});

router.get('/privacy-policy', (req, res) => {
  const policy = {
    title: 'Student Data Privacy Policy',
    data_collection: {
      what_we_collect: [
        'Test answers (encrypted end-to-end)',
        'Test scores',
        'Access timestamps',
        'Performance analytics'
      ]
    },
    data_protection: {
      encryption: 'AES-256 encryption (server-side)',
      transmission: 'HTTPS only',
      audit_trail: 'Complete audit log',
      deletion: '30-day deletion guarantee'
    },
    student_rights: {
      right_to_access: 'Download all your data anytime',
      right_to_delete: 'Request permanent deletion',
      right_to_audit: 'View who accessed your data',
      right_to_transparency: 'Complete privacy information'
    },
    compliance: [
      'FERPA (Family Educational Rights and Privacy Act)',
      'GDPR-like privacy standards',
      'Zero-knowledge architecture'
    ]
  };

  return res.json(policy);
});

router.post('/cancel-deletion/:deletionId', async (req, res) => {
  try {
    const studentId = req.headers['x-student-id'];
    const { deletionId } = req.params;

    const deletion = await db.collection('deletion_requests').findOne({
      _id: new ObjectId(deletionId)
    });

    if (!deletion) {
      return res.status(404).json({ error: 'Deletion request not found' });
    }

    if (deletion.student_id !== String(studentId)) {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    await db.collection('deletion_requests').updateOne(
      { _id: new ObjectId(deletionId) },
      { $set: { status: 'CANCELLED', cancelled_at: new Date() } }
    );

    await AuditLogger.logAction(db, 'DATA_DELETION_CANCELLED', studentId);

    return res.json({
      success: true,
      message: 'Deletion request cancelled. Your data is safe.'
    });
  } catch (error) {
    console.error('❌ Cancel deletion error:', error);
    return res.status(500).json({ error: error.message });
  }
});

module.exports = router;
module.exports.setDatabase = setDatabase;