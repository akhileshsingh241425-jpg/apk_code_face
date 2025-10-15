// Simple Face Verification Service - Just Works!

class SimpleFaceVerificationService {
  async verifyFace(photoFile: any, employeeId: string) {
    console.log('🚀🚀🚀 STARTING NEW FACE & SPOOF VERIFICATION 🚀🚀🚀');
    console.log(`Employee ID: ${employeeId}`);
    console.log(`Photo URI: ${photoFile.uri}`);

    try {
      // Create FormData for new API
      const formData = new FormData();
      formData.append('employee_id', employeeId);
      formData.append('image', {
        uri: photoFile.uri,
        type: 'image/jpeg',
        name: 'photo.jpg'
      });

      console.log('📡 Sending to API: http://93.127.194.235:8001/verify');
      console.log('📋 Form Data:');
      console.log(`   employee_id: ${employeeId}`);
      console.log(`   image: photo.jpg`);

      // Send to new API
      const response = await fetch('http://93.127.194.235:8001/verify', {
        method: 'POST',
        body: formData,
      });

      console.log(`📥 Response Status: ${response.status}`);

      if (!response.ok) {
        const errorText = await response.text();
        console.error('❌ API Error:', errorText);
        throw new Error(`API returned ${response.status}: ${errorText}`);
      }

      const apiResult = await response.json();
      console.log('✅ API Response:', JSON.stringify(apiResult, null, 2));

      // Parse spoof detection
      const spoof = apiResult.spoof_detection || {};
      const face = apiResult.face_verification || {};
      const employeeCheck = apiResult.employee_check || {};
      const processingTime = apiResult.processing_time || 0;

      // Log spoof detection
      console.log(`🕵️‍♂️ Spoof Detected: ${spoof.spoof_detected}`);
      console.log(`🔒 Spoof Confidence: ${spoof.confidence_percent || spoof.real_confidence || 0}%`);
      console.log(`🧑 Face Verified: ${face.verified}`);
      console.log(`🎯 Face Confidence: ${face.confidence || 0}%`);

      // Return all relevant info
      return {
        success: apiResult.success === true,
        message: apiResult.message || '',
        employee_exists: employeeCheck.exists || false,
        employee_name: employeeCheck.name || '',
        department: employeeCheck.department || '',
        spoof_detected: spoof.spoof_detected || false,
        spoof_confidence: spoof.confidence_percent || spoof.real_confidence || 0,
        face_verified: face.verified || false,
        face_confidence: face.confidence || 0,
        face_message: face.message || '',
        processing_time: processingTime,
        apiResponse: apiResult,
      };
    } catch (error: any) {
      console.error('❌ VERIFICATION ERROR:', error);
      return {
        success: false,
        message: `Network Error: ${error.message}`,
        spoof_detected: false,
        face_verified: false,
        face_confidence: 0,
        processing_time: 0,
      };
    }
  }
}

// Export simple service
export const simpleFaceVerificationService = new SimpleFaceVerificationService();
export default SimpleFaceVerificationService;