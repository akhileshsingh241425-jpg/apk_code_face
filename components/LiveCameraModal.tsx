import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Modal,
  SafeAreaView,
  StatusBar,
  Dimensions,
  ActivityIndicator,
  PermissionsAndroid,
  Platform,
  Image,
} from 'react-native';
import { launchImageLibrary, launchCamera, ImagePickerResponse } from 'react-native-image-picker';
import { Camera, useCameraDevices, useCameraPermission } from 'react-native-vision-camera';
import { Employee } from '../services/EmployeeService';
import { simpleFaceVerificationService } from '../services/SimpleFaceVerificationService';
import { auditService } from '../services/AuditService';
import { verificationStorage } from '../services/VerificationStorage';

interface LiveCameraModalProps {
  visible: boolean;
  employee: Employee | null;
  onClose: () => void;
  onVerificationComplete: (success: boolean) => void;
}

const { width, height } = Dimensions.get('window');
const CIRCLE_SIZE = width * 0.75;

const LiveCameraModal: React.FC<LiveCameraModalProps> = ({
  visible,
  employee,
  onClose,
  onVerificationComplete,
}) => {
  const [isProcessing, setIsProcessing] = useState(false);
  const [isCameraReady, setIsCameraReady] = useState(false);
  const [cameraType, setCameraType] = useState<'front' | 'back'>('front');
  const [capturedPhoto, setCapturedPhoto] = useState<any>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [cameraError, setCameraError] = useState(false);
  const camera = useRef<Camera>(null);
  const devices = useCameraDevices();
  const { hasPermission, requestPermission } = useCameraPermission();
  
  const device = devices.find(d => d.position === cameraType);

  useEffect(() => {
    if (visible && !hasPermission) {
      console.log('🔒 Requesting camera permission...');
      requestPermission().then(granted => {
        console.log(`📷 Camera permission: ${granted ? 'GRANTED' : 'DENIED'}`);
        if (!granted) {
          Alert.alert(
            'Camera Permission Required', 
            'Please enable camera permission in device settings to use face verification. You can use gallery upload as alternative.',
            [
              { text: 'Cancel', onPress: () => onClose() },
              { text: 'Try Gallery Instead', onPress: () => handleGalleryUpload() }
            ]
          );
        }
      });
    }
  }, [visible, hasPermission, requestPermission]);

  useEffect(() => {
    if (visible && device) {
      setIsCameraReady(false);
      setTimeout(() => setIsCameraReady(true), 1000);
    } else {
      setIsCameraReady(false);
    }
  }, [visible, device, hasPermission]);

  const capturePhoto = async () => {
    if (!employee || isProcessing) return;
    setIsProcessing(true);
    // Try in-app capture first
    if (camera.current && isCameraReady) {
      try {
        console.log('📷 Capturing in-app photo (takePhoto)');
        const photo = await camera.current.takePhoto();
        console.log(`📸 In-app photo captured: ${photo.path}`);

        const photoFile = {
          uri: Platform.OS === 'android' ? `file://${photo.path}` : photo.path,
          type: 'image/jpeg',
          name: `camera_${Date.now()}.jpg`,
        };

        console.log('📤 In-app photo ready (uncompressed) - will compress before upload');
        // set for preview and compress/upload later in verify
        setCapturedPhoto({ photo, photoFile });
        setShowPreview(true);
        setIsProcessing(false);
        return;
      } catch (err: any) {
        console.warn('⚠️ In-app takePhoto failed, falling back to native camera picker:', err);
        // fall through to launchCamera
      }
    }

    // Fallback: launch native camera picker (compressed)
    try {
      console.log('📷 Launching native camera (compressed fallback)...');

      launchCamera(
        {
          mediaType: 'photo',
          quality: 0.8,
          maxWidth: 1024,
          maxHeight: 1024,
          cameraType: cameraType === 'front' ? 'front' : 'back',
        },
        async (response: ImagePickerResponse) => {
          try {
            if (response.didCancel) {
              console.log('📵 Camera cancelled');
              setIsProcessing(false);
              return;
            }

            if (response.errorCode) {
              console.error('🚨 Camera picker error:', response.errorMessage || response.errorCode);
              Alert.alert('Camera Error', response.errorMessage || 'Camera error');
              setIsProcessing(false);
              return;
            }

            if (response.assets && response.assets[0]) {
              const asset = response.assets[0];
              console.log('📸 Camera (picker) photo selected');
              console.log(`📏 Photo size: ${asset.width}x${asset.height}`);

              const photoFile = {
                uri: asset.uri!,
                type: asset.type || 'image/jpeg',
                name: asset.fileName || `camera_${Date.now()}.jpg`,
              };

              console.log('📤 Compressed photo ready for API');
              console.log(`📁 Photo URI: ${photoFile.uri}`);

              setCapturedPhoto({ photo: null, photoFile });
              setShowPreview(true);
            }
          } catch (err: any) {
            console.error('🚨 Error processing camera picker result:', err);
            Alert.alert('Camera Error', err.message || 'Unknown error');
          } finally {
            setIsProcessing(false);
          }
        }
      );
    } catch (error: any) {
      console.error('🚨 Camera launch error:', error);
      Alert.alert('Camera Error', error.message || 'Failed to launch camera');
      setIsProcessing(false);
    }
  };

  // Verification function for captured photo
  const verifyPhoto = async () => {
    if (!capturedPhoto || !employee || isProcessing) return;

    try {
      setIsProcessing(true);
      console.log('🚀 Starting verification...');
      
      const result = await simpleFaceVerificationService.verifyFace(
        capturedPhoto.photoFile,
        employee.employeeId
      );
      
      console.log(`📊 Result: ${result.success} - ${result.message}`);
      console.log(`🔍 Result object:`, JSON.stringify(result, null, 2));
      console.log(`🔍 result.success type: ${typeof result.success}, value: ${result.success}`);

      if (result.success) {
        console.log('🎯 ENTERED SUCCESS BLOCK - About to save verification...');
        // Store verification in local storage
        console.log('💾 ABOUT TO SAVE VERIFICATION TO STORAGE...');
        const storageResult = await verificationStorage.addVerification({
          employeeId: employee.employeeId,
          employeeName: employee.fullName,
          verificationTime: new Date(),
          hrId: 'hr@sigmasolar.com', // Default HR ID
          hrName: 'HR System',
          faceMatchScore: result.face_confidence,
          location: {
            latitude: 28.7041, // Default plant location
            longitude: 77.1025
          },
          status: 'VERIFIED',
        });
        console.log(`💾 STORAGE RESULT: ${storageResult}`);

        // Log audit trail
        await auditService.logAction(
          'EMPLOYEE_VERIFIED',
          'hr@sigmasolar.com',
          'HR System',
          employee.employeeId,
          employee.fullName,
          {
            faceMatchScore: result.face_confidence,
            location: { latitude: 28.7041, longitude: 77.1025 },
            additionalNotes: `Camera verification successful - Face: ${result.face_confidence}%, Spoof: ${result.spoof_confidence}%`
          }
        );

        Alert.alert(
          'Verification Successful ✅',
          `${employee.fullName} verified successfully!\nFace Match: ${result.face_confidence}%\nSpoof Confidence: ${result.spoof_confidence}%`,
          [{ text: 'Continue', onPress: () => {
            onVerificationComplete(true);
            onClose();
          }}]
        );
      } else {
        Alert.alert(
          'Verification Failed ❌',
          `${result.message}\n\nTips for better results:\n• Use good lighting\n• Face camera directly\n• Keep photo clear and focused`,
          [
            { text: 'Retake', onPress: () => {
              setShowPreview(false);
              setCapturedPhoto(null);
              setIsProcessing(false);
            }},
            { text: 'Cancel', onPress: () => onClose() }
          ]
        );
      }
    } catch (error: any) {
      console.error('❌ Verification error:', error);
      Alert.alert('Error', error.message, [
        { text: 'Try Again', onPress: () => setIsProcessing(false) }
      ]);
    } finally {
      setIsProcessing(false);
    }
  };

  const retakePhoto = () => {
    setShowPreview(false);
    setCapturedPhoto(null);
    setIsProcessing(false);
  };

  // Gallery upload as fallback
  const handleGalleryUpload = async () => {
    try {
      launchImageLibrary(
        {
          mediaType: 'photo',
          quality: 0.8,
          maxWidth: 1024,
          maxHeight: 1024,
        },
        async (response: ImagePickerResponse) => {
          if (response.assets && response.assets[0] && employee) {
            setIsProcessing(true);
            const asset = response.assets[0];
            
            console.log('📷 Gallery photo selected');
            console.log(`📏 Gallery photo: ${asset.width}x${asset.height}`);
            
            const photoFile = {
              uri: asset.uri!,
              type: asset.type || 'image/jpeg',
              name: asset.fileName || `gallery_${Date.now()}.jpg`,
            };
            
            try {
              const result = await simpleFaceVerificationService.verifyFace(
                photoFile,
                employee.employeeId
              );
              
              if (result.success) {
                console.log('🎯 GALLERY VERIFICATION SUCCESS - About to save...');
                // Store verification in local storage (same as camera)
                console.log('💾 GALLERY - ABOUT TO SAVE VERIFICATION TO STORAGE...');
                const storageResult = await verificationStorage.addVerification({
                  employeeId: employee.employeeId,
                  employeeName: employee.fullName,
                  verificationTime: new Date(),
                  hrId: 'hr@sigmasolar.com', // Default HR ID
                  hrName: 'HR System',
                  faceMatchScore: result.face_confidence,
                  location: {
                    latitude: 28.7041, // Default plant location
                    longitude: 77.1025
                  },
                  status: 'VERIFIED',
                });
                console.log(`💾 GALLERY STORAGE RESULT: ${storageResult}`);
                
                // Log audit trail (same as camera)
                await auditService.logAction(
                  'EMPLOYEE_VERIFIED',
                  'hr@sigmasolar.com',
                  'HR System',
                  employee.employeeId,
                  employee.fullName,
                  {
                    faceMatchScore: result.face_confidence,
                    location: { latitude: 28.7041, longitude: 77.1025 },
                    additionalNotes: `Gallery verification successful - Face: ${result.face_confidence}%, Spoof: ${result.spoof_confidence}%`
                  }
                );
                
                Alert.alert(
                  'Verification Successful ✅',
                  `${employee.fullName} verified successfully!\nFace Match: ${result.face_confidence}%\nSpoof Confidence: ${result.spoof_confidence}%`,
                  [{ text: 'Continue', onPress: () => {
                    onVerificationComplete(true);
                    onClose();
                  }}]
                );
              }
            } catch (error) {
              console.error('Gallery verification error:', error);
            } finally {
              setIsProcessing(false);
            }
          }
        }
      );
    } catch (error) {
      console.error('Gallery picker error:', error);
    }
  };

  if (!employee) return null;

  if (!hasPermission) {
    return (
      <Modal visible={visible} animationType="slide" presentationStyle="fullScreen">
        <SafeAreaView style={styles.container}>
          <View style={styles.permissionContainer}>
            <Text style={styles.permissionText}>Camera permission required</Text>
            <TouchableOpacity onPress={requestPermission} style={styles.permissionButton}>
              <Text style={styles.permissionButtonText}>Grant Permission</Text>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </Modal>
    );
  }

  // Photo Preview Modal
  if (showPreview && capturedPhoto) {
    return (
      <Modal visible={visible} animationType="slide" presentationStyle="fullScreen">
        <SafeAreaView style={styles.container}>
          <StatusBar barStyle="light-content" backgroundColor="#000" />
          
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.headerTitle}>Photo Preview</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <Text style={styles.closeButtonText}>✕</Text>
            </TouchableOpacity>
          </View>

          {/* Photo Preview */}
          <View style={styles.previewContainer}>
            <Image 
              source={{ uri: capturedPhoto.photoFile.uri }} 
              style={styles.previewImage}
              resizeMode="contain"
            />
          </View>

          {/* Employee Info */}
          <View style={styles.employeeInfo}>
            <Text style={styles.employeeName}>{employee.fullName}</Text>
            <Text style={styles.employeeId}>ID: {employee.employeeId}</Text>
            <Text style={styles.employeeDepartment}>{employee.department}</Text>
          </View>

          {/* Action Buttons */}
          <View style={styles.previewActions}>
            <TouchableOpacity 
              style={[styles.actionButton, styles.retakeButton]} 
              onPress={retakePhoto}
              disabled={isProcessing}
            >
              <Text style={styles.retakeButtonText}>📷 Retake</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={[styles.actionButton, styles.verifyButton]} 
              onPress={verifyPhoto}
              disabled={isProcessing}
            >
              {isProcessing ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text style={styles.verifyButtonText}>✓ Verify Face</Text>
              )}
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </Modal>
    );
  }

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen">
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="light-content" backgroundColor="#000" />
        
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Face Verification</Text>
          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <Text style={styles.closeButtonText}>✕</Text>
          </TouchableOpacity>
        </View>

        {/* Employee Info */}
        <View style={styles.employeeInfo}>
          <Text style={styles.employeeName}>{employee.fullName}</Text>
          <Text style={styles.employeeId}>ID: {employee.employeeId}</Text>
          <Text style={styles.employeeDepartment}>{employee.department}</Text>
        </View>

        {/* Camera Preview (in-app) */}
        <View style={styles.cameraContainer}>
          {device && hasPermission && !cameraError ? (
            <>
              <Camera
                ref={camera}
                style={styles.camera}
                device={device}
                isActive={visible && !showPreview}
                photo={true}
                enableZoomGesture={false}
                onError={(error) => {
                  console.error('🚨 Camera Error:', error);
                  setCameraError(true);
                  setIsCameraReady(false);
                }}
              />

              {/* Face Guide Circle overlay */}
              <View style={styles.faceGuide} pointerEvents="none">
                <View style={styles.guideCircle} />
                <Text style={styles.guideText}>Position your face in the circle</Text>
              </View>
            </>
          ) : (
            <View style={styles.cameraLoading}>
              <Text style={styles.loadingText}>Camera preview unavailable. Use Capture or Gallery.</Text>
            </View>
          )}
        </View>

        {/* Controls */}
        <View style={styles.controls}>
          {/* Camera Switch */}
          <TouchableOpacity 
            style={styles.switchButton}
            onPress={() => setCameraType(cameraType === 'front' ? 'back' : 'front')}
          >
            <Text style={styles.switchButtonText}>🔄</Text>
          </TouchableOpacity>

          {/* Capture Button */}
          <TouchableOpacity 
            style={[styles.captureButton, isProcessing && styles.captureButtonDisabled]}
            onPress={capturePhoto}
            disabled={isProcessing}
          >
            {isProcessing ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <>
                <Text style={styles.captureButtonIcon}>📷</Text>
                <Text style={styles.captureButtonText}>Capture</Text>
              </>
            )}
          </TouchableOpacity>

          {/* Gallery Button */}
          <TouchableOpacity 
            style={styles.galleryButton}
            onPress={handleGalleryUpload}
          >
            <Text style={styles.galleryButtonText}>🖼️</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
  },
  closeButton: {
    padding: 10,
  },
  closeButtonText: {
    fontSize: 24,
    color: '#fff',
    fontWeight: 'bold',
  },
  employeeInfo: {
    padding: 20,
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  employeeName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 5,
  },
  employeeId: {
    fontSize: 14,
    color: '#ccc',
    marginBottom: 2,
  },
  employeeDepartment: {
    fontSize: 14,
    color: '#999',
  },
  cameraContainer: {
    flex: 1,
    position: 'relative',
  },
  camera: {
    flex: 1,
  },
  cameraLoading: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: '#fff',
    marginTop: 10,
    fontSize: 16,
  },
  faceGuide: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
  },
  faceGuideCenter: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  guideCircle: {
    width: CIRCLE_SIZE,
    height: CIRCLE_SIZE,
    borderRadius: CIRCLE_SIZE / 2,
    borderWidth: 3,
    borderColor: '#00ff00',
    backgroundColor: 'transparent',
  },
  guideText: {
    color: '#fff',
    marginTop: 20,
    fontSize: 16,
    textAlign: 'center',
    backgroundColor: 'rgba(0,0,0,0.7)',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
  },
  controls: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 30,
    paddingVertical: 30,
    backgroundColor: '#111',
  },
  switchButton: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  switchButtonText: {
    fontSize: 24,
  },
  captureButton: {
    backgroundColor: '#ff6b6b',
    paddingVertical: 18,
    paddingHorizontal: 30,
    borderRadius: 35,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 8,
  },
  captureButtonDisabled: {
    backgroundColor: '#666',
  },
  captureButtonIcon: {
    fontSize: 16,
    marginRight: 8,
  },
  captureButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: 'bold',
  },
  galleryButton: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  galleryButtonText: {
    fontSize: 24,
  },
  permissionContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  permissionText: {
    fontSize: 16,
    color: '#fff',
    textAlign: 'center',
    marginBottom: 20,
  },
  permissionButton: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 30,
    paddingVertical: 12,
    borderRadius: 25,
  },
  permissionButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  previewContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#000',
  },
  previewImage: {
    width: '90%',
    height: '80%',
    borderRadius: 10,
  },
  previewActions: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingHorizontal: 20,
    paddingVertical: 30,
    backgroundColor: '#111',
  },
  actionButton: {
    paddingVertical: 15,
    paddingHorizontal: 30,
    borderRadius: 25,
    minWidth: 120,
    alignItems: 'center',
  },
  retakeButton: {
    backgroundColor: '#666',
  },
  retakeButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  verifyButton: {
    backgroundColor: '#4CAF50',
  },
  verifyButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  cameraErrorText: {
    color: '#ff4444',
    fontSize: 18,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 20,
  },
  fallbackGalleryButton: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 30,
    paddingVertical: 15,
    borderRadius: 25,
    marginTop: 10,
  },
  fallbackGalleryButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
    textAlign: 'center',
  },
});

export default LiveCameraModal;