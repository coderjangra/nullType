import React, { createContext, useContext, useState, ReactNode } from 'react';
import { authorize } from 'react-native-app-auth';
import { Platform, Alert } from 'react-native';
import SecureStorage from '../native/SecureStorage';
import { PIIField } from '../parser/FormMappingEngine';

export interface CredentialMetadata {
  key: PIIField;
  label: string;
  maskedValue: string;
  source: 'DigiLocker API' | 'Manual Enclave';
  status: 'VERIFIED' | 'ENCRYPTED';
  updatedAt: string;
}

interface VaultState {
  isUnlocked: boolean;
  decryptedPII: Record<string, string>;
  user: { name: string; email: string; udyamId?: string } | null;
  accessToken: string | null;
  credentials: CredentialMetadata[];
}

interface VaultContextType extends VaultState {
  unlockVault: () => Promise<void>;
  lockVault: () => void;
  syncDigiLocker: () => Promise<void>;
  addCredential: (key: PIIField, label: string, value: string, source?: 'DigiLocker API' | 'Manual Enclave') => Promise<void>;
  removeCredential: (key: PIIField) => Promise<void>;
  revealCredential: (key: PIIField) => Promise<string>;
  addDecryptedData: (field: string, value: string) => void;
}

const VaultContext = createContext<VaultContextType | undefined>(undefined);

// Architect Configuration: Keycloak OIDC & DigiLocker Gateway
const keycloakConfig = {
  issuer: 'http://localhost:8080/realms/nulltype',
  clientId: 'nulltype-mobile',
  redirectUrl: 'nulltype://callback',
  scopes: ['openid', 'profile', 'email', 'digilocker'],
  dangerouslyAllowInsecureHttpRequests: true,
};

const DEFAULT_CREDENTIALS: CredentialMetadata[] = [
  {
    key: 'aadhaar',
    label: 'Aadhaar Card (UIDAI)',
    maskedValue: '•••• •••• 9012',
    source: 'DigiLocker API',
    status: 'VERIFIED',
    updatedAt: '2026-07-04'
  },
  {
    key: 'pan',
    label: 'PAN Card (Income Tax)',
    maskedValue: '•••••1234F',
    source: 'DigiLocker API',
    status: 'VERIFIED',
    updatedAt: '2026-07-04'
  }
];

export const VaultProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [state, setState] = useState<VaultState>({
    isUnlocked: false,
    decryptedPII: {},
    user: null,
    accessToken: null,
    credentials: [],
  });

  const unlockVault = async () => {
    try {
      console.log("[nullType] OIDC: Initiating Keycloak / Biometric Handshake...");
      let token = 'mock_jwt_token_enclave_active';
      
      try {
        const result = await authorize(keycloakConfig);
        token = result.accessToken;
      } catch (e) {
        console.log("[nullType] Local Dev Mode / Offline: Bypassing OAuth redirect, initializing Enclave session.");
      }
      
      // Ensure default mock secrets exist in hardware storage for immediate testing
      try {
        await SecureStorage.saveSecureData('aadhaar', '9988-7766-9012');
        await SecureStorage.saveSecureData('pan', 'ABCDE1234F');
        await SecureStorage.saveSecureData('full_name', 'Aditya Vardhan Sharma');
      } catch (err) {
        console.log("[nullType] Hardware Keystore check:", err);
      }

      setState(prev => ({
        ...prev,
        isUnlocked: true,
        accessToken: token,
        user: { 
          name: 'Aditya Vardhan Sharma', 
          email: 'aditya.sharma@nulltype.wallet',
          udyamId: 'UDYAM-KR-03-009182'
        },
        credentials: DEFAULT_CREDENTIALS,
      }));
      console.log("[nullType] Enclave Unlocked successfully.");
    } catch (error) {
      console.error("[nullType] Authentication Failed", error);
      throw error;
    }
  };

  const lockVault = () => {
    setState({
      isUnlocked: false,
      decryptedPII: {},
      user: null,
      accessToken: null,
      credentials: [],
    });
  };

  const syncDigiLocker = async () => {
    console.log("[nullType] Syncing with API Setu / DigiLocker Gateway...");
    // Simulate API Setu OAuth2 Token Exchange & Document Fetch
    const newDocs: { key: PIIField; label: string; value: string; masked: string }[] = [
      { key: 'aadhaar', label: 'Aadhaar Card (UIDAI)', value: '9988-7766-9012', masked: '•••• •••• 9012' },
      { key: 'pan', label: 'PAN Card (Income Tax)', value: 'ABCDE1234F', masked: '•••••1234F' },
      { key: 'voterid', label: 'Voter ID (ECI EPIC)', value: 'EPIC9928172', masked: '•••••8172' },
      { key: 'full_name', label: 'Verified Full Name', value: 'Aditya Vardhan Sharma', masked: 'Aditya V. •••••' },
    ];

    for (const doc of newDocs) {
      await SecureStorage.saveSecureData(doc.key, doc.value);
    }

    setState(prev => {
      const existingKeys = new Set(prev.credentials.map(c => c.key));
      const updatedCreds = [...prev.credentials];
      
      newDocs.forEach(doc => {
        if (!existingKeys.has(doc.key)) {
          updatedCreds.push({
            key: doc.key,
            label: doc.label,
            maskedValue: doc.masked,
            source: 'DigiLocker API',
            status: 'VERIFIED',
            updatedAt: new Date().toISOString().split('T')[0]
          });
        }
      });

      return { ...prev, credentials: updatedCreds };
    });
  };

  const addCredential = async (key: PIIField, label: string, value: string, source: 'DigiLocker API' | 'Manual Enclave' = 'Manual Enclave') => {
    await SecureStorage.saveSecureData(key, value);
    
    const masked = value.length > 4 ? '•••• •••• ' + value.slice(-4) : '••••';
    setState(prev => {
      const filtered = prev.credentials.filter(c => c.key !== key);
      return {
        ...prev,
        credentials: [
          ...filtered,
          {
            key,
            label,
            maskedValue: masked,
            source,
            status: source === 'DigiLocker API' ? 'VERIFIED' : 'ENCRYPTED',
            updatedAt: new Date().toISOString().split('T')[0]
          }
        ]
      };
    });
  };

  const removeCredential = async (key: PIIField) => {
    await SecureStorage.deleteSecureData(key);
    setState(prev => ({
      ...prev,
      credentials: prev.credentials.filter(c => c.key !== key),
      decryptedPII: Object.fromEntries(Object.entries(prev.decryptedPII).filter(([k]) => k !== key))
    }));
  };

  const revealCredential = async (key: PIIField): Promise<string> => {
    // Triggers native Android Biometric prompt (Fingerprint / FaceID / PIN)
    const decrypted = await SecureStorage.getDecryptedData(key);
    addDecryptedData(key, decrypted);
    return decrypted;
  };

  const addDecryptedData = (field: string, value: string) => {
    setState(prev => ({
      ...prev,
      decryptedPII: {
        ...prev.decryptedPII,
        [field]: value
      }
    }));
  };

  return (
    <VaultContext.Provider value={{ 
      ...state, 
      unlockVault, 
      lockVault, 
      syncDigiLocker, 
      addCredential, 
      removeCredential, 
      revealCredential, 
      addDecryptedData 
    }}>
      {children}
    </VaultContext.Provider>
  );
};

export const useVault = () => {
  const context = useContext(VaultContext);
  if (context === undefined) {
    throw new Error('useVault must be used within a VaultProvider');
  }
  return context;
};
