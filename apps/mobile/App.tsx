import React, { useState } from 'react';
import { SafeAreaView, StatusBar, StyleSheet, View, TouchableOpacity, Text } from 'react-native';
import { VaultProvider } from './src/context/VaultContext';
import { SecureWebView } from './src/components/SecureWebView';
import { VaultDashboard } from './src/components/VaultDashboard';

const App = () => {
  const [view, setView] = useState<'dashboard' | 'browser'>('dashboard');
  
  // Test portal url for zero-trust auto-fill testing
  const testPortalUrl = 'https://example.com/login-form-test'; 

  return (
    <VaultProvider>
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle='light-content' backgroundColor="#0F172A" />
        
        {view === 'dashboard' ? (
          <VaultDashboard onOpenBrowser={() => setView('browser')} />
        ) : (
          <View style={styles.flex1}>
            <View style={styles.navBar}>
              <TouchableOpacity style={styles.backBtn} onPress={() => setView('dashboard')}>
                <Text style={styles.backButton}>← Enclave</Text>
              </TouchableOpacity>
              <View style={styles.navTitleRow}>
                <Text style={styles.bracket}>[ </Text>
                <Text style={styles.navTitle}>n u l l T y p e</Text>
                <Text style={styles.bracket}> ] </Text>
                <Text style={styles.navSub}>• INCOGNITO</Text>
              </View>
              <View style={{ width: 60 }} />
            </View>
            <SecureWebView url={testPortalUrl} />
          </View>
        )}
      </SafeAreaView>
    </VaultProvider>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F172A',
  },
  flex1: {
    flex: 1,
  },
  navBar: {
    height: 56,
    backgroundColor: '#1E293B',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
  },
  backBtn: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    backgroundColor: '#334155',
    borderRadius: 8,
  },
  backButton: {
    color: '#06B6D4',
    fontSize: 14,
    fontWeight: '800',
  },
  navTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  bracket: {
    fontSize: 16,
    fontWeight: '900',
    color: '#06B6D4',
  },
  navTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#F8FAFC',
    letterSpacing: 2,
  },
  navSub: {
    fontSize: 12,
    fontWeight: '700',
    color: '#10B981',
    marginLeft: 6,
  }
});

export default App;
