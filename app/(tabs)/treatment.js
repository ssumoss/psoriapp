import { MaterialCommunityIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { useThemeCustom } from '../../context/ThemeContext';

import {
  Activity,
  BarChart3,
  CalendarDays,
  ChevronDown,
  ClipboardPlus,
  Home,
  Pill,
  Plus,
  SunMedium,
  Trash2,
  User,
  X,
} from 'lucide-react-native';

const API_URL = 'http://10.248.85.91:5000/api/treatments';

const treatmentTypes = [
  { id: 1, label: 'İğne' },
  { id: 2, label: 'Krem' },
  { id: 3, label: 'Hap' },
];

export default function TreatmentsScreen() {
  const router = useRouter();
  const { isDark } = useThemeCustom();

  const [userId, setUserId] = useState(null);
  const [activeTab, setActiveTab] = useState('current');
  const [isModalOpen, setIsModalOpen] = useState(false);

  const [showStartPicker, setShowStartPicker] = useState(false);
  const [showEndPicker, setShowEndPicker] = useState(false);
  const [showTypeDropdown, setShowTypeDropdown] = useState(false);

  const [selectedTreatment, setSelectedTreatment] = useState(null);
  const [isEditMode, setIsEditMode] = useState(false);

  const [treatments, setTreatments] = useState([]);

  const [form, setForm] = useState({
    name: '',
    type: '',
    typeId: null,
    frequency: '',
    startDate: '',
    endDate: '',
  });

  const today = new Date().toISOString().split('T')[0];

  useEffect(() => {
    loadLoggedUser();
  }, []);

  useEffect(() => {
    if (userId) {
      fetchTreatments(userId);
    }
  }, [userId]);

  const loadLoggedUser = async () => {
    try {
      let storedUser = await AsyncStorage.getItem('user');

      if (!storedUser) {
        storedUser = await AsyncStorage.getItem('kullanici');
      }

      const storedUserId = await AsyncStorage.getItem('kullanici_id');

      console.log('TEDAVİ OKUNAN USER:', storedUser);
      console.log('TEDAVİ OKUNAN ID:', storedUserId);

      if (!storedUser && !storedUserId) {
        Alert.alert('Hata', 'Giriş yapan kullanıcı bulunamadı.');
        router.replace('/login');
        return;
      }

      const parsedUser = storedUser ? JSON.parse(storedUser) : {};

      if (!parsedUser.kullanici_id && storedUserId) {
        parsedUser.kullanici_id = Number(storedUserId);
      }

      if (!parsedUser?.kullanici_id) {
        Alert.alert('Hata', 'Kullanıcı ID bulunamadı. Tekrar giriş yap.');
        router.replace('/login');
        return;
      }

      setUserId(parsedUser.kullanici_id);
    } catch (error) {
      console.log('Tedavi kullanıcı okuma hatası:', error.message);
      Alert.alert('Hata', 'Kullanıcı bilgisi okunamadı.');
      router.replace('/login');
    }
  };

  const formatApiDate = (dateValue) => {
    if (!dateValue) return '';

    const parsed = new Date(dateValue);

    if (Number.isNaN(parsed.getTime())) return '';

    return parsed.toISOString().split('T')[0];
  };

  const fetchTreatments = async (activeUserId = userId) => {
    if (!activeUserId) return;

    try {
      const response = await fetch(`${API_URL}?kullanici_id=${activeUserId}`);
      const data = await response.json();

      if (!response.ok) {
        Alert.alert('Hata', data.message || 'Tedaviler getirilemedi.');
        return;
      }

      const mapped = (data.treatments || []).map((item) => ({
        id: item.plan_id,
        detailId: item.detay_id,
        ilacId: item.ilac_id,
        name: item.ilac_ad || '',
        type: item.ilac_tur_adi || '',
        typeId: item.ilac_tur_id || null,
        frequency: item.kullanim_sikligi || '',
        startDate: formatApiDate(item.baslangic_tarihi),
        endDate: formatApiDate(item.bitis_tarihi),
      }));

      setTreatments(mapped);
    } catch (error) {
      console.log('Tedaviler alınamadı:', error.message);
      Alert.alert('Bağlantı Hatası', error.message);
    }
  };

  const { currentList, pastList } = useMemo(() => {
    return {
      currentList: treatments.filter((t) => t.endDate >= today),
      pastList: treatments.filter((t) => t.endDate < today),
    };
  }, [treatments, today]);

  const list = activeTab === 'current' ? currentList : pastList;

  const resetForm = () => {
    setForm({
      name: '',
      type: '',
      typeId: null,
      frequency: '',
      startDate: '',
      endDate: '',
    });

    setSelectedTreatment(null);
    setIsEditMode(false);
    setShowStartPicker(false);
    setShowEndPicker(false);
    setShowTypeDropdown(false);
  };

  const openAddModal = () => {
    resetForm();
    setIsModalOpen(true);
  };

  const openEditModal = (item) => {
    setSelectedTreatment(item);

    setForm({
      name: item.name || '',
      type: item.type || '',
      typeId: item.typeId || null,
      frequency: item.frequency || '',
      startDate: item.startDate || '',
      endDate: item.endDate || '',
    });

    setIsEditMode(true);
    setShowTypeDropdown(false);
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    resetForm();
  };

  const addOrUpdateTreatment = async () => {
    if (!userId) {
      Alert.alert('Hata', 'Kullanıcı bilgisi bulunamadı.');
      return;
    }

    if (!form.name.trim() || !form.typeId || !form.startDate || !form.endDate) {
      Alert.alert('Eksik Bilgi', 'Lütfen zorunlu alanları doldur.');
      return;
    }

    if (form.endDate < form.startDate) {
      Alert.alert(
        'Tarih Hatası',
        'Bitiş tarihi başlangıç tarihinden önce olamaz.'
      );
      return;
    }

    const body = {
      kullanici_id: userId,
      hastalik_id: 1,
      ilac_ad: form.name.trim(),
      ilac_tur_id: Number(form.typeId),
      kullanim_sikligi: form.frequency.trim() || null,
      baslangic_tarihi: form.startDate,
      bitis_tarihi: form.endDate,
      doz: null,
      gunluk_kullanim_sayisi: null,
      kullanim_zamani: null,
      aciklama: null,
    };

    try {
      const url =
        isEditMode && selectedTreatment
          ? `${API_URL}/${selectedTreatment.id}`
          : API_URL;

      const method = isEditMode ? 'PUT' : 'POST';

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      const data = await response.json();

      if (!response.ok) {
        Alert.alert('Hata', data.message || 'Tedavi kaydedilemedi.');
        return;
      }

      Alert.alert('Başarılı', data.message || 'Tedavi kaydedildi.');
      closeModal();
      await fetchTreatments(userId);
    } catch (error) {
      console.log('Tedavi kayıt hatası:', error.message);
      Alert.alert('Bağlantı Hatası', error.message);
    }
  };

  const deleteTreatment = (id) => {
    Alert.alert('Tedaviyi Sil', 'Bu tedaviyi silmek istiyor musun?', [
      {
        text: 'Vazgeç',
        style: 'cancel',
      },
      {
        text: 'Sil',
        style: 'destructive',
        onPress: async () => {
          try {
            const response = await fetch(`${API_URL}/${id}`, {
              method: 'DELETE',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ kullanici_id: userId }),
            });

            const data = await response.json();

            if (!response.ok) {
              Alert.alert('Hata', data.message || 'Tedavi silinemedi.');
              return;
            }

            await fetchTreatments(userId);
          } catch (error) {
            console.log('Tedavi silme hatası:', error.message);
            Alert.alert('Bağlantı Hatası', error.message);
          }
        },
      },
    ]);
  };

  const getIcon = (type, size = 20, color = '#8B2635') => {
    if (type === 'Hap') return <Pill size={size} color={color} />;

    if (type === 'Krem') {
      return <ClipboardPlus size={size} color={color} />;
    }

    if (type === 'İğne') {
      return <MaterialCommunityIcons name="needle" size={size} color={color} />;
    }

    return <Pill size={size} color={color} />;
  };

  const selectTreatmentType = (typeObj) => {
    setForm((prev) => ({
      ...prev,
      type: typeObj.label,
      typeId: typeObj.id,
    }));

    setShowTypeDropdown(false);
  };

  const formatDateForPicker = (dateString) => {
    if (!dateString) return new Date();

    const parsed = new Date(dateString);

    return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  };

  const formatDate = (date) => {
    return date.toISOString().split('T')[0];
  };

  const formatDateLabel = (dateStr) => {
    if (!dateStr) return '-';

    const date = new Date(dateStr);

    if (Number.isNaN(date.getTime())) return dateStr;

    return date.toLocaleDateString('tr-TR', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  };

  return (
    <SafeAreaView
      style={[
        styles.container,
        { backgroundColor: isDark ? '#121212' : '#FDF8F9' },
      ]}
    >
      <View
        style={[
          styles.tabsWrapper,
          { backgroundColor: isDark ? '#121212' : '#FDF8F9' },
        ]}
      >
        <Pressable
          style={[
            styles.tabBox,
            {
              backgroundColor: isDark ? '#1E1E1E' : '#FFF',
              borderColor: isDark ? '#333' : '#f1e5e8',
            },
            activeTab === 'current' && styles.activeTabBox,
          ]}
          onPress={() => setActiveTab('current')}
        >
          <Text
            style={[
              styles.tabBoxText,
              { color: isDark ? '#AAA' : '#a46e77' },
              activeTab === 'current' && styles.activeTabBoxText,
            ]}
          >
            Güncel
          </Text>
        </Pressable>

        <Pressable
          style={[
            styles.tabBox,
            {
              backgroundColor: isDark ? '#1E1E1E' : '#FFF',
              borderColor: isDark ? '#333' : '#f1e5e8',
            },
            activeTab === 'past' && styles.activeTabBox,
          ]}
          onPress={() => setActiveTab('past')}
        >
          <Text
            style={[
              styles.tabBoxText,
              { color: isDark ? '#AAA' : '#a46e77' },
              activeTab === 'past' && styles.activeTabBoxText,
            ]}
          >
            Geçmiş
          </Text>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { backgroundColor: isDark ? '#121212' : '#FDF8F9' },
        ]}
      >
        {list.length === 0 ? (
          <View
            style={[
              styles.emptyBox,
              {
                backgroundColor: isDark ? '#1E1E1E' : '#FFF',
                borderColor: isDark ? '#333' : '#f1e5e8',
              },
            ]}
          >
            <Pill size={38} color="#f0b1bb" />
            <Text style={styles.emptyText}>
              {activeTab === 'current'
                ? 'Şu an devam eden bir tedavin bulunmuyor.'
                : 'Geçmiş tedavi kaydın bulunmuyor.'}
            </Text>
          </View>
        ) : (
          list.map((item) => (
            <Pressable
              key={item.id}
              style={[
                styles.card,
                {
                  backgroundColor: isDark ? '#1E1E1E' : '#FFF',
                  borderColor: isDark ? '#333' : '#faeef0',
                },
              ]}
              onPress={() => activeTab === 'current' && openEditModal(item)}
            >
              <View style={styles.cardTop}>
                <View style={styles.cardLeft}>
                  <View
                    style={[
                      styles.iconBox,
                      { backgroundColor: isDark ? '#121212' : '#FDF8F9' },
                    ]}
                  >
                    {getIcon(item.type)}
                  </View>

                  <View style={{ flex: 1 }}>
                    <Text
                      style={[
                        styles.name,
                        { color: isDark ? '#FFF' : '#54151f' },
                      ]}
                    >
                      {item.name}
                    </Text>

                    <Text
                      style={[
                        styles.typeText,
                        { color: isDark ? '#AAA' : '#a46e77' },
                      ]}
                    >
                      {item.type || 'Tür yok'}
                    </Text>
                  </View>
                </View>

                {activeTab === 'current' && (
                  <Pressable
                    style={styles.deleteButton}
                    onPress={() => deleteTreatment(item.id)}
                  >
                    <Trash2 size={18} color="#d96b78" />
                  </Pressable>
                )}
              </View>

              <View style={styles.badgeRow}>
                <View
                  style={[
                    styles.frequencyBadge,
                    { backgroundColor: isDark ? '#121212' : '#fcf2f4' },
                  ]}
                >
                  <SunMedium size={14} color="#8B2635" />
                  <Text style={styles.frequencyText}>
                    {item.frequency || 'Sıklık belirtilmedi'}
                  </Text>
                </View>
              </View>

              <View
                style={[
                  styles.dateFooter,
                  { borderTopColor: isDark ? '#333' : '#f4e2e5' },
                ]}
              >
                <View style={styles.dateSmallRow}>
                  <CalendarDays size={14} color="#d8919e" />
                  <Text
                    style={[
                      styles.dateText,
                      { color: isDark ? '#DDD' : '#8a5d65' },
                    ]}
                  >
                    {formatDateLabel(item.startDate)}
                  </Text>
                </View>

                <Text style={styles.arrowText}>→</Text>

                <View style={styles.dateSmallRow}>
                  <Text
                    style={[
                      styles.dateText,
                      { color: isDark ? '#DDD' : '#8a5d65' },
                    ]}
                  >
                    {formatDateLabel(item.endDate)}
                  </Text>
                </View>
              </View>
            </Pressable>
          ))
        )}
      </ScrollView>

      <Pressable style={styles.fab} onPress={openAddModal}>
        <Plus color="white" size={28} />
      </Pressable>

      <Modal visible={isModalOpen} transparent animationType="slide">
        <View style={styles.overlay}>
          <Pressable
            style={[
              styles.overlayBg,
              {
                backgroundColor: isDark
                  ? 'rgba(0,0,0,0.85)'
                  : 'rgba(84,21,31,0.42)',
              },
            ]}
            onPress={closeModal}
          />

          <View
            style={[
              styles.sheet,
              { backgroundColor: isDark ? '#121212' : '#fff' },
            ]}
          >
            <View style={styles.sheetHandle} />

            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>
                {isEditMode ? 'Tedaviyi Düzenle' : 'Yeni Tedavi Ekle'}
              </Text>

              <Pressable style={styles.closeButton} onPress={closeModal}>
                <X size={20} color="#8B2635" />
              </Pressable>
            </View>

            <Text
              style={[
                styles.inputLabel,
                { color: isDark ? '#DDD' : '#8a5d65' },
              ]}
            >
              Tedavi Adı
            </Text>

            <TextInput
              placeholder="Örn: Kortizonlu Merhem"
              placeholderTextColor="#d8919e"
              style={[
                styles.input,
                {
                  backgroundColor: isDark ? '#1E1E1E' : '#FDF8F9',
                  borderColor: isDark ? '#333' : '#f4e2e5',
                  color: isDark ? '#FFF' : '#54151f',
                },
              ]}
              value={form.name}
              onChangeText={(text) => setForm({ ...form, name: text })}
            />

            <Text
              style={[
                styles.inputLabel,
                { color: isDark ? '#DDD' : '#8a5d65' },
              ]}
            >
              Tedavi Türü
            </Text>

            <View style={styles.pickerWrapper}>
              <Pressable
                style={[
                  styles.typeSelector,
                  {
                    backgroundColor: isDark ? '#1E1E1E' : '#FDF8F9',
                    borderColor: isDark ? '#333' : '#f4e2e5',
                  },
                ]}
                onPress={() => setShowTypeDropdown((prev) => !prev)}
              >
                <View style={styles.typeSelectorLeft}>
                  {form.type ? (
                    getIcon(form.type, 18)
                  ) : (
                    <Pill size={18} color="#d8919e" />
                  )}

                  <Text
                    style={[
                      styles.typeSelectorText,
                      { color: isDark ? '#FFF' : '#54151f' },
                      !form.type && styles.placeholderText,
                    ]}
                  >
                    {form.type || 'Tür seçiniz'}
                  </Text>
                </View>

                <ChevronDown size={18} color="#8B2635" />
              </Pressable>

              {showTypeDropdown && (
                <View
                  style={[
                    styles.dropdownList,
                    {
                      backgroundColor: isDark ? '#1E1E1E' : '#fff',
                      borderColor: isDark ? '#333' : '#f4e2e5',
                    },
                  ]}
                >
                  {treatmentTypes.map((typeObj) => (
                    <Pressable
                      key={typeObj.id}
                      style={[
                        styles.dropdownItem,
                        { borderBottomColor: isDark ? '#333' : '#fdf8f9' },
                      ]}
                      onPress={() => selectTreatmentType(typeObj)}
                    >
                      {getIcon(typeObj.label, 18)}
                      <Text
                        style={[
                          styles.dropdownItemText,
                          { color: isDark ? '#FFF' : '#54151f' },
                        ]}
                      >
                        {typeObj.label}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              )}
            </View>

            <Text
              style={[
                styles.inputLabel,
                { color: isDark ? '#DDD' : '#8a5d65' },
              ]}
            >
              Kullanım Sıklığı
            </Text>

            <TextInput
              placeholder="Örn: Günde 2 kez"
              placeholderTextColor="#d8919e"
              style={[
                styles.input,
                {
                  backgroundColor: isDark ? '#1E1E1E' : '#FDF8F9',
                  borderColor: isDark ? '#333' : '#f4e2e5',
                  color: isDark ? '#FFF' : '#54151f',
                },
              ]}
              value={form.frequency}
              onChangeText={(text) => setForm({ ...form, frequency: text })}
            />

            <View style={styles.dateRow}>
              <View style={{ flex: 1 }}>
                <Text
                  style={[
                    styles.inputLabel,
                    { color: isDark ? '#DDD' : '#8a5d65' },
                  ]}
                >
                  Başlangıç
                </Text>

                <Pressable
                  style={[
                    styles.dateBox,
                    {
                      backgroundColor: isDark ? '#1E1E1E' : '#FDF8F9',
                      borderColor: isDark ? '#333' : '#f4e2e5',
                    },
                  ]}
                  onPress={() => setShowStartPicker(true)}
                >
                  <CalendarDays size={18} color="#8B2635" />

                  <Text
                    style={[
                      styles.dateBoxText,
                      { color: isDark ? '#FFF' : '#54151f' },
                      !form.startDate && styles.placeholderText,
                    ]}
                  >
                    {form.startDate || 'Başlangıç'}
                  </Text>
                </Pressable>
              </View>

              <View style={{ flex: 1 }}>
                <Text
                  style={[
                    styles.inputLabel,
                    { color: isDark ? '#DDD' : '#8a5d65' },
                  ]}
                >
                  Bitiş
                </Text>

                <Pressable
                  style={[
                    styles.dateBox,
                    {
                      backgroundColor: isDark ? '#1E1E1E' : '#FDF8F9',
                      borderColor: isDark ? '#333' : '#f4e2e5',
                    },
                  ]}
                  onPress={() => setShowEndPicker(true)}
                >
                  <CalendarDays size={18} color="#8B2635" />

                  <Text
                    style={[
                      styles.dateBoxText,
                      { color: isDark ? '#FFF' : '#54151f' },
                      !form.endDate && styles.placeholderText,
                    ]}
                  >
                    {form.endDate || 'Bitiş'}
                  </Text>
                </Pressable>
              </View>
            </View>

            {showStartPicker && (
              <DateTimePicker
                value={formatDateForPicker(form.startDate)}
                mode="date"
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                onChange={(event, date) => {
                  if (Platform.OS !== 'ios') setShowStartPicker(false);

                  if (date) {
                    setForm((prev) => ({
                      ...prev,
                      startDate: formatDate(date),
                    }));
                  }
                }}
              />
            )}

            {showEndPicker && (
              <DateTimePicker
                value={formatDateForPicker(form.endDate)}
                mode="date"
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                onChange={(event, date) => {
                  if (Platform.OS !== 'ios') setShowEndPicker(false);

                  if (date) {
                    setForm((prev) => ({
                      ...prev,
                      endDate: formatDate(date),
                    }));
                  }
                }}
              />
            )}

            <Pressable style={styles.saveBtn} onPress={addOrUpdateTreatment}>
              <Text style={styles.saveBtnText}>
                {isEditMode ? 'Güncelle' : 'Kaydet'}
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <View
        style={[
          styles.bottomNav,
          {
            backgroundColor: isDark ? '#1E1E1E' : '#FFF',
            borderTopColor: isDark ? '#333' : '#f1e5e8',
          },
        ]}
      >
        <Pressable style={styles.navItem} onPress={() => router.push('/home')}>
          <Home size={22} color="#b9a7ab" />
          <Text style={styles.navText}>Ana Sayfa</Text>
        </Pressable>

        <Pressable
          style={styles.navItem}
          onPress={() => router.push('/symptoms')}
        >
          <Activity size={22} color="#b9a7ab" />
          <Text style={styles.navText}>Semptom Takibi</Text>
        </Pressable>

        <Pressable style={styles.navItem}>
          <Pill size={22} color="#8B2635" />
          <Text style={[styles.navText, { color: '#8B2635' }]}>Tedaviler</Text>
        </Pressable>

        <Pressable
          style={styles.navItem}
          onPress={() => router.push('/fototerapi')}
        >
          <BarChart3 size={22} color="#b9a7ab" />
          <Text style={styles.navText}>Fototerapi Takibi</Text>
        </Pressable>

        <Pressable
          style={styles.navItem}
          onPress={() => router.push('/profile')}
        >
          <User size={22} color="#b9a7ab" />
          <Text style={styles.navText}>Profil</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FDF8F9',
    paddingTop: 60,
  },

  tabsWrapper: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingVertical: 14,
    backgroundColor: '#FDF8F9',
    gap: 12,
  },

  tabBox: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 20,
    paddingVertical: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#f1e5e8',
  },

  activeTabBox: {
    backgroundColor: '#8B2635',
    borderColor: '#8B2635',
  },

  tabBoxText: {
    color: '#a46e77',
    fontSize: 15,
    fontWeight: '500',
  },

  activeTabBoxText: {
    color: '#fff',
  },

  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 140,
  },

  emptyBox: {
    backgroundColor: '#fff',
    borderRadius: 26,
    borderWidth: 1,
    borderColor: '#f1e5e8',
    borderStyle: 'dashed',
    paddingVertical: 34,
    paddingHorizontal: 20,
    alignItems: 'center',
    marginTop: 12,
  },

  emptyText: {
    color: '#a46e77',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 10,
    lineHeight: 20,
  },

  card: {
    backgroundColor: '#fff',
    padding: 18,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#faeef0',
    marginBottom: 14,
  },

  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },

  cardLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },

  iconBox: {
    width: 48,
    height: 48,
    borderRadius: 18,
    backgroundColor: '#FDF8F9',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },

  name: {
    color: '#54151f',
    fontSize: 17,
    fontWeight: '800',
  },

  typeText: {
    color: '#a46e77',
    fontSize: 12,
    fontWeight: '600',
    marginTop: 4,
  },

  deleteButton: {
    padding: 8,
    marginTop: -6,
    marginRight: -6,
    borderRadius: 20,
  },

  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 12,
  },

  frequencyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fcf2f4',
    borderRadius: 10,
    paddingVertical: 7,
    paddingHorizontal: 10,
  },

  frequencyText: {
    color: '#8B2635',
    fontSize: 12,
    fontWeight: '700',
    marginLeft: 6,
  },

  dateFooter: {
    borderTopWidth: 1,
    borderTopColor: '#f4e2e5',
    paddingTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  dateSmallRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  dateText: {
    color: '#8a5d65',
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 5,
  },

  arrowText: {
    color: '#d8919e',
    fontSize: 14,
    fontWeight: '800',
  },

  fab: {
    position: 'absolute',
    bottom: 96,
    right: 22,
    width: 56,
    height: 56,
    backgroundColor: '#8B2635',
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
    zIndex: 10,
  },

  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },

  overlayBg: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(84,21,31,0.42)',
  },

  sheet: {
    backgroundColor: '#fff',
    padding: 22,
    paddingBottom: 36,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
  },

  sheetHandle: {
    width: 48,
    height: 5,
    borderRadius: 999,
    backgroundColor: '#f1e5e8',
    alignSelf: 'center',
    marginBottom: 20,
  },

  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },

  sheetTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#8B2635',
  },

  closeButton: {
    width: 36,
    height: 36,
    backgroundColor: '#FDF8F9',
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },

  inputLabel: {
    color: '#8a5d65',
    fontSize: 12,
    fontWeight: '700',
    marginLeft: 4,
    marginBottom: 6,
  },

  input: {
    backgroundColor: '#FDF8F9',
    borderWidth: 1,
    borderColor: '#f4e2e5',
    color: '#54151f',
    padding: 14,
    borderRadius: 18,
    fontSize: 14,
    marginBottom: 12,
  },

  pickerWrapper: {
    marginBottom: 12,
    zIndex: 20,
  },

  typeSelector: {
    backgroundColor: '#FDF8F9',
    borderWidth: 1,
    borderColor: '#f4e2e5',
    padding: 14,
    borderRadius: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  typeSelectorLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  typeSelectorText: {
    color: '#54151f',
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 10,
  },

  placeholderText: {
    color: '#d8919e',
  },

  dropdownList: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#f4e2e5',
    borderRadius: 18,
    marginTop: 6,
    overflow: 'hidden',
  },

  dropdownItem: {
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#fdf8f9',
  },

  dropdownItemText: {
    color: '#54151f',
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 10,
  },

  dateRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
  },

  dateBox: {
    backgroundColor: '#FDF8F9',
    borderWidth: 1,
    borderColor: '#f4e2e5',
    borderRadius: 18,
    padding: 13,
    flexDirection: 'row',
    alignItems: 'center',
  },

  dateBoxText: {
    color: '#54151f',
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 8,
  },

  saveBtn: {
    backgroundColor: '#8B2635',
    padding: 16,
    borderRadius: 18,
    alignItems: 'center',
    marginTop: 6,
  },

  saveBtnText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '800',
  },

  bottomNav: {
    position: 'absolute',
    bottom: 25,
    left: 0,
    right: 0,
    height: 75,
    backgroundColor: '#fff',
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#f1e5e8',
  },

  navItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },

  navText: {
    fontSize: 10,
    marginTop: 4,
    color: '#b9a7ab',
    textAlign: 'center',
  },
});