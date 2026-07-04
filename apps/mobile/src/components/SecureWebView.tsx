import React, { useRef } from 'react';
import { StyleSheet, View, Alert } from 'react-native';
import { WebView, WebViewMessageEvent } from 'react-native-webview';
import { useVault } from '../context/VaultContext';
import SecureStorage from '../native/SecureStorage';
import { FormMappingEngine, PIIField } from '../parser/FormMappingEngine';

interface SecureWebViewProps {
  url: string;
}

export const SecureWebView: React.FC<SecureWebViewProps> = ({ url }) => {
  const webViewRef = useRef<WebView>(null);
  const { addDecryptedData } = useVault();

  const handleMessage = async (event: WebViewMessageEvent) => {
    try {
      const data = JSON.parse(event.nativeEvent.data);
      
      if (data.action === 'PARSER_RESULTS') {
        data.matches.forEach((match: any) => {
          Alert.alert(
            '🔒 [ n u l l T y p e ] Auto-Fill Request',
            `Portal is requesting your ${match.field.toUpperCase()} (${match.placeholder}).\n\nDo you want to authenticate with Biometrics and securely inject from Enclave?`,
            [
              { text: 'Cancel', style: 'cancel' },
              { 
                text: '⚡ Biometric Unlock & Inject', 
                onPress: async () => {
                  try {
                    // 1. Fetch from Secure Hardware Keystore (triggers Android Biometrics!)
                    const decryptedValue = await SecureStorage.getDecryptedData(match.field as PIIField);
                    
                    // 2. Add to transient RAM memory (VaultContext)
                    addDecryptedData(match.field, decryptedValue);
                    
                    // 3. Programmatically inject into DOM via deterministic data-nulltype-id tag
                    const injectionScript = `
                      (function() {
                        const target = document.querySelector('[data-nulltype-id="${match.nulltypeId}"]') || 
                                       document.getElementsByName('${match.targetName}')[0] || 
                                       document.getElementById('${match.targetId}');
                        if (target) {
                          target.value = '${decryptedValue}';
                          target.dispatchEvent(new Event('input', { bubbles: true }));
                          target.dispatchEvent(new Event('change', { bubbles: true }));
                          target.style.border = '2px solid #10B981';
                          target.style.backgroundColor = '#ECFDF5';
                          target.style.color = '#065F46';
                          target.style.fontWeight = 'bold';
                        }
                      })();
                    `;
                    webViewRef.current?.injectJavaScript(injectionScript);
                    Alert.alert('⚡ Injected', `${match.field.toUpperCase()} securely auto-filled without clipboard leakage.`);
                  } catch (error) {
                    console.error('Secure retrieval failed', error);
                    Alert.alert('Authentication Failed', 'Biometric verification failed or secret not found.');
                  }
                }
              }
            ]
          );
        });
      }

      if (data.action === 'TRIGGER_VISION_AI') {
         console.log('[nullType] Heuristics failed. Running Vision AI layout fallback...');
         const detectedFields = await FormMappingEngine.runVisionAIParsing(webViewRef.current);
         if (detectedFields.length > 0) {
           Alert.alert(
             '🤖 Vision AI Fallback Triggered',
             `Vision AI layout analysis detected ${detectedFields.length} identity field: Aadhaar Number / UID.\n\nDo you want to unlock Enclave and auto-fill?`,
             [
               { text: 'Cancel', style: 'cancel' },
               {
                 text: '⚡ Auto-Fill via Vision AI',
                 onPress: async () => {
                   try {
                     const decryptedValue = await SecureStorage.getDecryptedData('aadhaar');
                     addDecryptedData('aadhaar', decryptedValue);
                     
                     const injectionScript = `
                       (function() {
                         const inputs = document.querySelectorAll('input:not([type="hidden"])');
                         if (inputs.length > 0) {
                           const target = inputs[0];
                           target.value = '${decryptedValue}';
                           target.dispatchEvent(new Event('input', { bubbles: true }));
                           target.dispatchEvent(new Event('change', { bubbles: true }));
                           target.style.border = '2px solid #06B6D4';
                           target.style.backgroundColor = '#ECFEFF';
                           target.style.color = '#164E63';
                           target.style.fontWeight = 'bold';
                         }
                       })();
                     `;
                     webViewRef.current?.injectJavaScript(injectionScript);
                     Alert.alert('⚡ Vision Injected', 'Aadhaar auto-filled via Vision AI layout mapping.');
                   } catch (err) {
                     Alert.alert('Error', 'Could not unlock Aadhaar from Enclave.');
                   }
                 }
               }
             ]
           );
         }
      }
    } catch (e) {
      console.error('WebView Message Parsing Error', e);
    }
  };

  return (
    <View style={styles.container}>
      <WebView
        ref={webViewRef}
        source={{ uri: url }}
        injectedJavaScript={FormMappingEngine.getHeuristicScript()}
        onMessage={handleMessage}
        javaScriptEnabled={true}
        domStorageEnabled={true}
        incognito={true}
        mixedContentMode='never'
        style={styles.webview}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F172A',
  },
  webview: {
    flex: 1,
    backgroundColor: '#0F172A',
  }
});
