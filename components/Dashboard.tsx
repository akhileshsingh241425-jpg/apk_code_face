import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  SafeAreaView,
  StatusBar,
  Alert,
  Dimensions,
} from 'react-native';
import EmployeeService from '../services/EmployeeService';
import { verificationStorage } from '../services/VerificationStorage';
import { auditService } from '../services/AuditService';
import { notificationService } from '../services/NotificationService';
import Analytics from './Analytics';
import DailyReport from './DailyReport';

interface DashboardProps {
  hrEmail: string;
  hrName: string;
  onBackToEmployees: () => void;
  onLogout: () => void;
}

const { width } = Dimensions.get('window');

const Dashboard: React.FC<DashboardProps> = ({ 
  hrEmail, 
  hrName, 
  onBackToEmployees,
  onLogout 
}) => {
  const [currentScreen, setCurrentScreen] = useState<'dashboard' | 'analytics' | 'report'>('dashboard');
  const [stats, setStats] = useState({
    totalEmployees: 0,
    verifiedToday: 0,
    pendingVerification: 0,
    departments: {} as Record<string, number>,
    designations: {} as Record<string, number>,
    realDataLoaded: false,
  });
  const [loading, setLoading] = useState(true);

  const employeeService = new EmployeeService();

  const loadDashboardStats = async () => {
    try {
      setLoading(true);
      console.log('📊 Loading REAL dashboard statistics from API + VERIFICATION STORAGE...');

      // Get employee count from API
      const result = await employeeService.getAllEmployees(1, 0); // Just get total count
      const totalCount = result.total;

      // Get REAL verification stats from VerificationStorage
      const verificationSummary = await verificationStorage.getVerificationSummary();
      const todayCounts = await verificationStorage.getTodayVerificationCount();
      const allVerifications = await verificationStorage.getAllVerifications();

      console.log('✅ REAL VERIFICATION DATA (DASHBOARD):');
      console.log(`   Total Employees: ${totalCount}`);
      console.log(`   Verified Today: ${todayCounts.verified} (REAL COUNT)`);
      console.log(`   Rejected Today: ${todayCounts.rejected} (REAL COUNT)`);
      console.log(`   Total Verifications Today: ${todayCounts.total} (REAL COUNT)`);
      console.log(`   All Verifications Ever: ${allVerifications.length}`);
      console.log(`   Summary - Today: ${verificationSummary.todayVerified}, All Time: ${verificationSummary.allTimeVerified}`);

      const realPending = totalCount - todayCounts.total;

      setStats({
        totalEmployees: totalCount,
        verifiedToday: todayCounts.verified, // REAL VERIFICATION COUNT
        pendingVerification: realPending, // REAL PENDING COUNT
        departments: {} as Record<string, number>,
        designations: {} as Record<string, number>,
        realDataLoaded: true
      });

      console.log(`📊 DASHBOARD SHOWING 100% REAL DATA:`);
      console.log(`   ✅ Total: ${totalCount} (from API)`);
      console.log(`   ✅ Verified Today: ${todayCounts.verified} (from VerificationStorage)`);
      console.log(`   ✅ Pending: ${realPending} (calculated from real data)`);
      
    } catch (error) {
      console.error('❌ Dashboard real data error:', error);
      Alert.alert('Dashboard Error', 'Failed to load real employee statistics');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboardStats();
    
    // Refresh dashboard every 30 seconds to show real-time verification updates
    const refreshInterval = setInterval(() => {
      console.log('🔄 Auto-refreshing dashboard with REAL verification data...');
      loadDashboardStats();
    }, 30000);

    return () => clearInterval(refreshInterval);
  }, []);

  const StatCard = ({ title, value, color, icon, subtitle }: {
    title: string;
    value: string | number;
    color: string;
    icon: string;
    subtitle?: string;
  }) => (
    <View style={[styles.statCard, { borderLeftColor: color }]}>
      <View style={styles.statHeader}>
        <Text style={styles.statIcon}>{icon}</Text>
        <Text style={styles.statTitle}>{title}</Text>
      </View>
      <Text style={[styles.statValue, { color }]}>{value}</Text>
      {subtitle && <Text style={styles.statSubtitle}>{subtitle}</Text>}
    </View>
  );

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="light-content" backgroundColor="#2E5BFF" />
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>📊 Loading Dashboard...</Text>
        </View>
      </SafeAreaView>
    );
  }

  // Render different screens based on currentScreen
  if (currentScreen === 'analytics') {
    return (
      <Analytics 
        hrEmail={hrEmail}
        hrName={hrName}
        onBack={() => setCurrentScreen('dashboard')}
      />
    );
  }

  if (currentScreen === 'report') {
    return (
      <DailyReport 
        hrEmail={hrEmail}
        hrName={hrName}
        onBack={() => setCurrentScreen('dashboard')}
      />
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#2E5BFF" />
      
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>📊 HR Dashboard</Text>
          <Text style={styles.headerSubtitle}>
            Udamani Plant • {hrName} • {stats.realDataLoaded ? '🟢 REAL DATA' : '🟡 Loading...'}
          </Text>
        </View>
        <View style={styles.headerButtons}>
          <TouchableOpacity 
            onPress={() => {
              console.log('🔄 Manual refresh - Loading REAL verification data...');
              loadDashboardStats();
            }} 
            style={styles.refreshButton}
          >
            <Text style={styles.refreshButtonText}>🔄 Refresh</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={onBackToEmployees} style={styles.backButton}>
            <Text style={styles.backButtonText}>👥 Employees</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={onLogout} style={styles.logoutButton}>
            <Text style={styles.logoutButtonText}>Logout</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView style={styles.scrollContainer}>
        {/* Main Stats */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>📈 Today's Overview</Text>
          <View style={styles.statsGrid}>
            <StatCard
              title="Total Employees"
              value={stats.totalEmployees}
              color="#2E5BFF"
              icon="👥"
              subtitle="Active workforce"
            />
            <StatCard
              title="Verified Today"
              value={stats.verifiedToday}
              color="#28A745"
              icon="✅"
              subtitle={`${Math.round((stats.verifiedToday / stats.totalEmployees) * 100)}% completion`}
            />
            <StatCard
              title="Pending Verification"
              value={stats.pendingVerification}
              color="#FFA500"
              icon="⏳"
              subtitle="Needs verification"
            />
            <StatCard
              title="Completion Rate"
              value={`${Math.round((stats.verifiedToday / stats.totalEmployees) * 100)}%`}
              color="#17A2B8"
              icon="📊"
              subtitle="Daily target progress"
            />
          </View>
        </View>

        {/* Quick Actions */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>⚡ Quick Actions</Text>
          <View style={styles.actionsGrid}>
            <TouchableOpacity style={styles.actionCard} onPress={onBackToEmployees}>
              <Text style={styles.actionIcon}>👥</Text>
              <Text style={styles.actionTitle}>View All Employees</Text>
              <Text style={styles.actionSubtitle}>Browse & verify employees</Text>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={styles.actionCard}
              onPress={() => setCurrentScreen('report')}
            >
              <Text style={styles.actionIcon}>📋</Text>
              <Text style={styles.actionTitle}>Daily Report</Text>
              <Text style={styles.actionSubtitle}>Generate attendance report</Text>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={styles.actionCard}
              onPress={() => setCurrentScreen('analytics')}
            >
              <Text style={styles.actionIcon}>📈</Text>
              <Text style={styles.actionTitle}>Analytics</Text>
              <Text style={styles.actionSubtitle}>View trends & insights</Text>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={styles.actionCard}
              onPress={async () => {
                try {
                  const summary = await verificationStorage.getVerificationSummary();
                  const allVerifications = await verificationStorage.getAllVerifications();
                  
                  Alert.alert(
                    '📊 Debug Verification Data',
                    `Today Verified: ${summary.todayVerified}\n` +
                    `Today Rejected: ${summary.todayRejected}\n` +
                    `Today Total: ${summary.todayTotal}\n` +
                    `All Time Verified: ${summary.allTimeVerified}\n` +
                    `Total Records: ${allVerifications.length}\n\n` +
                    `Last Verification: ${summary.lastVerificationTime ? summary.lastVerificationTime.toLocaleString() : 'None'}`,
                    [
                      { text: 'Refresh Dashboard', onPress: () => loadDashboardStats() },
                      { text: 'Clear Data', style: 'destructive', onPress: async () => {
                        await verificationStorage.clearAllData();
                        loadDashboardStats();
                        Alert.alert('Success', 'Data cleared and dashboard refreshed');
                      }},
                      { text: 'OK' }
                    ]
                  );
                } catch (error) {
                  Alert.alert('Error', 'Failed to get verification data: ' + error);
                }
              }}
            >
              <Text style={styles.actionIcon}>🔍</Text>
              <Text style={styles.actionTitle}>Debug Data</Text>
              <Text style={styles.actionSubtitle}>Check verification storage</Text>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={styles.actionCard}
              onPress={async () => {
                try {
                  // Log audit action
                  await auditService.logAction(
                    'REPORT_GENERATED',
                    hrEmail,
                    hrName,
                    undefined,
                    undefined,
                    { additionalNotes: 'Email report generated from dashboard' }
                  );

                  // Generate report data
                  const summary = await verificationStorage.getVerificationSummary();
                  const reportText = `📋 UDAMANI DAILY REPORT
📅 ${new Date().toLocaleDateString()}
👤 Generated by: ${hrName}

📊 TODAY'S SUMMARY:
• Total Employees: ${stats.totalEmployees}
• Verified Today: ${summary.todayVerified}
• Pending: ${stats.totalEmployees - summary.todayTotal}
• Completion Rate: ${Math.round((summary.todayVerified / stats.totalEmployees) * 100)}%

📝 Report generated at: ${new Date().toLocaleString()}
🏭 Udamani Plant HR System`;

                  const reportData = {
                    title: '📧 Daily HR Report',
                    content: reportText,
                    timestamp: new Date(),
                    type: 'DAILY_REPORT' as const
                  };

                  // Send email
                  const emailSent = await notificationService.sendEmailReport(reportData);
                  
                  Alert.alert(
                    '📧 Email Report',
                    emailSent 
                      ? 'Email app opened successfully! Report ready to send.'
                      : 'Failed to open email app. Please try again.',
                    [{ text: 'OK' }]
                  );
                } catch (error) {
                  Alert.alert('Error', 'Failed to generate email report: ' + error);
                }
              }}
            >
              <Text style={styles.actionIcon}>📧</Text>
              <Text style={styles.actionTitle}>Email Report</Text>
              <Text style={styles.actionSubtitle}>Send daily report via email</Text>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={styles.actionCard}
              onPress={async () => {
                try {
                  // Generate WhatsApp report
                  const summary = await verificationStorage.getVerificationSummary();
                  const reportText = `📊 *TODAY'S HR UPDATE*

✅ Verified: ${summary.todayVerified}
⏳ Pending: ${stats.totalEmployees - summary.todayTotal}
📈 Rate: ${Math.round((summary.todayVerified / stats.totalEmployees) * 100)}%

Generated by: ${hrName}
Time: ${new Date().toLocaleTimeString()}`;

                  const reportData = {
                    title: '📱 WhatsApp Report',
                    content: reportText,
                    timestamp: new Date(),
                    type: 'VERIFICATION_SUMMARY' as const
                  };

                  // Send WhatsApp
                  const whatsappSent = await notificationService.sendWhatsAppReport(reportData);
                  
                  Alert.alert(
                    '📱 WhatsApp Report',
                    whatsappSent 
                      ? 'WhatsApp opened successfully! Report ready to send.'
                      : 'Failed to open WhatsApp. Please try again.',
                    [{ text: 'OK' }]
                  );
                } catch (error) {
                  Alert.alert('Error', 'Failed to generate WhatsApp report: ' + error);
                }
              }}
            >
              <Text style={styles.actionIcon}>📱</Text>
              <Text style={styles.actionTitle}>WhatsApp Report</Text>
              <Text style={styles.actionSubtitle}>Send via WhatsApp</Text>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={styles.actionCard}
              onPress={async () => {
                try {
                  const auditSummary = await auditService.getAuditSummary();
                  
                  Alert.alert(
                    '📝 Audit Logs Summary',
                    `📊 AUDIT TRAIL STATS:\n\n` +
                    `• Total Actions: ${auditSummary.totalActions}\n` +
                    `• Today's Actions: ${auditSummary.todayActions}\n` +
                    `• Verifications: ${auditSummary.verificationActions}\n` +
                    `• Logins: ${auditSummary.loginActions}\n` +
                    `• Reports: ${auditSummary.reportActions}\n\n` +
                    `🕐 Last Activity: ${auditSummary.lastActivity?.toLocaleString() || 'None'}\n` +
                    `👤 Most Active HR: ${auditSummary.mostActiveHR || 'None'}`,
                    [
                      { text: 'View Full Logs', onPress: async () => {
                        const auditReport = await auditService.generateAuditReport();
                        Alert.alert('📝 Today\'s Audit Log', auditReport.substring(0, 1000) + '...');
                      }},
                      { text: 'Email Audit', onPress: async () => {
                        const auditReport = await auditService.generateAuditReport();
                        const reportData = {
                          title: '📝 Audit Trail Report',
                          content: auditReport,
                          timestamp: new Date(),
                          type: 'AUDIT_REPORT' as const
                        };
                        await notificationService.sendEmailReport(reportData);
                      }},
                      { text: 'OK' }
                    ]
                  );
                } catch (error) {
                  Alert.alert('Error', 'Failed to get audit logs: ' + error);
                }
              }}
            >
              <Text style={styles.actionIcon}>📝</Text>
              <Text style={styles.actionTitle}>Audit Logs</Text>
              <Text style={styles.actionSubtitle}>View complete history</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.footer}>
          <Text style={styles.footerText}>Udamani Plant HR System</Text>
          <Text style={styles.footerText}>Real-time Employee Verification • {new Date().toLocaleDateString()}</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F7FA',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 18,
    color: '#666',
  },
  header: {
    backgroundColor: '#2E5BFF',
    padding: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#FFF',
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#E8F0FF',
    marginTop: 4,
  },
  headerButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  refreshButton: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
    marginRight: 8,
  },
  refreshButtonText: {
    color: '#FFF',
    fontWeight: '600',
    fontSize: 12,
  },
  backButton: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
  },
  backButtonText: {
    color: '#FFF',
    fontWeight: '600',
    fontSize: 12,
  },
  logoutButton: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
  },
  logoutButtonText: {
    color: '#FFF',
    fontWeight: '600',
    fontSize: 12,
  },
  scrollContainer: {
    flex: 1,
  },
  section: {
    margin: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 16,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  statCard: {
    backgroundColor: '#FFF',
    borderRadius: 12,
    padding: 16,
    width: (width - 48) / 2,
    marginBottom: 12,
    borderLeftWidth: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  statHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  statIcon: {
    fontSize: 16,
    marginRight: 8,
  },
  statTitle: {
    fontSize: 12,
    color: '#666',
    fontWeight: '600',
  },
  statValue: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  statSubtitle: {
    fontSize: 11,
    color: '#999',
  },
  actionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  actionCard: {
    backgroundColor: '#FFF',
    borderRadius: 12,
    padding: 16,
    width: (width - 48) / 2,
    marginBottom: 12,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  actionIcon: {
    fontSize: 24,
    marginBottom: 8,
  },
  actionTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 4,
    textAlign: 'center',
  },
  actionSubtitle: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
  },
  footer: {
    alignItems: 'center',
    padding: 20,
    marginTop: 20,
  },
  footerText: {
    fontSize: 12,
    color: '#999',
    textAlign: 'center',
    marginVertical: 2,
  },
});

export default Dashboard;