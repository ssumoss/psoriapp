import AsyncStorage from '@react-native-async-storage/async-storage';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Picker } from '@react-native-picker/picker';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

const API_URL = 'http://10.248.85.91:5000';

const TERMS_TEXT = `1. Hizmet Tanımı
PsoriApp, sedef hastalığı süreçlerinin dijital olarak takip edilmesini kolaylaştırmak amacıyla geliştirilmiş yardımcı bir mobil uygulamadır.
Uygulama profesyonel sağlık hizmetinin yerine geçmez.

2. Kullanıcı Sorumluluğu
Kullanıcı:
• uygulamaya girdiği bilgilerin doğruluğundan,
• hesabının güvenliğinden,
• şifresinin korunmasından
kendisi sorumludur.

3. Tıbbi Sorumluluk Sınırı
PsoriApp:
• teşhis koymaz,
• tedavi planı oluşturmaz,
• ilaç önermez,
• acil sağlık hizmeti sunmaz.

Uygulama içerisindeki yapay zeka destekli analizler yalnızca bilgilendirme amaçlıdır ve kesin tıbbi sonuç niteliği taşımaz.

Kullanıcı, uygulamayı kullanarak sağlık kararlarını yalnızca uygulama çıktıları doğrultusunda vermemesi gerektiğini kabul eder.

4. Hizmet Kesintileri
PsoriApp teknik bakım, güncelleme veya beklenmeyen sistem sorunları nedeniyle geçici olarak erişilemez olabilir.
Geliştirici ekip hizmetin kesintisiz sunulacağını garanti etmez.

5. Hesap Sonlandırma
Kullanıcılar istedikleri zaman hesaplarını silebilir.

PsoriApp; kötüye kullanım, sahte içerik paylaşımı veya sistem güvenliğini tehdit eden durumlarda hesapları askıya alma hakkını saklı tutar.

6. Fikri Mülkiyet
Uygulama tasarımı, içerikleri, logo, yazılım altyapısı ve marka unsurları PsoriApp’e aittir.
İzinsiz kopyalanamaz veya ticari amaçla kullanılamaz.

7. Kabul Beyanı
Kullanıcı, uygulamaya kayıt olarak:
• Gizlilik Politikası’nı,
• Kullanım Koşulları’nı,
• veri işleme süreçlerini

okuduğunu ve kabul ettiğini beyan eder.`;

const PRIVACY_TEXT = `1. Toplanan Veriler
PsoriApp; kullanıcı adı, e-posta adresi, doğum tarihi, cinsiyet, semptom kayıtları, tedavi takip bilgileri, fotoğraf kayıtları ve uygulama kullanım verilerini yalnızca uygulamanın çalışabilmesi amacıyla işleyebilir.

2. Verilerin Kullanım Amacı
Toplanan veriler:
• kullanıcı hesabının oluşturulması,
• semptom takibinin yapılması,
• tedavi ve fototerapi süreçlerinin kaydedilmesi,
• yapay zeka destekli analizlerin çalıştırılması,
• kullanıcı deneyiminin geliştirilmesi,
• uygulama güvenliğinin sağlanması
amacıyla kullanılabilir.

3. Sağlık Verileri
PsoriApp içerisinde kullanıcı tarafından girilen semptom, tedavi, fotoğraf ve analiz verileri hassas nitelikte olabilir.
Bu veriler yalnızca kullanıcının uygulama deneyimini desteklemek amacıyla kullanılır.

4. Yapay Zeka Analizleri
Uygulama içerisindeki yapay zeka destekli analizler yalnızca bilgilendirme amaçlıdır.
Bu analizler kesin teşhis, tedavi önerisi veya tıbbi karar niteliği taşımaz.
Kullanıcı sağlıkla ilgili kararlarını mutlaka uzman sağlık profesyonellerine danışarak vermelidir.

5. Verilerin Saklanması
Kullanıcı verileri uygulama altyapısında güvenli şekilde saklanır.
PsoriApp, kullanıcı verilerinin yetkisiz erişime karşı korunması için makul teknik ve idari önlemler alır.

6. Üçüncü Taraf Hizmetler
PsoriApp; yapay zeka analizi, bildirim, kimlik doğrulama veya sistem altyapısı gibi bazı hizmetlerde üçüncü taraf servislerden yararlanabilir.
Bu servisler kendi gizlilik politikalarına tabi olabilir.

7. Verilerin Paylaşımı
Kullanıcı verileri, yasal zorunluluklar dışında üçüncü kişilerle izinsiz şekilde paylaşılmaz.
Veriler ticari amaçla satılmaz.

8. Kullanıcının Hakları
Kullanıcı:
• verilerini görüntüleme,
• verilerini düzeltme,
• verilerinin silinmesini talep etme,
• hesabını kapatma
haklarına sahiptir.

9. Hesap Silme
Kullanıcı hesabını silmek istediğinde, ilgili kullanıcı verileri sistemden silinebilir veya yasal gereklilikler kapsamında belirli süre saklanabilir.

10. Politika Güncellemeleri
Gizlilik Politikası zaman zaman güncellenebilir.
Önemli değişikliklerde kullanıcıya uygulama üzerinden bilgilendirme yapılabilir.`;

