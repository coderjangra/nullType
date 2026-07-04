import { NativeModules } from 'react-native';

const { SecureStorageModule } = NativeModules;

/**
 * Interface for the Native Secure Storage Module.
 * On iOS, this interacts with the Secure Enclave via Keychain Services.
 * On Android, this interacts with the Android Keystore.
 */
export interface ISecureStorage {
  /**
   * Securely saves sensitive data.
   * @param key The identifier for the data (e.g., 'aadhaar_number')
   * @param value The plaintext value to be encrypted and stored.
   */
  saveSecureData(key: string, value: string): Promise<void>;

  /**
   * Retrieves and decrypts sensitive data.
   * On most devices, this will trigger a Biometric prompt if configured.
   * @param key The identifier for the data.
   */
  getDecryptedData(key: string): Promise<string>;

  /**
   * Deletes the secure entry.
   */
  deleteSecureData(key: string): Promise<void>;
}

export default SecureStorageModule as ISecureStorage;
