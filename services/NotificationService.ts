// Email & WhatsApp Integration Service
// Handles sending daily reports via email and WhatsApp

import { Alert, Share, Linking } from 'react-native';

export interface NotificationConfig {
  email?: {
    enabled: boolean;
    recipients: string[];
    subject: string;
    smtpServer?: string;
  };
  whatsapp?: {
    enabled: boolean;
    phoneNumbers: string[];
    businessApiKey?: string;
  };
}

export interface ReportData {
  title: string;
  content: string;
  timestamp: Date;
  type: 'DAILY_REPORT' | 'AUDIT_REPORT' | 'VERIFICATION_SUMMARY';
  attachments?: string[];
}

class NotificationService {
  private config: NotificationConfig = {
    email: {
      enabled: true,
      recipients: ['hr@sigmasolar.com', 'admin@sigmasolar.com'],
      subject: 'Sigma Solar Daily HR Report'
    },
    whatsapp: {
      enabled: true,
      phoneNumbers: ['+919876543210', '+919876543211'], // HR Manager, Plant Manager
    }
  };

  // Send Daily Report via Email (using device's default email app)
  async sendEmailReport(reportData: ReportData): Promise<boolean> {
    try {
      console.log('📧 Preparing email report...');

      if (!this.config.email?.enabled) {
        console.log('📧 Email notifications disabled');
        return false;
      }

      const emailSubject = `${this.config.email.subject} - ${reportData.timestamp.toLocaleDateString()}`;
      const emailBody = `
${reportData.title}

${reportData.content}

---
Sent automatically from Sigma Solar HR Verification App
Generated on: ${reportData.timestamp.toLocaleString()}
System: React Native Mobile App
Plant: Sigma Solar Manufacturing Unit

This is an automated report. Please do not reply to this email.
For support, contact: tech-support@sigmasolar.com
`;

      const recipients = this.config.email.recipients.join(',');
      const mailtoUrl = `mailto:${recipients}?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(emailBody)}`;

      const canOpen = await Linking.canOpenURL(mailtoUrl);
      
      if (canOpen) {
        await Linking.openURL(mailtoUrl);
        console.log('✅ Email app opened successfully');
        return true;
      } else {
        // Fallback to sharing
        await Share.share({
          message: emailBody,
          title: emailSubject,
        });
        console.log('✅ Report shared via system share');
        return true;
      }

    } catch (error) {
      console.error('❌ Email sending error:', error);
      Alert.alert('Email Error', 'Failed to send email report. Please try again.');
      return false;
    }
  }

  // Send Report via WhatsApp
  async sendWhatsAppReport(reportData: ReportData, phoneNumber?: string): Promise<boolean> {
    try {
      console.log('📱 Preparing WhatsApp report...');

      if (!this.config.whatsapp?.enabled) {
        console.log('📱 WhatsApp notifications disabled');
        return false;
      }

      const targetNumber = phoneNumber || this.config.whatsapp.phoneNumbers[0];
      
      const whatsappMessage = `
🏭 *SIGMA SOLAR HR REPORT*

${reportData.title}

${reportData.content}

📱 _Sent from HR Verification App_
⏰ _${reportData.timestamp.toLocaleString()}_

#SigmaSolar #HRReport #VerificationSystem
`;

      // WhatsApp URL scheme
      const whatsappUrl = `whatsapp://send?phone=${targetNumber}&text=${encodeURIComponent(whatsappMessage)}`;
      const whatsappWebUrl = `https://wa.me/${targetNumber}?text=${encodeURIComponent(whatsappMessage)}`;

      // Try WhatsApp app first, then web version
      let canOpen = await Linking.canOpenURL(whatsappUrl);
      
      if (canOpen) {
        await Linking.openURL(whatsappUrl);
        console.log('✅ WhatsApp app opened successfully');
        return true;
      } else {
        // Try web version
        canOpen = await Linking.canOpenURL(whatsappWebUrl);
        if (canOpen) {
          await Linking.openURL(whatsappWebUrl);
          console.log('✅ WhatsApp web opened successfully');
          return true;
        } else {
          // Fallback to system share
          await Share.share({
            message: whatsappMessage,
            title: 'HR Report - Share via WhatsApp',
          });
          console.log('✅ Report shared via system share');
          return true;
        }
      }

    } catch (error) {
      console.error('❌ WhatsApp sending error:', error);
      Alert.alert('WhatsApp Error', 'Failed to send WhatsApp report. Please try again.');
      return false;
    }
  }

