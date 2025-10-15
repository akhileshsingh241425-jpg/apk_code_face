// Audit Logs System - Complete History Tracking
// Tracks who verified whom and when with detailed information

export interface AuditLogEntry {
  id: string;
  timestamp: Date;
  action: 'EMPLOYEE_VERIFIED' | 'EMPLOYEE_REJECTED' | 'HR_LOGIN' | 'HR_LOGOUT' | 'REPORT_GENERATED' | 'DATA_CLEARED';
  hrId: string;
  hrName: string;
  employeeId?: string;
  employeeName?: string;
  details: {
    faceMatchScore?: number;
    location?: {
      latitude: number;
      longitude: number;
    };
    deviceInfo?: string;
    ipAddress?: string;
    sessionId?: string;
    additionalNotes?: string;
  };
  result: 'SUCCESS' | 'FAILED' | 'PENDING';
}

export interface AuditSummary {
  totalActions: number;
  todayActions: number;
  verificationActions: number;
  loginActions: number;
  reportActions: number;
  lastActivity?: Date;
  mostActiveHR?: string;
}

class AuditService {
  private auditLogs: AuditLogEntry[] = [];
  private readonly MAX_LOGS = 10000; // Keep last 10k logs in memory

  // Add new audit log entry
  async logAction(
    action: AuditLogEntry['action'],
    hrId: string,
    hrName: string,
    employeeId?: string,
    employeeName?: string,
    details?: AuditLogEntry['details'],
    result: AuditLogEntry['result'] = 'SUCCESS'
  ): Promise<boolean> {
    try {
      const logEntry: AuditLogEntry = {
        id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
        timestamp: new Date(),
        action,
        hrId,
        hrName,
        employeeId,
        employeeName,
        details: {
          deviceInfo: 'React Native Android',
          sessionId: `session_${Date.now()}`,
          ...details
        },
        result
      };

      // Add to memory storage
      this.auditLogs.push(logEntry);

      // Keep only recent logs to prevent memory issues
      if (this.auditLogs.length > this.MAX_LOGS) {
        this.auditLogs = this.auditLogs.slice(-this.MAX_LOGS);
      }

      console.log(`📝 AUDIT LOG: ${action} by ${hrName} (${hrId})`);
      if (employeeId) {
        console.log(`   Target: ${employeeName} (${employeeId})`);
      }
      console.log(`   Result: ${result} at ${logEntry.timestamp.toLocaleString()}`);

      return true;
    } catch (error) {
      console.error('❌ Audit logging error:', error);
      return false;
    }
  }

  // Get all audit logs
  async getAllLogs(): Promise<AuditLogEntry[]> {
    return [...this.auditLogs].reverse(); // Most recent first
  }

  // Get logs by date range
  async getLogsByDateRange(startDate: Date, endDate: Date): Promise<AuditLogEntry[]> {
    return this.auditLogs.filter(log => 
      log.timestamp >= startDate && log.timestamp <= endDate
    ).reverse();
  }

  // Get logs for today
  async getTodayLogs(): Promise<AuditLogEntry[]> {
    const today = new Date();
    const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const endOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 23, 59, 59);
    
