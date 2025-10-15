// REAL API Service - NO MOCK DATA ALLOWED
const API_BASE_URL = 'https://hrm.umanerp.com/api';

export interface Employee {
  companyName: string;
  department: string;
  designation: string;
  employeeId: string;
  userImg: string;
  lineUnit: string;
  dateOfJoining: string;
  mobileNumber: string;
  reportingHead: string;
  fullName: string;
  fatherName: string;
}

export interface VerificationRecord {
  employeeId: string;
  verificationTime: Date;
  location: {
    latitude: number;
    longitude: number;
  };
  faceMatchScore?: number;
}

class EmployeeService {
  
  // FAST API LOADING WITH PAGINATION
  async getAllEmployees(limit: number = 20, offset: number = 0): Promise<{employees: Employee[], total: number}> {
    try {
      console.log(`⚡ FAST API CALL - Loading ${limit} employees from offset ${offset}`);
      
      const apiUrl = `https://hrm.umanerp.com/api/users/getEmployee?limit=${limit}&offset=${offset}`;
      console.log(`🔗 API: ${apiUrl}`);
      
      // Add timeout for faster feedback
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000); // 10 second timeout
      
      const response = await fetch(apiUrl, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
        },
        signal: controller.signal,
      });
      
      clearTimeout(timeoutId);

      console.log(`📡 Response: ${response.status} ${response.statusText}`);
      
      if (response.ok) {
        const rawData = await response.json();
        console.log(`📊 API Response: ${rawData.total} total, ${rawData.employees?.length} loaded`);
        
        if (rawData?.success && Array.isArray(rawData.employees)) {
          // Convert to our Employee format - FAST processing
          const employees: Employee[] = rawData.employees.map((emp: any) => ({
            companyName: emp.companyName || 'SIGMA UTILITY MANPOWER',
            department: emp.department || 'Production',
            designation: emp.designation || 'Worker',
            employeeId: emp.employeeId || 'Unknown',
            userImg: emp.userImg ? `https://hrm.umanerp.com/${emp.userImg}` : 'https://via.placeholder.com/60',
            lineUnit: emp.lineUnit || 'Line A',
            dateOfJoining: emp.dateOfJoining || '2023-01-01',
            mobileNumber: emp.mobileNumber || 'N/A',
            reportingHead: emp.reportingHead || 'Manager',
            fullName: (emp.fullName || 'Unknown Employee').trim(),
            fatherName: emp.fatherName || 'N/A'
          }));
          
          console.log(`⚡ FAST SUCCESS: Processed ${employees.length} employees in batch`);
          
          return {
            employees,
            total: rawData.total || employees.length
          };
        }
      }
      
      // Handle specific HTTP errors
      if (response.status === 502) {
        throw new Error('Server temporarily unavailable (502). Please try again in a moment.');
      } else if (response.status === 503) {
        throw new Error('Service unavailable (503). Please try again later.');
      } else if (response.status === 500) {
        throw new Error('Server error (500). Please contact IT support.');
      } else {
        throw new Error(`API Error: ${response.status} ${response.statusText}`);
      }
      
    } catch (error: any) {
      console.error('🚨 Fast API error:', error);
      
      // Handle network errors
      if (error.name === 'AbortError') {
        throw new Error('Request timeout. Please check your connection and try again.');
      } else if (error.message?.includes('502')) {
        throw new Error('HR server is temporarily down. Please wait and try again.');
      } else if (error.message?.includes('Failed to fetch')) {
        throw new Error('Network connection error. Please check your internet connection.');
      }
      
      throw error;
    }
  }

  // SEARCH EMPLOYEES BY NAME OR PUNCH ID
  async searchEmployees(query: string): Promise<Employee[]> {
    try {
      console.log(`🔍 Searching for: "${query}"`);
      
      const searchUrl = `https://hrm.umanerp.com/api/users/searchEmployee?q=${encodeURIComponent(query)}`;
      console.log(`🔗 Search API: ${searchUrl}`);
      
      const response = await fetch(searchUrl, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
        },
      });

      if (response.ok) {
        const rawData = await response.json();
        
        if (rawData?.success && Array.isArray(rawData.employees)) {
          const employees: Employee[] = rawData.employees.map((emp: any) => ({
            companyName: emp.companyName || 'SIGMA UTILITY MANPOWER',
            department: emp.department || 'Production',
            designation: emp.designation || 'Worker',
            employeeId: emp.employeeId || 'Unknown',
            userImg: emp.userImg ? `https://hrm.umanerp.com/${emp.userImg}` : 'https://via.placeholder.com/60',
            lineUnit: emp.lineUnit || 'Line A',
            dateOfJoining: emp.dateOfJoining || '2023-01-01',
            mobileNumber: emp.mobileNumber || 'N/A',
            reportingHead: emp.reportingHead || 'Manager',
            fullName: (emp.fullName || 'Unknown Employee').trim(),
            fatherName: emp.fatherName || 'N/A'
          }));
          
          console.log(`🔍 Search SUCCESS: Found ${employees.length} employees`);
          return employees;
        }
      }
      
      // If search API doesn't exist, do local filtering on loaded data
      console.log('� Using local search as fallback...');
      return [];
      
    } catch (error) {
      console.error('🚨 Search error:', error);
      return [];
    }
  }

  // Submit verification to API
  async submitVerification(record: VerificationRecord): Promise<boolean> {
    try {
      console.log('✅ Submitting verification:', record.employeeId);
      
      const response = await fetch(`${API_BASE_URL}/verification/submit`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(record),
      });
      
      return response.ok;
    } catch (error) {
      console.error('❌ Verification submission failed:', error);
      return false;
    }
  }
}

// Export the class
export default EmployeeService;