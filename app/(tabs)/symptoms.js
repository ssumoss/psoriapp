import AsyncStorage from '@react-native-async-storage/async-storage';
import DateTimePicker from '@react-native-community/datetimepicker';
import Slider from '@react-native-community/slider';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { useThemeCustom } from '../../context/ThemeContext';

import {
  Alert,
  Image,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

import Body from 'react-native-body-highlighter';

import {
  Activity,
  AlertCircle,
  BarChart2,
  BarChart3,
  CalendarDays,
  Camera,
  ClipboardList,
  Home,
  Image as ImageIcon,
  Minus,
  Pill,
  PlusSquare,
  Save,
  Trash2,
  TrendingDown,
  TrendingUp,
  User,
} from 'lucide-react-native';

const API_BASE_URL = 'http://10.248.85.91:5000/api';
const STORAGE_KEY = 'symptom_records_v1';
const AI_API_URL = 'https://ai-backend-cm45.onrender.com/predict';

export default function SymptomsScreen() {
  const router = useRouter();
  const { isDark } = useThemeCustom();

  const [activeTab, setActiveTab] = useState('form');
  const [analysisRange, setAnalysisRange] = useState('30');

  const [selectedParts, setSelectedParts] = useState([]);
  const [painLevel, setPainLevel] = useState(0);
  const [itchLevel, setItchLevel] = useState(0);
  const [bodyView, setBodyView] = useState('front');
  const [userGender, setUserGender] = useState('female');

  const [selectedImage, setSelectedImage] = useState(null);
  const [aiResult, setAiResult] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);

  const [selectedMoods, setSelectedMoods] = useState([]);
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);

  const [note, setNote] = useState('');
  const [currentUserId, setCurrentUserId] = useState(null);

  const [savedSymptoms, setSavedSymptoms] = useState([]);
  const [filteredSymptoms, setFilteredSymptoms] = useState([]);

  const [filterStartDate, setFilterStartDate] = useState(null);
  const [filterEndDate, setFilterEndDate] = useState(null);
  const [showFilterStartPicker, setShowFilterStartPicker] = useState(false);
  const [showFilterEndPicker, setShowFilterEndPicker] = useState(false);

  const moodOptions = [
    'Mutluluk',
    'Üzüntü',
    'Stres',
    'Kaygı',
    'Huzur',
    'Öfke',
    'Yorgunluk',
  ];

  const normalizeGender = (value) => {
    const gender = String(value || '').trim().toLowerCase();

    if (
      gender === 'male' ||
      gender === 'erkek' ||
      gender === 'e' ||
      gender === 'man'
    ) {
      return 'male';
    }

    if (
      gender === 'female' ||
      gender === 'kadın' ||
      gender === 'kadin' ||
      gender === 'k' ||
      gender === 'woman'
    ) {
      return 'female';
    }

    return 'female';
  };

  const safeJson = async (response) => {
    const text = await response.text();

    try {
      return JSON.parse(text);
    } catch (error) {
      console.log('JSON PARSE HATASI:', text);
      return {
        success: false,
        message: 'Backend JSON yerine HTML/text döndürdü.',
        raw: text,
      };
    }
  };

  const getSavedUser = async () => {
    try {
      const savedUser =
        (await AsyncStorage.getItem('user')) ||
        (await AsyncStorage.getItem('kullanici')) ||
        (await AsyncStorage.getItem('currentUser'));

      if (!savedUser) return null;

      return JSON.parse(savedUser);
    } catch (error) {
      console.log('USER OKUMA HATASI:', error);
      return null;
    }
  };

  const getCurrentUserId = async () => {
    try {
      const user = await getSavedUser();

      if (!user) {
        Alert.alert('Hata', 'Kullanıcı oturumu bulunamadı.');
        router.replace('/login');
        return null;
      }

      const userId =
        user.kullanici_id_int ||
        user.kullanici_id ||
        user.hesap_id ||
        user.id;

      if (!userId) {
        Alert.alert('Hata', 'Kullanıcı ID bulunamadı.');
        router.replace('/login');
        return null;
      }

      setCurrentUserId(userId);
      return userId;
    } catch (error) {
      console.log('GET USER ERROR:', error);
      return null;
    }
  };

  const loadUserGender = async () => {
    try {
      const storedGender = await AsyncStorage.getItem('user_gender');

      if (storedGender === 'female' || storedGender === 'male') {
        setUserGender(storedGender);
        return;
      }

      const user = await getSavedUser();

      const genderValue =
        user?.gender ||
        user?.cinsiyet ||
        user?.cinsiyet_adi ||
        user?.cinsiyet_ad ||
        user?.sex ||
        '';

      const normalizedGender = normalizeGender(genderValue);

      setUserGender(normalizedGender);
      await AsyncStorage.setItem('user_gender', normalizedGender);
    } catch (error) {
      console.log('GENDER OKUMA HATASI:', error);
      setUserGender('female');
    }
  };

  useEffect(() => {
    loadSavedSymptoms();
    loadUserGender();
  }, []);

  useEffect(() => {
    setFilteredSymptoms(savedSymptoms);
  }, [savedSymptoms]);

  const togglePart = (slug, side = null) => {
    setSelectedParts((prev) => {
      const exists = prev.some(
        (item) => item.slug === slug && (item.side || null) === (side || null)
      );

      if (exists) {
        return prev.filter(
          (item) => !(item.slug === slug && (item.side || null) === (side || null))
        );
      }

      return [...prev, side ? { slug, side } : { slug }];
    });
  };

  const toggleMood = (mood) => {
    if (selectedMoods.includes(mood)) {
      setSelectedMoods(selectedMoods.filter((item) => item !== mood));
    } else {
      setSelectedMoods([...selectedMoods, mood]);
    }
  };

  const getPartLabel = (part) => {
    const labels = {
      head: 'Baş',
      neck: 'Boyun',
      chest: 'Göğüs',
      abs: 'Karın',
      obliques: 'Yan Karın',
      deltoids: 'Omuz',
      biceps: 'Kol Üst',
      triceps: 'Arka Kol',
      forearm: 'Ön Kol',
      hands: 'El',
      quadriceps: 'Üst Bacak',
      knees: 'Diz',
      calves: 'Baldır',
      feet: 'Ayak',
      'upper-back': 'Üst Sırt',
      'lower-back': 'Alt Sırt',
      gluteal: 'Kalça',
      hamstring: 'Arka Üst Bacak',
      trapezius: 'Ense / Omuz Üstü',
      hair: 'Saç',
    };

    const slug = typeof part === 'string' ? part : part.slug;
    const side = typeof part === 'string' ? null : part.side;

    const baseLabel = labels[slug] || slug;

    if (side === 'left') return `Sol ${baseLabel}`;
    if (side === 'right') return `Sağ ${baseLabel}`;

    return baseLabel;
  };

  const getAiPredictionText = (result) => {
    if (!result) return 'Bilinmiyor';

    const value =
      result.prediction ||
      result.predicted_class ||
      result.class_name ||
      result.label ||
      result.disease ||
      'Bilinmiyor';

    return String(value).charAt(0).toUpperCase() + String(value).slice(1);
  };

  const getAiPercentText = (result) => {
    if (!result) return '0';

    if (result.confidence_percent !== undefined && result.confidence_percent !== null) {
      return String(Math.round(Number(result.confidence_percent)));
    }

    if (result.confidence !== undefined && result.confidence !== null) {
      const confidence = Number(result.confidence);
      return confidence <= 1
        ? String(Math.round(confidence * 100))
        : String(Math.round(confidence));
    }

    if (result.probability !== undefined && result.probability !== null) {
      const probability = Number(result.probability);
      return probability <= 1
        ? String(Math.round(probability * 100))
        : String(Math.round(probability));
    }

    return '0';
  };

  const getAiDisplayText = (result) => {
    return `${getAiPredictionText(result)} %${getAiPercentText(result)}`;
  };

  const mapBackendRecordToScreen = (record) => {
    let parsedParts = [];
    let parsedMoods = [];

    try {
      if (Array.isArray(record.selectedParts)) {
        parsedParts = record.selectedParts;
      } else if (Array.isArray(record.bolgeler)) {
        parsedParts = record.bolgeler;
      } else if (record.bolgeler_json) {
        parsedParts = JSON.parse(record.bolgeler_json);
      } else if (record.selected_parts) {
        parsedParts = JSON.parse(record.selected_parts);
      }
    } catch {
      parsedParts = [];
    }

    try {
      if (Array.isArray(record.selectedMoods)) {
        parsedMoods = record.selectedMoods;
      } else if (Array.isArray(record.duygular)) {
        parsedMoods = record.duygular;
      } else if (record.duygular_json) {
        parsedMoods = JSON.parse(record.duygular_json);
      } else if (record.selected_moods) {
        parsedMoods = JSON.parse(record.selected_moods);
      }
    } catch {
      parsedMoods = [];
    }

    return {
      id: String(
        record.id ||
          record.kayit_id ||
          record.semptom_id ||
          record.semptom_kayit_id ||
          Date.now()
      ),
      db_id:
        record.id ||
        record.kayit_id ||
        record.semptom_id ||
        record.semptom_kayit_id,
      createdAt:
        record.createdAt ||
        record.created_at ||
        record.olusturma_tarihi ||
        record.kayit_tarihi ||
        new Date().toISOString(),
      selectedDate:
        record.selectedDate ||
        record.selected_date ||
        record.tarih ||
        record.kayit_tarihi ||
        new Date().toISOString(),
      selectedParts: parsedParts,
      painLevel: Number(record.painLevel ?? record.agri_seviyesi ?? record.agri ?? 0),
      itchLevel: Number(record.itchLevel ?? record.kasinti_seviyesi ?? record.kasinti ?? 0),
      selectedMoods: parsedMoods,
      selectedImage:
        record.selectedImage ||
        record.foto_uri ||
        record.fotograf_url ||
        record.image_url ||
        null,
      aiResult: record.ai_result || record.aiResult || null,
      note: record.note || record.not || record.aciklama || record.genel_not || '',
    };
  };

  const loadSavedSymptoms = async () => {
    try {
      const userId = await getCurrentUserId();

      if (userId) {
        const response = await fetch(`${API_BASE_URL}/symptoms/${userId}`);
        const result = await safeJson(response);

        if (response.ok && result.success) {
          const records = result.records || result.symptoms || result.data || [];
          const mappedRecords = records.map(mapBackendRecordToScreen);

          setSavedSymptoms(mappedRecords);
          setFilteredSymptoms(mappedRecords);
          await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(mappedRecords));
          return;
        }

        console.log('SEMPTOM BACKEND LOAD ERROR:', result.message || result);
      }

      const stored = await AsyncStorage.getItem(STORAGE_KEY);

      if (stored) {
        const parsed = JSON.parse(stored);
        setSavedSymptoms(parsed);
        setFilteredSymptoms(parsed);
      }
    } catch (error) {
      console.log('SEMPTOM LOAD ERROR:', error);

      const stored = await AsyncStorage.getItem(STORAGE_KEY);

      if (stored) {
        const parsed = JSON.parse(stored);
        setSavedSymptoms(parsed);
        setFilteredSymptoms(parsed);
      }
    }
  };

  const saveSymptomsToStorage = async (records) => {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(records));
    setSavedSymptoms(records);
    setFilteredSymptoms(records);
  };

  const pickFromGallery = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        Alert.alert('İzin Gerekli', 'Galeriden fotoğraf seçmek için izin vermelisin.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [4, 4],
        quality: 1,
      });

      if (!result.canceled) {
        setSelectedImage(result.assets[0].uri);
        setAiResult(null);
      }
    } catch (error) {
      console.log(error);
      Alert.alert('Hata', 'Galeriden fotoğraf seçilemedi.');
    }
  };

  const pickFromCamera = async () => {
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();

      if (!permission.granted) {
        Alert.alert('İzin Gerekli', 'Kamera kullanmak için izin vermelisin.');
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [4, 4],
        quality: 1,
      });

      if (!result.canceled) {
        setSelectedImage(result.assets[0].uri);
        setAiResult(null);
      }
    } catch (error) {
      console.log(error);
      Alert.alert('Hata', 'Kamera açılamadı.');
    }
  };

  const analyzeImageWithAI = async () => {
    if (!selectedImage) {
      Alert.alert('Hata', 'Önce fotoğraf seçmelisin.');
      return;
    }

    try {
      setAiLoading(true);
      setAiResult(null);

      const formData = new FormData();

      formData.append('file', {
        uri: selectedImage,
        name: 'image.jpg',
        type: 'image/jpeg',
      });

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 60000);

      const response = await fetch(AI_API_URL, {
        method: 'POST',
        body: formData,
        signal: controller.signal,
      });

      clearTimeout(timeout);

      const text = await response.text();

      let result = {};
      try {
        result = JSON.parse(text);
      } catch {
        Alert.alert('Hata', 'AI servisi JSON dönmedi.');
        return;
      }

      if (!response.ok) {
        Alert.alert('Hata', result.message || result.error || 'AI analiz başarısız.');
        return;
      }

      setAiResult(result);
    } catch (error) {
      console.log('AI ANALIZ ERROR:', error);

      if (error.name === 'AbortError') {
        Alert.alert('Hata', 'AI analizi zaman aşımına uğradı.');
      } else {
        Alert.alert('Hata', 'AI analiz başarısız.');
      }
    } finally {
      setAiLoading(false);
    }
  };

  const resetForm = () => {
    setSelectedParts([]);
    setPainLevel(0);
    setItchLevel(0);
    setSelectedMoods([]);
    setSelectedImage(null);
    setAiResult(null);
    setSelectedDate(new Date());
    setBodyView('front');
    setNote('');
  };

  const handleSave = async () => {
    const userId = currentUserId || (await getCurrentUserId());

    const newRecord = {
      id: Date.now().toString(),
      createdAt: new Date().toISOString(),
      selectedDate: selectedDate.toISOString(),
      selectedParts,
      painLevel,
      itchLevel,
      selectedMoods,
      selectedImage,
      aiResult,
      note,
    };

    try {
      if (userId) {
        const response = await fetch(`${API_BASE_URL}/symptoms`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            kullanici_id_int: userId,
            kullanici_id: userId,
            tarih: selectedDate.toISOString(),
            agri_seviyesi: painLevel,
            kasinti_seviyesi: itchLevel,
            bolgeler: selectedParts,
            duygular: selectedMoods,
            foto_uri: selectedImage,
            ai_result: aiResult,
            genel_not: note,
          }),
        });

        const result = await safeJson(response);

        if (!response.ok || result.success === false) {
          Alert.alert('Hata', result.message || 'Semptom kaydı backend’e kaydedilemedi.');
          return;
        }

        await loadSavedSymptoms();
      } else {
        const updatedRecords = [newRecord, ...savedSymptoms];
        await saveSymptomsToStorage(updatedRecords);
      }

      Alert.alert('Başarılı', 'Semptom kaydı kaydedildi.');
      resetForm();
      setActiveTab('records');
    } catch (error) {
      console.log('SEMPTOM SAVE ERROR:', error);

      const updatedRecords = [newRecord, ...savedSymptoms];
      await saveSymptomsToStorage(updatedRecords);

      Alert.alert(
        'Uyarı',
        'Backend bağlantısı kurulamadı, kayıt geçici olarak cihazda saklandı.'
      );

      resetForm();
      setActiveTab('records');
    }
  };

  const deleteSymptomRecord = async (id) => {
    try {
      const target = savedSymptoms.find((item) => String(item.id) === String(id));
      const dbId = target?.db_id || id;

      if (dbId) {
        await fetch(`${API_BASE_URL}/symptoms/${dbId}`, {
          method: 'DELETE',
        });
      }

      const filtered = savedSymptoms.filter((item) => String(item.id) !== String(id));
      await saveSymptomsToStorage(filtered);
    } catch (error) {
      console.log('DELETE ERROR:', error);

      const filtered = savedSymptoms.filter((item) => String(item.id) !== String(id));
      await saveSymptomsToStorage(filtered);
    }
  };

  const confirmDeleteRecord = (id) => {
    Alert.alert('Kaydı Sil', 'Bu semptom kaydını silmek istiyor musun?', [
      {
        text: 'Vazgeç',
        style: 'cancel',
      },
      {
        text: 'Sil',
        style: 'destructive',
        onPress: () => deleteSymptomRecord(id),
      },
    ]);
  };

  const clearAllRecords = () => {
    Alert.alert('Tüm Kayıtları Sil', 'Tüm kayıtlı semptomlar silinsin mi?', [
      {
        text: 'Vazgeç',
        style: 'cancel',
      },
      {
        text: 'Tümünü Sil',
        style: 'destructive',
        onPress: async () => {
          try {
            const userId = currentUserId || (await getCurrentUserId());

            if (userId) {
              await fetch(`${API_BASE_URL}/symptoms/user/${userId}`, {
                method: 'DELETE',
              });
            }
          } catch (error) {
            console.log('CLEAR ALL BACKEND ERROR:', error);
          }

          await saveSymptomsToStorage([]);
        },
      },
    ]);
  };

  const onChangeDate = (event, date) => {
    if (Platform.OS === 'android') {
      setShowDatePicker(false);
    }

    if (event?.type === 'dismissed') {
      setShowDatePicker(false);
      return;
    }

    if (date) {
      setSelectedDate(date);
    }
  };

  const onChangeFilterStartDate = (event, date) => {
    if (Platform.OS === 'android') {
      setShowFilterStartPicker(false);
    }

    if (event?.type === 'dismissed') {
      setShowFilterStartPicker(false);
      return;
    }

    if (date) {
      setFilterStartDate(date);
    }
  };

  const onChangeFilterEndDate = (event, date) => {
    if (Platform.OS === 'android') {
      setShowFilterEndPicker(false);
    }

    if (event?.type === 'dismissed') {
      setShowFilterEndPicker(false);
      return;
    }

    if (date) {
      setFilterEndDate(date);
    }
  };

  const formatDate = (date) => {
    if (!date) return 'Tarih Seç';

    const d = new Date(date);
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();

    return `${day}.${month}.${year}`;
  };

  const formatTime = (date) => {
    const d = new Date(date);
    const hour = String(d.getHours()).padStart(2, '0');
    const minute = String(d.getMinutes()).padStart(2, '0');

    return `${hour}:${minute}`;
  };

  const applyDateFilter = () => {
    let filtered = [...savedSymptoms];

    if (filterStartDate) {
      const start = new Date(filterStartDate);
      start.setHours(0, 0, 0, 0);

      filtered = filtered.filter((item) => {
        const itemDate = new Date(item.selectedDate);
        return itemDate >= start;
      });
    }

    if (filterEndDate) {
      const end = new Date(filterEndDate);
      end.setHours(23, 59, 59, 999);

      filtered = filtered.filter((item) => {
        const itemDate = new Date(item.selectedDate);
        return itemDate <= end;
      });
    }

    setFilteredSymptoms(filtered);
  };

  const clearDateFilter = () => {
    setFilterStartDate(null);
    setFilterEndDate(null);
    setFilteredSymptoms(savedSymptoms);
  };

  const analysisData = useMemo(() => {
    if (savedSymptoms.length === 0) return null;

    const currentRange = Number(analysisRange) || 1;

    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - currentRange);
    cutoffDate.setHours(0, 0, 0, 0);

    const filtered = savedSymptoms.filter(
      (item) => new Date(item.selectedDate) >= cutoffDate
    );

    if (filtered.length === 0) return { empty: true };

    const sorted = [...filtered].sort(
      (a, b) => new Date(b.selectedDate) - new Date(a.selectedDate)
    );

    const latest = sorted[0];
    const previous = sorted.length > 1 ? sorted[1] : null;

    const painChange = previous ? latest.painLevel - previous.painLevel : 0;
    const itchChange = previous ? latest.itchLevel - previous.itchLevel : 0;

    const avgPain = (
      sorted.reduce((acc, item) => acc + Number(item.painLevel || 0), 0) /
      sorted.length
    ).toFixed(1);

    const avgItch = (
      sorted.reduce((acc, item) => acc + Number(item.itchLevel || 0), 0) /
      sorted.length
    ).toFixed(1);

    const partCounts = {};

    sorted.forEach((record) => {
      record.selectedParts?.forEach((part) => {
        const key = `${part.slug}-${part.side || 'center'}`;
        partCounts[key] = (partCounts[key] || 0) + 1;
      });
    });

    const topParts = Object.entries(partCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([key]) => {
        const lastDashIndex = key.lastIndexOf('-');
        const slug = key.slice(0, lastDashIndex);
        const side = key.slice(lastDashIndex + 1);

        return getPartLabel({
          slug,
          side: side === 'center' ? null : side,
        });
      });

    const chartData = sorted.slice(0, 10).reverse();

    return {
      latest,
      previous,
      painChange,
      itchChange,
      avgPain,
      avgItch,
      topParts,
      chartData,
    };
  }, [savedSymptoms, analysisRange]);

  const renderFormTab = () => {
    return (
      <>
        <View style={[styles.card, { backgroundColor: isDark ? '#1E1E1E' : '#FFF' }]}>
          <Text style={[styles.sectionTitle, { color: isDark ? '#FFF' : '#630e0e' }]}>
            Fotoğraf Ekle
          </Text>

          <View style={styles.uploadButtonsRow}>
            <TouchableOpacity style={styles.uploadButton} onPress={pickFromCamera}>
              <Camera size={18} color="#fff" />
              <Text style={styles.uploadButtonText}>Kamera</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.uploadButton} onPress={pickFromGallery}>
              <ImageIcon size={18} color="#fff" />
              <Text style={styles.uploadButtonText}>Galeri</Text>
            </TouchableOpacity>
          </View>

          {selectedImage ? (
            <>
              <View style={styles.uploadBox}>
                <Image source={{ uri: selectedImage }} style={styles.previewImage} />
              </View>

              <TouchableOpacity
                style={[styles.saveButton, { marginTop: 12, backgroundColor: '#D94F70' }]}
                onPress={analyzeImageWithAI}
                disabled={aiLoading}
              >
                <Text style={styles.saveButtonText}>
                  {aiLoading ? 'Analiz ediliyor...' : 'AI ile Analiz Et'}
                </Text>
              </TouchableOpacity>

              {aiResult ? (
                <View style={[styles.selectedBox, { marginTop: 12 }]}>
                  <Text style={styles.selectedTitle}>AI Analiz Sonucu</Text>
                  <Text style={styles.summaryMultiValue}>{getAiDisplayText(aiResult)}</Text>
                </View>
              ) : null}
            </>
          ) : null}
        </View>

        <View style={[styles.card, { backgroundColor: isDark ? '#1E1E1E' : '#FFF' }]}>
          <Text style={[styles.sectionTitle, { color: isDark ? '#FFF' : '#630e0e' }]}>
            Vücut Bölgesi Seçimi
          </Text>

          <View style={styles.toggleRow}>
            <TouchableOpacity
              style={[
                styles.toggleButton,
                bodyView === 'front' && styles.toggleButtonActive,
              ]}
              onPress={() => setBodyView('front')}
            >
              <Text
                style={[
                  styles.toggleButtonText,
                  bodyView === 'front' && styles.toggleButtonTextActive,
                ]}
              >
                Ön Vücut
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.toggleButton,
                bodyView === 'back' && styles.toggleButtonActive,
              ]}
              onPress={() => setBodyView('back')}
            >
              <Text
                style={[
                  styles.toggleButtonText,
                  bodyView === 'back' && styles.toggleButtonTextActive,
                ]}
              >
                Arka Vücut
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.bodyWrapper}>
            <Body
              key={`${userGender}-${bodyView}`}
              side={bodyView}
              gender={userGender}
              scale={0.9}
              border="#D9C7CC"
              data={selectedParts.map((part) => ({
                slug: part.slug,
                intensity: painLevel > 7 ? 4 : painLevel > 4 ? 3 : 2,
                ...(part.side ? { side: part.side } : {}),
              }))}
              onBodyPartPress={(bodyPart, side) => togglePart(bodyPart.slug, side)}
              colors={['#FCE4EC', '#F8BBD0', '#F48FB1', '#8B2635']}
            />
          </View>

          <View style={styles.selectedBox}>
            <Text style={styles.selectedTitle}>Seçilen Bölgeler</Text>

            {selectedParts.length === 0 ? (
              <Text style={styles.emptyText}>Henüz vücut bölgesi seçilmedi.</Text>
            ) : (
              <View style={styles.tagsContainer}>
                {selectedParts.map((part, index) => (
                  <View
                    key={`${part.slug}-${part.side || 'center'}-${index}`}
                    style={styles.tag}
                  >
                    <Text style={styles.tagText}>{getPartLabel(part)}</Text>
                  </View>
                ))}
              </View>
            )}
          </View>

          <TouchableOpacity onPress={() => setSelectedParts([])}>
            <Text style={styles.clearSelectionText}>Seçimleri Temizle</Text>
          </TouchableOpacity>
        </View>

        <View style={[styles.card, { backgroundColor: isDark ? '#1E1E1E' : '#FFF' }]}>
          <Text style={[styles.sectionTitle, { color: isDark ? '#FFF' : '#630e0e' }]}>
            Ağrı Şiddeti: {painLevel}
          </Text>
          <Slider
            minimumValue={0}
            maximumValue={10}
            step={1}
            value={painLevel}
            onValueChange={setPainLevel}
            minimumTrackTintColor="#8B2635"
            maximumTrackTintColor="#E8DADF"
            thumbTintColor="#8B2635"
          />
        </View>

        <View style={[styles.card, { backgroundColor: isDark ? '#1E1E1E' : '#FFF' }]}>
          <Text style={[styles.sectionTitle, { color: isDark ? '#FFF' : '#630e0e' }]}>
            Kaşıntı Şiddeti: {itchLevel}
          </Text>
          <Slider
            minimumValue={0}
            maximumValue={10}
            step={1}
            value={itchLevel}
            onValueChange={setItchLevel}
            minimumTrackTintColor="#D94F70"
            maximumTrackTintColor="#E8DADF"
            thumbTintColor="#D94F70"
          />
        </View>

        <View style={[styles.card, { backgroundColor: isDark ? '#1E1E1E' : '#FFF' }]}>
          <Text style={[styles.sectionTitle, { color: isDark ? '#FFF' : '#630e0e' }]}>
            Duygu Durumu
          </Text>
          <Text style={styles.helperText}>
            Semptomlarla ilişkisini görmek için ruh halini seçebilirsin.
          </Text>

          <View style={styles.tagsContainer}>
            {moodOptions.map((mood) => {
              const isSelected = selectedMoods.includes(mood);

              return (
                <TouchableOpacity
                  key={mood}
                  style={[styles.moodTag, isSelected && styles.moodTagActive]}
                  onPress={() => toggleMood(mood)}
                >
                  <Text
                    style={[
                      styles.moodTagText,
                      isSelected && styles.moodTagTextActive,
                    ]}
                  >
                    {mood}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        <View style={[styles.card, { backgroundColor: isDark ? '#1E1E1E' : '#FFF' }]}>
          <Text style={[styles.sectionTitle, { color: isDark ? '#FFF' : '#630e0e' }]}>
            Tarih Seçimi
          </Text>

          <TouchableOpacity
            style={styles.dateButton}
            onPress={() => setShowDatePicker(true)}
          >
            <CalendarDays size={18} color="#8B2635" />
            <Text style={styles.dateButtonText}>{formatDate(selectedDate)}</Text>
          </TouchableOpacity>

          {showDatePicker && (
            <DateTimePicker
              value={selectedDate}
              mode="date"
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              onChange={onChangeDate}
            />
          )}
        </View>

        <View style={[styles.card, { backgroundColor: isDark ? '#1E1E1E' : '#FFF' }]}>
          <Text style={[styles.sectionTitle, { color: isDark ? '#FFF' : '#630e0e' }]}>
            Not Ekle
          </Text>
          <TextInput
            placeholder="Bugün nasıl hissettin?"
            placeholderTextColor="#b9a7ab"
            value={note}
            onChangeText={setNote}
            multiline
            style={styles.noteInput}
          />
        </View>

        <View style={[styles.card, { backgroundColor: isDark ? '#1E1E1E' : '#FFF' }]}>
          <Text style={[styles.sectionTitle, { color: isDark ? '#FFF' : '#630e0e' }]}>
            Semptom Özeti
          </Text>

          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Tarih:</Text>
            <Text style={styles.summaryValue}>{formatDate(selectedDate)}</Text>
          </View>

          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Ağrı:</Text>
            <Text style={styles.summaryValue}>{painLevel}/10</Text>
          </View>

          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Kaşıntı:</Text>
            <Text style={styles.summaryValue}>{itchLevel}/10</Text>
          </View>

          <View style={styles.summaryBlock}>
            <Text style={styles.summaryLabel}>Bölgeler:</Text>
            <Text style={styles.summaryMultiValue}>
              {selectedParts.length > 0
                ? selectedParts.map(getPartLabel).join(', ')
                : 'Seçilmedi'}
            </Text>
          </View>

          <View style={styles.summaryBlock}>
            <Text style={styles.summaryLabel}>Duygu Durumu:</Text>
            <Text style={styles.summaryMultiValue}>
              {selectedMoods.length > 0 ? selectedMoods.join(', ') : 'Seçilmedi'}
            </Text>
          </View>

          {aiResult ? (
            <View style={styles.summaryBlock}>
              <Text style={styles.summaryLabel}>AI Analiz:</Text>
              <Text style={styles.summaryMultiValue}>{getAiDisplayText(aiResult)}</Text>
            </View>
          ) : null}

          <TouchableOpacity style={styles.saveButton} onPress={handleSave}>
            <Save size={18} color="#fff" />
            <Text style={styles.saveButtonText}>Kaydet</Text>
          </TouchableOpacity>
        </View>
      </>
    );
  };

  const renderRecordsTab = () => {
    return (
      <>
        <View style={[styles.card, { backgroundColor: isDark ? '#1E1E1E' : '#FFF' }]}>
          <Text style={[styles.sectionTitle, { color: isDark ? '#FFF' : '#630e0e' }]}>
            Tarihsel Filtreleme
          </Text>

          <View style={styles.filterRow}>
            <TouchableOpacity
              style={styles.filterDateButton}
              onPress={() => setShowFilterStartPicker(true)}
            >
              <CalendarDays size={16} color="#8B2635" />
              <Text style={styles.filterDateText}>
                {filterStartDate ? formatDate(filterStartDate) : 'Başlangıç'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.filterDateButton}
              onPress={() => setShowFilterEndPicker(true)}
            >
              <CalendarDays size={16} color="#8B2635" />
              <Text style={styles.filterDateText}>
                {filterEndDate ? formatDate(filterEndDate) : 'Bitiş'}
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.filterActionRow}>
            <TouchableOpacity style={styles.filterButton} onPress={applyDateFilter}>
              <Text style={styles.filterButtonText}>Filtrele</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.clearFilterButton} onPress={clearDateFilter}>
              <Text style={styles.clearFilterButtonText}>Temizle</Text>
            </TouchableOpacity>
          </View>

          {showFilterStartPicker && (
            <DateTimePicker
              value={filterStartDate || new Date()}
              mode="date"
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              onChange={onChangeFilterStartDate}
            />
          )}

          {showFilterEndPicker && (
            <DateTimePicker
              value={filterEndDate || new Date()}
              mode="date"
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              onChange={onChangeFilterEndDate}
            />
          )}
        </View>

        <View style={[styles.card, { backgroundColor: isDark ? '#1E1E1E' : '#FFF' }]}>
          <View style={styles.savedHeader}>
            <Text style={[styles.sectionTitle, { color: isDark ? '#FFF' : '#630e0e' }]}>
              Kayıtlı Semptomlar
            </Text>

            {savedSymptoms.length > 0 && (
              <TouchableOpacity onPress={clearAllRecords}>
                <Text style={styles.clearAllText}>Tümünü Sil</Text>
              </TouchableOpacity>
            )}
          </View>

          {filteredSymptoms.length === 0 ? (
            <Text style={styles.emptyText}>Bu filtreye uygun kayıt bulunamadı.</Text>
          ) : (
            filteredSymptoms.map((item) => (
              <View key={item.id} style={styles.recordCard}>
                <View style={styles.recordTopRow}>
                  <Text style={styles.recordDate}>
                    {formatDate(item.selectedDate)} • {formatTime(item.createdAt)}
                  </Text>

                  <TouchableOpacity onPress={() => confirmDeleteRecord(item.id)}>
                    <Trash2 size={18} color="#B23A48" />
                  </TouchableOpacity>
                </View>

                <View style={styles.recordInfoBlock}>
                  <Text style={styles.recordLabel}>Bölgeler</Text>
                  <Text style={styles.recordValue}>
                    {item.selectedParts?.length > 0
                      ? item.selectedParts.map(getPartLabel).join(', ')
                      : 'Seçilmedi'}
                  </Text>
                </View>

                <View style={styles.recordRow}>
                  <Text style={styles.recordMini}>Ağrı: {item.painLevel}/10</Text>
                  <Text style={styles.recordMini}>Kaşıntı: {item.itchLevel}/10</Text>
                </View>

                {item.aiResult ? (
                  <View style={styles.recordInfoBlock}>
                    <Text style={styles.recordLabel}>AI Sonucu</Text>
                    <Text style={styles.recordValue}>{getAiDisplayText(item.aiResult)}</Text>
                  </View>
                ) : null}

                <View style={styles.recordInfoBlock}>
                  <Text style={styles.recordLabel}>Duygu Durumu</Text>
                  <Text style={styles.recordValue}>
                    {item.selectedMoods?.length > 0
                      ? item.selectedMoods.join(', ')
                      : 'Seçilmedi'}
                  </Text>
                </View>

                <View style={styles.recordInfoBlock}>
                  <Text style={styles.recordLabel}>Not</Text>
                  <Text style={styles.recordValue}>{item.note ? item.note : 'Not yok'}</Text>
                </View>

                {item.selectedImage ? (
                  <Image source={{ uri: item.selectedImage }} style={styles.recordImage} />
                ) : null}
              </View>
            ))
          )}
        </View>
      </>
    );
  };

  const renderAnalysisTab = () => {
    const currentRange = Number(analysisRange) || 1;

    if (!analysisData) {
      return (
        <View style={[styles.card, { backgroundColor: isDark ? '#1E1E1E' : '#FFF' }]}>
          <Text style={styles.emptyText}>
            Analiz için henüz kayıt yok. Önce semptom eklemelisin.
          </Text>
        </View>
      );
    }

    return (
      <>
        <View style={[styles.card, { backgroundColor: isDark ? '#1E1E1E' : '#FFF' }]}>
          <Text style={[styles.sectionTitle, { color: isDark ? '#FFF' : '#630e0e' }]}>
            Analiz Aralığı
          </Text>

          <View style={styles.analysisRangeRow}>
            <Text style={styles.analysisRangeText}>Son</Text>

            <TextInput
              style={styles.analysisRangeInput}
              value={analysisRange}
              onChangeText={(text) => setAnalysisRange(text.replace(/[^0-9]/g, ''))}
              keyboardType="numeric"
              placeholder="30"
              placeholderTextColor="#b9a7ab"
            />

            <Text style={styles.analysisRangeText}>Gün</Text>
          </View>
        </View>

        {analysisData.empty ? (
          <View style={[styles.card, { backgroundColor: isDark ? '#1E1E1E' : '#FFF' }]}>
            <Text style={styles.emptyText}>
              Seçili {currentRange} günlük aralıkta kayıt bulunamadı.
            </Text>
          </View>
        ) : (
          <>
            <View style={styles.analysisStatsGrid}>
              <View style={styles.analysisStatCard}>
                <Text style={styles.analysisStatLabel}>ORTALAMA AĞRI</Text>
                <Text style={styles.analysisPainValue}>{analysisData.avgPain}</Text>
                <Text style={styles.analysisStatSub}>/ 10</Text>
              </View>

              <View style={styles.analysisStatCard}>
                <Text style={styles.analysisStatLabel}>ORTALAMA KAŞINTI</Text>
                <Text style={styles.analysisItchValue}>{analysisData.avgItch}</Text>
                <Text style={styles.analysisStatSub}>/ 10</Text>
              </View>
            </View>

            <View style={[styles.card, { backgroundColor: isDark ? '#1E1E1E' : '#FFF' }]}>
              <Text style={[styles.sectionTitle, { color: isDark ? '#FFF' : '#630e0e' }]}>
                Önceki Kayda Göre Değişim
              </Text>

              <View style={styles.changeBox}>
                <Text style={styles.changeText}>
                  {analysisData.painChange > 0
                    ? `Ağrı arttı (+${analysisData.painChange})`
                    : analysisData.painChange < 0
                      ? `Ağrı azaldı (${analysisData.painChange})`
                      : 'Ağrı aynı kaldı'}
                </Text>

                {analysisData.painChange > 0 ? (
                  <TrendingUp size={20} color="#ef4444" />
                ) : analysisData.painChange < 0 ? (
                  <TrendingDown size={20} color="#22c55e" />
                ) : (
                  <Minus size={20} color="#999" />
                )}
              </View>

              <View style={styles.changeBoxPink}>
                <Text style={styles.changeText}>
                  {analysisData.itchChange > 0
                    ? `Kaşıntı arttı (+${analysisData.itchChange})`
                    : analysisData.itchChange < 0
                      ? `Kaşıntı azaldı (${analysisData.itchChange})`
                      : 'Kaşıntı aynı kaldı'}
                </Text>

                {analysisData.itchChange > 0 ? (
                  <TrendingUp size={20} color="#ef4444" />
                ) : analysisData.itchChange < 0 ? (
                  <TrendingDown size={20} color="#22c55e" />
                ) : (
                  <Minus size={20} color="#999" />
                )}
              </View>
            </View>

            <View style={[styles.card, { backgroundColor: isDark ? '#1E1E1E' : '#FFF' }]}>
              <View style={styles.analysisTitleRow}>
                <BarChart2 size={18} color="#8B2635" />
                <Text style={[styles.sectionTitle, { color: isDark ? '#FFF' : '#630e0e' }]}>
                  Trend Grafiği
                </Text>
              </View>

              <Text style={styles.helperText}>
                Son {analysisData.chartData.length} kayıt gösteriliyor.
              </Text>

              <View style={styles.chartContainer}>
                {analysisData.chartData.map((item) => (
                  <View key={item.id} style={styles.chartItem}>
                    <View style={styles.chartBars}>
                      <View
                        style={[
                          styles.painBar,
                          { height: `${Math.max(item.painLevel * 10, 5)}%` },
                        ]}
                      />
                      <View
                        style={[
                          styles.itchBar,
                          { height: `${Math.max(item.itchLevel * 10, 5)}%` },
                        ]}
                      />
                    </View>

                    <Text style={styles.chartDate}>
                      {new Date(item.selectedDate).getDate()}/
                      {new Date(item.selectedDate).getMonth() + 1}
                    </Text>
                  </View>
                ))}
              </View>

              <View style={styles.legendRow}>
                <View style={styles.legendItem}>
                  <View style={styles.painLegend} />
                  <Text style={styles.legendText}>Ağrı</Text>
                </View>

                <View style={styles.legendItem}>
                  <View style={styles.itchLegend} />
                  <Text style={styles.legendText}>Kaşıntı</Text>
                </View>
              </View>
            </View>

            <View style={[styles.card, { backgroundColor: isDark ? '#1E1E1E' : '#FFF' }]}>
              <View style={styles.analysisTitleRow}>
                <AlertCircle size={18} color="#8B2635" />
                <Text style={[styles.sectionTitle, { color: isDark ? '#FFF' : '#630e0e' }]}>
                  En Yoğun Şikayet Bölgeleri
                </Text>
              </View>

              {analysisData.topParts.length === 0 ? (
                <Text style={styles.emptyText}>Bölge verisi bulunamadı.</Text>
              ) : (
                <View style={styles.tagsContainer}>
                  {analysisData.topParts.map((part, index) => (
                    <View key={`${part}-${index}`} style={styles.analysisTag}>
                      <Text style={styles.analysisTagText}>{part}</Text>
                    </View>
                  ))}
                </View>
              )}
            </View>
          </>
        )}
      </>
    );
  };

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: isDark ? '#121212' : '#FFF5F6',
        },
      ]}
    >
      <ScrollView
        contentContainerStyle={{
          paddingBottom: 130,
          backgroundColor: isDark ? '#121212' : '#FFF5F6',
        }}
      >
        <View style={styles.topTabContainer}>
          <TouchableOpacity
            style={[
              styles.topTabCard,
              { backgroundColor: isDark ? '#1E1E1E' : '#FFF' },
              activeTab === 'form' && styles.topTabCardActive,
            ]}
            onPress={() => setActiveTab('form')}
          >
            <PlusSquare size={20} color={activeTab === 'form' ? '#fff' : '#8B2635'} />
            <Text
              style={[
                styles.topTabCardText,
                activeTab === 'form' && styles.topTabCardTextActive,
              ]}
            >
              Ekle
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.topTabCard,
              { backgroundColor: isDark ? '#1E1E1E' : '#FFF' },
              activeTab === 'records' && styles.topTabCardActive,
            ]}
            onPress={() => setActiveTab('records')}
          >
            <ClipboardList
              size={20}
              color={activeTab === 'records' ? '#fff' : '#8B2635'}
            />
            <Text
              style={[
                styles.topTabCardText,
                activeTab === 'records' && styles.topTabCardTextActive,
              ]}
            >
              Kayıtlı
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.topTabCard,
              { backgroundColor: isDark ? '#1E1E1E' : '#FFF' },
              activeTab === 'analysis' && styles.topTabCardActive,
            ]}
            onPress={() => setActiveTab('analysis')}
          >
            <BarChart2
              size={20}
              color={activeTab === 'analysis' ? '#fff' : '#8B2635'}
            />
            <Text
              style={[
                styles.topTabCardText,
                activeTab === 'analysis' && styles.topTabCardTextActive,
              ]}
            >
              Analiz
            </Text>
          </TouchableOpacity>
        </View>

        {activeTab === 'form' && renderFormTab()}
        {activeTab === 'records' && renderRecordsTab()}
        {activeTab === 'analysis' && renderAnalysisTab()}
      </ScrollView>

      <View
        style={[
          styles.bottomNav,
          {
            backgroundColor: isDark ? '#1E1E1E' : '#FFF',
            borderTopColor: isDark ? '#333' : '#f1e5e8',
          },
        ]}
      >
        <TouchableOpacity onPress={() => router.replace('/home')} style={styles.navItem}>
          <Home size={22} color="#b9a7ab" />
          <Text style={styles.navText}>Ana Sayfa</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.navItem} disabled>
          <Activity size={22} color="#8B2635" />
          <Text style={[styles.navText, { color: '#8B2635' }]}>Semptom</Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={() => router.replace('/treatment')} style={styles.navItem}>
          <Pill size={22} color="#b9a7ab" />
          <Text style={styles.navText}>Tedavi</Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={() => router.replace('/fototerapi')} style={styles.navItem}>
          <BarChart3 size={22} color="#b9a7ab" />
          <Text style={styles.navText}>Fototerapi</Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={() => router.replace('/profile')} style={styles.navItem}>
          <User size={22} color="#b9a7ab" />
          <Text style={styles.navText}>Profil</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingTop: 70,
    backgroundColor: '#FFF5F6',
  },

  topTabContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginHorizontal: 12,
    marginTop: 10,
    marginBottom: 10,
  },

  topTabCard: {
    flex: 1,
    marginHorizontal: 4,
    paddingVertical: 12,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 2,
  },

  topTabCardActive: {
    backgroundColor: '#8B2635',
  },

  topTabCardText: {
    marginTop: 4,
    color: '#8B2635',
    fontWeight: '700',
    fontSize: 13,
  },

  topTabCardTextActive: {
    color: '#fff',
  },

  card: {
    backgroundColor: '#fff',
    marginHorizontal: 12,
    marginTop: 12,
    padding: 16,
    borderRadius: 18,
  },

  sectionTitle: {
    fontWeight: 'bold',
    fontSize: 16,
    color: '#630e0e',
    marginBottom: 12,
  },

  helperText: {
    color: '#7d6b70',
    fontSize: 13,
    marginBottom: 10,
  },

  uploadButtonsRow: {
    flexDirection: 'row',
    marginTop: 12,
  },

  uploadButton: {
    flex: 1,
    backgroundColor: '#bb6f6f',
    borderRadius: 12,
    paddingVertical: 12,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginHorizontal: 5,
  },

  uploadButtonText: {
    color: '#fff',
    fontWeight: '600',
    marginLeft: 8,
  },

  uploadBox: {
    height: 180,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#d7b8bf',
    borderRadius: 16,
    backgroundColor: '#fff8f9',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    marginTop: 12,
  },

  previewImage: {
    width: '100%',
    height: '100%',
  },

  toggleRow: {
    flexDirection: 'row',
    marginBottom: 16,
    backgroundColor: '#f8e8eb',
    borderRadius: 14,
    padding: 4,
  },

  toggleButton: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: 'center',
  },

  toggleButtonActive: {
    backgroundColor: '#8B2635',
  },

  toggleButtonText: {
    color: '#8B2635',
    fontWeight: '600',
  },

  toggleButtonTextActive: {
    color: '#fff',
  },

  bodyWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 420,
    paddingVertical: 10,
  },

  selectedBox: {
    marginTop: 8,
    backgroundColor: '#fff8f9',
    borderRadius: 14,
    padding: 12,
  },

  selectedTitle: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#8B2635',
    marginBottom: 10,
  },

  emptyText: {
    color: '#8a7a7f',
    fontSize: 14,
  },

  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },

  tag: {
    backgroundColor: '#8B2635',
    paddingVertical: 7,
    paddingHorizontal: 10,
    borderRadius: 20,
    marginRight: 8,
    marginBottom: 8,
  },

  tagText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },

  clearSelectionText: {
    color: '#B23A48',
    textAlign: 'center',
    fontWeight: '700',
    marginTop: 12,
  },

  moodTag: {
    borderWidth: 1,
    borderColor: '#d7b8bf',
    backgroundColor: '#fff8f9',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 20,
    marginRight: 8,
    marginBottom: 8,
  },

  moodTagActive: {
    backgroundColor: '#8B2635',
    borderColor: '#8B2635',
  },

  moodTagText: {
    color: '#8B2635',
    fontWeight: '600',
    fontSize: 13,
  },

  moodTagTextActive: {
    color: '#fff',
  },

  dateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff8f9',
    borderWidth: 1,
    borderColor: '#ebd4d9',
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 14,
  },

  dateButtonText: {
    marginLeft: 10,
    color: '#8B2635',
    fontSize: 15,
    fontWeight: '600',
  },

  noteInput: {
    minHeight: 100,
    backgroundColor: '#fff8f9',
    borderWidth: 1,
    borderColor: '#ebd4d9',
    borderRadius: 14,
    padding: 12,
    color: '#8B2635',
    textAlignVertical: 'top',
  },

  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
  },

  summaryBlock: {
    marginBottom: 10,
  },

  summaryLabel: {
    color: '#8B2635',
    fontWeight: '700',
  },

  summaryValue: {
    color: '#7d6b70',
    fontWeight: '600',
  },

  summaryMultiValue: {
    color: '#7d6b70',
    marginTop: 4,
    lineHeight: 20,
  },

  saveButton: {
    backgroundColor: '#8B2635',
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    marginTop: 12,
  },

  saveButtonText: {
    color: '#fff',
    fontWeight: '700',
    marginLeft: 8,
  },

  filterRow: {
    flexDirection: 'row',
    marginBottom: 12,
  },

  filterDateButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff8f9',
    borderWidth: 1,
    borderColor: '#ebd4d9',
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 12,
    marginHorizontal: 5,
  },

  filterDateText: {
    marginLeft: 8,
    color: '#8B2635',
    fontSize: 14,
    fontWeight: '600',
  },

  filterActionRow: {
    flexDirection: 'row',
  },

  filterButton: {
    flex: 1,
    backgroundColor: '#8B2635',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    marginRight: 5,
  },

  filterButtonText: {
    color: '#fff',
    fontWeight: '700',
  },

  clearFilterButton: {
    flex: 1,
    backgroundColor: '#f8e8eb',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#ebd4d9',
    marginLeft: 5,
  },

  clearFilterButtonText: {
    color: '#8B2635',
    fontWeight: '700',
  },

  savedHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  clearAllText: {
    color: '#B23A48',
    fontWeight: '700',
    fontSize: 13,
  },

  recordCard: {
    backgroundColor: '#fff8f9',
    borderRadius: 16,
    padding: 14,
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#f0d8dd',
  },

  recordTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  recordDate: {
    color: '#8B2635',
    fontWeight: '700',
    fontSize: 14,
  },

  recordInfoBlock: {
    marginTop: 10,
  },

  recordLabel: {
    color: '#8B2635',
    fontWeight: '700',
    fontSize: 13,
  },

  recordValue: {
    color: '#7d6b70',
    marginTop: 3,
    lineHeight: 19,
  },

  recordRow: {
    flexDirection: 'row',
    marginTop: 10,
  },

  recordMini: {
    backgroundColor: '#fff',
    color: '#8B2635',
    fontWeight: '700',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 12,
    marginRight: 8,
  },

  recordImage: {
    width: '100%',
    height: 160,
    borderRadius: 14,
    marginTop: 12,
  },

  analysisRangeRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  analysisRangeText: {
    color: '#8B2635',
    fontWeight: '700',
    fontSize: 15,
  },

  analysisRangeInput: {
    width: 70,
    backgroundColor: '#fff8f9',
    borderWidth: 1,
    borderColor: '#ebd4d9',
    borderRadius: 12,
    paddingVertical: 8,
    marginHorizontal: 10,
    textAlign: 'center',
    color: '#8B2635',
    fontWeight: '700',
  },

  analysisStatsGrid: {
    flexDirection: 'row',
    marginHorizontal: 12,
    marginTop: 12,
  },

  analysisStatCard: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 18,
    padding: 16,
    marginHorizontal: 4,
    alignItems: 'center',
  },

  analysisStatLabel: {
    color: '#8B2635',
    fontSize: 11,
    fontWeight: '800',
    textAlign: 'center',
  },

  analysisPainValue: {
    color: '#8B2635',
    fontSize: 32,
    fontWeight: '900',
    marginTop: 8,
  },

  analysisItchValue: {
    color: '#D94F70',
    fontSize: 32,
    fontWeight: '900',
    marginTop: 8,
  },

  analysisStatSub: {
    color: '#9b7f86',
    fontWeight: '700',
  },

  changeBox: {
    backgroundColor: '#fff8f9',
    borderRadius: 14,
    padding: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  changeBoxPink: {
    backgroundColor: '#fff0f4',
    borderRadius: 14,
    padding: 12,
    marginTop: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  changeText: {
    color: '#7d6b70',
    fontWeight: '600',
    flex: 1,
  },

  analysisTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },

  chartContainer: {
    height: 160,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-around',
    backgroundColor: '#fff8f9',
    borderRadius: 16,
    padding: 12,
    marginTop: 10,
  },

  chartItem: {
    alignItems: 'center',
    flex: 1,
  },

  chartBars: {
    height: 110,
    flexDirection: 'row',
    alignItems: 'flex-end',
  },

  painBar: {
    width: 8,
    backgroundColor: '#8B2635',
    borderRadius: 6,
    marginRight: 3,
  },

  itchBar: {
    width: 8,
    backgroundColor: '#D94F70',
    borderRadius: 6,
    marginLeft: 3,
  },

  chartDate: {
    color: '#8B2635',
    fontSize: 10,
    marginTop: 6,
  },

  legendRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 12,
  },

  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 9,
  },

  painLegend: {
    width: 10,
    height: 10,
    backgroundColor: '#8B2635',
    borderRadius: 5,
    marginRight: 5,
  },

  itchLegend: {
    width: 10,
    height: 10,
    backgroundColor: '#D94F70',
    borderRadius: 5,
    marginRight: 5,
  },

  legendText: {
    color: '#7d6b70',
    fontSize: 12,
    fontWeight: '600',
  },

  analysisTag: {
    backgroundColor: '#f8e8eb',
    borderWidth: 1,
    borderColor: '#ebd4d9',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 20,
    marginRight: 8,
    marginBottom: 8,
  },

  analysisTagText: {
    color: '#8B2635',
    fontWeight: '700',
    fontSize: 13,
  },

  bottomNav: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 25,
    height: 78,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#f1e5e8',
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingBottom: 8,
  },

  navItem: {
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
  },

  navText: {
    marginTop: 4,
    fontSize: 10,
    color: '#b9a7ab',
    fontWeight: '600',
    textAlign: 'center',
  },
});