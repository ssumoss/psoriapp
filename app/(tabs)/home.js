import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import { useRouter } from 'expo-router';
import {
  Activity,
  Award,
  BarChart3,
  Brain,
  Camera,
  CheckCircle2,
  ChevronRight,
  Circle,
  Droplets,
  Flame,
  Home,
  Info,
  Moon,
  Pencil,
  Pill,
  Plus,
  Sun,
  Trash2,
  Trophy,
  User,
  X,
} from 'lucide-react-native';
import { useEffect, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useThemeCustom } from '../../context/ThemeContext';

export default function HomeScreen() {
  const router = useRouter();
  const { isDark } = useThemeCustom();

  const API_URL = 'http://10.248.85.91:5000';

  const [user, setUser] = useState(null);
  const [userId, setUserId] = useState(null);

  const [greeting, setGreeting] = useState('');
  const [selectedMood, setSelectedMood] = useState(null);

  const [showStreakModal, setShowStreakModal] = useState(false);
  const [dayGoal, setDayGoal] = useState(7);
  const [goalInput, setGoalInput] = useState('7');

  const [weather, setWeather] = useState(null);
  const [weatherLoading, setWeatherLoading] = useState(false);

  const [lastAnalysis, setLastAnalysis] = useState(null);
  const [aiSuggestion, setAiSuggestion] = useState(
    'Bugün cildini nemlendirmeyi ve belirtilerini takip etmeyi unutma.'
  );

  const [stats, setStats] = useState({
    streak_gun: 0,
    en_uzun_streak: 0,
    toplam_gorev_tamamlandi: 0,
    toplam_fotograf_analizi: 0,
    toplam_ai_oneri: 0,
  });

  const [aiOpen, setAiOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);

  const [chatMessages, setChatMessages] = useState([
    {
      id: 1,
      sender: 'bot',
      text: 'Merhaba, ben PsoriApp AI destek asistanı. Cilt durumun, semptomların veya bakım rutinin hakkında soru sorabilirsin.',
    },
  ]);

  const [taskModalVisible, setTaskModalVisible] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [taskText, setTaskText] = useState('');
  const [tasks, setTasks] = useState([]);

  const moods = [
    { id: 'Harika', icon: '✨', label: 'Harika' },
    { id: 'İyi', icon: '😊', label: 'İyi' },
    { id: 'Hassas', icon: '😟', label: 'Hassas' },
    { id: 'Kaşıntılı', icon: '😖', label: 'Kaşıntılı' },
  ];

  const moodTips = {
    Harika: 'Harika! Rutinine devam et, cildin bugün dengeli görünüyor.',
    İyi: 'Bugün iyi gidiyor. Bol su içmeyi ve nemlendirmeyi unutma.',
    Hassas: 'Bugün cildini tahriş edebilecek kıyafet ve ürünlerden uzak dur.',
    Kaşıntılı: 'Kaşıntı varsa soğuk kompres ve nemlendirici iyi gelebilir.',
  };

  useEffect(() => {
    const hour = new Date().getHours();

    if (hour < 12) setGreeting('Günaydın');
    else if (hour < 18) setGreeting('İyi Günler');
    else setGreeting('İyi Akşamlar');

    loadLoggedUser();
    getCurrentWeather();
  }, []);

  const completedCount = tasks.filter((task) => task.completed).length;
  const progress =
    tasks.length > 0 ? Math.round((completedCount / tasks.length) * 100) : 0;

  const isNightTime = () => {
    const hour = new Date().getHours();
    return hour >= 19 || hour < 6;
  };

  const getWeatherCardColor = () => {
    if (!weather) return '#f97316';

    const main = weather.main?.toLowerCase();
    const temp = Number(weather.temperature);

    if (main?.includes('rain') || main?.includes('drizzle')) return '#2563eb';
    if (main?.includes('thunderstorm')) return '#4c1d95';
    if (main?.includes('snow')) return '#38bdf8';
    if (main?.includes('cloud')) return '#64748b';

    if (
      main?.includes('mist') ||
      main?.includes('fog') ||
      main?.includes('haze')
    ) {
      return '#6b7280';
    }

    if (temp >= 30) return '#ef4444';
    if (temp <= 8) return '#0ea5e9';

    return '#f97316';
  };

  const getTaskId = (task) => task?.id || task?.gorev_id;

  const getTaskText = (task) =>
    task?.text || task?.baslik || task?.gorev_basligi || '';

  const getTaskCompleted = (task) =>
    Boolean(task?.completed ?? task?.tamamlandi_mi);

  const normalizeTasks = (taskList = []) => {
    return taskList.map((task) => ({
      ...task,
      id: getTaskId(task),
      text: getTaskText(task),
      completed: getTaskCompleted(task),
    }));
  };

  const loadLoggedUser = async () => {
    try {
      let storedUser = await AsyncStorage.getItem('user');

      if (!storedUser) {
        storedUser = await AsyncStorage.getItem('kullanici');
      }

      const storedUserId = await AsyncStorage.getItem('kullanici_id');

      console.log('HOME OKUNAN USER:', storedUser);
      console.log('HOME OKUNAN ID:', storedUserId);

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

      setUser(parsedUser);
      setUserId(parsedUser.kullanici_id);

      await getHomeData(parsedUser.kullanici_id);
    } catch (error) {
      console.log('Kullanıcı okuma hatası:', error.message);
      Alert.alert('Hata', 'Kullanıcı bilgisi okunamadı.');
      router.replace('/login');
    }
  };

  const getCurrentWeather = async () => {
    try {
      setWeatherLoading(true);

      const { status } = await Location.requestForegroundPermissionsAsync();

      if (status !== 'granted') {
        Alert.alert(
          'Konum İzni Gerekli',
          'Hava durumu bilgisini göstermek için konum izni vermelisin.'
        );
        return;
      }

      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Highest,
      });

      const { latitude, longitude } = location.coords;

      const response = await fetch(
        `${API_URL}/api/weather?lat=${latitude}&lon=${longitude}&t=${Date.now()}`
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Hava durumu alınamadı.');
      }

      setWeather(data.weather);
    } catch (error) {
      console.log('Hava durumu hatası:', error.message);
    } finally {
      setWeatherLoading(false);
    }
  };

  const getHomeData = async (activeUserId) => {
    if (!activeUserId) return;

    try {
      const response = await fetch(
        `${API_URL}/api/home/full?kullanici_id=${activeUserId}`
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Ana sayfa verileri alınamadı.');
      }

      setUser(data.data.user);
      setLastAnalysis(data.data.lastAnalysis);
      setSelectedMood(data.data.selectedMood);
      setTasks(normalizeTasks(data.data.tasks || []));

      setStats(
        data.data.stats || {
          streak_gun: 0,
          en_uzun_streak: 0,
          toplam_gorev_tamamlandi: 0,
          toplam_fotograf_analizi: 0,
          toplam_ai_oneri: 0,
        }
      );

      setAiSuggestion(
        data.data.aiSuggestion ||
          'Bugün cildini nemlendirmeyi ve belirtilerini takip etmeyi unutma.'
      );
    } catch (error) {
      console.log('Home data hatası:', error.message);
      Alert.alert('Hata', error.message);
    }
  };

  const saveMoodToDb = async (moodValue) => {
    if (!userId) {
      Alert.alert('Hata', 'Kullanıcı bilgisi bulunamadı.');
      return;
    }

    setSelectedMood(moodValue);

    try {
      const response = await fetch(`${API_URL}/api/home/mood`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kullanici_id: userId,
          durum: moodValue,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Cilt durumu kaydedilemedi.');
      }
    } catch (error) {
      console.log('Mood kayıt hatası:', error.message);
      Alert.alert('Hata', error.message);
    }
  };

  const sendChatMessage = async () => {
    const cleanMessage = chatInput.trim();

    if (!cleanMessage) return;

    const userMessage = {
      id: Date.now(),
      sender: 'user',
      text: cleanMessage,
    };

    const currentHistory = [...chatMessages, userMessage];

    setChatMessages(currentHistory);
    setChatInput('');
    setChatLoading(true);

    try {
      const response = await fetch(`${API_URL}/api/ai-support/ask`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kullanici_id: userId,
          message: cleanMessage,
          history: chatMessages,
        }),
      });

      const data = await response.json();

      const botMessage = {
        id: Date.now() + 1,
        sender: 'bot',
        text: data.answer || 'Şu anda cevap oluşturamadım.',
      };

      setChatMessages((prev) => [...prev, botMessage]);
    } catch (error) {
      setChatMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 2,
          sender: 'bot',
          text: 'AI desteğine bağlanılamadı. Backend çalışıyor mu ve API key doğru mu kontrol et.',
        },
      ]);
    } finally {
      setChatLoading(false);
    }
  };

  const toggleTask = async (id) => {
    if (!userId) {
      Alert.alert('Hata', 'Kullanıcı bilgisi bulunamadı.');
      return;
    }

    const currentTask = tasks.find((task) => task.id === id);
    if (!currentTask) return;

    const newValue = !currentTask.completed;

    setTasks((prev) =>
      prev.map((task) =>
        task.id === id ? { ...task, completed: newValue } : task
      )
    );

    try {
      const response = await fetch(`${API_URL}/api/home/task/toggle`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kullanici_id: userId,
          gorev_id: id,
          tamamlandi_mi: newValue,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Görev güncellenemedi.');
      }

      await getHomeData(userId);
    } catch (error) {
      console.log('Görev toggle hatası:', error.message);

      setTasks((prev) =>
        prev.map((task) =>
          task.id === id ? { ...task, completed: !newValue } : task
        )
      );

      Alert.alert('Hata', error.message);
    }
  };

  const openAddTask = () => {
    setEditingTask(null);
    setTaskText('');
    setTaskModalVisible(true);
  };

  const openEditTask = (task) => {
    setEditingTask(task);
    setTaskText(task.text);
    setTaskModalVisible(true);
  };

  const saveTask = async () => {
    const cleanText = taskText.trim();

    if (!cleanText) {
      Alert.alert('Hata', 'Görev adı boş bırakılamaz.');
      return;
    }

    if (!userId) {
      Alert.alert('Hata', 'Kullanıcı bilgisi bulunamadı.');
      return;
    }

    try {
      if (editingTask) {
        const response = await fetch(`${API_URL}/api/home/task`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            kullanici_id: userId,
            gorev_id: editingTask.id,
            baslik: cleanText,
          }),
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || 'Görev düzenlenemedi.');
        }
      } else {
        const response = await fetch(`${API_URL}/api/home/task`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            kullanici_id: userId,
            baslik: cleanText,
          }),
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || 'Görev eklenemedi.');
        }
      }

      setTaskText('');
      setEditingTask(null);
      setTaskModalVisible(false);

      await getHomeData(userId);
    } catch (error) {
      console.log('Görev kayıt hatası:', error.message);
      Alert.alert('Hata', error.message);
    }
  };

  const deleteTask = async (id) => {
    if (!userId) {
      Alert.alert('Hata', 'Kullanıcı bilgisi bulunamadı.');
      return;
    }

    try {
      const response = await fetch(`${API_URL}/api/home/task`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kullanici_id: userId,
          gorev_id: id,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Görev silinemedi.');
      }

      await getHomeData(userId);
    } catch (error) {
      console.log('Görev silme hatası:', error.message);
      Alert.alert('Hata', error.message);
    }
  };

  const saveDayGoal = () => {
    const value = Number(goalInput);

    if (!value || value <= 0) {
      Alert.alert('Hata', 'Lütfen geçerli bir gün hedefi gir.');
      return;
    }

    setDayGoal(value);
  };

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: isDark ? '#121212' : '#FFF5F6' },
      ]}
    >
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { backgroundColor: isDark ? '#121212' : '#FFF5F6' },
        ]}
      >
        <View style={styles.header}>
          <View>
            <Text
              style={[
                styles.greeting,
                { color: isDark ? '#AAA' : '#8B2635' },
              ]}
            >
              {greeting}, {user?.ad || user?.kullanici_adi || 'Kullanıcı'}
            </Text>

            <Text
              style={[
                styles.title,
                { color: isDark ? '#FFF' : '#8B2635' },
              ]}
            >
              Cildin nasıl? ✨
            </Text>
          </View>
        </View>

        <View style={styles.weatherRow}>
          <View
            style={[
              styles.uvCard,
              { backgroundColor: getWeatherCardColor() },
            ]}
          >
            {isNightTime() ? (
              <Moon size={30} color="#fff" />
            ) : (
              <Sun size={30} color="#fff" />
            )}

            <View style={styles.weatherHeaderRow}>
              <Text style={styles.uvLabel}>Anlık Hava Durumu</Text>

              <TouchableOpacity
                onPress={getCurrentWeather}
                disabled={weatherLoading}
              >
                <Text style={styles.refreshText}>
                  {weatherLoading ? '...' : 'Yenile'}
                </Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.uvTitle}>
              {weatherLoading
                ? 'Yükleniyor...'
                : weather
                ? `${weather.temperature}°C`
                : '--'}
            </Text>

            <Text style={styles.uvText}>
              {weather
                ? `${weather.city || 'Bulunduğun Konum'} • ${
                    weather.description
                  }`
                : 'Anlık hava durumu alınacak.'}
            </Text>

            {weather?.updatedAt && (
              <Text style={styles.weatherUpdateText}>
                Son güncelleme: {weather.updatedAt}
              </Text>
            )}
          </View>

          <View
            style={[
              styles.humidityCard,
              { backgroundColor: isDark ? '#1E1E1E' : '#FFF' },
            ]}
          >
            <Droplets size={28} color="#60a5fa" />

            <Text
              style={[
                styles.humidityTitle,
                { color: isDark ? '#FFF' : '#8B2635' },
              ]}
            >
              {weatherLoading ? '...' : weather ? `%${weather.humidity}` : '--'}
            </Text>

            <Text style={styles.humidityText}>Nem</Text>
          </View>
        </View>

        <TouchableOpacity
          style={styles.streakCard}
          activeOpacity={0.9}
          onPress={() => setShowStreakModal(true)}
        >
          <View style={styles.streakLeft}>
            <View style={styles.flameBox}>
              <Flame size={20} color="#fff" fill="#fff" />
            </View>

            <View>
              <Text style={styles.streakSmall}>SERÜVEN DEVAM EDİYOR</Text>
              <Text style={styles.streakTitle}>
                {stats?.streak_gun || 0} Gündür Takiptesin!
              </Text>
            </View>
          </View>

          <ChevronRight size={20} color="rgba(255,255,255,0.6)" />
        </TouchableOpacity>

        <View style={styles.moodRow}>
          {moods.map((m) => {
            const isSelected = selectedMood === m.id;

            return (
              <TouchableOpacity
                key={m.id}
                style={[
                  styles.moodCard,
                  { backgroundColor: isDark ? '#1E1E1E' : '#FFF' },
                  isSelected && styles.moodCardActive,
                ]}
                onPress={() => {
                  saveMoodToDb(m.id);
                  setAiOpen(true);
                  setChatInput(`Bugün kendimi ${m.label} hissediyorum.`);
                }}
                activeOpacity={0.85}
              >
                <Text style={styles.moodEmoji}>{m.icon}</Text>
                <Text
                  style={[
                    styles.moodLabel,
                    isSelected && styles.moodLabelActive,
                  ]}
                >
                  {m.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {aiOpen && (
          <View
            style={[
              styles.aiCard,
              { backgroundColor: isDark ? '#1E1E1E' : '#FFF' },
            ]}
          >
            <View style={styles.aiHeader}>
              <View style={styles.aiIconBox}>
                <Brain size={22} color="#fff" />
              </View>

              <View style={{ flex: 1 }}>
                <Text style={styles.aiTitle}>AI Destek</Text>
                <Text style={styles.aiSub}>
                  Seçtiğin cilt durumuna göre hızlı öneri
                </Text>
              </View>

              <TouchableOpacity onPress={() => setAiOpen(false)}>
                <X size={18} color="#8B2635" />
              </TouchableOpacity>
            </View>

            <Text
              style={[
                styles.aiText,
                {
                  backgroundColor: isDark ? '#121212' : '#FFF5F6',
                  color: isDark ? '#DDD' : '#666',
                },
              ]}
            >
              {selectedMood
                ? moodTips[selectedMood]
                : 'Bugün nasıl hissettiğini seç, sana özel öneri göstereyim.'}
            </Text>
          </View>
        )}

        <TouchableOpacity
          style={[
            styles.analysisCard,
            { backgroundColor: isDark ? '#1E1E1E' : '#FFF' },
          ]}
          activeOpacity={0.9}
          onPress={() =>
            Alert.alert(
              lastAnalysis?.analiz_tipi || 'Son Analiz',
              lastAnalysis
                ? `${lastAnalysis.genel_sonuc}\n\nRisk Seviyesi: ${lastAnalysis.risk_seviyesi}`
                : 'Henüz analiz bulunamadı.'
            )
          }
        >
          <View style={styles.analysisIconBox}>
            <Brain size={28} color="#8B2635" />
          </View>

          <View style={{ flex: 1 }}>
            <Text style={styles.analysisLabel}>Son Semptom Analizi</Text>
            <Text style={styles.analysisTitle}>
              {lastAnalysis
                ? `${lastAnalysis.risk_seviyesi} Risk ✨`
                : 'Henüz analiz yok'}
            </Text>
          </View>

          <ChevronRight size={22} color="#8B2635" />
        </TouchableOpacity>

        <View style={styles.sectionHeader}>
          <View>
            <Text
              style={[
                styles.sectionTitle,
                { color: isDark ? '#FFF' : '#1f1f1f' },
              ]}
            >
              Günlük Görevler
            </Text>
            <Text style={styles.sectionSub}>
              {completedCount} / {tasks.length} görev tamamlandı • %{progress}
            </Text>
          </View>

          <TouchableOpacity style={styles.addTaskButton} onPress={openAddTask}>
            <Plus size={16} color="#fff" />
            <Text style={styles.addTaskText}>Ekle</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.progressBarBg}>
          <View style={[styles.progressBar, { width: `${progress}%` }]} />
        </View>

        <View
          style={[
            styles.taskCard,
            { backgroundColor: isDark ? '#1E1E1E' : '#FFF' },
          ]}
        >
          {tasks.length === 0 ? (
            <Text style={styles.emptyText}>
              Henüz görev eklenmedi. Günlük görev eklemek için Ekle butonuna
              bas.
            </Text>
          ) : (
            tasks.map((task) => (
              <View key={task.id} style={styles.taskRow}>
                <TouchableOpacity
                  onPress={() => toggleTask(task.id)}
                  activeOpacity={0.8}
                  style={styles.taskLeft}
                >
                  {task.completed ? (
                    <CheckCircle2 size={22} color="#8B2635" />
                  ) : (
                    <Circle size={22} color="#b9a7ab" />
                  )}

                  <Text
                    style={[
                      styles.taskText,
                      { color: isDark ? '#FFF' : '#444' },
                      task.completed && styles.taskTextCompleted,
                    ]}
                  >
                    {task.text}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.smallIconButton}
                  onPress={() => openEditTask(task)}
                >
                  <Pencil size={16} color="#8B2635" />
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.smallIconButton}
                  onPress={() => deleteTask(task.id)}
                >
                  <Trash2 size={16} color="#c05674" />
                </TouchableOpacity>
              </View>
            ))
          )}
        </View>

        <View
          style={[
            styles.infoCard,
            { backgroundColor: isDark ? '#1E1E1E' : '#FFF' },
          ]}
        >
          <View style={styles.infoIconBox}>
            <Info size={18} color="#8B2635" />
          </View>

          <View style={styles.infoTextBox}>
            <Text style={styles.infoTitle}>Biliyor muydun?</Text>
            <Text
              style={[
                styles.infoText,
                { color: isDark ? '#DDD' : '#666' },
              ]}
            >
              {aiSuggestion}
            </Text>
          </View>
        </View>
      </ScrollView>

      {aiOpen && (
        <View
          style={[
            styles.chatbotBox,
            { backgroundColor: isDark ? '#1E1E1E' : '#FFF' },
          ]}
        >
          <View style={styles.chatbotHeader}>
            <View style={styles.chatbotTitleBox}>
              <View style={styles.chatbotIconBox}>
                <Brain size={22} color="#fff" />
              </View>

              <View>
                <Text style={styles.chatbotTitle}>Psori AI Destek</Text>
                <Text style={styles.chatbotSub}>Gerçek AI destek asistanı</Text>
              </View>
            </View>

            <TouchableOpacity onPress={() => setAiOpen(false)}>
              <X size={20} color="#8B2635" />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.chatMessagesArea}>
            {chatMessages.map((msg) => (
              <View
                key={msg.id}
                style={[
                  styles.chatBubble,
                  msg.sender === 'user' ? styles.userBubble : styles.botBubble,
                ]}
              >
                <Text
                  style={[
                    styles.chatBubbleText,
                    msg.sender === 'user' && styles.userBubbleText,
                  ]}
                >
                  {msg.text}
                </Text>
              </View>
            ))}

            {chatLoading && (
              <View style={[styles.chatBubble, styles.botBubble]}>
                <Text style={styles.chatBubbleText}>Yazıyor...</Text>
              </View>
            )}
          </ScrollView>

          <View style={styles.chatInputRow}>
            <TextInput
              style={[
                styles.chatInput,
                {
                  backgroundColor: isDark ? '#121212' : '#FFF5F6',
                  color: isDark ? '#FFF' : '#333',
                },
              ]}
              value={chatInput}
              onChangeText={setChatInput}
              placeholder="AI desteğe soru sor..."
              placeholderTextColor="#b9a7ab"
              multiline
            />

            <TouchableOpacity
              style={styles.chatSendButton}
              onPress={sendChatMessage}
              activeOpacity={0.85}
            >
              <Text style={styles.chatSendText}>Gönder</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      <TouchableOpacity
        style={styles.floatingAiButton}
        activeOpacity={0.85}
        onPress={() => setAiOpen(true)}
      >
        <Brain size={28} color="#fff" />
      </TouchableOpacity>

      <Modal transparent visible={showStreakModal} animationType="fade">
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.streakModalCard,
              { backgroundColor: isDark ? '#1E1E1E' : '#FFF' },
            ]}
          >
            <View style={styles.streakModalHeader}>
              <View style={styles.streakModalTitleRow}>
                <Trophy size={24} color="#8B2635" />
                <Text style={styles.streakModalTitle}>Senin Serüvenin</Text>
              </View>

              <TouchableOpacity
                style={styles.closeButton}
                onPress={() => setShowStreakModal(false)}
              >
                <X size={18} color="#8B2635" />
              </TouchableOpacity>
            </View>

            <View style={styles.circleProgressBox}>
              <View style={styles.circleOuter}>
                <View style={styles.circleInner}>
                  <Text style={styles.circleNumber}>
                    {stats?.streak_gun || 0}/{dayGoal}
                  </Text>
                  <Text style={styles.circleLabel}>GÜN HEDEFİ</Text>
                </View>
              </View>
            </View>

            <View style={styles.goalEditBox}>
              <Text style={styles.goalEditLabel}>Gün hedefi belirle</Text>

              <View style={styles.goalInputRow}>
                <TextInput
                  style={styles.goalInput}
                  value={goalInput}
                  onChangeText={(text) =>
                    setGoalInput(text.replace(/[^0-9]/g, ''))
                  }
                  keyboardType="numeric"
                  placeholder="7"
                  placeholderTextColor="#b9a7ab"
                />

                <TouchableOpacity
                  style={styles.goalSaveButton}
                  onPress={saveDayGoal}
                >
                  <Text style={styles.goalSaveText}>Kaydet</Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.streakStatsGrid}>
              <View style={styles.streakStatBox}>
                <Camera size={20} color="#8B2635" />
                <Text style={styles.streakStatLabel}>Analiz</Text>
                <Text style={styles.streakStatValue}>
                  {stats?.toplam_fotograf_analizi || 0} Kez
                </Text>
              </View>

              <View style={styles.streakStatBox}>
                <Pill size={20} color="#8B2635" />
                <Text style={styles.streakStatLabel}>Görev</Text>
                <Text style={styles.streakStatValue}>
                  {stats?.toplam_gorev_tamamlandi || 0}
                </Text>
              </View>
            </View>

            <View style={styles.badgeBox}>
              <View style={styles.badgeIconBox}>
                <Award size={24} color="#fff" />
              </View>

              <View style={{ flex: 1 }}>
                <Text style={styles.badgeTitle}>TAKİP ROZETİ</Text>
                <Text style={styles.badgeText}>
                  En uzun seri: {stats?.en_uzun_streak || 0} gün
                </Text>
              </View>
            </View>

            <TouchableOpacity
              style={styles.modalMainButton}
              onPress={() => setShowStreakModal(false)}
            >
              <Text style={styles.modalMainButtonText}>
                Harika, Devam Et!
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal transparent visible={taskModalVisible} animationType="fade">
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.taskModalCard,
              { backgroundColor: isDark ? '#1E1E1E' : '#FFF' },
            ]}
          >
            <Text style={styles.modalTitle}>
              {editingTask ? 'Görevi Düzenle' : 'Yeni Görev Ekle'}
            </Text>

            <TextInput
              style={styles.modalInput}
              value={taskText}
              onChangeText={setTaskText}
              placeholder="Görev adı"
              placeholderTextColor="#b9a7ab"
            />

            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={() => {
                  setTaskModalVisible(false);
                  setEditingTask(null);
                  setTaskText('');
                }}
              >
                <Text style={styles.cancelButtonText}>Vazgeç</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.saveButton} onPress={saveTask}>
                <Text style={styles.saveButtonText}>Kaydet</Text>
              </TouchableOpacity>
            </View>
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
          <Home size={22} color="#8B2635" />
          <Text style={[styles.navText, { color: '#8B2635' }]}>
            Ana Sayfa
          </Text>
        </Pressable>

        <Pressable
          style={styles.navItem}
          onPress={() => router.push('/symptoms')}
        >
          <Activity size={22} color="#b9a7ab" />
          <Text style={styles.navText}>Semptom Takibi</Text>
        </Pressable>

        <Pressable
          style={styles.navItem}
          onPress={() => router.push('/treatment')}
        >
          <Pill size={22} color="#b9a7ab" />
          <Text style={styles.navText}>Tedaviler</Text>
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
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFF5F6',
  },

  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 80,
    paddingBottom: 120,
  },

  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 22,
  },

  greeting: {
    color: '#8B2635',
    fontSize: 12,
    marginBottom: 4,
  },

  title: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#8B2635',
  },

  weatherRow: {
    flexDirection: 'row',
    marginBottom: 18,
  },

  uvCard: {
    flex: 1,
    borderRadius: 26,
    padding: 18,
    marginRight: 12,
  },

  weatherHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
  },

  refreshText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '800',
    textDecorationLine: 'underline',
  },

  weatherUpdateText: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: 10,
    marginTop: 6,
  },

  uvLabel: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 10,
    fontWeight: '800',
  },

  uvTitle: {
    color: '#fff',
    fontSize: 20,
    fontWeight: '800',
    marginTop: 2,
  },

  uvText: {
    color: '#fff',
    fontSize: 11,
    marginTop: 8,
  },

  humidityCard: {
    width: 105,
    backgroundColor: '#fff',
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 14,
    borderWidth: 1,
    borderColor: '#fdecef',
  },

  humidityTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#8B2635',
    marginTop: 8,
  },

  humidityText: {
    fontSize: 11,
    color: '#999',
    fontWeight: '700',
  },

  streakCard: {
    backgroundColor: '#8B2635',
    borderRadius: 26,
    padding: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 22,
  },

  streakLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },

  flameBox: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    padding: 10,
    borderRadius: 14,
    marginRight: 12,
  },

  streakSmall: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: 10,
    marginBottom: 4,
  },

  streakTitle: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },

  moodRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20,
  },

  moodCard: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 18,
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 6,
    marginHorizontal: 4,
  },

  moodCardActive: {
    backgroundColor: '#8B2635',
  },

  moodEmoji: {
    fontSize: 22,
    marginBottom: 6,
  },

  moodLabel: {
    fontSize: 10,
    color: '#b9a7ab',
  },

  moodLabelActive: {
    color: '#fff',
  },

  aiCard: {
    backgroundColor: '#fff',
    borderRadius: 26,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#fdecef',
  },

  aiHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },

  aiIconBox: {
    width: 42,
    height: 42,
    borderRadius: 16,
    backgroundColor: '#8B2635',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },

  aiTitle: {
    color: '#8B2635',
    fontSize: 15,
    fontWeight: '800',
  },

  aiSub: {
    color: '#aaa',
    fontSize: 10,
    marginTop: 2,
  },

  aiText: {
    color: '#666',
    fontSize: 13,
    lineHeight: 19,
    backgroundColor: '#FFF5F6',
    padding: 12,
    borderRadius: 16,
  },

  analysisCard: {
    backgroundColor: '#fff',
    borderRadius: 26,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 22,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#d9aeb8',
  },

  analysisIconBox: {
    width: 54,
    height: 54,
    borderRadius: 18,
    backgroundColor: '#FFF5F6',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },

  analysisLabel: {
    fontSize: 10,
    color: '#aaa',
    fontWeight: '800',
  },

  analysisTitle: {
    fontSize: 16,
    color: '#8B2635',
    fontWeight: '800',
    marginTop: 3,
  },

  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },

  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1f1f1f',
  },

  sectionSub: {
    color: '#999',
    fontSize: 11,
    marginTop: 3,
  },

  addTaskButton: {
    backgroundColor: '#8B2635',
    borderRadius: 14,
    paddingVertical: 9,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },

  addTaskText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
    marginLeft: 5,
  },

  progressBarBg: {
    height: 8,
    backgroundColor: '#ead7dc',
    borderRadius: 10,
    marginBottom: 12,
    overflow: 'hidden',
  },

  progressBar: {
    height: '100%',
    backgroundColor: '#8B2635',
    borderRadius: 10,
  },

  taskCard: {
    backgroundColor: '#fff',
    borderRadius: 26,
    padding: 10,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#fdecef',
  },

  taskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 16,
  },

  taskLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },

  taskText: {
    marginLeft: 12,
    fontSize: 14,
    color: '#444',
    flex: 1,
  },

  taskTextCompleted: {
    textDecorationLine: 'line-through',
    color: '#b9a7ab',
    fontStyle: 'italic',
  },

  smallIconButton: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: '#FFF5F6',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 6,
  },

  emptyText: {
    color: '#999',
    fontSize: 13,
    padding: 12,
  },

  infoCard: {
    backgroundColor: '#fff',
    borderRadius: 26,
    padding: 16,
    borderLeftWidth: 4,
    borderLeftColor: '#8B2635',
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 12,
  },

  infoIconBox: {
    backgroundColor: '#FFF5F6',
    padding: 10,
    borderRadius: 14,
    marginRight: 12,
  },

  infoTextBox: {
    flex: 1,
  },

  infoTitle: {
    color: '#8B2635',
    fontSize: 11,
    fontWeight: 'bold',
    marginBottom: 4,
  },

  infoText: {
    color: '#666',
    fontSize: 13,
    lineHeight: 18,
  },

  floatingAiButton: {
    position: 'absolute',
    right: 20,
    bottom: 92,
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: '#8B2635',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 8,
  },

  chatbotBox: {
    position: 'absolute',
    right: 16,
    bottom: 165,
    width: '92%',
    height: 430,
    backgroundColor: '#fff',
    borderRadius: 28,
    padding: 14,
    borderWidth: 1,
    borderColor: '#fdecef',
    elevation: 10,
    zIndex: 99,
  },

  chatbotHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f3e1e5',
  },

  chatbotTitleBox: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  chatbotIconBox: {
    width: 42,
    height: 42,
    borderRadius: 18,
    backgroundColor: '#8B2635',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },

  chatbotTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: '#8B2635',
  },

  chatbotSub: {
    fontSize: 10,
    color: '#999',
    marginTop: 2,
  },

  chatMessagesArea: {
    flex: 1,
    marginTop: 12,
    marginBottom: 10,
  },

  chatBubble: {
    maxWidth: '82%',
    padding: 11,
    borderRadius: 16,
    marginBottom: 8,
  },

  botBubble: {
    backgroundColor: '#FFF5F6',
    alignSelf: 'flex-start',
    borderTopLeftRadius: 4,
  },

  userBubble: {
    backgroundColor: '#8B2635',
    alignSelf: 'flex-end',
    borderTopRightRadius: 4,
  },

  chatBubbleText: {
    fontSize: 13,
    color: '#555',
    lineHeight: 18,
  },

  userBubbleText: {
    color: '#fff',
  },

  chatInputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    borderTopWidth: 1,
    borderTopColor: '#f3e1e5',
    paddingTop: 10,
  },

  chatInput: {
    flex: 1,
    minHeight: 42,
    maxHeight: 80,
    backgroundColor: '#FFF5F6',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#333',
    fontSize: 13,
    marginRight: 8,
  },

  chatSendButton: {
    backgroundColor: '#8B2635',
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },

  chatSendText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '800',
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },

  streakModalCard: {
    width: '100%',
    backgroundColor: '#fff',
    borderRadius: 34,
    padding: 26,
  },

  streakModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 26,
  },

  streakModalTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  streakModalTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: '#8B2635',
    marginLeft: 10,
  },

  closeButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#f7f4f5',
    alignItems: 'center',
    justifyContent: 'center',
  },

  circleProgressBox: {
    alignItems: 'center',
    marginBottom: 20,
  },

  circleOuter: {
    width: 124,
    height: 124,
    borderRadius: 62,
    borderWidth: 7,
    borderColor: '#9B2738',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
  },

  circleInner: {
    alignItems: 'center',
    justifyContent: 'center',
  },

  circleNumber: {
    fontSize: 34,
    fontWeight: '900',
    color: '#9B2738',
  },

  circleLabel: {
    fontSize: 8,
    fontWeight: '900',
    color: '#b6adb0',
    marginTop: -2,
  },

  goalEditBox: {
    backgroundColor: '#FFF5F6',
    borderRadius: 22,
    padding: 14,
    marginBottom: 18,
    borderWidth: 1,
    borderColor: '#f7dce6',
  },

  goalEditLabel: {
    fontSize: 11,
    color: '#8B2635',
    fontWeight: '900',
    marginBottom: 8,
  },

  goalInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  goalInput: {
    flex: 1,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#fff',
    paddingHorizontal: 12,
    color: '#333',
    fontSize: 14,
    borderWidth: 1,
    borderColor: '#ead7dc',
    marginRight: 10,
  },

  goalSaveButton: {
    backgroundColor: '#8B2635',
    height: 44,
    paddingHorizontal: 16,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },

  goalSaveText: {
    color: '#fff',
    fontWeight: '900',
    fontSize: 12,
  },

  streakStatsGrid: {
    flexDirection: 'row',
    marginBottom: 24,
  },

  streakStatBox: {
    flex: 1,
    height: 104,
    backgroundColor: '#FFF2F7',
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#f7dce6',
    marginHorizontal: 6,
  },

  streakStatLabel: {
    fontSize: 10,
    fontWeight: '900',
    color: '#aeb0ba',
    marginTop: 10,
    textTransform: 'uppercase',
  },

  streakStatValue: {
    fontSize: 18,
    fontWeight: '900',
    color: '#8B2635',
    marginTop: 6,
  },

  badgeBox: {
    backgroundColor: '#AD3A4E',
    borderRadius: 24,
    paddingVertical: 20,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 32,
  },

  badgeIconBox: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },

  badgeTitle: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '900',
    marginBottom: 4,
  },

  badgeText: {
    color: 'rgba(255,255,255,0.82)',
    fontSize: 13,
    fontWeight: '700',
  },

  modalMainButton: {
    backgroundColor: '#8B2635',
    height: 54,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },

  modalMainButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '900',
  },

  taskModalCard: {
    width: '100%',
    backgroundColor: '#fff',
    borderRadius: 28,
    padding: 22,
  },

  modalTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: '#8B2635',
    marginBottom: 14,
  },

  modalInput: {
    height: 48,
    borderRadius: 16,
    backgroundColor: '#FFF5F6',
    paddingHorizontal: 14,
    color: '#333',
    fontSize: 14,
    borderWidth: 1,
    borderColor: '#ead7dc',
    marginBottom: 18,
  },

  modalButtons: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },

  cancelButton: {
    height: 44,
    paddingHorizontal: 16,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFF5F6',
    marginRight: 10,
  },

  cancelButtonText: {
    color: '#8B2635',
    fontWeight: '800',
    fontSize: 12,
  },

  saveButton: {
    height: 44,
    paddingHorizontal: 18,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#8B2635',
  },

  saveButtonText: {
    color: '#fff',
    fontWeight: '900',
    fontSize: 12,
  },

  bottomNav: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 25,
    height: 80,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#f1e5e8',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingBottom: 8,
  },

  navItem: {
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
  },

  navText: {
    fontSize: 9,
    color: '#b9a7ab',
    marginTop: 4,
    fontWeight: '700',
    textAlign: 'center',
  },
});