  // Send to multiple WhatsApp numbers
  async sendWhatsAppToMultiple(reportData: ReportData): Promise<{ success: number; failed: number }> {
    const phoneNumbers = this.config.whatsapp?.phoneNumbers || [];
    let success = 0;
    let failed = 0;

    for (const phoneNumber of phoneNumbers) {
      const result = await this.sendWhatsAppReport(reportData, phoneNumber);
      if (result) {
        success++;
      } else {
        failed++;
      }
      
      // Small delay between sends to prevent rate limiting
      await new Promise<void>(resolve => setTimeout(() => resolve(), 1000));
    }

    return { success, failed };
  }

  // Schedule daily automatic reports
  scheduleDailyReport(getReportData: () => Promise<ReportData>): void {
    try {
      console.log('📅 Setting up daily report schedule...');
      
      // This is a simplified version - in production you'd use proper background tasks
      const checkAndSend = async () => {
        const now = new Date();
        const hour = now.getHours();
        
        // Send daily report at 6 PM (18:00)
        if (hour === 18) {
          console.log('⏰ Daily report time - sending notifications...');
          
          try {
            const reportData = await getReportData();
            
            // Send via email
            await this.sendEmailReport(reportData);
            
            // Send via WhatsApp
            await this.sendWhatsAppToMultiple(reportData);
            
            console.log('✅ Daily reports sent successfully');
          } catch (error) {
            console.error('❌ Daily report sending failed:', error);
          }
        }
      };

      // Check every hour
      setInterval(checkAndSend, 60 * 60 * 1000);
      
      console.log('✅ Daily report scheduler activated');
    } catch (error) {
      console.error('❌ Scheduler setup error:', error);
    }
  }

  // Update notification configuration
  updateConfig(newConfig: Partial<NotificationConfig>): void {
    this.config = { ...this.config, ...newConfig };
    console.log('🔧 Notification config updated:', this.config);
  }

  // Get current configuration
  getConfig(): NotificationConfig {
    return { ...this.config };
  }

  // Test notification sending
  async testNotifications(): Promise<{ email: boolean; whatsapp: boolean }> {
    console.log('🧪 Testing notification services...');
    
    const testReport: ReportData = {
      title: '🧪 Test Report',
      content: `This is a test message from Sigma Solar HR App.
      
📊 System Status: ✅ Working
⏰ Time: ${new Date().toLocaleString()}
📱 Device: React Native Android

If you received this message, notifications are working correctly!`,
      timestamp: new Date(),
      type: 'VERIFICATION_SUMMARY'
    };

    const emailResult = await this.sendEmailReport(testReport);
    const whatsappResult = await this.sendWhatsAppReport(testReport);

    return {
      email: emailResult,
      whatsapp: whatsappResult
    };
  }

  // Format report for sharing
  formatReportForSharing(reportData: ReportData): string {
    return `
🏭 SIGMA SOLAR PLANT
${reportData.title}

${reportData.content}

---
📱 Generated by HR Verification App
⏰ ${reportData.timestamp.toLocaleString()}
🔐 Authorized Personnel Only

Visit: www.sigmasolar.com
Contact: info@sigmasolar.com
`;
  }
}

// Export singleton instance
export const notificationService = new NotificationService();
export default NotificationService;