    return this.getLogsByDateRange(startOfDay, endOfDay);
  }

  // Get logs by HR
  async getLogsByHR(hrId: string): Promise<AuditLogEntry[]> {
    return this.auditLogs.filter(log => log.hrId === hrId).reverse();
  }

  // Get logs by action type
  async getLogsByAction(action: AuditLogEntry['action']): Promise<AuditLogEntry[]> {
    return this.auditLogs.filter(log => log.action === action).reverse();
  }

  // Get verification logs for specific employee
  async getEmployeeVerificationHistory(employeeId: string): Promise<AuditLogEntry[]> {
    return this.auditLogs.filter(log => 
      log.employeeId === employeeId && 
      (log.action === 'EMPLOYEE_VERIFIED' || log.action === 'EMPLOYEE_REJECTED')
    ).reverse();
  }

  // Get audit summary/statistics
  async getAuditSummary(): Promise<AuditSummary> {
    const allLogs = await this.getAllLogs();
    const todayLogs = await this.getTodayLogs();

    const verificationLogs = allLogs.filter(log => 
      log.action === 'EMPLOYEE_VERIFIED' || log.action === 'EMPLOYEE_REJECTED'
    );

    const loginLogs = allLogs.filter(log => 
      log.action === 'HR_LOGIN' || log.action === 'HR_LOGOUT'
    );

    const reportLogs = allLogs.filter(log => 
      log.action === 'REPORT_GENERATED'
    );

    // Find most active HR
    const hrActivity: Record<string, number> = {};
    allLogs.forEach(log => {
      hrActivity[log.hrId] = (hrActivity[log.hrId] || 0) + 1;
    });

    const mostActiveHR = Object.entries(hrActivity)
      .sort(([, a], [, b]) => b - a)[0]?.[0];

    return {
      totalActions: allLogs.length,
      todayActions: todayLogs.length,
      verificationActions: verificationLogs.length,
      loginActions: loginLogs.length,
      reportActions: reportLogs.length,
      lastActivity: allLogs[0]?.timestamp,
      mostActiveHR
    };
  }

  // Generate audit report text
  async generateAuditReport(dateRange?: { start: Date; end: Date }): Promise<string> {
    try {
      const logs = dateRange 
        ? await this.getLogsByDateRange(dateRange.start, dateRange.end)
        : await this.getTodayLogs();

      const summary = await this.getAuditSummary();

      const reportText = `
📝 AUDIT LOG REPORT
📅 ${dateRange ? `${dateRange.start.toLocaleDateString()} - ${dateRange.end.toLocaleDateString()}` : 'Today'}
🕐 Generated: ${new Date().toLocaleString()}

📊 SUMMARY:
• Total Actions: ${dateRange ? logs.length : summary.todayActions}
• Verifications: ${logs.filter(l => l.action.includes('EMPLOYEE')).length}
• Logins: ${logs.filter(l => l.action.includes('LOGIN')).length}
• Reports: ${logs.filter(l => l.action === 'REPORT_GENERATED').length}

📋 DETAILED LOGS:
${logs.slice(0, 20).map((log, i) => {
  const time = log.timestamp.toLocaleTimeString();
  const action = log.action.replace(/_/g, ' ');
  const target = log.employeeName ? ` → ${log.employeeName} (${log.employeeId})` : '';
  return `${i + 1}. ${time} - ${action} by ${log.hrName}${target}`;
}).join('\n')}

${logs.length > 20 ? `\n... and ${logs.length - 20} more entries` : ''}

🔐 Sigma Solar Plant - Audit Trail System
Generated by HR Verification App
`;

      return reportText;
    } catch (error) {
      console.error('❌ Audit report generation error:', error);
      return 'Error generating audit report';
    }
  }

  // Clear old logs (keep last N days)
  async cleanupOldLogs(daysToKeep: number = 30): Promise<number> {
    try {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - daysToKeep);

      const initialCount = this.auditLogs.length;
      this.auditLogs = this.auditLogs.filter(log => log.timestamp > cutoffDate);
      const removedCount = initialCount - this.auditLogs.length;

      console.log(`🧹 Audit cleanup: Removed ${removedCount} old logs`);
      return removedCount;
    } catch (error) {
      console.error('❌ Audit cleanup error:', error);
      return 0;
    }
  }

  // Export audit logs as JSON
  async exportLogs(): Promise<string> {
    try {
      const logs = await this.getAllLogs();
      return JSON.stringify(logs, null, 2);
    } catch (error) {
      console.error('❌ Audit export error:', error);
      return '[]';
    }
  }
}

// Export singleton instance
export const auditService = new AuditService();
export default AuditService;