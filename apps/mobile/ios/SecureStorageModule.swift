import Foundation
import React
import LocalAuthentication

@objc(SecureStorageModule)
class SecureStorageModule: NSObject {
  
  private let service = "com.nulltype.vault"
  
  @objc(saveSecureData:value:resolver:rejecter:)
  func saveSecureData(_ key: String, value: String, resolver resolve: @escaping RCTPromiseResolveBlock, rejecter reject: @escaping RCTPromiseRejectBlock) {
    let data = value.data(using: .utf8)!
    
    // Access control: UserPresence (Biometric or Passcode) + SecureEnclave
    let accessControl = SecAccessControlCreateWithFlags(
      nil,
      kSecAttrAccessibleWhenUnlockedThisDeviceOnly,
      .userPresence,
      nil
    )
    
    let query: [String: Any] = [
      kSecClass as String: kSecClassGenericPassword,
      kSecAttrService as String: service,
      kSecAttrAccount as String: key,
      kSecValueData as String: data,
      kSecAttrAccessControl as String: accessControl as Any
    ]
    
    SecItemDelete(query as CFDictionary) // Remove existing
    
    let status = SecItemAdd(query as CFDictionary, nil)
    if status == errSecSuccess {
      resolve(true)
    } else {
      reject("E_KEYCHAIN_FAIL", "Failed to save to Secure Enclave", nil)
    }
  }
  
  @objc(getDecryptedData:resolver:rejecter:)
  func getDecryptedData(_ key: String, resolver resolve: @escaping RCTPromiseResolveBlock, rejecter reject: @escaping RCTPromiseRejectBlock) {
    let context = LAContext()
    var error: NSError?

    // Check if biometrics are available
    if context.canEvaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, error: &error) {
      let reason = "Authenticate to access your Vault"
      
      context.evaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, localizedReason: reason) { success, authenticationError in
        if success {
          // Success: Retrieve from Keychain
          let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: self.service,
            kSecAttrAccount as String: key,
            kSecReturnData as String: true
          ]
          
          var item: CFTypeRef?
          let status = SecItemCopyMatching(query as CFDictionary, &item)
          
          if status == errSecSuccess, let data = item as? Data, let value = String(data: data, encoding: .utf8) {
            resolve(value)
          } else {
            reject("E_KEYCHAIN_READ_FAIL", "Failed to retrieve from Secure Enclave", nil)
          }
        } else {
          reject("E_AUTH_FAIL", "Biometric authentication failed", nil)
        }
      }
    } else {
      reject("E_BIOMETRIC_UNAVAILABLE", "Biometrics not available or not configured", nil)
    }
  }

  @objc(deleteSecureData:resolver:rejecter:)
  func deleteSecureData(_ key: String, resolver resolve: @escaping RCTPromiseResolveBlock, rejecter reject: @escaping RCTPromiseRejectBlock) {
    let query: [String: Any] = [
      kSecClass as String: kSecClassGenericPassword,
      kSecAttrService as String: service,
      kSecAttrAccount as String: key
    ]
    
    let status = SecItemDelete(query as CFDictionary)
    if status == errSecSuccess || status == errSecItemNotFound {
      resolve(true)
    } else {
      reject("E_KEYCHAIN_DELETE_FAIL", "Failed to delete from Secure Enclave", nil)
    }
  }
  
  @objc static func requiresMainQueueSetup() -> Bool {
    return false
  }
}
