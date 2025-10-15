// Real Verification Storage System - NO FAKE DATA
// Using simple memory storage for now (in production use AsyncStorage)

export interface VerificationRecord {
  employeeId: string;
  employeeName: string;
  verificationTime: Date;
  hrId: string;
  hrName: string;
  faceMatchScore: number;
  location: {
    latitude: number;
    longitude: number;
  };
  status: 'VERIFIED' | 'REJECTED';
}

export interface DailyStats {
  date: string;
  totalVerified: number;
  totalRejected: number;
  verificationsByHour: { [hour: string]: number };
  verificationsByLine: { [line: string]: number };
  verificationsByDepartment: { [department: string]: number };
}

class VerificationStorage {
  private verifications: VerificationRecord[] = [];
  private dailyStats: { [date: string]: DailyStats } = {};

  // Store a new verification
  async addVerification(record: VerificationRecord): Promise<boolean> {
    try {
      console.log(`✅ REAL VERIFICATION - Storing for employee: ${record.employeeId}`);
      
      // Add new verification to memory
      this.verifications.push(record);
      
      // Update daily stats
      await this.updateDailyStats(record);
      
      console.log(`✅ REAL DATA - Verification stored successfully for ${record.employeeId}`);
      console.log(`📊 Total verifications now: ${this.verifications.length}`);
      return true;
      
    } catch (error) {
      console.error('❌ Error storing verification:', error);
      return false;
    }
  }

  // Get all verifications
  async getAllVerifications(): Promise<VerificationRecord[]> {
    return [...this.verifications]; // Return copy to prevent direct mutation
  }

  // Get verifications for today
  async getTodayVerifications(): Promise<VerificationRecord[]> {
    const allVerifications = await this.getAllVerifications();
    const today = new Date().toDateString();
    
    return allVerifications.filter(v => 
      v.verificationTime.toDateString() === today
    );
  }

  // Get verification count for today
  async getTodayVerificationCount(): Promise<{ verified: number; rejected: number; total: number }> {
    const todayVerifications = await this.getTodayVerifications();
    
    const verified = todayVerifications.filter(v => v.status === 'VERIFIED').length;
    const rejected = todayVerifications.filter(v => v.status === 'REJECTED').length;
    
    console.log(`📊 TODAY'S VERIFICATION COUNT DEBUG:`);
    console.log(`   Total verifications in memory: ${this.verifications.length}`);
    console.log(`   Today's verifications: ${todayVerifications.length}`);
    console.log(`   Today verified: ${verified}`);
    console.log(`   Today rejected: ${rejected}`);
    console.log(`   Today total: ${verified + rejected}`);
    
    return {
      verified,
      rejected,
      total: verified + rejected
    };
  }

  // Check if employee was verified today
  async isEmployeeVerifiedToday(employeeId: string): Promise<boolean> {
    const todayVerifications = await this.getTodayVerifications();
    return todayVerifications.some(v => 
      v.employeeId === employeeId && v.status === 'VERIFIED'
    );
  }

  // Get daily stats
  async getDailyStats(date?: string): Promise<DailyStats> {
    const targetDate = date || new Date().toDateString();
    return this.dailyStats[targetDate] || this.getEmptyDailyStats(targetDate);
  }

  // Update daily stats when verification is added
  private async updateDailyStats(record: VerificationRecord): Promise<void> {
    try {
      const date = record.verificationTime.toDateString();
      const hour = record.verificationTime.getHours().toString();
      
      // Get or create today's stats
      const todayStats = this.dailyStats[date] || this.getEmptyDailyStats(date);
      
      // Update counters
      if (record.status === 'VERIFIED') {
        todayStats.totalVerified++;
      } else {
        todayStats.totalRejected++;
      }
      
      // Update hourly stats
      todayStats.verificationsByHour[hour] = (todayStats.verificationsByHour[hour] || 0) + 1;
      
      // Store updated stats
      this.dailyStats[date] = todayStats;
      
      console.log(`📊 REAL STATS UPDATED - Date: ${date}, Verified: ${todayStats.totalVerified}, Rejected: ${todayStats.totalRejected}`);
      
    } catch (error) {
      console.error('❌ Error updating daily stats:', error);
    }
  }

  private getEmptyDailyStats(date: string): DailyStats {
    return {
      date,
      totalVerified: 0,
      totalRejected: 0,
      verificationsByHour: {},
      verificationsByLine: {},
      verificationsByDepartment: {},
    };
  }

  // Clear all data (for testing)
  async clearAllData(): Promise<void> {
    try {
      this.verifications = [];
      this.dailyStats = {};
      console.log('✅ All verification data cleared - REAL DATA RESET');
    } catch (error) {
      console.error('❌ Error clearing data:', error);
    }
  }

  // Get verification summary
  async getVerificationSummary(): Promise<{
    todayVerified: number;
    todayRejected: number;
    todayTotal: number;
    allTimeVerified: number;
    lastVerificationTime?: Date;
  }> {
    const todayCounts = await this.getTodayVerificationCount();
    const allVerifications = await this.getAllVerifications();
    
    const allTimeVerified = allVerifications.filter(v => v.status === 'VERIFIED').length;
    const lastVerification = allVerifications.length > 0 
      ? allVerifications[allVerifications.length - 1].verificationTime 
      : undefined;
    
    return {
      todayVerified: todayCounts.verified,
      todayRejected: todayCounts.rejected,
      todayTotal: todayCounts.total,
      allTimeVerified,
      lastVerificationTime: lastVerification,
    };
  }
}

// Export singleton instance
export const verificationStorage = new VerificationStorage();
export default VerificationStorage;