export default function Kayit() {
  const router = useRouter();

  const [formData, setFormData] = useState({
    isim: '',
    soyisim: '',
    cinsiyet: '',
    dogumTarihi: new Date(),
    email: '',
    sifre: '',
    termsAccepted: false,
  });

  const [showDatePicker, setShowDatePicker] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [modalType, setModalType] = useState('');
  const [loading, setLoading] = useState(false);

  const handleKaydol = async () => {
    const isim = formData.isim.trim();
    const soyisim = formData.soyisim.trim();
    const email = formData.email.trim().toLowerCase();
    const sifre = formData.sifre.trim();

    if (!isim || !soyisim || !email || !sifre || !formData.cinsiyet) {
      Alert.alert('Hata', 'Lütfen tüm zorunlu alanları doldurun.');
      return;
    }

    if (!email.includes('@')) {
      Alert.alert('Hata', 'Geçerli bir e-mail adresi girin.');
      return;
    }

    if (sifre.length < 6) {
      Alert.alert('Hata', 'Şifre en az 6 karakter olmalıdır.');
      return;
    }

    if (!formData.termsAccepted) {
      Alert.alert(
        'Hata',
        'Kayıt olmak için Gizlilik Politikası ve Kullanım Koşulları’nı kabul etmelisiniz.'
      );
      return;
    }

    try {
      setLoading(true);

      const response = await fetch(`${API_URL}/auth/register`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ad: isim,
          soyad: soyisim,
          isim,
          soyisim,

          // Backend Türkçe istiyorsa bunu kullanır
          cinsiyet: formData.cinsiyet === 'male' ? 'Erkek' : 'Kadın',

          // Uygulama içinde vücut seçimi için bunu kullanacağız
          gender: formData.cinsiyet,

          dogumTarihi: formData.dogumTarihi.toISOString().split('T')[0],
          dogum_tarihi: formData.dogumTarihi.toISOString().split('T')[0],
          email,
          sifre,
        }),
      });

      const text = await response.text();

      let data = {};
      try {
        data = text ? JSON.parse(text) : {};
      } catch {
        Alert.alert('Hata', 'Backend JSON formatında cevap dönmedi.');
        return;
      }

      console.log('REGISTER RESPONSE:', data);

      if (!response.ok || data.success === false) {
        Alert.alert('Hata', data.message || data.error || 'Kayıt işlemi başarısız.');
        return;
      }

      const backendUser =
        data.kullanici ||
        data.user ||
        data.data?.kullanici ||
        data.data?.user;

      if (backendUser?.kullanici_id) {
        const loggedUser = {
          kullanici_id: backendUser.kullanici_id,
          ad: backendUser.ad || isim,
          soyad: backendUser.soyad || soyisim,
          email: backendUser.email || email,
          cinsiyet: formData.cinsiyet === 'male' ? 'Erkek' : 'Kadın',
          gender: formData.cinsiyet,
        };

        await AsyncStorage.setItem('token', data.token || '');
        await AsyncStorage.setItem('user', JSON.stringify(loggedUser));
        await AsyncStorage.setItem('kullanici', JSON.stringify(loggedUser));
        await AsyncStorage.setItem('kullanici_id', String(loggedUser.kullanici_id));

        // En önemli kısım burası:
        await AsyncStorage.setItem('user_gender', formData.cinsiyet);

        Alert.alert('Başarılı', 'Kayıt işlemi tamamlandı!', [
          { text: 'Tamam', onPress: () => router.replace('/home') },
        ]);

        return;
      }

      await AsyncStorage.setItem('user_gender', formData.cinsiyet);

      Alert.alert('Başarılı', 'Kayıt işlemi tamamlandı. Şimdi giriş yapabilirsiniz.', [
        { text: 'Tamam', onPress: () => router.replace('/login') },
      ]);
    } catch (error) {
      console.log('Register hata:', error);
      Alert.alert(
        'Bağlantı Hatası',
        error.message || 'Sunucuya bağlanılamadı. Backend çalışıyor mu kontrol et.'
      );
    } finally {
      setLoading(false);
    }
  };

  const openModal = (type) => {
    setModalType(type);
    setModalVisible(true);
  };

  const closeModal = () => {
    setModalVisible(false);
    setModalType('');
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Kaydol</Text>
        <Text style={styles.subtitle}>PsoriApp Dünyasına Katıl</Text>
      </View>

      <View style={styles.form}>
        <TextInput
          placeholder="İsim"
          placeholderTextColor="rgba(139,38,53,0.55)"
          style={styles.input}
          value={formData.isim}
          onChangeText={(text) => setFormData({ ...formData, isim: text })}
        />

        <TextInput
          placeholder="Soyisim"
          placeholderTextColor="rgba(139,38,53,0.55)"
          style={styles.input}
          value={formData.soyisim}
          onChangeText={(text) => setFormData({ ...formData, soyisim: text })}
        />

        <View style={styles.row}>
          <View style={[styles.input, styles.pickerBox]}>
            <Picker
              selectedValue={formData.cinsiyet}
              onValueChange={(itemValue) =>
                setFormData({ ...formData, cinsiyet: itemValue })
              }
              style={styles.picker}
              itemStyle={{ textAlign: 'center', height: 50 }}
            >
              <Picker.Item label="Cinsiyet" value="" />
              <Picker.Item label="Kadın" value="female" />
              <Picker.Item label="Erkek" value="male" />
            </Picker>
          </View>

          <TouchableOpacity
            style={[styles.input, styles.dateButton]}
            onPress={() => setShowDatePicker(true)}
          >
            <Text style={styles.dateText}>
              {formData.dogumTarihi.toLocaleDateString()}
            </Text>
          </TouchableOpacity>
        </View>

        {showDatePicker && (
          <DateTimePicker
            value={formData.dogumTarihi}
            mode="date"
            display="default"
            maximumDate={new Date()}
            onChange={(event, selectedDate) => {
              setShowDatePicker(false);

              if (selectedDate) {
                setFormData({ ...formData, dogumTarihi: selectedDate });
              }
            }}
          />
        )}

        <TextInput
          placeholder="E-mail"
          placeholderTextColor="rgba(139,38,53,0.55)"
          style={styles.input}
          value={formData.email}
          keyboardType="email-address"
          autoCapitalize="none"
          onChangeText={(text) => setFormData({ ...formData, email: text })}
        />

        <TextInput
          placeholder="Şifre"
          placeholderTextColor="rgba(139,38,53,0.55)"
          secureTextEntry
          style={styles.input}
          value={formData.sifre}
          onChangeText={(text) => setFormData({ ...formData, sifre: text })}
        />

        <View style={styles.termsContainer}>
          <Switch
            value={formData.termsAccepted}
            onValueChange={(value) =>
              setFormData({ ...formData, termsAccepted: value })
            }
            trackColor={{ false: '#ccc', true: '#8B2635' }}
            thumbColor="white"
          />

          <View style={styles.textWrapper}>
            <Text style={styles.termsText}>
              Kayıt olarak{' '}
              <Text style={styles.linkText} onPress={() => openModal('privacy')}>
                Gizlilik Politikası
              </Text>
              {' '}ve{' '}
              <Text style={styles.linkText} onPress={() => openModal('terms')}>
                Kullanım Koşulları
              </Text>
              ’nı kabul etmiş olursunuz.
            </Text>
          </View>
        </View>

        <TouchableOpacity
          style={[styles.button, loading && { opacity: 0.6 }]}
          onPress={handleKaydol}
          disabled={loading}
        >
          <Text style={styles.buttonText}>
            {loading ? 'KAYDEDİLİYOR...' : 'KAYDOL'}
          </Text>
        </TouchableOpacity>

        <Text style={styles.signupText}>
          Zaten hesabın var mı?{' '}
          <Text style={styles.signupLink} onPress={() => router.push('/login')}>
            Giriş Yap
          </Text>
        </Text>
      </View>

      {modalVisible && (
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <TouchableOpacity style={styles.modalClose} onPress={closeModal}>
              <Text style={styles.modalCloseText}>✕</Text>
            </TouchableOpacity>

            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={styles.modalTitle}>
                {modalType === 'terms' ? 'Kullanım Koşulları' : 'Gizlilik Politikası'}
              </Text>

              <Text style={styles.modalContent}>
                {modalType === 'terms' ? TERMS_TEXT : PRIVACY_TEXT}
              </Text>
            </ScrollView>
          </View>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFF5F6',
  },
  header: {
    backgroundColor: '#8B2635',
    padding: 60,
    alignItems: 'center',
    borderBottomLeftRadius: 100,
    borderBottomRightRadius: 100,
  },
  title: {
    color: 'white',
    fontSize: 28,
    fontWeight: 'bold',
  },
  subtitle: {
    color: '#FAD2D8',
    marginTop: 5,
  },
  form: {
    padding: 20,
    marginTop: 40,
  },
  input: {
    backgroundColor: 'white',
    borderColor: '#8B2635',
    borderWidth: 1.5,
    borderRadius: 25,
    padding: 12,
    marginBottom: 15,
    textAlign: 'center',
    color: '#8B2635',
  },
  pickerBox: {
    flex: 1,
    justifyContent: 'center',
    padding: 0,
    overflow: 'hidden',
  },
  picker: {
    width: '100%',
    color: '#8B2635',
  },
  dateButton: {
    flex: 1,
    justifyContent: 'center',
  },
  dateText: {
    color: '#8B2635',
    textAlign: 'center',
  },
  row: {
    flexDirection: 'row',
    gap: 10,
  },
  button: {
    backgroundColor: '#8B2635',
    padding: 15,
    borderRadius: 15,
    alignItems: 'center',
    marginTop: 10,
  },
  buttonText: {
    color: 'white',
    fontWeight: 'bold',
  },
  signupText: {
    textAlign: 'center',
    marginTop: 20,
    color: '#8B2635',
    fontSize: 12,
  },
  signupLink: {
    fontWeight: 'bold',
    color: '#8B2635',
    textDecorationLine: 'underline',
  },
  termsContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginVertical: 10,
  },
  textWrapper: {
    flex: 1,
    marginLeft: 8,
  },
  termsText: {
    color: '#8B2635',
    fontSize: 12,
    lineHeight: 18,
  },
  linkText: {
    fontWeight: 'bold',
    textDecorationLine: 'underline',
    color: '#8B2635',
  },
  modalOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.3)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalBox: {
    width: '90%',
    maxHeight: '75%',
    backgroundColor: '#FFF5F6',
    borderRadius: 20,
    padding: 20,
  },
  modalClose: {
    position: 'absolute',
    top: 10,
    right: 10,
    zIndex: 2,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCloseText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#8B2635',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#8B2635',
    marginBottom: 10,
    textAlign: 'center',
    paddingRight: 25,
  },
  modalContent: {
    fontSize: 14,
    color: '#8B2635',
    lineHeight: 22,
    paddingBottom: 15,
  },
});