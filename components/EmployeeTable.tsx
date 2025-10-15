import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  TextInput,
  Alert,
  ActivityIndicator,
} from 'react-native';
import EmployeeService, { Employee } from '../services/EmployeeService';
import { verificationStorage } from '../services/VerificationStorage';
import { auditService } from '../services/AuditService';
import LiveCameraModal from './LiveCameraModal';

interface EmployeeTableProps {
  hrEmail: string;
  hrName: string;
  onLogout: () => void;
  onOpenDashboard: () => void;
}

const EmployeeTable: React.FC<EmployeeTableProps> = ({ 
  hrEmail, 
  hrName,
  onLogout,
  onOpenDashboard
}) => {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [displayEmployees, setDisplayEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [totalEmployees, setTotalEmployees] = useState(0);
  const [currentPage, setCurrentPage] = useState(0);
  const [isSearchMode, setIsSearchMode] = useState(false);
  const [activeTab, setActiveTab] = useState<'unverified' | 'verified'>('unverified');
  const [verifiedEmployees, setVerifiedEmployees] = useState<Set<string>>(new Set());
  const [showVerificationModal, setShowVerificationModal] = useState(false);
  const [showEmbeddedCamera, setShowEmbeddedCamera] = useState(false);
  const [showLiveCamera, setShowLiveCamera] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);

  const employeeService = new EmployeeService();
  const PAGE_SIZE = 20; // Reduced page size for faster loading

  // Load verified employees from storage
  const loadVerifiedEmployees = async () => {
    try {
      const todayVerifications = await verificationStorage.getTodayVerifications();
      const verifiedIds = new Set(
        todayVerifications
          .filter(v => v.status === 'VERIFIED')
          .map(v => v.employeeId)
      );
      setVerifiedEmployees(verifiedIds);
      console.log(`📊 Loaded ${verifiedIds.size} verified employees for today`);
    } catch (error) {
      console.error('❌ Error loading verified employees:', error);
    }
  };

  // Update display employees based on active tab
  const updateDisplayEmployeesBasedOnTab = (employeeList: Employee[]) => {
    let filteredEmployees: Employee[] = [];
    
    if (activeTab === 'unverified') {
      // Show only unverified employees
      filteredEmployees = employeeList.filter(emp => !verifiedEmployees.has(emp.employeeId));
    } else {
      // Show only verified employees
      filteredEmployees = employeeList.filter(emp => verifiedEmployees.has(emp.employeeId));
    }
    
    setDisplayEmployees(filteredEmployees);
    console.log(`📊 Tab: ${activeTab}, Showing: ${filteredEmployees.length} employees`);
  };

  // Update display employees based on search
  const updateDisplayEmployees = (employeeList: Employee[]) => {
    const query = searchQuery.toLowerCase().trim();
    
    let searchResults = employeeList.filter(emp =>
      emp.fullName.toLowerCase().includes(query) ||
      emp.employeeId.toLowerCase().includes(query) ||
      (emp.department && emp.department.toLowerCase().includes(query)) ||
      (emp.lineUnit && emp.lineUnit.toLowerCase().includes(query))
    );

    // Apply tab filter to search results
    if (activeTab === 'unverified') {
      searchResults = searchResults.filter(emp => !verifiedEmployees.has(emp.employeeId));
    } else {
      searchResults = searchResults.filter(emp => verifiedEmployees.has(emp.employeeId));
    }
    
    setDisplayEmployees(searchResults);
  };

  const loadEmployees = async (page: number = 0, isLoadMore: boolean = false) => {
    try {
      setError(null);
      if (!isLoadMore) {
        setLoading(true);
        setCurrentPage(0);
      } else {
        setLoadingMore(true);
      }

      console.log(`📊 Loading employees - Page: ${page}, LoadMore: ${isLoadMore}`);

      const result = await employeeService.getAllEmployees(PAGE_SIZE, page * PAGE_SIZE);
      
      if (result.employees.length === 0 && page === 0) {
        setError('No employees found');
        return;
      }

      let newEmployees;
      if (isLoadMore) {
        newEmployees = [...employees, ...result.employees];
      } else {
        newEmployees = result.employees;
      }

      setEmployees(newEmployees);
      setTotalEmployees(result.total);
      setCurrentPage(page);

      // Update display list based on search and active tab
      if (searchQuery.trim()) {
        setIsSearchMode(true);
        updateDisplayEmployees(newEmployees);
      } else {
        setIsSearchMode(false);
        updateDisplayEmployeesBasedOnTab(newEmployees);
      }

      console.log(`✅ Loaded ${newEmployees.length} employees total`);
      
    } catch (error: any) {
      console.error('❌ Load employees error:', error);
      const errorMessage = error.message || 'Failed to load employees';
      setError(errorMessage);
    } finally {
      setLoading(false);
      setLoadingMore(false);
      setRefreshing(false);
    }
  };

  const handleSearch = async (query: string) => {
    setSearchQuery(query);
    
    if (!query.trim()) {
      setIsSearchMode(false);
      updateDisplayEmployeesBasedOnTab(employees);
      return;
    }

    setIsSearchMode(true);
    console.log(`🔍 Searching for: ${query}`);

    try {
      // Try API search first
      const searchResults = await employeeService.searchEmployees(query);
      if (searchResults.length > 0) {
        // Apply tab filter to search results
        let filteredResults = searchResults;
        if (activeTab === 'unverified') {
          filteredResults = searchResults.filter(emp => !verifiedEmployees.has(emp.employeeId));
        } else {
          filteredResults = searchResults.filter(emp => verifiedEmployees.has(emp.employeeId));
        }
        setDisplayEmployees(filteredResults);
        return;
      }
    } catch (error) {
      console.error('API search error:', error);
    }

    // Fallback to local search
    updateDisplayEmployees(employees);
  };

  const loadMoreEmployees = () => {
    if (!loadingMore && employees.length < totalEmployees) {
      loadEmployees(currentPage + 1, true);
    }
  };

  const handleRefresh = () => {
    setRefreshing(true);
    loadEmployees().finally(() => setRefreshing(false));
  };

  const handleVerifyEmployee = async (employee: Employee) => {
    // Temporarily disabled - using LiveCameraModal only
    setSelectedEmployee(employee);
    setShowLiveCamera(true);
    return;
    /*
    console.log('🔥 VERIFY BUTTON CLICKED!', employee.fullName);
    setSelectedEmployee(employee);
    setShowLiveCamera(true);
  };

  const performDirectVerification = async (employee: Employee) => {
    console.log('🎯 EMBEDDED CAMERA VERIFICATION!', employee.fullName);
    
    // Log audit immediately when verification starts
    await auditService.logAction(
      'EMPLOYEE_VERIFIED',
      'system',
      'System',
      employee.employeeId,
      employee.fullName,
      { additionalNotes: 'VERIFICATION_MODAL_INITIATED' }
    );

    // Open verification modal (same as handleVerifyEmployee)
    setSelectedEmployee(employee);
    setShowVerificationModal(true);
  };

  const captureAndVerify = async (employee: Employee) => {
    try {
      // Show loading
      Alert.alert('📷 Opening Camera', 'Please wait...');
      
      // Services are now imported at the top
      
      // Step 1: Capture photo
      console.log('📷 Capturing photo...');
      const captureResult = await cameraService.capturePhoto();
      
      if (!captureResult.success) {
        if (captureResult.cancelled) {
          Alert.alert('Cancelled', 'Photo capture was cancelled');
          return;
        }
        Alert.alert('Camera Error', captureResult.error || 'Failed to capture photo');
        return;
      }

      if (!captureResult.image || !captureResult.image.base64) {
        Alert.alert('Error', 'No photo was captured');
        return;
      }

      console.log('✅ Photo captured successfully');

      // Step 2: Verify with API (with timeout)
      console.log('🔍 Verifying face with API...');
      
      const loadingAlert = Alert.alert('🔍 Verifying Face', 'Please wait while we verify the photo...');
      
      try {
        const verificationResult = await Promise.race([
          faceVerificationService.verifyFace(
            captureResult.image.base64,
            employee.userImg || 'https://via.placeholder.com/150',
            employee.employeeId
          ),
          // Add a user-friendly timeout
          new Promise((_, reject) => 
            setTimeout(() => reject(new Error('Verification is taking too long. Please try again.')), 20000)
          )
        ]) as any;

        console.log('📊 Verification result:', verificationResult);

        // Step 3: Process result
        if (verificationResult.success && verificationResult.confidence >= 85) {
          // Success - Create verification record
          await handleVerificationSuccess(employee, verificationResult);
        } else {
          // Failed - Show error with retry option
          Alert.alert(
            '❌ Face Verification Failed',
            `Face match: ${verificationResult.confidence.toFixed(1)}%\nRequired: 85%\n\nReason: ${verificationResult.message}`,
            [
              { text: 'Cancel', style: 'cancel' },
              { 
                text: '🔄 Try Again', 
                onPress: () => performDirectVerification(employee) // Retry verification
              }
            ]
          );
        }
      } catch (verificationError) {
        console.error('❌ Verification timeout or error:', verificationError);
        Alert.alert(
          '⏰ Verification Timeout',
          'Face verification is taking too long. Please try again with better lighting.',
          [
            { text: 'Cancel', style: 'cancel' },
            { 
              text: '🔄 Try Again', 
              onPress: () => performDirectVerification(employee)
            }
          ]
        );
      }

    } catch (error) {
      console.error('❌ Capture and verify error:', error);
      Alert.alert('Verification Error', `Failed to verify: ${error}`);
    }
    */
  };

  const handleVerificationSuccess = async (employee: Employee, verificationResult: any) => {
    try {
      // Create verification record
      const verificationRecord = {
        employeeId: employee.employeeId,
        employeeName: employee.fullName,
        verificationTime: new Date(),
        hrId: hrEmail,
        hrName: hrName,
        faceMatchScore: verificationResult.confidence,
        location: { latitude: 28.7041, longitude: 77.1025 }, // Default plant location
        status: 'VERIFIED' as const
      };

      // Save to storage
      await verificationStorage.addVerification(verificationRecord);
      
      // Add to audit logs
      const { auditService } = await import('../services/AuditService');
      await auditService.logAction(
        'EMPLOYEE_VERIFIED',
        employee.employeeId,
        hrEmail,
        employee.fullName,
        `Face verification successful with ${verificationResult.confidence.toFixed(1)}% confidence`
      );

      // Update UI
      const newVerified = new Set(verifiedEmployees);
      newVerified.add(employee.employeeId);
      setVerifiedEmployees(newVerified);
      updateDisplayEmployeesBasedOnTab(employees);

      // Success message
      Alert.alert(
        '✅ Verification Complete',
        `${employee.fullName} verified successfully!\nConfidence: ${verificationResult.confidence.toFixed(1)}%`,
        [{ text: 'OK' }]
      );

      console.log(`✅ Verification completed for ${employee.fullName}`);

    } catch (error) {
      console.error('❌ Verification success handler error:', error);
      Alert.alert('Save Error', `Verification successful but failed to save: ${error}`);
    }
  };

  // Old verification complete function removed - using direct camera verification now

  useEffect(() => {
    const initializeData = async () => {
      console.log('🚀 Starting employee data load...');
      // Load verified employees first (faster)
      await loadVerifiedEmployees();
      // Then load employee list
      await loadEmployees();
    };
    
    initializeData();
  }, []);

  // Update display when tab changes
  useEffect(() => {
    if (employees.length > 0) {
      if (searchQuery.trim()) {
        updateDisplayEmployees(employees);
      } else {
        updateDisplayEmployeesBasedOnTab(employees);
      }
    }
  }, [activeTab, verifiedEmployees, employees]);

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="light-content" backgroundColor="#2E5BFF" />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#2E5BFF" />
          <Text style={styles.loadingText}>Loading Employees...</Text>
          <Text style={styles.loadingSubText}>Connecting to HR System</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (error) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="light-content" backgroundColor="#2E5BFF" />
        <View style={styles.loadingContainer}>
          <Text style={styles.errorText}>❌ {error}</Text>
          {error.includes('502') ? (
            <Text style={styles.errorHint}>HR server is temporarily down. This usually resolves in a few minutes.</Text>
          ) : null}
          <TouchableOpacity style={styles.retryButton} onPress={() => loadEmployees()}>
            <Text style={styles.retryButtonText}>🔄 Retry Loading</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#2E5BFF" />
      
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerInfo}>
          <Text style={styles.headerTitle}>Udamani HR</Text>
          <Text style={styles.headerSubtitle}>
            {displayEmployees.length} shown • {totalEmployees} total • {hrName}
          </Text>
        </View>
        <View style={styles.headerButtons}>
          <TouchableOpacity onPress={onOpenDashboard} style={styles.dashboardButton}>
            <Text style={styles.dashboardButtonText}>📊</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={onLogout} style={styles.logoutHeaderButton}>
            <Text style={styles.logoutHeaderButtonText}>Logout</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <TextInput
          style={styles.searchInput}
          placeholder="🔍 Search by name, ID, department, line..."
          value={searchQuery}
          onChangeText={handleSearch}
          returnKeyType="search"
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity 
            style={styles.clearButton}
            onPress={() => handleSearch('')}
          >
            <Text style={styles.clearButtonText}>✕</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Beautiful Tabs for Verified/Unverified */}
      <View style={styles.tabContainer}>
        <TouchableOpacity 
          style={[
            styles.tabButton, 
            activeTab === 'unverified' && styles.activeTabButton
          ]}
          onPress={() => setActiveTab('unverified')}
          activeOpacity={0.8}
        >
          <View style={styles.tabContent}>
            <Text style={styles.tabIcon}>
              {activeTab === 'unverified' ? '⏳' : '⌛'}
            </Text>
            <Text style={[
              styles.tabButtonText,
              activeTab === 'unverified' && styles.activeTabButtonText
            ]}>
              Pending
            </Text>
            <View style={[
              styles.tabBadge,
              activeTab === 'unverified' && styles.activeTabBadge
            ]}>
              <Text style={[
                styles.tabBadgeText,
                activeTab === 'unverified' && styles.activeTabBadgeText
              ]}>
                {employees.length - verifiedEmployees.size}
              </Text>
            </View>
          </View>
        </TouchableOpacity>
        
        <TouchableOpacity 
          style={[
            styles.tabButton, 
            activeTab === 'verified' && styles.activeTabButton
          ]}
          onPress={() => setActiveTab('verified')}
          activeOpacity={0.8}
        >
          <View style={styles.tabContent}>
            <Text style={styles.tabIcon}>
              {activeTab === 'verified' ? '✅' : '☑️'}
            </Text>
            <Text style={[
              styles.tabButtonText,
              activeTab === 'verified' && styles.activeTabButtonText
            ]}>
              Verified
            </Text>
            <View style={[
              styles.tabBadge,
              activeTab === 'verified' && styles.activeTabBadge
            ]}>
              <Text style={[
                styles.tabBadgeText,
                activeTab === 'verified' && styles.activeTabBadgeText
              ]}>
                {verifiedEmployees.size}
              </Text>
            </View>
          </View>
        </TouchableOpacity>
      </View>
      
      {isSearchMode && (
        <View style={styles.searchStatus}>
          <Text style={styles.searchStatusText}>
            🔍 Found {displayEmployees.length} employees matching "{searchQuery}"
          </Text>
        </View>
      )}

      {/* Employee List */}
      <FlatList
        data={displayEmployees}
        renderItem={({ item: employee }) => (
          <View style={styles.employeeCard}>
            <View style={styles.employeeInfo}>
              <View style={styles.employeeDetails}>
                <Text style={styles.employeeName}>{employee.fullName}</Text>
                <Text style={styles.employeeId}>ID: {employee.employeeId}</Text>
                <Text style={styles.employeeDept}>{employee.department}</Text>
                <Text style={styles.employeeLine}>Line: {employee.lineUnit}</Text>
              </View>
            </View>
            
            {activeTab === 'unverified' ? (
              <TouchableOpacity
                style={styles.verifyButton}
                onPress={() => handleVerifyEmployee(employee)}
              >
                <Text style={styles.verifyButtonText}>✅ Verify</Text>
              </TouchableOpacity>
            ) : (
              <View style={styles.verifiedBadge}>
                <Text style={styles.verifiedBadgeText}>✅ Verified</Text>
              </View>
            )}
          </View>
        )}
        keyExtractor={(item, index) => item.employeeId || index.toString()}
        onEndReached={loadMoreEmployees}
        onEndReachedThreshold={0.5}
        refreshing={refreshing}
        onRefresh={handleRefresh}
        ListFooterComponent={loadingMore ? (
          <View style={styles.footerLoader}>
            <ActivityIndicator size="small" color="#2E5BFF" />
            <Text style={styles.footerLoaderText}>Loading more...</Text>
          </View>
        ) : null}
        ListEmptyComponent={() => (
          <View style={styles.noDataContainer}>
            <Text style={styles.noDataText}>
              {isSearchMode 
                ? 'No employees found for search' 
                : activeTab === 'verified' 
                  ? '🎉 No verified employees yet'
                  : '📋 No pending employees'
              }
            </Text>
            <Text style={styles.noDataSubtext}>
              {isSearchMode 
                ? `Try different search terms` 
                : activeTab === 'verified' 
                  ? 'Start verifying employees to see them here'
                  : 'All employees have been verified!'
              }
            </Text>
          </View>
        )}
      />


      
      {/* Live Camera Modal - NO MOBILE CAMERA APP */}
      <LiveCameraModal
        visible={showLiveCamera}
        employee={selectedEmployee}
        onClose={() => {
          setShowLiveCamera(false);
          setSelectedEmployee(null);
        }}
        onVerificationComplete={async (success) => {
          if (success && selectedEmployee) {
            console.log(`🎉 Verification completed for ${selectedEmployee.fullName}`);
            
            // Immediately add to verified employees for instant UI update
            console.log(`🔄 Adding ${selectedEmployee.employeeId} to verified employees set`);
            const updatedVerifiedEmployees = new Set(verifiedEmployees);
            updatedVerifiedEmployees.add(selectedEmployee.employeeId);
            setVerifiedEmployees(updatedVerifiedEmployees);
            console.log(`✅ Updated verified employees set size: ${updatedVerifiedEmployees.size}`);
            
            // Update display immediately with new verified status
            console.log('🔄 Updating display with new verified status...');
            updateDisplayEmployeesBasedOnTab(employees);
            
            // Then refresh data from storage and API in background
            await loadVerifiedEmployees();
            await loadEmployees();
          }
          setShowLiveCamera(false);
          setSelectedEmployee(null);
        }}
      />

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
    backgroundColor: '#F5F7FA',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
  },
  loadingSubText: {
    marginTop: 8,
    fontSize: 14,
    color: '#999',
    textAlign: 'center',
  },
  errorText: {
    fontSize: 16,
    color: '#DC3545',
    textAlign: 'center',
    marginBottom: 16,
  },
  errorHint: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    marginBottom: 16,
    paddingHorizontal: 20,
  },
  retryButton: {
    backgroundColor: '#2E5BFF',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  retryButtonText: {
    color: '#FFF',
    fontWeight: '600',
    fontSize: 16,
  },
  header: {
    backgroundColor: '#2E5BFF',
    padding: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerInfo: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 20,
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
  dashboardButton: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
  },
  dashboardButtonText: {
    fontSize: 16,
  },
  logoutHeaderButton: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
  },
  logoutHeaderButtonText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '600',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF',
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 12,
    paddingHorizontal: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 16,
    color: '#333',
  },
  clearButton: {
    padding: 8,
  },
  clearButtonText: {
    color: '#666',
    fontSize: 18,
    fontWeight: 'bold',
  },
  // Tab Styles
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: '#F5F7FA',
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 12,
    padding: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  tabButton: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  activeTabButton: {
    backgroundColor: '#2E5BFF',
    shadowColor: '#2E5BFF',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 4,
  },
  tabButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
    textAlign: 'center',
  },
  activeTabButtonText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
  },
  tabContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabIcon: {
    fontSize: 18,
    marginRight: 8,
  },
  tabBadge: {
    backgroundColor: '#E0E0E0',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginLeft: 8,
    minWidth: 24,
    alignItems: 'center',
  },
  activeTabBadge: {
    backgroundColor: 'rgba(255,255,255,0.3)',
  },
  tabBadgeText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#666',
  },
  activeTabBadgeText: {
    color: '#FFFFFF',
  },
  searchStatus: {
    backgroundColor: '#E8F4FD',
    marginHorizontal: 16,
    marginTop: 8,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  searchStatusText: {
    color: '#2E5BFF',
    fontSize: 14,
  },
  employeeCard: {
    backgroundColor: '#FFF',
    marginHorizontal: 16,
    marginVertical: 6,
    padding: 16,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  employeeInfo: {
    flex: 1,
  },
  employeeDetails: {
    flex: 1,
  },
  employeeName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 4,
  },
  employeeId: {
    fontSize: 14,
    color: '#666',
    marginBottom: 2,
  },
  employeeDept: {
    fontSize: 12,
    color: '#888',
    marginBottom: 2,
  },
  employeeLine: {
    fontSize: 12,
    color: '#888',
  },
  verifyButton: {
    backgroundColor: '#28A745',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  },
  verifyButtonText: {
    color: '#FFF',
    fontWeight: '600',
    fontSize: 14,
  },
  verifiedBadge: {
    backgroundColor: '#E8F5E8',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#28A745',
  },
  verifiedBadgeText: {
    color: '#28A745',
    fontWeight: '600',
    fontSize: 12,
  },
  footerLoader: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  footerLoaderText: {
    marginLeft: 8,
    color: '#666',
  },
  noDataContainer: {
    alignItems: 'center',
    marginTop: 50,
  },
  noDataText: {
    fontSize: 18,
    color: '#666',
    textAlign: 'center',
    marginBottom: 8,
  },
  noDataSubtext: {
    fontSize: 14,
    color: '#999',
    textAlign: 'center',
  },
});

export default EmployeeTable;