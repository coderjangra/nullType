import React, { useState } from 'react';
import { 
  StyleSheet, View, Text, TouchableOpacity, ScrollView, Alert, 
  ActivityIndicator, TextInput, Modal, Clipboard 
} from 'react-native';
import { useVault, CredentialMetadata } from '../context/VaultContext';
import { PIIField } from '../parser/FormMappingEngine';

export const VaultDashboard: React.FC<{ onOpenBrowser: () => void }> = ({ onOpenBrowser }) => {
  const { 
    user, isUnlocked, unlockVault, lockVault, credentials, 
    syncDigiLocker, addCredential, removeCredential, revealCredential 
  } = useVault();
  
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [newKey, setNewKey] = useState<PIIField>('passport');
  const [newLabel, setNewLabel] = useState('Passport Number');
  const [newValue, setNewValue] = useState('');
  const [revealedData, setRevealedData] = useState<{ label: string; val: string } | null>(null);

  const handleLogin = async () => {
    setLoading(true);
    try {
      await unlockVault();
      Alert.alert('🔐 Enclave Unlocked', 'Hardware Keystore active. Welcome to nullType.');
    } catch (error) {
      Alert.alert('Authentication Failed', 'Could not establish secure hardware session.');
    } finally {
      setLoading(false);
    }
  };

  const handleSyncDigiLocker = async () => {
    if (!isUnlocked) return;
    setSyncing(true);
    try {
      await syncDigiLocker();
      Alert.alert('🇮🇳 API Setu / DigiLocker Synced', 'Verified Aadhaar, PAN Card, Voter ID, and Full Name synced into hardware Enclave.');
    } catch (error) {
      Alert.alert('Sync Failed', 'Could not reach API Setu gateway.');
    } finally {
      setSyncing(false);
    }
  };

  const handleReveal = async (doc: CredentialMetadata) => {
    try {
      // Calls native SecureStorage.getDecryptedData which triggers Android Biometrics!
      const plaintext = await revealCredential(doc.key);
      setRevealedData({ label: doc.label, val: plaintext });
    } catch (err) {
      Alert.alert('🔒 Biometric Lock', 'Authentication canceled or failed. Secret remained encrypted.');
    }
  };

  const handleDelete = (doc: CredentialMetadata) => {
    Alert.alert(
      '🗑️ Delete from Enclave',
      `Are you sure you want to permanently wipe your ${doc.label} from hardware storage?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Wipe', 
          style: 'destructive',
          onPress: async () => {
            await removeCredential(doc.key);
            Alert.alert('Wiped', `${doc.label} deleted from Keystore.`);
          }
        }
      ]
    );
  };

  const handleAddManual = async () => {
    if (!newValue.trim()) {
      Alert.alert('Error', 'Please enter a secret value to encrypt.');
      return;
    }
    await addCredential(newKey, newLabel, newValue.trim(), 'Manual Enclave');
    setNewValue('');
    setModalVisible(false);
    Alert.alert('⚡ Encrypted', `${newLabel} saved into hardware Keystore.`);
  };

  return (
    <View style={styles.mainWrapper}>
      <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
        
        {/* Cyber Header */}
        <View style={styles.header}>
          <View style={styles.brandRow}>
            <Text style={styles.bracket}>[ </Text>
            <Text style={styles.brandTitle}>n u l l T y p e</Text>
            <Text style={styles.bracket}> ]</Text>
          </View>
          <Text style={styles.subtitle}>ZERO-TRUST IDENTITY VAULT</Text>
          <View style={styles.statusBadge}>
            <Text style={styles.statusText}>🔒 HARDWARE ENCLAVE: ACTIVE • RAM ONLY</Text>
          </View>
        </View>

        {!isUnlocked ? (
          /* Locked State */
          <View style={styles.lockedCard}>
            <Text style={styles.lockIcon}>🔐</Text>
            <Text style={styles.lockTitle}>Hardware Keystore Locked</Text>
            <Text style={styles.lockDesc}>
              Your PII (Aadhaar, PAN, Voter ID) is stored encrypted inside the device's hardware enclave. Plaintext secrets never touch disk or standard app storage.
            </Text>
            <TouchableOpacity 
              style={styles.unlockBtn} 
              onPress={handleLogin}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#0F172A" />
              ) : (
                <Text style={styles.unlockBtnText}>⚡ UNLOCK VIA BIOMETRICS / OIDC</Text>
              )}
            </TouchableOpacity>
          </View>
        ) : (
          /* Unlocked Dashboard */
          <>
            {/* User Profile Bar */}
            <View style={styles.userCard}>
              <View style={styles.userInfo}>
                <Text style={styles.userName}>{user?.name}</Text>
                <Text style={styles.userEmail}>{user?.email}</Text>
                <Text style={styles.udyamText}>🏢 MSME Reg: {user?.udyamId}</Text>
              </View>
              <TouchableOpacity style={styles.lockBtn} onPress={lockVault}>
                <Text style={styles.lockBtnText}>🔒 Lock</Text>
              </TouchableOpacity>
            </View>

            {/* DigiLocker Gateway Banner */}
            <TouchableOpacity 
              style={styles.digiLockerBanner} 
              onPress={handleSyncDigiLocker}
              disabled={syncing}
            >
              <View style={styles.digiRow}>
                <Text style={styles.digiIcon}>🇮🇳</Text>
                <View style={styles.digiTextWrapper}>
                  <Text style={styles.digiTitle}>API Setu • DigiLocker Gateway</Text>
                  <Text style={styles.digiSub}>Click to sync Aadhaar, PAN & Voter ID</Text>
                </View>
                {syncing ? <ActivityIndicator color="#06B6D4" /> : <Text style={styles.digiArrow}>↻ Sync</Text>}
              </View>
            </TouchableOpacity>

            {/* Credentials List Section */}
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>ENCRYPTED CREDENTIALS ({credentials.length})</Text>
              <TouchableOpacity style={styles.addBtnSmall} onPress={() => setModalVisible(true)}>
                <Text style={styles.addBtnSmallText}>+ Add New</Text>
              </TouchableOpacity>
            </View>

            {credentials.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyText}>No credentials stored in Keystore.</Text>
              </View>
            ) : (
              credentials.map(doc => (
                <View key={doc.key} style={styles.docCard}>
                  <View style={styles.docHeader}>
                    <Text style={styles.docLabel}>{doc.label}</Text>
                    <View style={[
                      styles.sourceBadge, 
                      doc.status === 'VERIFIED' ? styles.badgeVerified : styles.badgeManual
                    ]}>
                      <Text style={styles.sourceText}>
                        {doc.status === 'VERIFIED' ? '✓ DIGILOCKER VERIFIED' : '🔒 ENCLAVE ENTRY'}
                      </Text>
                    </View>
                  </View>

                  <Text style={styles.docMasked}>{doc.maskedValue}</Text>

                  <View style={styles.docActions}>
                    <TouchableOpacity style={styles.actionBtnReveal} onPress={() => handleReveal(doc)}>
                      <Text style={styles.actionBtnRevealText}>👁️ Reveal (Biometric)</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.actionBtnDelete} onPress={() => handleDelete(doc)}>
                      <Text style={styles.actionBtnDeleteText}>🗑️ Wipe</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))
            )}

            {/* Open Browser Action Button */}
            <TouchableOpacity style={styles.browserBtn} onPress={onOpenBrowser}>
              <Text style={styles.browserBtnText}>🌐 OPEN ZERO-TRUST IDENTITY BROWSER</Text>
            </TouchableOpacity>
          </>
        )}
      </ScrollView>

      {/* Add Credential Modal */}
      <Modal visible={modalVisible} transparent={true} animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>⚡ Encrypt New Credential</Text>
            <Text style={styles.modalSub}>Select credential type and enter secret to store in Enclave.</Text>

            <View style={styles.typeSelector}>
              {(['passport', 'voterid', 'dob', 'address'] as PIIField[]).map(type => (
                <TouchableOpacity 
                  key={type} 
                  style={[styles.typeChip, newKey === type && styles.typeChipActive]}
                  onPress={() => {
                    setNewKey(type);
                    setNewLabel(type === 'passport' ? 'Passport Number' : type === 'voterid' ? 'Voter ID (EPIC)' : type === 'dob' ? 'Date of Birth' : 'Residential Address');
                  }}
                >
                  <Text style={[styles.typeChipText, newKey === type && styles.typeChipTextActive]}>
                    {type.toUpperCase()}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <TextInput
              style={styles.inputField}
              placeholder={`Enter ${newLabel}...`}
              placeholderTextColor="#64748B"
              value={newValue}
              onChangeText={setNewValue}
              secureTextEntry={false}
            />

            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.modalCancel} onPress={() => setModalVisible(false)}>
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.modalConfirm} onPress={handleAddManual}>
                <Text style={styles.modalConfirmText}>Encrypt & Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Revealed Secret Modal */}
      <Modal visible={!!revealedData} transparent={true} animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.revealCard}>
            <Text style={styles.revealHeader}>🔓 BIOMETRIC VERIFIED</Text>
            <Text style={styles.revealLabel}>{revealedData?.label}</Text>
            <View style={styles.secretBox}>
              <Text style={styles.secretText}>{revealedData?.val}</Text>
            </View>
            <Text style={styles.revealWarn}>
              ⚠️ This secret is residing in transient RAM. Wiping on close.
            </Text>
            <TouchableOpacity 
              style={styles.closeRevealBtn} 
              onPress={() => setRevealedData(null)}
            >
              <Text style={styles.closeRevealBtnText}>Hide & Wipe RAM</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  mainWrapper: { flex: 1, backgroundColor: '#0F172A' },
  container: { flex: 1 },
  contentContainer: { padding: 20, paddingBottom: 50 },
  
  header: { alignItems: 'center', marginTop: 25, marginBottom: 25 },
  brandRow: { flexDirection: 'row', alignItems: 'center' },
  bracket: { fontSize: 28, fontWeight: '900', color: '#06B6D4' },
  brandTitle: { fontSize: 28, fontWeight: '900', color: '#F8FAFC', letterSpacing: 4 },
  subtitle: { fontSize: 13, fontWeight: '700', color: '#94A3B8', letterSpacing: 2, marginTop: 4 },
  statusBadge: { backgroundColor: '#1E293B', paddingHorizontal: 14, paddingVertical: 6, borderRadius: 20, marginTop: 12, borderWidth: 1, borderColor: '#334155' },
  statusText: { fontSize: 11, fontWeight: '700', color: '#10B981' },

  lockedCard: { backgroundColor: '#1E293B', borderRadius: 20, padding: 25, alignItems: 'center', borderWidth: 1, borderColor: '#334155', marginTop: 20 },
  lockIcon: { fontSize: 48, marginBottom: 15 },
  lockTitle: { fontSize: 20, fontWeight: '800', color: '#F8FAFC', marginBottom: 10 },
  lockDesc: { fontSize: 14, color: '#94A3B8', textAlign: 'center', lineHeight: 22, marginBottom: 25 },
  unlockBtn: { backgroundColor: '#06B6D4', width: '100%', paddingVertical: 16, borderRadius: 12, alignItems: 'center', shadowColor: '#06B6D4', shadowOpacity: 0.4, shadowRadius: 10, elevation: 6 },
  unlockBtnText: { color: '#0F172A', fontSize: 15, fontWeight: '900', letterSpacing: 1 },

  userCard: { backgroundColor: '#1E293B', borderRadius: 16, padding: 18, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderWidth: 1, borderColor: '#334155', marginBottom: 16 },
  userInfo: { flex: 1 },
  userName: { fontSize: 17, fontWeight: '800', color: '#F8FAFC' },
  userEmail: { fontSize: 13, color: '#94A3B8', marginTop: 2 },
  udyamText: { fontSize: 11, fontWeight: '700', color: '#06B6D4', marginTop: 6 },
  lockBtn: { backgroundColor: '#334155', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8 },
  lockBtnText: { color: '#EF4444', fontSize: 13, fontWeight: '700' },

  digiLockerBanner: { backgroundColor: '#132337', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#06B6D4', marginBottom: 25 },
  digiRow: { flexDirection: 'row', alignItems: 'center' },
  digiIcon: { fontSize: 24, marginRight: 12 },
  digiTextWrapper: { flex: 1 },
  digiTitle: { fontSize: 15, fontWeight: '800', color: '#F8FAFC' },
  digiSub: { fontSize: 12, color: '#94A3B8', marginTop: 2 },
  digiArrow: { fontSize: 14, fontWeight: '800', color: '#06B6D4' },

  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  sectionTitle: { fontSize: 13, fontWeight: '800', color: '#64748B', letterSpacing: 1 },
  addBtnSmall: { backgroundColor: '#334155', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  addBtnSmallText: { fontSize: 12, fontWeight: '700', color: '#06B6D4' },

  emptyCard: { backgroundColor: '#1E293B', borderRadius: 14, padding: 25, alignItems: 'center', borderWidth: 1, borderColor: '#334155' },
  emptyText: { color: '#64748B', fontStyle: 'italic', fontSize: 14 },

  docCard: { backgroundColor: '#1E293B', borderRadius: 16, padding: 18, marginBottom: 14, borderWidth: 1, borderColor: '#334155' },
  docHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  docLabel: { fontSize: 16, fontWeight: '800', color: '#F8FAFC' },
  sourceBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  badgeVerified: { backgroundColor: '#064E3B' },
  badgeManual: { backgroundColor: '#164E63' },
  sourceText: { fontSize: 10, fontWeight: '800', color: '#34D399' },
  docMasked: { fontSize: 18, fontWeight: '700', color: '#E2E8F0', letterSpacing: 2, marginBottom: 16, fontFamily: 'monospace' },
  
  docActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10 },
  actionBtnReveal: { backgroundColor: '#334155', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8 },
  actionBtnRevealText: { color: '#06B6D4', fontSize: 13, fontWeight: '700' },
  actionBtnDelete: { backgroundColor: '#451A1A', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8 },
  actionBtnDeleteText: { color: '#EF4444', fontSize: 13, fontWeight: '700' },

  browserBtn: { backgroundColor: '#10B981', width: '100%', paddingVertical: 18, borderRadius: 14, alignItems: 'center', marginTop: 15, shadowColor: '#10B981', shadowOpacity: 0.3, shadowRadius: 10, elevation: 5 },
  browserBtnText: { color: '#0F172A', fontSize: 15, fontWeight: '900', letterSpacing: 1 },

  /* Modals */
  modalOverlay: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.85)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  modalCard: { backgroundColor: '#1E293B', borderRadius: 20, padding: 24, width: '100%', borderWidth: 1, borderColor: '#475569' },
  modalTitle: { fontSize: 20, fontWeight: '800', color: '#F8FAFC', marginBottom: 8 },
  modalSub: { fontSize: 13, color: '#94A3B8', marginBottom: 20 },
  typeSelector: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 18 },
  typeChip: { backgroundColor: '#334155', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, borderWidth: 1, borderColor: '#475569' },
  typeChipActive: { backgroundColor: '#06B6D4', borderColor: '#06B6D4' },
  typeChipText: { fontSize: 12, fontWeight: '700', color: '#94A3B8' },
  typeChipTextActive: { color: '#0F172A' },
  inputField: { backgroundColor: '#0F172A', borderWidth: 1, borderColor: '#475569', borderRadius: 10, paddingHorizontal: 16, paddingVertical: 12, color: '#F8FAFC', fontSize: 15, marginBottom: 22 },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 12 },
  modalCancel: { paddingHorizontal: 18, paddingVertical: 12, borderRadius: 10, backgroundColor: '#334155' },
  modalCancelText: { color: '#94A3B8', fontWeight: '700' },
  modalConfirm: { paddingHorizontal: 20, paddingVertical: 12, borderRadius: 10, backgroundColor: '#06B6D4' },
  modalConfirmText: { color: '#0F172A', fontWeight: '800' },

  revealCard: { backgroundColor: '#1E293B', borderRadius: 20, padding: 25, width: '90%', alignItems: 'center', borderWidth: 2, borderColor: '#10B981' },
  revealHeader: { fontSize: 14, fontWeight: '900', color: '#10B981', letterSpacing: 2, marginBottom: 10 },
  revealLabel: { fontSize: 18, fontWeight: '800', color: '#F8FAFC', marginBottom: 15 },
  secretBox: { backgroundColor: '#0F172A', paddingHorizontal: 20, paddingVertical: 15, borderRadius: 12, borderWidth: 1, borderColor: '#334155', width: '100%', alignItems: 'center', marginBottom: 15 },
  secretText: { fontSize: 22, fontWeight: '800', color: '#06B6D4', letterSpacing: 2, fontFamily: 'monospace' },
  revealWarn: { fontSize: 12, color: '#F59E0B', textAlign: 'center', marginBottom: 20 },
  closeRevealBtn: { backgroundColor: '#334155', paddingHorizontal: 24, paddingVertical: 12, borderRadius: 10 },
  closeRevealBtnText: { color: '#F8FAFC', fontWeight: '800' }
});
