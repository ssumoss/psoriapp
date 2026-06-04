import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { useEffect, useState } from 'react';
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

import { useThemeCustom } from '../../context/ThemeContext';

import { Feather } from '@expo/vector-icons';
import { Picker } from '@react-native-picker/picker';
import { useRouter } from 'expo-router';

import {
  Activity,
  Award,
  BarChart3,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Circle,
  Crown,
  Flame,
  Home,
  Lock,
  Moon,
  Pill,
  Settings,
  TrendingUp,
  Trophy,
  User,
  Zap
} from 'lucide-react-native';

const API_BASE_URL = 'http://10.248.85.91:5000/api';

export default function ProfileScreen() {
  const router = useRouter();

  const [view, setView] = useState('main');
  const { isDark, toggleTheme } = useThemeCustom();
  const darkMode = isDark;

  const [currentUser, setCurrentUser] = useState(null);
  const [currentUserId, setCurrentUserId] = useState(null);

  const [showPermissions, setShowPermissions] = useState(false);
  const [showMissions, setShowMissions] = useState(true);
  const [isPremium, setIsPremium] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState('monthly');

  const [notifications, setNotifications] = useState(true);
  const [cameraPermission, setCameraPermission] = useState(false);
  const [locationPermission, setLocationPermission] = useState(false);

  const [skinType, setSkinType] = useState('3');
  const [height, setHeight] = useState('');
  const [weight, setWeight] = useState('');

  const [oldPasswordInput, setOldPasswordInput] = useState('');
  const [newPasswordInput, setNewPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [passwordMessage, setPasswordMessage] = useState({ text: '', type: '' });

  const [stats, setStats] = useState({
    loginStreak: 1,
    totalSymptomCount: 0,
    totalPhotoCount: 0,
    lastLoginDate: '',
    dailyLoginDone: true,
  });

  const [xp, setXp] = useState(0);
  const [completedMissionIds, setCompletedMissionIds] = useState([]);
  const [activeMissions, setActiveMissions] = useState([]);

  const missionPool = [
    { id: 'streak_3', title: '3 Günlük Seri', xp: 50, type: 'streak', target: 3, dependsOn: null },
    { id: 'streak_7', title: '7 Günlük Seri', xp: 150, type: 'streak', target: 7, dependsOn: 'streak_3' },
    { id: 'streak_30', title: '30 Günlük Efsane', xp: 1000, type: 'streak', target: 30, dependsOn: 'streak_7' },
    { id: 'photo_1', title: 'İlk Fotoğraf', xp: 40, type: 'photo', target: 1, dependsOn: null },
    { id: 'photo_10', title: '10 Fotoğraf Arşivi', xp: 300, type: 'photo', target: 10, dependsOn: 'photo_1' },
    { id: 'symptom_5', title: '5 Semptom Girişi', xp: 100, type: 'symptom', target: 5, dependsOn: null },
    { id: 'symptom_20', title: 'Düzenli Takipçi', xp: 400, type: 'symptom', target: 20, dependsOn: 'symptom_5' },
  ];

  useEffect(() => {
    loadProfileData();
    loadDevicePermissions();
  }, []);

  useEffect(() => {
    const processed = missionPool.map((mission) => {
      let isCompleted = false;

      if (mission.type === 'streak' && stats.loginStreak >= mission.target) {
        isCompleted = true;
      }

      if (mission.type === 'photo' && stats.totalPhotoCount >= mission.target) {
        isCompleted = true;
      }

      if (mission.type === 'symptom' && stats.totalSymptomCount >= mission.target) {
        isCompleted = true;
      }

      return { ...mission, isCompleted };
    });

    const newCompletedIds = [...completedMissionIds];
    let xpGain = 0;

    processed.forEach((mission) => {
      if (mission.isCompleted && !newCompletedIds.includes(mission.id)) {
        newCompletedIds.push(mission.id);
        xpGain += isPremium ? Math.floor(mission.xp * 1.5) : mission.xp;
      }
    });

    if (xpGain > 0) {
      const nextXp = xp + xpGain;

      setXp(nextXp);
      setCompletedMissionIds(newCompletedIds);
      syncXpToBackend(nextXp, newCompletedIds);
    }

    const visibleMissions = processed.filter((mission) => {
      const successorCompleted = processed.some(
        (next) => next.dependsOn === mission.id && next.isCompleted
      );

      if (successorCompleted) return false;
      if (!mission.dependsOn) return true;

      const parent = processed.find((item) => item.id === mission.dependsOn);
      return parent && parent.isCompleted;
    });

    setActiveMissions(visibleMissions);
  }, [stats, isPremium]);

  const loadDevicePermissions = async () => {
    try {
      const cameraStatus = await ImagePicker.getCameraPermissionsAsync();
      const locationStatus = await Location.getForegroundPermissionsAsync();

      setCameraPermission(cameraStatus.status === 'granted');
      setLocationPermission(locationStatus.status === 'granted');
    } catch (error) {
      console.log('DEVICE PERMISSION LOAD ERROR:', error);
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
      console.log('PROFILE USER READ ERROR:', error);
      return null;
    }
  };

  const getUserIdFromUser = (user) => {
    return (
      user?.kullanici_id_int ||
      user?.kullanici_id ||
      user?.hesap_id ||
      user?.id ||
      null
    );
  };

  const getUserName = () => {
    const ad = currentUser?.ad || currentUser?.isim || currentUser?.name || '';
    const soyad = currentUser?.soyad || currentUser?.surname || '';
    const fullName = `${ad} ${soyad}`.trim();

    return fullName || 'Kullanıcı';
  };

  const getUserEmail = () => {
    return currentUser?.email || currentUser?.mail || 'mail bulunamadı';
  };

  const getAvatarLetter = () => {
    return getUserName().charAt(0).toUpperCase();
  };

  const safeJson = async (response) => {
    const text = await response.text();

    try {
      return JSON.parse(text);
    } catch (error) {
      console.log('PROFILE JSON PARSE ERROR:', text);
      return {
        success: false,
        message: 'Backend JSON yerine farklı cevap döndürdü.',
        raw: text,
      };
    }
  };

  const loadProfileData = async () => {
    try {
      const user = await getSavedUser();

      if (!user) {
        Alert.alert('Hata', 'Oturum bulunamadı. Lütfen tekrar giriş yap.');
        router.replace('/login');
        return;
      }

      const userId = getUserIdFromUser(user);

      if (!userId) {
        Alert.alert('Hata', 'Kullanıcı ID bulunamadı. Lütfen tekrar giriş yap.');
        router.replace('/login');
        return;
      }

      setCurrentUser(user);
      setCurrentUserId(userId);

      const profileResponse = await fetch(`${API_BASE_URL}/profile/${userId}`);
      const profileResult = await safeJson(profileResponse);

      if (profileResponse.ok && profileResult.success && profileResult.profile) {
        const profile = profileResult.profile;

        setSkinType(profile.tip_id ? String(profile.tip_id) : '');
        setHeight(profile.boy_cm ? String(profile.boy_cm) : '');
        setWeight(profile.kilo_kg ? String(profile.kilo_kg) : '');

        if (profile.toplam_puan !== undefined && profile.toplam_puan !== null) {
          setXp(Number(profile.toplam_puan || 0));
        }

        if (Array.isArray(profile.tamamlanan_gorevler)) {
          setCompletedMissionIds(profile.tamamlanan_gorevler);
        }
      }

      const statsResponse = await fetch(`${API_BASE_URL}/profile/${userId}/stats`);
      const statsResult = await safeJson(statsResponse);

      if (statsResponse.ok && statsResult.success && statsResult.stats) {
        setStats({
          loginStreak: Number(statsResult.stats.loginStreak || 1),
          totalSymptomCount: Number(statsResult.stats.totalSymptomCount || 0),
          totalPhotoCount: Number(statsResult.stats.totalPhotoCount || 0),
          lastLoginDate: statsResult.stats.lastLoginDate || '',
          dailyLoginDone: statsResult.stats.dailyLoginDone ?? true,
        });
      }
    } catch (error) {
      console.log('PROFILE LOAD ERROR:', error);
    }
  };

  const syncXpToBackend = async (nextXp, nextCompletedMissionIds) => {
    try {
      const userId = currentUserId || getUserIdFromUser(currentUser);

      if (!userId) return;

      await fetch(`${API_BASE_URL}/profile/${userId}/xp`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          toplam_puan: nextXp,
          tamamlanan_gorevler: nextCompletedMissionIds,
        }),
      });
    } catch (error) {
      console.log('XP SYNC ERROR:', error);
    }
  };

  const getLevelInfo = (xpValue) => {
    if (xpValue < 100) {
      return { level: 1, title: 'Yeni Başlayan', currentMin: 0, nextLevelXp: 100 };
    }

    if (xpValue < 250) {
      return { level: 2, title: 'Takibe Başladı', currentMin: 100, nextLevelXp: 250 };
    }

    if (xpValue < 500) {
      return { level: 3, title: 'Düzenli Takipçi', currentMin: 250, nextLevelXp: 500 };
    }

    if (xpValue < 900) {
      return { level: 4, title: 'Bilinçli Kullanıcı', currentMin: 500, nextLevelXp: 900 };
    }

    if (xpValue < 1500) {
      return { level: 5, title: 'Sağlık Takipçisi', currentMin: 900, nextLevelXp: 1500 };
    }

    return { level: 6, title: 'Psoriapp Uzmanı', currentMin: 1500, nextLevelXp: 2500 };
  };

  const levelInfo = getLevelInfo(xp);
  const level = levelInfo.level;
  const levelTitle = levelInfo.title;

  const progressPercentage = Math.min(
    100,
    ((xp - levelInfo.currentMin) / (levelInfo.nextLevelXp - levelInfo.currentMin)) * 100
  );

  const handleSaveProfile = async () => {
    try {
      const userId = currentUserId || getUserIdFromUser(currentUser);

      if (!userId) {
        Alert.alert('Hata', 'Kullanıcı ID bulunamadı.');
        return;
      }

      const response = await fetch(`${API_BASE_URL}/profile/${userId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          tip_id: skinType ? Number(skinType) : null,
          boy_cm: height ? Number(height) : null,
          kilo_kg: weight ? Number(weight) : null,
        }),
      });

      const result = await safeJson(response);

      if (!response.ok || !result.success) {
        Alert.alert('Hata', result.message || 'Profil güncellenemedi.');
        return;
      }

      Alert.alert('Başarılı', 'Profil bilgileri güncellendi.');
      setView('main');
      await loadProfileData();
    } catch (error) {
      console.log('PROFILE SAVE ERROR:', error);
      Alert.alert('Hata', 'Backend bağlantısı kurulamadı.');
    }
  };

  const handlePasswordChange = async () => {
    try {
      const userId = currentUserId || getUserIdFromUser(currentUser);

      if (!userId) {
        setPasswordMessage({
          text: 'Kullanıcı ID bulunamadı!',
          type: 'error',
        });
        return;
      }

      if (!oldPasswordInput || !newPasswordInput || !confirmPasswordInput) {
        setPasswordMessage({
          text: 'Lütfen tüm şifre alanlarını doldur.',
          type: 'error',
        });
        return;
      }

      if (newPasswordInput.length < 6) {
        setPasswordMessage({
          text: 'Yeni şifre en az 6 karakter olmalı!',
          type: 'error',
        });
        return;
      }

      if (newPasswordInput !== confirmPasswordInput) {
        setPasswordMessage({
          text: 'Yeni şifreler eşleşmiyor!',
          type: 'error',
        });
        return;
      }

      const response = await fetch(`${API_BASE_URL}/auth/change-password`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          kullanici_id: userId,
          eski_sifre: oldPasswordInput,
          yeni_sifre: newPasswordInput,
        }),
      });

      const result = await safeJson(response);

      if (!response.ok || !result.success) {
        setPasswordMessage({
          text: result.message || 'Şifre değiştirilemedi.',
          type: 'error',
        });
        return;
      }

      setOldPasswordInput('');
      setNewPasswordInput('');
      setConfirmPasswordInput('');

      setPasswordMessage({
        text: result.message || 'Şifre başarıyla değiştirildi!',
        type: 'success',
      });

      setTimeout(() => {
        setPasswordMessage({ text: '', type: '' });
        setView('main');
      }, 1200);
    } catch (error) {
      console.log('PASSWORD CHANGE FRONTEND ERROR:', error);

      setPasswordMessage({
        text: 'Backend bağlantısı kurulamadı.',
        type: 'error',
      });
    }
  };

  const handleNotificationPermission = () => {
    Alert.alert(
      notifications ? 'Bildirim Kapatıldı' : 'Bildirim Açıldı',
      notifications
        ? 'Bildirim tercihlerin kapatıldı.'
        : 'Artık semptom takibi, fototerapi ve tedavi hatırlatmaları için bildirim alabilirsin.'
    );

    setNotifications((prev) => !prev);
  };

  const handleCameraPermission = async () => {
    try {
      const currentPermission = await ImagePicker.getCameraPermissionsAsync();

      if (currentPermission.status === 'granted') {
        setCameraPermission(true);

        Alert.alert(
          'Kamera İzni Aktif',
          'Kamera izni zaten açık. İzni kapatmak istersen telefonun uygulama ayarlarından kapatabilirsin.'
        );

        return;
      }

      const permission = await ImagePicker.requestCameraPermissionsAsync();

      if (!permission.granted) {
        setCameraPermission(false);

        Alert.alert(
          'Kamera İzni Verilmedi',
          'Fotoğraf çekebilmek için kamera izni gerekli.'
        );

        return;
      }

      setCameraPermission(true);
      Alert.alert('Başarılı', 'Kamera izni başarıyla verildi.');
    } catch (error) {
      console.log('CAMERA PERMISSION ERROR:', error);
      setCameraPermission(false);
      Alert.alert('Hata', 'Kamera izni alınırken hata oluştu.');
    }
  };

  const handleLocationPermission = async () => {
    try {
      const currentPermission = await Location.getForegroundPermissionsAsync();

      if (currentPermission.status === 'granted') {
        setLocationPermission(true);

        Alert.alert(
          'Konum İzni Aktif',
          'Konum izni zaten açık. İzni kapatmak istersen telefonun uygulama ayarlarından kapatabilirsin.'
        );

        return;
      }

      const permission = await Location.requestForegroundPermissionsAsync();

      if (permission.status !== 'granted') {
        setLocationPermission(false);

        Alert.alert(
          'Konum İzni Verilmedi',
          'Hava durumu ve konum bazlı özellikler için konum izni gerekli.'
        );

        return;
      }

      setLocationPermission(true);

      const location = await Location.getCurrentPositionAsync({});
      console.log('KONUM:', location);

      Alert.alert('Başarılı', 'Konum izni başarıyla verildi.');
    } catch (error) {
      console.log('LOCATION PERMISSION ERROR:', error);
      setLocationPermission(false);
      Alert.alert('Hata', 'Konum izni alınırken hata oluştu.');
    }
  };

  const handlePurchase = () => {
    setIsPremium(true);

    Alert.alert(
      'Başarılı',
      selectedPlan === 'monthly'
        ? 'Aylık premium üyelik aktif edildi. Tutar: 19.90 TL'
        : 'Yıllık premium üyelik aktif edildi. Tutar: 189.90 TL'
    );

    setView('main');
  };

  const handleLogout = async () => {
    await AsyncStorage.multiRemove(['user', 'kullanici', 'currentUser']);
    router.replace('/login');
  };

  const Option = ({ icon, label, onPress, rightComponent }) => (
    <TouchableOpacity
      style={[
        styles.option,
        {
          backgroundColor: darkMode ? '#1E1E1E' : '#FFF',
          borderColor: darkMode ? '#333' : '#EEE',
        },
      ]}
      onPress={onPress}
      activeOpacity={0.75}
    >
      <View style={styles.optionLeft}>
        <View style={[styles.iconBox, { backgroundColor: darkMode ? '#444' : '#FAD2D8' }]}>
          {icon}
        </View>

        <Text style={[styles.optionLabel, { color: darkMode ? '#FFF' : '#8B2635' }]}>
          {label}
        </Text>
      </View>

      {rightComponent || <ChevronRight size={18} color={darkMode ? '#AAA' : '#CCC'} />}
    </TouchableOpacity>
  );

  const renderMainView = () => (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
      <View style={styles.profileHeader}>
        <View style={styles.avatarWrapper}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{getAvatarLetter()}</Text>
          </View>

          {isPremium && (
            <View style={styles.premiumBadge}>
              <Crown size={14} color="#fff" />
            </View>
          )}

          <View style={[styles.streakBadge, { backgroundColor: stats.loginStreak > 1 ? '#F97316' : '#999' }]}>
            <Flame size={13} color="#fff" />
            <Text style={styles.streakText}>{stats.loginStreak}</Text>
          </View>
        </View>

        <Text style={[styles.profileName, { color: darkMode ? '#FFF' : '#8B2635' }]}>
          {getUserName()}
        </Text>

        <Text style={[styles.profileEmail, { color: darkMode ? '#AAA' : '#A05555' }]}>
          {getUserEmail()}
        </Text>
      </View>

      <TouchableOpacity
        activeOpacity={0.85}
        onPress={() => setView('levelDetail')}
        style={[
          styles.levelCard,
          {
            backgroundColor: darkMode ? '#1E1E1E' : '#FFF',
            borderColor: darkMode ? '#333' : '#FCE8EC',
          },
        ]}
      >
        <View style={styles.levelTop}>
          <View style={styles.levelLeft}>
            <View style={styles.trophyBox}>
              <Trophy size={18} color="#FFF" />
            </View>

            <View>
              <Text style={[styles.levelSmallText, { color: darkMode ? '#AAA' : '#A05555' }]}>
                GELİŞİM
              </Text>
              <Text style={[styles.levelText, { color: darkMode ? '#FFF' : '#8B2635' }]}>
                SEVİYE {level}
              </Text>
              <Text style={[styles.levelTitleText, { color: darkMode ? '#AAA' : '#A05555' }]}>
                {levelTitle}
              </Text>
            </View>
          </View>

          <View style={styles.xpBox}>
            <Text style={styles.xpLabel}>XP</Text>
            <Text style={[styles.xpText, { color: darkMode ? '#FFF' : '#8B2635' }]}>
              {xp}
            </Text>
          </View>
        </View>

        <View style={styles.progressBg}>
          <View style={[styles.progressFill, { width: `${progressPercentage}%` }]} />
        </View>

        <Text style={[styles.nextLevelText, { color: darkMode ? '#AAA' : '#A05555' }]}>
          Sonraki seviyeye {Math.max(levelInfo.nextLevelXp - xp, 0)} XP kaldı
        </Text>
      </TouchableOpacity>

      <View style={[styles.premiumCard, { backgroundColor: isPremium ? '#1F2937' : '#F59E0B' }]}>
        <View style={styles.premiumCardTop}>
          <View>
            <Text style={styles.premiumTitle}>PREMIUM ÜYELİK</Text>
            <Text style={styles.premiumDesc}>
              {isPremium ? 'Tüm ayrıcalıklar aktif.' : 'Görevlerden %50 fazla XP kazan.'}
            </Text>
          </View>
          <Crown size={24} color="#FFF" />
        </View>

        <TouchableOpacity style={styles.premiumButton} onPress={() => setView('subscription')}>
          <Text style={styles.premiumButtonText}>{isPremium ? 'Yönet' : 'Hemen Yükselt'}</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.missionHeader}>
        <View style={styles.missionTitleLeft}>
          <Zap size={17} color="#F59E0B" />
          <Text style={[styles.missionTitle, { color: darkMode ? '#FFF' : '#8B2635' }]}>
            Görevler
          </Text>
        </View>

        <TouchableOpacity style={styles.missionToggle} onPress={() => setShowMissions((prev) => !prev)}>
          <Text style={styles.missionToggleText}>{showMissions ? 'Gizle' : 'Göster'}</Text>
          {showMissions ? <ChevronDown size={16} color="#A05555" /> : <ChevronRight size={16} color="#A05555" />}
        </TouchableOpacity>
      </View>

      {showMissions &&
        activeMissions.map((mission) => (
          <View
            key={mission.id}
            style={[
              styles.missionCard,
              {
                backgroundColor: mission.isCompleted ? '#E8F5E9' : darkMode ? '#1E1E1E' : '#FFF',
                borderColor: mission.isCompleted ? '#BDE5C1' : darkMode ? '#333' : '#FFF',
              },
            ]}
          >
            <View style={styles.missionLeft}>
              <View style={[styles.missionIconBox, { backgroundColor: mission.isCompleted ? '#C8E6C9' : '#F1F1F1' }]}>
                {mission.isCompleted ? <CheckCircle2 size={18} color="#2E7D32" /> : <Circle size={18} color="#BBB" />}
              </View>

              <View>
                <Text
                  style={[
                    styles.missionName,
                    {
                      color: mission.isCompleted ? '#2E7D32' : darkMode ? '#FFF' : '#8B2635',
                    },
                  ]}
                >
                  {mission.title}
                </Text>

                <Text style={styles.missionSubText}>
                  +{isPremium ? Math.floor(mission.xp * 1.5) : mission.xp} XP
                  {'  |  '}
                  {mission.type === 'streak'
                    ? `${stats.loginStreak}/${mission.target} Gün`
                    : mission.type === 'photo'
                      ? `${stats.totalPhotoCount}/${mission.target} Fotoğraf`
                      : `${stats.totalSymptomCount}/${mission.target} Semptom`}
                </Text>
              </View>
            </View>
          </View>
        ))}

      <Option label="Kullanıcı Bilgilerim" icon={<User size={18} color={darkMode ? '#FFF' : '#8B2635'} />} onPress={() => setView('user')} />
      <Option label="Şifre Değiştir" icon={<Lock size={18} color={darkMode ? '#FFF' : '#8B2635'} />} onPress={() => setView('password')} />

      <Option
        label="Koyu Mod"
        icon={<Moon size={18} color={darkMode ? '#FFF' : '#8B2635'} />}
        rightComponent={
          <Switch
            value={darkMode}
            onValueChange={toggleTheme}
            thumbColor={darkMode ? '#8B2635' : '#f4f3f4'}
            trackColor={{ false: '#CCC', true: '#FAD2D8' }}
          />
        }
      />

      <Option
        label="İzinler"
        icon={<Settings size={18} color={darkMode ? '#FFF' : '#8B2635'} />}
        onPress={() => setShowPermissions((prev) => !prev)}
        rightComponent={
          showPermissions
            ? <ChevronDown size={18} color={darkMode ? '#AAA' : '#CCC'} />
            : <ChevronRight size={18} color={darkMode ? '#AAA' : '#CCC'} />
        }
      />

      {showPermissions && (
        <View
          style={[
            styles.permissionBox,
            {
              backgroundColor: darkMode ? '#1E1E1E' : '#FFF',
              borderColor: darkMode ? '#333' : '#EEE',
            },
          ]}
        >
          <View style={styles.permissionRow}>
            <Text style={[styles.permissionLabel, { color: darkMode ? '#FFF' : '#8B2635' }]}>Bildirimler</Text>
            <Switch
              value={notifications}
              onValueChange={handleNotificationPermission}
              thumbColor={notifications ? '#8B2635' : '#f4f3f4'}
              trackColor={{ false: '#CCC', true: '#FAD2D8' }}
            />
          </View>

          <View style={styles.permissionRow}>
            <Text style={[styles.permissionLabel, { color: darkMode ? '#FFF' : '#8B2635' }]}>Kamera</Text>
            <Switch
              value={cameraPermission}
              onValueChange={handleCameraPermission}
              thumbColor={cameraPermission ? '#8B2635' : '#f4f3f4'}
              trackColor={{ false: '#CCC', true: '#FAD2D8' }}
            />
          </View>

          <View style={styles.permissionRow}>
            <Text style={[styles.permissionLabel, { color: darkMode ? '#FFF' : '#8B2635' }]}>Konum</Text>
            <Switch
              value={locationPermission}
              onValueChange={handleLocationPermission}
              thumbColor={locationPermission ? '#8B2635' : '#f4f3f4'}
              trackColor={{ false: '#CCC', true: '#FAD2D8' }}
            />
          </View>
        </View>
      )}

      <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
        <Feather name="log-out" size={20} color="#8B2635" />
        <Text style={styles.logoutText}>Çıkış Yap</Text>
      </TouchableOpacity>
    </ScrollView>
  );

  const renderUserView = () => (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scrollContent}>
      <TouchableOpacity style={styles.backButton} onPress={() => setView('main')}>
        <Feather name="chevron-left" size={20} color="#8B2635" />
        <Text style={styles.backButtonText}>Geri Dön</Text>
      </TouchableOpacity>

      <Text style={[styles.title, { color: darkMode ? '#FFF' : '#8B2635' }]}>
        Kullanıcı Bilgilerim
      </Text>

      <Text style={[styles.label, { color: darkMode ? '#FFF' : '#8B2635' }]}>Cilt Tipi</Text>

      <View
        style={[
          styles.pickerContainer,
          {
            backgroundColor: darkMode ? '#333' : '#FFF',
            borderColor: darkMode ? '#333' : '#EEE',
          },
        ]}
      >
        <Picker
          selectedValue={skinType}
          onValueChange={setSkinType}
          style={{ color: darkMode ? '#FFF' : '#8B2635' }}
        >
          <Picker.Item label="Seçiniz" value="" />
          <Picker.Item label="Kuru" value="1" />
          <Picker.Item label="Yağlı" value="2" />
          <Picker.Item label="Karma" value="3" />
        </Picker>
      </View>

      <Text style={[styles.label, { color: darkMode ? '#FFF' : '#8B2635' }]}>Boy (cm)</Text>
      <TextInput
        style={[
          styles.input,
          {
            backgroundColor: darkMode ? '#333' : '#FFF',
            color: darkMode ? '#FFF' : '#333',
            borderColor: darkMode ? '#333' : '#EEE',
          },
        ]}
        value={height}
        onChangeText={setHeight}
        keyboardType="numeric"
        placeholder="Örn: 170"
        placeholderTextColor={darkMode ? '#AAA' : '#999'}
      />

      <Text style={[styles.label, { color: darkMode ? '#FFF' : '#8B2635' }]}>Kilo (kg)</Text>
      <TextInput
        style={[
          styles.input,
          {
            backgroundColor: darkMode ? '#333' : '#FFF',
            color: darkMode ? '#FFF' : '#333',
            borderColor: darkMode ? '#333' : '#EEE',
          },
        ]}
        value={weight}
        onChangeText={setWeight}
        keyboardType="numeric"
        placeholder="Örn: 65"
        placeholderTextColor={darkMode ? '#AAA' : '#999'}
      />

      <TouchableOpacity style={styles.button} onPress={handleSaveProfile}>
        <Text style={styles.buttonText}>Kaydet</Text>
      </TouchableOpacity>
    </ScrollView>
  );

  const renderPasswordView = () => (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scrollContent}>
      <TouchableOpacity style={styles.backButton} onPress={() => setView('main')}>
        <Feather name="chevron-left" size={20} color="#8B2635" />
        <Text style={styles.backButtonText}>Geri Dön</Text>
      </TouchableOpacity>

      <Text style={[styles.title, { color: darkMode ? '#FFF' : '#8B2635' }]}>Şifre Değiştir</Text>

      <View
        style={[
          styles.passwordCard,
          {
            backgroundColor: darkMode ? '#1E1E1E' : '#FFF',
            borderColor: darkMode ? '#333' : '#EEE',
          },
        ]}
      >
        <TextInput
          placeholder="Mevcut Şifre"
          secureTextEntry
          style={[
            styles.input,
            {
              backgroundColor: darkMode ? '#333' : '#FFF5F6',
              color: darkMode ? '#FFF' : '#333',
              borderColor: darkMode ? '#333' : '#EEE',
            },
          ]}
          value={oldPasswordInput}
          onChangeText={setOldPasswordInput}
          placeholderTextColor={darkMode ? '#AAA' : '#999'}
        />

        <TextInput
          placeholder="Yeni Şifre"
          secureTextEntry
          style={[
            styles.input,
            {
              backgroundColor: darkMode ? '#333' : '#FFF5F6',
              color: darkMode ? '#FFF' : '#333',
              borderColor: darkMode ? '#333' : '#EEE',
            },
          ]}
          value={newPasswordInput}
          onChangeText={setNewPasswordInput}
          placeholderTextColor={darkMode ? '#AAA' : '#999'}
        />

        <TextInput
          placeholder="Yeni Şifre Tekrar"
          secureTextEntry
          style={[
            styles.input,
            {
              backgroundColor: darkMode ? '#333' : '#FFF5F6',
              color: darkMode ? '#FFF' : '#333',
              borderColor: darkMode ? '#333' : '#EEE',
            },
          ]}
          value={confirmPasswordInput}
          onChangeText={setConfirmPasswordInput}
          placeholderTextColor={darkMode ? '#AAA' : '#999'}
        />

        {passwordMessage.text ? (
          <View
            style={[
              styles.messageBox,
              {
                backgroundColor: passwordMessage.type === 'success' ? '#E8F5E9' : '#FFEBEE',
              },
            ]}
          >
            <Text
              style={{
                color: passwordMessage.type === 'success' ? '#2E7D32' : '#C62828',
                fontWeight: 'bold',
                textAlign: 'center',
              }}
            >
              {passwordMessage.text}
            </Text>
          </View>
        ) : null}

        <TouchableOpacity style={styles.button} onPress={handlePasswordChange}>
          <Text style={styles.buttonText}>Şifreyi Güncelle</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );

  const renderLevelDetailView = () => {
    const todayXp = 15;

    const levels = [
      { id: 1, title: 'Yeni Başlayan', xp: '0 - 99', status: level > 1 ? 'completed' : level === 1 ? 'current' : 'locked' },
      { id: 2, title: 'Takibe Başladı', xp: '100 - 249', status: level > 2 ? 'completed' : level === 2 ? 'current' : 'locked' },
      { id: 3, title: 'Düzenli Takipçi', xp: '250 - 499', status: level > 3 ? 'completed' : level === 3 ? 'current' : 'locked' },
      { id: 4, title: 'Bilinçli Kullanıcı', xp: '500 - 899', status: level > 4 ? 'completed' : level === 4 ? 'current' : 'locked' },
      { id: 5, title: 'Sağlık Takipçisi', xp: '900 - 1499', status: level > 5 ? 'completed' : level === 5 ? 'current' : 'locked' },
      { id: 6, title: 'Psoriapp Uzmanı', xp: '1500+', status: level === 6 ? 'current' : 'locked' },
    ];

    return (
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <View style={styles.levelDetailHeader}>
          <TouchableOpacity style={styles.backButton} onPress={() => setView('main')}>
            <Feather name="chevron-left" size={20} color="#8B2635" />
            <Text style={styles.backButtonText}>Geri Dön</Text>
          </TouchableOpacity>

          <View style={styles.levelSettingsButton}>
            <Settings size={18} color="#AAA" />
          </View>
        </View>

        <Text style={[styles.title, { color: darkMode ? '#FFF' : '#8B2635' }]}>Seviye Bilgileri</Text>

        <View
          style={[
            styles.levelHeroCard,
            {
              backgroundColor: darkMode ? '#1E1E1E' : '#FFF',
              borderColor: darkMode ? '#333' : '#FAD2D8',
            },
          ]}
        >
          <Trophy size={80} color={darkMode ? '#333' : '#FAD2D8'} style={styles.levelHeroBgIcon} />
          <Text style={styles.levelDetailSmallTitle}>Mevcut Seviye</Text>

          <View style={styles.levelHeroRow}>
            <View style={styles.levelHeroIconBox}>
              <Award size={24} color="#FFF" />
            </View>

            <Text style={[styles.levelHeroTitle, { color: darkMode ? '#FFF' : '#8B2635' }]}>Seviye {level}</Text>
          </View>

          <Text style={styles.levelHeroSubTitle}>{levelTitle}</Text>
        </View>

        <View
          style={[
            styles.levelXpCard,
            {
              backgroundColor: darkMode ? '#1E1E1E' : '#FFF',
              borderColor: darkMode ? '#333' : '#FAD2D8',
            },
          ]}
        >
          <View style={styles.levelXpTop}>
            <View>
              <Text style={styles.levelDetailSmallTitle}>XP Durumu</Text>
              <Text style={[styles.levelXpValue, { color: darkMode ? '#FFF' : '#8B2635' }]}>{xp} XP</Text>
            </View>

            <View style={styles.todayXpBadge}>
              <TrendingUp size={14} color="#2E7D32" />
              <Text style={styles.todayXpText}>+{todayXp} Bugün</Text>
            </View>
          </View>

          <View style={styles.levelProgressBg}>
            <View style={[styles.levelProgressFill, { width: `${progressPercentage}%` }]} />
          </View>

          <Text style={styles.levelRemainingText}>
            Sonraki seviyeye <Text style={styles.levelRemainingBold}>{Math.max(levelInfo.nextLevelXp - xp, 0)} XP</Text> kaldı
          </Text>
        </View>

        <Text style={styles.levelMapTitle}>Seviye Haritası</Text>

        <View style={styles.levelMapContainer}>
          {levels.map((item, index) => (
            <View key={item.id} style={styles.levelMapRow}>
              {index !== levels.length - 1 && (
                <View
                  style={[
                    styles.levelMapLine,
                    {
                      backgroundColor: item.status === 'completed' ? '#8B2635' : '#E5E7EB',
                    },
                  ]}
                />
              )}

              <View
                style={[
                  styles.levelMapIcon,
                  item.status === 'completed' && styles.levelMapIconCompleted,
                  item.status === 'current' && styles.levelMapIconCurrent,
                  item.status === 'locked' && styles.levelMapIconLocked,
                ]}
              >
                {item.status === 'completed' ? (
                  <CheckCircle2 size={20} color="#FFF" />
                ) : item.status === 'current' ? (
                  <Award size={20} color="#8B2635" />
                ) : (
                  <Lock size={18} color="#CCC" />
                )}
              </View>

              <View
                style={[
                  styles.levelMapCard,
                  {
                    backgroundColor: darkMode ? '#1E1E1E' : '#FFF',
                    borderColor: item.status === 'current' ? '#8B2635' : darkMode ? '#333' : '#F1F1F1',
                  },
                  item.status === 'current' && styles.levelMapCardCurrent,
                ]}
              >
                <View>
                  <Text style={[styles.levelMapNumber, { color: item.status === 'locked' ? '#AAA' : '#8B2635' }]}>
                    Seviye {item.id}
                  </Text>
                  <Text
                    style={[
                      styles.levelMapName,
                      {
                        color: item.status === 'locked' ? '#AAA' : darkMode ? '#FFF' : '#333',
                      },
                    ]}
                  >
                    {item.title}
                  </Text>
                </View>

                <Text style={styles.levelMapXp}>{item.xp} XP</Text>
              </View>
            </View>
          ))}
        </View>
      </ScrollView>
    );
  };

  const renderSubscriptionView = () => (
    <ScrollView contentContainerStyle={styles.scrollContent}>
      <TouchableOpacity style={styles.backButton} onPress={() => setView('main')}>
        <Feather name="chevron-left" size={20} color="#8B2635" />
        <Text style={styles.backButtonText}>Geri Dön</Text>
      </TouchableOpacity>

      <View
        style={[
          styles.subscriptionCard,
          {
            backgroundColor: darkMode ? '#1E1E1E' : '#FFF',
            borderColor: darkMode ? '#333' : '#EEE',
          },
        ]}
      >
        <View style={styles.subscriptionIcon}>
          <Crown size={34} color="#F59E0B" />
        </View>

        <Text style={[styles.subscriptionTitle, { color: darkMode ? '#FFF' : '#8B2635' }]}>
          Premium Ayrıcalıkları
        </Text>

        <View style={styles.planContainer}>
          <TouchableOpacity
            style={[styles.planCard, selectedPlan === 'monthly' && styles.selectedPlanCard]}
            onPress={() => setSelectedPlan('monthly')}
          >
            <Text style={[styles.planTitle, selectedPlan === 'monthly' && styles.selectedPlanTitle]}>
              Aylık Üyelik
            </Text>

            <Text style={[styles.planPrice, selectedPlan === 'monthly' && styles.selectedPlanPrice]}>
              20 TL
            </Text>

            <Text style={styles.planDesc}>Her ay yenilenir</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.planCard, selectedPlan === 'yearly' && styles.selectedPlanCard]}
            onPress={() => setSelectedPlan('yearly')}
          >
            <Text style={[styles.planTitle, selectedPlan === 'yearly' && styles.selectedPlanTitle]}>
              Yıllık Üyelik
            </Text>

            <Text style={[styles.planPrice, selectedPlan === 'yearly' && styles.selectedPlanPrice]}>
              180 TL
            </Text>

            <Text style={styles.planDesc}>Yılda bir yenilenir</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.subscriptionItem}>✓ %50 Fazla XP Bonusu</Text>
        <Text style={styles.subscriptionItem}>✓ Sınırsız Fotoğraf Arşivi</Text>
        <Text style={styles.subscriptionItem}>✓ Reklamsız Deneyim</Text>

        {isPremium ? (
          <>
            <View style={styles.activePremiumBox}>
              <Text style={styles.activePremiumText}>Premium üyeliğin aktif</Text>
            </View>

            <TouchableOpacity
              style={styles.cancelPremiumButton}
              onPress={() => {
                Alert.alert('Premium İptali', 'Premium aboneliğini iptal etmek istiyor musun?', [
                  { text: 'Vazgeç', style: 'cancel' },
                  {
                    text: 'İptal Et',
                    style: 'destructive',
                    onPress: () => {
                      setIsPremium(false);
                      Alert.alert('İptal Edildi', 'Premium aboneliğin iptal edildi.');
                      setView('main');
                    },
                  },
                ]);
              }}
            >
              <Text style={styles.cancelPremiumButtonText}>Premium Aboneliği İptal Et</Text>
            </TouchableOpacity>
          </>
        ) : (
          <TouchableOpacity style={styles.button} onPress={handlePurchase}>
            <Text style={styles.buttonText}>Abone Ol</Text>
          </TouchableOpacity>
        )}
      </View>
    </ScrollView>
  );

  return (
    <View style={[styles.container, { backgroundColor: darkMode ? '#121212' : '#FFF5F6' }]}>
      {view === 'main' && renderMainView()}
      {view === 'user' && renderUserView()}
      {view === 'password' && renderPasswordView()}
      {view === 'levelDetail' && renderLevelDetailView()}
      {view === 'subscription' && renderSubscriptionView()}

      <View
        style={[
          styles.bottomNav,
          {
            backgroundColor: darkMode ? '#1E1E1E' : '#FFF',
            borderTopColor: darkMode ? '#333' : '#f1e5e8',
          },
        ]}
      >
        <TouchableOpacity style={styles.navItem} onPress={() => router.push('/home')}>
          <Home size={22} color="#b9a7ab" />
          <Text style={styles.navText}>Ana Sayfa</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.navItem} onPress={() => router.push('/symptoms')}>
          <Activity size={22} color="#b9a7ab" />
          <Text style={styles.navText}>Semptom Takibi</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.navItem} onPress={() => router.push('/treatment')}>
          <Pill size={22} color="#b9a7ab" />
          <Text style={styles.navText}>Tedaviler</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.navItem} onPress={() => router.push('/fototerapi')}>
          <BarChart3 size={22} color="#b9a7ab" />
          <Text style={styles.navText}>Fototerapi Takibi</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.navItem}>
          <User size={22} color="#8B2635" />
          <Text style={[styles.navText, { color: '#8B2635' }]}>Profil</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },

  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 50,
    paddingBottom: 115,
  },

  profileHeader: {
    alignItems: 'center',
    marginBottom: 20,
  },

  avatarWrapper: {
    position: 'relative',
  },

  avatar: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: '#8B2635',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 5,
    borderWidth: 4,
    borderColor: '#FFF',
  },

  avatarText: {
    color: '#FFF',
    fontSize: 32,
    fontWeight: 'bold',
  },

  premiumBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    backgroundColor: '#F59E0B',
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFF',
  },

  streakBadge: {
    position: 'absolute',
    bottom: -4,
    right: -4,
    borderRadius: 14,
    paddingHorizontal: 7,
    paddingVertical: 4,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#FFF',
  },

  streakText: {
    color: '#FFF',
    fontSize: 10,
    fontWeight: 'bold',
    marginLeft: 2,
  },

  profileName: {
    marginTop: 12,
    fontSize: 20,
    fontWeight: 'bold',
  },

  profileEmail: {
    fontSize: 12,
    marginTop: 3,
  },

  levelCard: {
    borderWidth: 1,
    borderRadius: 24,
    padding: 16,
    marginBottom: 18,
    elevation: 2,
  },

  levelTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  levelLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  trophyBox: {
    backgroundColor: '#8B2635',
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },

  levelSmallText: {
    fontSize: 10,
    fontWeight: '800',
  },

  levelText: {
    fontSize: 18,
    fontWeight: '900',
  },

  xpBox: {
    alignItems: 'flex-end',
  },

  xpLabel: {
    fontSize: 9,
    color: '#AAA',
    fontWeight: 'bold',
  },

  xpText: {
    fontSize: 18,
    fontWeight: '900',
  },

  progressBg: {
    height: 8,
    backgroundColor: '#F1F1F1',
    borderRadius: 10,
    overflow: 'hidden',
    marginTop: 14,
  },

  progressFill: {
    height: '100%',
    backgroundColor: '#8B2635',
    borderRadius: 10,
  },

  premiumCard: {
    borderRadius: 24,
    padding: 18,
    marginBottom: 22,
    elevation: 3,
  },

  premiumCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },

  premiumTitle: {
    color: '#FFF',
    fontSize: 13,
    fontWeight: '900',
  },

  premiumDesc: {
    color: '#FFF',
    fontSize: 11,
    marginTop: 4,
    opacity: 0.9,
  },

  premiumButton: {
    backgroundColor: '#FFF',
    alignSelf: 'flex-start',
    paddingHorizontal: 20,
    paddingVertical: 9,
    borderRadius: 12,
    marginTop: 15,
  },

  premiumButtonText: {
    color: '#F59E0B',
    fontSize: 11,
    fontWeight: '900',
  },

  missionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
    alignItems: 'center',
  },

  missionTitleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  missionTitle: {
    fontSize: 15,
    fontWeight: '900',
    marginLeft: 7,
  },

  missionToggle: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  missionToggleText: {
    fontSize: 10,
    color: '#A05555',
    fontWeight: 'bold',
    marginRight: 4,
  },

  missionCard: {
    borderWidth: 1,
    borderRadius: 18,
    padding: 12,
    marginBottom: 9,
  },

  missionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  missionIconBox: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 11,
  },

  missionName: {
    fontSize: 13,
    fontWeight: '900',
  },

  missionSubText: {
    fontSize: 10,
    color: '#F59E0B',
    fontWeight: 'bold',
    marginTop: 3,
  },

  option: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 16,
    borderRadius: 18,
    marginBottom: 12,
    alignItems: 'center',
    elevation: 2,
    borderWidth: 1,
  },

  optionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },

  optionLabel: {
    fontWeight: 'bold',
    fontSize: 15,
  },

  permissionBox: {
    padding: 16,
    borderRadius: 18,
    marginBottom: 12,
    elevation: 2,
    borderWidth: 1,
  },

  permissionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },

  permissionLabel: {
    fontWeight: 'bold',
    fontSize: 15,
  },

  logoutButton: {
    marginTop: 16,
    backgroundColor: '#FAD2D8',
    padding: 15,
    borderRadius: 18,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },

  logoutText: {
    marginLeft: 10,
    color: '#8B2635',
    fontWeight: 'bold',
    fontSize: 16,
  },

  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },

  backButtonText: {
    color: '#8B2635',
    fontWeight: 'bold',
    fontSize: 14,
  },

  title: {
    fontSize: 22,
    fontWeight: 'bold',
    marginBottom: 20,
  },

  label: {
    marginTop: 15,
    fontWeight: 'bold',
    fontSize: 14,
  },

  pickerContainer: {
    borderRadius: 12,
    marginTop: 8,
    overflow: 'hidden',
    borderWidth: 1,
  },

  input: {
    padding: 14,
    borderRadius: 12,
    marginTop: 10,
    borderWidth: 1,
  },

  passwordCard: {
    borderWidth: 1,
    borderRadius: 24,
    padding: 16,
  },

  button: {
    backgroundColor: '#8B2635',
    padding: 15,
    borderRadius: 12,
    marginTop: 20,
    alignItems: 'center',
    elevation: 3,
  },

  buttonText: {
    color: '#FFF',
    fontWeight: 'bold',
    fontSize: 16,
  },

  messageBox: {
    padding: 14,
    borderRadius: 12,
    marginTop: 14,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.05)',
  },

  subscriptionCard: {
    borderWidth: 1,
    borderRadius: 26,
    padding: 22,
    alignItems: 'center',
  },

  subscriptionIcon: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: '#FEF3C7',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 15,
  },

  subscriptionTitle: {
    fontSize: 21,
    fontWeight: '900',
    marginBottom: 22,
  },

  subscriptionItem: {
    color: '#8B2635',
    fontSize: 14,
    fontWeight: 'bold',
    marginBottom: 12,
    alignSelf: 'flex-start',
  },

  activePremiumBox: {
    backgroundColor: '#E8F5E9',
    padding: 14,
    borderRadius: 14,
    marginTop: 10,
    width: '100%',
    alignItems: 'center',
  },

  activePremiumText: {
    color: '#2E7D32',
    fontWeight: 'bold',
    fontSize: 14,
  },

  cancelPremiumButton: {
    backgroundColor: '#FFEBEE',
    padding: 15,
    borderRadius: 12,
    marginTop: 14,
    alignItems: 'center',
    width: '100%',
    borderWidth: 1,
    borderColor: '#FFCDD2',
  },

  cancelPremiumButtonText: {
    color: '#C62828',
    fontWeight: 'bold',
    fontSize: 15,
  },

  bottomNav: {
    position: 'absolute',
    bottom: 25,
    left: 0,
    right: 0,
    height: 75,
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    borderTopWidth: 1,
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

  subscriptionPrice: {
    color: '#F59E0B',
    fontSize: 26,
    fontWeight: '900',
    marginBottom: 18,
  },

  planContainer: {
    width: '100%',
    flexDirection: 'row',
    gap: 10,
    marginBottom: 20,
  },

  planCard: {
    flex: 1,
    backgroundColor: '#FFF5F6',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#FAD2D8',
    alignItems: 'center',
  },

  selectedPlanCard: {
    backgroundColor: '#8B2635',
    borderColor: '#8B2635',
  },

  planTitle: {
    color: '#8B2635',
    fontWeight: 'bold',
    fontSize: 13,
  },

  selectedPlanTitle: {
    color: '#FFF',
  },

  planPrice: {
    color: '#F59E0B',
    fontWeight: '900',
    fontSize: 20,
    marginTop: 6,
  },

  selectedPlanPrice: {
    color: '#FFF',
  },

  planDesc: {
    color: '#A05555',
    fontSize: 11,
    marginTop: 5,
    textAlign: 'center',
  },

  levelTitleText: {
    fontSize: 11,
    fontWeight: 'bold',
    marginTop: 2,
  },

  nextLevelText: {
    fontSize: 11,
    fontWeight: 'bold',
    marginTop: 8,
    textAlign: 'right',
  },

  levelDetailCard: {
    borderWidth: 1,
    borderRadius: 22,
    padding: 16,
    marginBottom: 15,
  },

  levelDetailTitle: {
    fontSize: 13,
    fontWeight: 'bold',
  },

  levelDetailValue: {
    fontSize: 22,
    fontWeight: '900',
    marginTop: 6,
  },

  levelDetailSub: {
    fontSize: 12,
    color: '#A05555',
    marginTop: 4,
    fontWeight: 'bold',
  },

  levelItem: {
    fontSize: 13,
    color: '#8B2635',
    marginTop: 8,
    fontWeight: 'bold',
  },

  levelDetailHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },

  levelSettingsButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#FFF',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 2,
  },

  levelHeroCard: {
    borderWidth: 1,
    borderRadius: 28,
    padding: 22,
    marginBottom: 18,
    overflow: 'hidden',
    position: 'relative',
    elevation: 2,
  },

  levelHeroBgIcon: {
    position: 'absolute',
    right: 14,
    top: 12,
    opacity: 0.45,
  },

  levelDetailSmallTitle: {
    fontSize: 11,
    fontWeight: '900',
    color: '#AAA',
    textTransform: 'uppercase',
    marginBottom: 8,
  },

  levelHeroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },

  levelHeroIconBox: {
    width: 45,
    height: 45,
    borderRadius: 14,
    backgroundColor: '#8B2635',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },

  levelHeroTitle: {
    fontSize: 24,
    fontWeight: '900',
  },

  levelHeroSubTitle: {
    color: '#8B2635',
    fontSize: 14,
    fontWeight: 'bold',
    opacity: 0.8,
  },

  levelXpCard: {
    borderWidth: 1,
    borderRadius: 28,
    padding: 22,
    marginBottom: 24,
    elevation: 2,
  },

  levelXpTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginBottom: 16,
  },

  levelXpValue: {
    fontSize: 30,
    fontWeight: '900',
  },

  todayXpBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E8F5E9',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
  },

  todayXpText: {
    color: '#2E7D32',
    fontSize: 11,
    fontWeight: '900',
    marginLeft: 4,
  },

  levelProgressBg: {
    width: '100%',
    height: 10,
    backgroundColor: '#F1F1F1',
    borderRadius: 999,
    overflow: 'hidden',
    marginBottom: 8,
  },

  levelProgressFill: {
    height: '100%',
    backgroundColor: '#8B2635',
    borderRadius: 999,
  },

  levelRemainingText: {
    fontSize: 12,
    color: '#777',
    fontWeight: 'bold',
  },

  levelRemainingBold: {
    color: '#8B2635',
    fontWeight: '900',
  },

  levelMapTitle: {
    fontSize: 13,
    fontWeight: '900',
    color: '#8B2635',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 18,
  },

  levelMapContainer: {
    paddingBottom: 20,
  },

  levelMapRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 16,
    position: 'relative',
  },

  levelMapLine: {
    position: 'absolute',
    left: 19,
    top: 40,
    width: 2,
    height: 48,
  },

  levelMapIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    zIndex: 2,
  },

  levelMapIconCompleted: {
    backgroundColor: '#8B2635',
    borderColor: '#8B2635',
  },

  levelMapIconCurrent: {
    backgroundColor: '#FFF',
    borderColor: '#8B2635',
  },

  levelMapIconLocked: {
    backgroundColor: '#FFF',
    borderColor: '#E5E7EB',
  },

  levelMapCard: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 18,
    padding: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  levelMapCardCurrent: {
    elevation: 3,
    transform: [{ translateY: -2 }],
  },

  levelMapNumber: {
    fontSize: 11,
    fontWeight: '900',
  },

  levelMapName: {
    fontSize: 14,
    fontWeight: '900',
    marginTop: 3,
  },

  levelMapXp: {
    fontSize: 10,
    fontWeight: '900',
    color: '#999',
    backgroundColor: '#F8F8F8',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
  },
});