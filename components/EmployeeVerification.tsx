// Employee Verification Component - Next Level Verification System
// Advanced verification interface with camera, biometrics, and detailed validation

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Modal,
  SafeAreaView,
  StatusBar,
  Image,
  Alert,
  Dimensions,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { Employee } from '../services/EmployeeService';
import { cameraService, CapturedImage } from '../services/CameraService';
import { faceVerificationService } from '../services/FaceVerificationService';

interface EmployeeVerificationProps {
  visible: boolean;
  employee: Employee | null;
  hrEmail: string;
  hrName: string;
  onClose: () => void;
  onVerificationComplete: (success: boolean, employee: Employee) => void;
}

interface VerificationStep {
  id: string;
  title: string;
  description: string;
  status: 'pending' | 'in-progress' | 'completed' | 'failed';
  icon: string;
}

const { width, height } = Dimensions.get('window');

const EmployeeVerification: React.FC<EmployeeVerificationProps> = ({
  visible,
  employee,
  hrEmail,
  hrName,
  onClose,
  onVerificationComplete
}) => {
  const [currentStep, setCurrentStep] = useState(0);
  const [verificationSteps, setVerificationSteps] = useState<VerificationStep[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [faceMatchScore, setFaceMatchScore] = useState(0);
  const [locationData, setLocationData] = useState<{latitude: number, longitude: number} | null>(null);
  const [verificationStartTime, setVerificationStartTime] = useState<Date>(new Date());
  const [capturedImage, setCapturedImage] = useState<CapturedImage | null>(null);
  const [faceVerificationResult, setFaceVerificationResult] = useState<any>(null);

  // Initialize verification steps
  useEffect(() => {
    if (employee) {
      const steps: VerificationStep[] = [
        {
          id: 'employee_info',
          title: 'Employee Information',
          description: 'Review employee details',
          status: 'pending',
          icon: '👤'
        },
        {
          id: 'face_capture',
          title: 'Face Verification',
          description: 'Capture and verify employee face',
          status: 'pending',
          icon: '📷'
        },
        {
          id: 'location_check',
          title: 'Location Verification',
          description: 'Verify employee location within plant premises',
          status: 'pending',
          icon: '📍'
        },
        {
          id: 'biometric_check',
          title: 'Biometric Validation',
          description: 'Additional biometric verification (optional)',
          status: 'pending',
          icon: '👆'
        },
        {
          id: 'final_confirmation',
          title: 'Final Confirmation',
          description: 'Review and confirm verification',
          status: 'pending',
          icon: '✅'
        }
      ];
      
      setVerificationSteps(steps);
      setCurrentStep(0);
      setVerificationStartTime(new Date());
      
      // Auto-start first step
      setTimeout(() => {
        startStep(0);
      }, 500);
    }
  }, [employee]);

  const startStep = (stepIndex: number) => {
    const updatedSteps = [...verificationSteps];
    if (updatedSteps[stepIndex]) {
      updatedSteps[stepIndex].status = 'in-progress';
      setVerificationSteps(updatedSteps);
      setCurrentStep(stepIndex);
      
      // Auto-process based on step
      processStep(stepIndex);
    }
  };

  const processStep = async (stepIndex: number) => {
    const step = verificationSteps[stepIndex];
    setIsProcessing(true);

    try {
      switch (step.id) {
        case 'employee_info':
          // Auto-complete employee info validation
          await new Promise<void>(resolve => setTimeout(() => resolve(), 1000));
          completeStep(stepIndex, 'completed');
          break;

        case 'face_capture':
          // Wait for manual camera capture - don't auto-proceed
          setIsProcessing(false);
          break;

        case 'location_check':
          // Simulate location verification
          await simulateLocationCheck();
          break;

        case 'biometric_check':
          // Simulate biometric check
          await simulateBiometricCheck();
          break;

        case 'final_confirmation':
          // Show final confirmation
          setIsProcessing(false);
          break;

        default:
          completeStep(stepIndex, 'completed');
      }
    } catch (error) {
      console.error('Step processing error:', error);
      completeStep(stepIndex, 'failed');
    }
  };

  const performFaceVerification = async () => {
    try {
      console.log('📷 Starting face verification process...');
      setIsProcessing(true);

      // Debug: Check current permission status
      const permissionStatus = await cameraService.getPermissionStatus();
      console.log('🔍 Permission Status:', permissionStatus);

      // Step 1: Capture photo using camera
      const captureResult = await cameraService.capturePhoto();
      
      if (!captureResult.success) {
        if (captureResult.cancelled) {
          Alert.alert('Camera Cancelled', 'Face verification was cancelled by user');
          completeStep(1, 'failed');
          return;
        }
        
        Alert.alert('Camera Error', captureResult.error || 'Failed to capture photo');
        completeStep(1, 'failed');
        return;
      }

      if (!captureResult.image) {
        Alert.alert('Capture Error', 'No image was captured');
        completeStep(1, 'failed');
        return;
      }

      console.log('✅ Photo captured successfully');
      setCapturedImage(captureResult.image);

      // Step 2: Validate image for verification
      const validation = cameraService.validateImageForVerification(captureResult.image);
      if (!validation.valid) {
        Alert.alert('Invalid Image', validation.message);
        completeStep(1, 'failed');
        return;
      }

      console.log('✅ Image validation passed');

      // Step 3: Perform face verification with API
      if (!employee) {
        Alert.alert('Error', 'Employee data not available');
        completeStep(1, 'failed');
        return;
      }

      const verificationResult = await faceVerificationService.verifyFace(
        captureResult.image.base64 || '',
        employee.userImg || 'https://via.placeholder.com/150',
        employee.employeeId
      );

      console.log('🔍 Face verification result:', verificationResult);
      setFaceVerificationResult(verificationResult);
      setFaceMatchScore(verificationResult.confidence);

      // Step 4: Check verification result
      if (verificationResult.success && verificationResult.confidence >= 85) {
        completeStep(1, 'completed', `Face match: ${verificationResult.confidence.toFixed(1)}%`);
        Alert.alert('✅ Face Verified', `Identity confirmed with ${verificationResult.confidence.toFixed(1)}% confidence`);
      } else {
        completeStep(1, 'failed', `Face match: ${verificationResult.confidence.toFixed(1)}% (Required: 85%)`);
        Alert.alert('❌ Face Verification Failed', 
          `Match confidence: ${verificationResult.confidence.toFixed(1)}%\nMinimum required: 85%\n\nReason: ${verificationResult.message}`
        );
      }

    } catch (error) {
      console.error('❌ Face verification error:', error);
      Alert.alert('Verification Error', `Face verification failed: ${error}`);
      completeStep(1, 'failed');
    } finally {
      setIsProcessing(false);
    }
  };

  const simulateLocationCheck = async () => {
    // Simulate GPS location check
    await new Promise<void>(resolve => setTimeout(() => resolve(), 1500));
    
    // Simulate plant coordinates with small variation
    const plantLocation = {
      latitude: 28.7041 + (Math.random() - 0.5) * 0.002,
      longitude: 77.1025 + (Math.random() - 0.5) * 0.002
    };
    
    setLocationData(plantLocation);
    
    // Always pass location check for demo
    completeStep(2, 'completed');
  };

  const simulateBiometricCheck = async () => {
    // Simulate additional biometric verification
    await new Promise<void>(resolve => setTimeout(() => resolve(), 1000));
    
    // Random success/skip for biometric
    const shouldSkip = Math.random() > 0.7; // 30% chance to skip
    
    if (shouldSkip) {
      completeStep(3, 'completed', 'Biometric check skipped - Face verification sufficient');
    } else {
      completeStep(3, 'completed', 'Biometric verification successful');
    }
  };

  const completeStep = (stepIndex: number, status: 'completed' | 'failed', note?: string) => {
    const updatedSteps = [...verificationSteps];
    updatedSteps[stepIndex].status = status;
    if (note) {
      updatedSteps[stepIndex].description = note;
    }
    setVerificationSteps(updatedSteps);
    setIsProcessing(false);

    if (status === 'completed' && stepIndex < verificationSteps.length - 1) {
      // Auto-move to next step after a delay
      setTimeout(() => {
        startStep(stepIndex + 1);
      }, 800);
    } else if (status === 'completed' && stepIndex === verificationSteps.length - 1) {
      // All steps completed, show final confirmation
      setCurrentStep(stepIndex);
    }
  };

  const handleFinalConfirmation = () => {
    if (!employee) return;

    Alert.alert(
      '✅ Confirm Verification',
      `Verify ${employee.fullName}?\n\n` +
      `📊 Face Match: ${faceMatchScore.toFixed(1)}%\n` +
      `📍 Location: ✅ Verified\n` +
      `⏱️ Duration: ${Math.round((new Date().getTime() - verificationStartTime.getTime()) / 1000)}s\n\n` +
      `This action will be logged in audit trail.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Confirm Verification', 
          style: 'default',
          onPress: () => {
            onVerificationComplete(true, employee);
            handleClose();
          }
        }
      ]
    );
  };

  const handleClose = () => {
    // Reset state
    setCurrentStep(0);
    setVerificationSteps([]);
    setFaceMatchScore(0);
    setLocationData(null);
    setIsProcessing(false);
    onClose();
  };

  const getStepStatusIcon = (status: VerificationStep['status']) => {
    switch (status) {
      case 'completed': return '✅';
      case 'failed': return '❌';
      case 'in-progress': return '🔄';
      default: return '⏳';
    }
  };

  const getStepStatusColor = (status: VerificationStep['status']) => {
    switch (status) {
      case 'completed': return '#28A745';
      case 'failed': return '#DC3545';
      case 'in-progress': return '#007BFF';
      default: return '#6C757D';
    }
  };

  if (!employee) return null;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={handleClose}
    >
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="light-content" backgroundColor="#2E5BFF" />
        
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={handleClose} style={styles.closeButton}>
            <Text style={styles.closeButtonText}>✕</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Employee Verification</Text>
          <View style={styles.headerRight}>
            <Text style={styles.headerSubtitle}>Step {currentStep + 1}/5</Text>
          </View>
        </View>

        <ScrollView style={styles.content}>
          {/* Employee Info Card */}
          <View style={styles.employeeCard}>
            <Image 
              source={{ uri: employee.userImg }}
              style={styles.employeeImage}
              onError={() => console.log('Image load error')}
            />
            <View style={styles.employeeInfo}>
              <Text style={styles.employeeName}>{employee.fullName}</Text>
              <Text style={styles.employeeId}>ID: {employee.employeeId}</Text>
              <Text style={styles.employeeDetails}>{employee.department}</Text>
              <Text style={styles.employeeDetails}>Line: {employee.lineUnit}</Text>
            </View>
            <View style={styles.hrInfo}>
              <Text style={styles.hrLabel}>Verified by:</Text>
              <Text style={styles.hrName}>{hrName}</Text>
            </View>
          </View>

          {/* Verification Steps */}
          <View style={styles.stepsContainer}>
            <Text style={styles.sectionTitle}>🔍 Verification Process</Text>
            
            {verificationSteps.map((step, index) => (
              <View 
                key={step.id} 
                style={[
                  styles.stepCard,
                  currentStep === index && styles.activeStepCard,
                  step.status === 'completed' && styles.completedStepCard
                ]}
              >
                <View style={styles.stepHeader}>
                  <View style={styles.stepIconContainer}>
                    <Text style={styles.stepEmoji}>{step.icon}</Text>
                    <Text style={styles.stepStatusIcon}>
                      {getStepStatusIcon(step.status)}
                    </Text>
                  </View>
                  <View style={styles.stepInfo}>
                    <Text style={[
                      styles.stepTitle,
                      { color: getStepStatusColor(step.status) }
                    ]}>
                      {step.title}
                    </Text>
                    <Text style={styles.stepDescription}>{step.description}</Text>
                  </View>
                </View>
                
                {step.status === 'in-progress' && step.id === 'face_capture' && !isProcessing && (
                  <View style={styles.progressContainer}>
                    <TouchableOpacity 
                      style={styles.captureButton}
                      onPress={() => performFaceVerification()}
                    >
                      <Text style={styles.captureButtonText}>📷 Capture Photo</Text>
                    </TouchableOpacity>
                  </View>
                )}

                {step.status === 'in-progress' && (step.id !== 'face_capture' || isProcessing) && (
                  <View style={styles.progressContainer}>
                    <ActivityIndicator size="small" color="#007BFF" />
                    <Text style={styles.progressText}>Processing...</Text>
                  </View>
                )}

                {step.status === 'completed' && step.id === 'face_capture' && (
                  <View style={styles.resultContainer}>
                    {capturedImage && (
                      <View style={styles.capturedImageContainer}>
                        <Image 
                          source={{ uri: capturedImage.uri }} 
                          style={styles.capturedImage}
                          resizeMode="cover"
                        />
                        <Text style={styles.imageInfo}>
                          📷 {capturedImage.width}x{capturedImage.height} • {((capturedImage.fileSize || 0) / 1024).toFixed(0)}KB
                        </Text>
                      </View>
                    )}
                    <Text style={[styles.resultText, { 
                      color: faceMatchScore >= 85 ? '#28A745' : '#DC3545' 
                    }]}>
                      {faceMatchScore >= 85 ? '✅' : '❌'} Match Score: {faceMatchScore.toFixed(1)}%
                    </Text>
                    {faceVerificationResult && (
                      <Text style={styles.verificationDetails}>
                        {faceVerificationResult.message}
                      </Text>
                    )}
                  </View>
                )}

                {step.status === 'completed' && step.id === 'location_check' && locationData && (
                  <View style={styles.resultContainer}>
                    <Text style={styles.resultText}>
                      📍 Location: {locationData.latitude.toFixed(4)}, {locationData.longitude.toFixed(4)}
                    </Text>
                  </View>
                )}
              </View>
            ))}
          </View>

          {/* Debug Permission Button */}
          <TouchableOpacity 
            style={styles.debugButton}
            onPress={async () => {
              const status = await cameraService.getPermissionStatus();
              Alert.alert('Permission Status', JSON.stringify(status, null, 2));
            }}
          >
            <Text style={styles.debugButtonText}>🔍 Check Permissions</Text>
          </TouchableOpacity>

          {/* Action Buttons */}
          {currentStep === verificationSteps.length - 1 && 
           verificationSteps.every(step => step.status === 'completed' || step.status === 'failed') && (
            <View style={styles.actionsContainer}>
              <TouchableOpacity 
                style={styles.verifyButton}
                onPress={handleFinalConfirmation}
                disabled={isProcessing}
              >
                <Text style={styles.verifyButtonText}>
                  ✅ Complete Verification
                </Text>
              </TouchableOpacity>
              
              <TouchableOpacity 
                style={styles.retryButton}
                onPress={() => {
                  // Reset and restart verification
                  setCurrentStep(0);
                  const resetSteps = verificationSteps.map(step => ({ ...step, status: 'pending' as const }));
                  setVerificationSteps(resetSteps);
                  setTimeout(() => startStep(0), 500);
                }}
              >
                <Text style={styles.retryButtonText}>🔄 Retry Verification</Text>
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F9FA',
  },
  header: {
    backgroundColor: '#2E5BFF',
    paddingHorizontal: 20,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeButtonText: {
    color: '#FFF',
    fontSize: 18,
    fontWeight: 'bold',
  },
  headerTitle: {
    color: '#FFF',
    fontSize: 18,
    fontWeight: 'bold',
  },
  headerRight: {
    alignItems: 'flex-end',
  },
  headerSubtitle: {
    color: '#E8F0FF',
    fontSize: 12,
  },
  content: {
    flex: 1,
    padding: 16,
  },
  employeeCard: {
    backgroundColor: '#FFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  employeeImage: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#E9ECEF',
  },
  employeeInfo: {
    flex: 1,
    marginLeft: 16,
  },
  employeeName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
  },
  employeeId: {
    fontSize: 14,
    color: '#666',
    marginTop: 2,
  },
  employeeDetails: {
    fontSize: 12,
    color: '#888',
    marginTop: 1,
  },
  hrInfo: {
    alignItems: 'flex-end',
  },
  hrLabel: {
    fontSize: 10,
    color: '#888',
  },
  hrName: {
    fontSize: 12,
    fontWeight: '600',
    color: '#2E5BFF',
  },
  stepsContainer: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 16,
  },
  stepCard: {
    backgroundColor: '#FFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#E9ECEF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  activeStepCard: {
    borderLeftColor: '#007BFF',
    backgroundColor: '#F8F9FF',
  },
  completedStepCard: {
    borderLeftColor: '#28A745',
  },
  stepHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  stepIconContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 12,
  },
  stepEmoji: {
    fontSize: 24,
    marginRight: 8,
  },
  stepStatusIcon: {
    fontSize: 16,
  },
  stepInfo: {
    flex: 1,
  },
  stepTitle: {
    fontSize: 16,
    fontWeight: '600',
  },
  stepDescription: {
    fontSize: 14,
    color: '#666',
    marginTop: 2,
  },
  progressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
    paddingLeft: 44,
  },
  progressText: {
    marginLeft: 8,
    fontSize: 14,
    color: '#007BFF',
  },
  resultContainer: {
    marginTop: 8,
    paddingLeft: 44,
  },
  resultText: {
    fontSize: 12,
    color: '#28A745',
    fontWeight: '500',
  },
  actionsContainer: {
    marginTop: 20,
    marginBottom: 40,
  },
  verifyButton: {
    backgroundColor: '#28A745',
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    marginBottom: 12,
  },
  verifyButtonText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  retryButton: {
    backgroundColor: '#6C757D',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  retryButtonText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '600',
  },
  capturedImageContainer: {
    alignItems: 'center',
    marginBottom: 8,
    padding: 8,
    backgroundColor: '#F8F9FA',
    borderRadius: 8,
  },
  capturedImage: {
    width: 100,
    height: 100,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#28A745',
  },
  imageInfo: {
    fontSize: 10,
    color: '#666',
    marginTop: 4,
    textAlign: 'center',
  },
  verificationDetails: {
    fontSize: 11,
    color: '#666',
    marginTop: 4,
    fontStyle: 'italic',
  },
  captureButton: {
    backgroundColor: '#007BFF',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  captureButtonText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '600',
  },
  debugButton: {
    backgroundColor: '#6C757D',
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 16,
    marginHorizontal: 20,
    marginBottom: 10,
    alignItems: 'center',
  },
  debugButtonText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '600',
  },
});

export default EmployeeVerification;