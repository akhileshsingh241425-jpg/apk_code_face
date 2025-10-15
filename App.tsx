import React, { useState } from "react";
import { View, StyleSheet } from "react-native";
import LoginPage from "./components/LoginPage";
import EmployeeTable from "./components/EmployeeTable";
import Dashboard from "./components/Dashboard";

const App = () => {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [currentScreen, setCurrentScreen] = useState<'employees' | 'dashboard'>('employees');
  const [hrEmail, setHrEmail] = useState("");
  const [hrName, setHrName] = useState("");

  const handleLogin = (email: string, name: string) => {
    setHrEmail(email);
    setHrName(name);
    setIsLoggedIn(true);
    setCurrentScreen('employees'); // Default to employees screen
  };

  const handleLogout = () => {
    setIsLoggedIn(false);
    setCurrentScreen('employees');
    setHrEmail("");
    setHrName("");
  };

  const showDashboard = () => {
    setCurrentScreen('dashboard');
  };

  const showEmployees = () => {
    setCurrentScreen('employees');
  };

  return (
    <View style={styles.container}>
      {isLoggedIn ? (
        currentScreen === 'dashboard' ? (
          <Dashboard
            hrEmail={hrEmail}
            hrName={hrName}
            onBackToEmployees={showEmployees}
            onLogout={handleLogout}
          />
        ) : (
          <EmployeeTable
            hrEmail={hrEmail}
            hrName={hrName}
            onLogout={handleLogout}
            onOpenDashboard={showDashboard}
          />
        )
      ) : (
        <LoginPage onLogin={handleLogin} />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F5F7FA",
  },
});

export default App;
