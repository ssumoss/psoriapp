import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

//const API_URL = 'http://localhost:5000';
// Telefonda Expo Go kullanıyorsan:
const API_URL = 'http://10.248.85.91:5000';

export default function ForgotPassword() {
  const router = useRouter();

  const [step, setStep] = useState(1);
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const parseResponse = async (response) => {
    const text = await response.text();

    try {
      return text ? JSON.parse(text) : {};
    } catch {
      return {
        message: 'Sunucudan JSON olmayan cevap geldi.',
        raw: text,
      };
    }
  };

  const showApiError = (title, data) => {
    Alert.alert(
      title,
      `${data.message || 'Bilinmeyen hata'}\n\nDetay:\n${JSON.stringify(
        data.error || data.debug || data.raw || {},
        null,
        2
      )}`
    );
  };

  const handleSendCode = async () => {
    if (!email.trim()) {
      Alert.alert('Hata', 'Lütfen e-mail adresinizi girin.');
      return;
    }

    try {
      setLoading(true);

      const response = await fetch(`${API_URL}/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
      });

      const data = await parseResponse(response);

      if (!response.ok) {
        showApiError('Kod Gönderme Hatası', data);
        return;
      }

      Alert.alert(
        'Kod Gönderildi',
        'Doğrulama kodu e-mail adresinize gönderildi.'
      );

      setStep(2);
    } catch (error) {
      Alert.alert('Fetch Hatası', error.message || 'Sunucuya bağlanılamadı.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyCode = async () => {
    if (!code.trim()) {
      Alert.alert('Hata', 'Lütfen gelen 4 haneli kodu girin.');
      return;
    }

    try {
      setLoading(true);

      const response = await fetch(`${API_URL}/auth/verify-reset-code`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          code: code.toString().trim(),
        }),
      });

      const data = await parseResponse(response);

      if (!response.ok) {
        showApiError('Kod Doğrulama Hatası', data);
        return;
      }

      Alert.alert('Başarılı', 'Kod doğrulandı.');
      setStep(3);
    } catch (error) {
      Alert.alert('Fetch Hatası', error.message || 'Sunucuya bağlanılamadı.');
    } finally {
      setLoading(false);
    }
  };

  const handleChangePassword = async () => {
    if (!newPassword || !confirmPassword) {
      Alert.alert('Hata', 'Lütfen tüm alanları doldurun.');
      return;
    }

    if (newPassword.length < 6) {
      Alert.alert('Hata', 'Şifre en az 6 karakter olmalıdır.');
      return;
    }

    if (newPassword !== confirmPassword) {
      Alert.alert('Hata', 'Şifreler birbiriyle eşleşmiyor.');
      return;
    }

    try {
      setLoading(true);

      const response = await fetch(`${API_URL}/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          code: code.toString().trim(),
          newPassword,
        }),
      });

      const data = await parseResponse(response);

      if (!response.ok) {
        showApiError('Şifre Güncelleme Hatası', data);
        return;
      }

      Alert.alert('Başarılı', data.message || 'Şifreniz başarıyla değiştirildi.', [
        {
          text: 'Giriş Yap',
          onPress: () => router.replace('/login'),
        },
      ]);
    } catch (error) {
      Alert.alert('Fetch Hatası', error.message || 'Sunucuya bağlanılamadı.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <View style={styles.logoOuter}>
            <Image
              source={require('../../assets/images/logo.jpeg')}
              style={styles.logoInner}
              resizeMode="contain"
            />
          </View>

          <Text style={styles.title}>PSORIAPP</Text>
        </View>

        <Text style={styles.stepTitle}>
          {step === 1
            ? 'Şifremi Unuttum'
            : step === 2
            ? 'Kod Doğrulama'
            : 'Yeni Şifre Oluştur'}
        </Text>

        <View style={styles.form}>
          {step === 1 && (
            <>
              <TextInput
                placeholder="E-mail"
                style={styles.input}
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
              />

              <TouchableOpacity
                style={[styles.button, loading && { opacity: 0.7 }]}
                onPress={handleSendCode}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.buttonText}>KOD GÖNDER</Text>
                )}
              </TouchableOpacity>
            </>
          )}

          {step === 2 && (
            <>
              <Text style={styles.infoText}>
                {email} adresine gelen kodu giriniz.
              </Text>

              <TextInput
                placeholder="Kod"
                style={styles.input}
                value={code}
                onChangeText={setCode}
                keyboardType="numeric"
                maxLength={4}
              />

              <TouchableOpacity
                style={[styles.button, loading && { opacity: 0.7 }]}
                onPress={handleVerifyCode}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.buttonText}>DOĞRULA</Text>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setStep(1)}
                style={{ marginTop: 15 }}
              >
                <Text style={styles.linkText}>Email'i hatalı mı girdiniz?</Text>
              </TouchableOpacity>
            </>
          )}

          {step === 3 && (
            <>
              <TextInput
                placeholder="Yeni Şifre"
                style={styles.input}
                value={newPassword}
                onChangeText={setNewPassword}
                secureTextEntry
              />

              <TextInput
                placeholder="Yeni Şifre Tekrar"
                style={styles.input}
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                secureTextEntry
              />

              <TouchableOpacity
                style={[styles.button, loading && { opacity: 0.7 }]}
                onPress={handleChangePassword}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.buttonText}>ŞİFREYİ GÜNCELLE</Text>
                )}
              </TouchableOpacity>
            </>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFF5F6',
  },
  header: {
    height: 220,
    backgroundColor: '#8B2635',
    justifyContent: 'center',
    alignItems: 'center',
    borderBottomLeftRadius: 60,
    borderBottomRightRadius: 60,
  },
  content: {
    paddingBottom: 40,
  },
  title: {
    color: 'white',
    fontSize: 28,
    fontWeight: 'bold',
    letterSpacing: 2,
  },
  logoOuter: {
    width: 80,
    height: 80,
    borderRadius: 40,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
    backgroundColor: 'white',
  },
  logoInner: {
    width: '100%',
    height: '100%',
  },
  stepTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#8B2635',
    textAlign: 'center',
    marginTop: 30,
    marginBottom: 10,
  },
  form: {
    paddingHorizontal: 30,
    marginTop: 10,
  },
  input: {
    backgroundColor: 'white',
    borderColor: '#8B2635',
    borderWidth: 1.5,
    borderRadius: 20,
    padding: 15,
    marginBottom: 15,
    textAlign: 'center',
    color: '#8B2635',
    fontSize: 16,
  },
  button: {
    backgroundColor: '#8B2635',
    padding: 16,
    borderRadius: 20,
    alignItems: 'center',
    marginTop: 10,
    elevation: 3,
  },
  buttonText: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 16,
  },
  infoText: {
    textAlign: 'center',
    marginBottom: 20,
    color: '#8B2635',
    fontSize: 14,
  },
  linkText: {
    textAlign: 'center',
    color: '#8B2635',
  },
});