const { ObjectId } = require('mongodb');

class AuditLogger {
  static async logAction(db, action, studentId, accessedBy = null, ipAddress = null, details = null) {
    const logEntry = {
      action,
      student_id: String(studentId),
      accessed_by: accessedBy || 'SYSTEM',
      ip_address: ipAddress,
      timestamp: new Date(),
      created_at: new Date(),
      details: details || {}
    };

    try {
      const result = await db.collection('audit_logs').insertOne(logEntry);
      console.log(`✅ Logged: ${action} for student ${studentId}`);
      return result.insertedId;
    } catch (e) {
      console.error('❌ Audit log error:', e);
      return null;
    }
  }

  static async getLogsForStudent(db, studentId, limit = 100) {
    try {
      const logs = await db
        .collection('audit_logs')
        .find({ student_id: String(studentId) })
        .sort({ timestamp: -1 })
        .limit(limit)
        .toArray();

      logs.forEach(log => {
        log._id = String(log._id);
        log.timestamp = log.timestamp.toISOString();
      });

      return logs;
    } catch (e) {
      console.error('❌ Get logs error:', e);
      return [];
    }
  }

  static async getAllAccessToStudent(db, studentId) {
    return AuditLogger.getLogsForStudent(db, studentId);
  }
}

module.exports = AuditLogger;