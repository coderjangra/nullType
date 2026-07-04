package com.nulltype.security;

import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import android.content.SharedPreferences;
import android.content.Context;

import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;

import java.security.KeyPairGenerator;
import java.security.KeyStore;
import java.security.PrivateKey;
import java.security.PublicKey;
import java.security.spec.ECGenParameterSpec;

import javax.crypto.Cipher;

import androidx.biometric.BiometricPrompt;
import androidx.fragment.app.FragmentActivity;
import java.util.concurrent.Executor;
import java.util.concurrent.Executors;

public class SecureStorageModule extends ReactContextBaseJavaModule {
    private static final String KEY_ALIAS = "nulltype_secure_key";
    private static final String ANDROID_KEYSTORE = "AndroidKeyStore";
    private static final String PREFS_NAME = "nulltype_secure_pref";

    public SecureStorageModule(ReactApplicationContext reactContext) {
        super(reactContext);
    }

    @Override
    public String getName() {
        return "SecureStorageModule";
    }

    @ReactMethod
    public void saveSecureData(String key, String value, Promise promise) {
        try {
            KeyStore keyStore = KeyStore.getInstance(ANDROID_KEYSTORE);
            keyStore.load(null);

            if (!keyStore.containsAlias(KEY_ALIAS)) {
                KeyPairGenerator kpg = KeyPairGenerator.getInstance(
                        KeyProperties.KEY_ALGORITHM_EC, ANDROID_KEYSTORE);
                kpg.initialize(new KeyGenParameterSpec.Builder(
                        KEY_ALIAS,
                        KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                        .setAlgorithmParameterSpec(new ECGenParameterSpec("secp256r1"))
                        .setDigests(KeyProperties.DIGEST_SHA256)
                        .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                        .setUserAuthenticationRequired(true) // Requires Biometric/PIN
                        .build());
                kpg.generateKeyPair();
            }

            PublicKey publicKey = keyStore.getCertificate(KEY_ALIAS).getPublicKey();
            Cipher cipher = Cipher.getInstance("ECIES", "AndroidOpenSSL");
            cipher.init(Cipher.ENCRYPT_MODE, publicKey);
            byte[] encryptedBytes = cipher.doFinal(value.getBytes("UTF-8"));
            String encryptedBase64 = Base64.encodeToString(encryptedBytes, Base64.DEFAULT);

            // Save to SharedPreferences
            SharedPreferences sharedPreferences = getReactApplicationContext()
                    .getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            sharedPreferences.edit().putString(key, encryptedBase64).apply();
            
            promise.resolve(null);
        } catch (Exception e) {
            promise.reject("E_SECURE_STORE_FAIL", e.getMessage());
        }
    }

    @ReactMethod
    public void getDecryptedData(final String key, final Promise promise) {
        final FragmentActivity activity = (FragmentActivity) getCurrentActivity();
        if (activity == null) {
            promise.reject("E_ACTIVITY_NULL", "Activity is null");
            return;
        }

        // Fetch stored encrypted bytes first
        SharedPreferences sharedPreferences = getReactApplicationContext()
                .getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        final String encryptedBase64 = sharedPreferences.getString(key, null);

        if (encryptedBase64 == null) {
            promise.reject("E_KEY_NOT_FOUND", "No data found for key: " + key);
            return;
        }

        activity.runOnUiThread(new Runnable() {
            @Override
            public void run() {
                try {
                    KeyStore keyStore = KeyStore.getInstance(ANDROID_KEYSTORE);
                    keyStore.load(null);
                    PrivateKey privateKey = (PrivateKey) keyStore.getKey(KEY_ALIAS, null);
                    
                    final Cipher cipher = Cipher.getInstance("ECIES", "AndroidOpenSSL");
                    cipher.init(Cipher.DECRYPT_MODE, privateKey);

                    BiometricPrompt.CryptoObject cryptoObject = new BiometricPrompt.CryptoObject(cipher);

                    Executor executor = Executors.newSingleThreadExecutor();
                    BiometricPrompt biometricPrompt = new BiometricPrompt(activity, executor,
                            new BiometricPrompt.AuthenticationCallback() {
                                @Override
                                public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult result) {
                                    super.onAuthenticationSucceeded(result);
                                    try {
                                        Cipher authenticatedCipher = result.getCryptoObject().getCipher();
                                        byte[] encryptedBytes = Base64.decode(encryptedBase64, Base64.DEFAULT);
                                        byte[] decryptedBytes = authenticatedCipher.doFinal(encryptedBytes);
                                        promise.resolve(new String(decryptedBytes, "UTF-8"));
                                    } catch (Exception e) {
                                        promise.reject("E_DECRYPT_FAIL", e.getMessage());
                                    }
                                }

                                @Override
                                public void onAuthenticationError(int errorCode, CharSequence errString) {
                                    super.onAuthenticationError(errorCode, errString);
                                    promise.reject("E_BIOMETRIC_ERROR", errString.toString());
                                }
                            });

                    BiometricPrompt.PromptInfo promptInfo = new BiometricPrompt.PromptInfo.Builder()
                            .setTitle("Vault Access")
                            .setSubtitle("Authenticate to decrypt your identity documents")
                            .setNegativeButtonText("Cancel")
                            .build();

                    biometricPrompt.authenticate(promptInfo, cryptoObject);
                } catch (Exception e) {
                    promise.reject("E_AUTH_INIT_FAIL", e.getMessage());
                }
            }
        });
    }

    @ReactMethod
    public void deleteSecureData(String key, Promise promise) {
        try {
            SharedPreferences sharedPreferences = getReactApplicationContext()
                    .getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            if (sharedPreferences.contains(key)) {
                sharedPreferences.edit().remove(key).apply();
                promise.resolve(null);
            } else {
                promise.resolve(null);
            }
        } catch (Exception e) {
            promise.reject("E_DELETE_FAIL", e.getMessage());
        }
    }
}
