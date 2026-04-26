import React, { useState, useEffect } from 'react';
import { 
  Plus, 
  Trash2, 
  Edit, 
  Calendar as CalendarIcon, 
  MapPin, 
  User, 
  ChevronLeft, 
  ChevronRight,
  Search,
  BookOpen,
  MoreVertical,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  LayoutGrid,
  CalendarDays,
  Download,
  Star,
  MessageSquare,
  LayoutDashboard,
  TrendingUp,
  Users,
  Award,
  Clock,
  LogOut,
  Github,
  Mail,
  Lock,
  Eye,
  EyeOff
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  format, 
  parseISO 
} from 'date-fns';
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import { 
  onAuthStateChanged, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signOut, 
  signInWithPopup,
  User as FirebaseUser
} from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db, googleProvider } from './firebase';
import Dashboard from './components/Dashboard';
import LoginPage from './components/LoginPage';
import CalendarView from './components/CalendarView';
import { Attendance, Category, Feedback, Trainer, Training, View } from './types';

export default function App() {
  const [currentUser, setCurrentUser] = useState<FirebaseUser | null>(null);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isSignUp, setIsSignUp] = useState(false);
  const [view, setView] = useState<View>('show');
  const [trainings, setTrainings] = useState<Training[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [trainers, setTrainers] = useState<Trainer[]>([]);
  const [allTrainers, setAllTrainers] = useState<Trainer[]>([]);
  const [trainerMeta, setTrainerMeta] = useState({ page: 1, last_page: 1, total: 0 });
  const [selectedTraining, setSelectedTraining] = useState<Training | null>(null);
  const [selectedTrainer, setSelectedTrainer] = useState<Trainer | null>(null);
  const [trainerTrainings, setTrainerTrainings] = useState<Training[]>([]);
  const [attendance, setAttendance] = useState<Attendance[]>([]);
  const [feedback, setFeedback] = useState<Feedback[]>([]);
  const [loading, setLoading] = useState(true);
  const [attendanceLoading, setAttendanceLoading] = useState(false);
  const [feedbackLoading, setFeedbackLoading] = useState(false);
  const [statsLoading, setStatsLoading] = useState(false);
  const [stats, setStats] = useState<any>(null);
  const [feedbackFormData, setFeedbackFormData] = useState({
    rating: 5,
    comment: '',
    attendance_id: ''
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState('');
  const [trainerSort, setTrainerSort] = useState('name');
  const [trainerOrder, setTrainerOrder] = useState<'ASC' | 'DESC'>('ASC');
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [showPassword, setShowPassword] = useState(false);
  const [loginForm, setLoginForm] = useState({ email: '', password: '' });

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      setIsLoggedIn(!!user);
      setAuthLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError(null);
    try {
      if (isSignUp) {
        const userCredential = await createUserWithEmailAndPassword(auth, loginForm.email, loginForm.password);
        const user = userCredential.user;
        // Create user profile in Firestore
        await setDoc(doc(db, 'users', user.uid), {
          uid: user.uid,
          email: user.email,
          displayName: user.displayName || '',
          photoURL: user.photoURL || '',
          role: 'user',
          createdAt: serverTimestamp()
        });
      } else {
        await signInWithEmailAndPassword(auth, loginForm.email, loginForm.password);
      }
      setView('index');
    } catch (error: any) {
      setAuthError(error.message);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const user = result.user;
      
      // Check if user exists in Firestore, if not create
      const userDoc = await getDoc(doc(db, 'users', user.uid));
      if (!userDoc.exists()) {
        await setDoc(doc(db, 'users', user.uid), {
          uid: user.uid,
          email: user.email,
          displayName: user.displayName || '',
          photoURL: user.photoURL || '',
          role: 'user',
          createdAt: serverTimestamp()
        });
      }
      setView('index');
    } catch (error: any) {
      setAuthError(error.message);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      setView('login');
    } catch (error: any) {
      console.error("Logout error:", error);
    }
  };
  
  // Utility for safe date display avoiding timezone shifts
  const displayDate = (dateStr: string | null | undefined, formatStr: string = 'MMMM do, yyyy') => {
    if (!dateStr) return '';
    try {
      // Treat YYYY-MM-DD as local date to prevent off-by-one errors in different timezones
      const [year, month, day] = dateStr.split('T')[0].split('-').map(Number);
      const date = new Date(year, month - 1, day);
      if (isNaN(date.getTime())) return 'Invalid Date';
      return format(date, formatStr);
    } catch (err) {
      return 'Invalid Date';
    }
  };

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    trainer_id: '',
    date: '',
    end_date: '',
    location: '',
    category_ids: [] as string[]
  });

  const [attendanceFormData, setAttendanceFormData] = useState({
    name: '',
    email: '',
    status: 'Present'
  });

  const [trainerFormData, setTrainerFormData] = useState({
    name: '',
    email: ''
  });

  const [reassignModal, setReassignModal] = useState<{
    isOpen: boolean;
    trainerToDelete: Trainer | null;
    targetTrainerId: string;
    trainingCount: number;
  }>({
    isOpen: false,
    trainerToDelete: null,
    targetTrainerId: '',
    trainingCount: 0
  });

  const [deleteModal, setDeleteModal] = useState<{
    isOpen: boolean;
    type: 'training' | 'trainer' | 'attendance';
    id: number;
    title: string;
  }>({
    isOpen: false,
    type: 'training',
    id: 0,
    title: ''
  });

  const [notification, setNotification] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);

  const showNotification = (message: string, type: 'success' | 'error' | 'info' = 'success') => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 5000);
  };

  // Fetch all data
  const fetchData = async (search = '', trainerPage = 1, categoryId = '', tSort = trainerSort, tOrder = trainerOrder) => {
    setLoading(true);
    try {
      let trainingUrl = `/api/trainings?search=${encodeURIComponent(search)}`;
      if (categoryId) trainingUrl += `&category_id=${categoryId}`;

      const [trainRes, catRes, trainerRes, allTrainersRes] = await Promise.all([
        fetch(trainingUrl),
        fetch('/api/categories'),
        fetch(`/api/trainers?page=${trainerPage}&limit=5&sort=${tSort}&order=${tOrder}&search=${encodeURIComponent(search)}`),
        fetch('/api/trainers?limit=1000&sort=name&order=ASC') // Fetch all for dropdowns
      ]);

      if (!trainRes.ok || !catRes.ok || !trainerRes.ok || !allTrainersRes.ok) {
        throw new Error('One or more requests failed');
      }

      const trainData = await trainRes.json();
      const catData = await catRes.json();
      const trainerData = await trainerRes.json();
      const allTrainersData = await allTrainersRes.json();
      
      setTrainings(trainData);
      setCategories(catData);
      setTrainers(trainerData.data);
      setAllTrainers(allTrainersData.data);
      setTrainerMeta(trainerData.meta);
    } catch (err) {
      console.error("Failed to fetch", err);
      showNotification('Failed to load data. Please try again.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const exportToCSV = () => {
    if (trainings.length === 0) {
      showNotification('No data to export', 'info');
      return;
    }

    const headers = ['Title', 'Trainer', 'Date', 'Location', 'Categories', 'Description'];
    const csvRows = [
      headers.join(','),
      ...trainings.map(t => {
        const categoriesStr = t.categories?.map(c => c.name).join('; ') || '';
        const row = [
          `"${t.title.replace(/"/g, '""')}"`,
          `"${t.trainer.replace(/"/g, '""')}"`,
          `"${new Date(t.date).toLocaleDateString()}"`,
          `"${t.location.replace(/"/g, '""')}"`,
          `"${categoriesStr.replace(/"/g, '""')}"`,
          `"${(t.description || '').replace(/"/g, '""')}"`
        ];
        return row.join(',');
      })
    ];

    const csvContent = csvRows.join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `training_sessions_${format(new Date(), 'yyyy-MM-dd')}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showNotification('CSV export started');
  };

  const fetchAttendance = async (trainingId: number) => {
    setAttendanceLoading(true);
    try {
      const res = await fetch(`/api/trainings/${trainingId}/attendance`);
      const data = await res.json();
      setAttendance(data);
    } catch (err) {
      console.error("Failed to fetch attendance", err);
    } finally {
      setAttendanceLoading(false);
    }
  };

  const fetchStats = async () => {
    setStatsLoading(true);
    try {
      const res = await fetch('/api/stats');
      if (!res.ok) throw new Error('Failed to fetch stats');
      const data = await res.json();
      setStats(data);
    } catch (err) {
      console.error("Failed to fetch stats", err);
      showNotification('Failed to load dashboard statistics', 'error');
    } finally {
      setStatsLoading(false);
    }
  };

  const fetchFeedback = async (trainingId: number) => {
    setFeedbackLoading(true);
    try {
      const res = await fetch(`/api/trainings/${trainingId}/feedback`);
      const data = await res.json();
      setFeedback(data);
    } catch (err) {
      console.error("Failed to fetch feedback", err);
    } finally {
      setFeedbackLoading(false);
    }
  };

  const handleFeedbackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTraining) return;

    try {
      const res = await fetch(`/api/trainings/${selectedTraining.id}/feedback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...feedbackFormData,
          attendance_id: feedbackFormData.attendance_id ? parseInt(feedbackFormData.attendance_id) : null
        })
      });
      if (res.ok) {
        fetchFeedback(selectedTraining.id);
        setFeedbackFormData({ rating: 5, comment: '', attendance_id: '' });
        showNotification('Feedback submitted successfully!');
        // Refresh trainings to get updated average rating
        fetchData(searchQuery, trainerMeta.page, selectedCategoryId);
      } else {
        const data = await res.json();
        showNotification(data.error || 'Failed to submit feedback', 'error');
      }
    } catch (err) {
      console.error(err);
      showNotification('An error occurred while submitting feedback', 'error');
    }
  };

  const handleAttendanceSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTraining) return;
    try {
      const res = await fetch(`/api/trainings/${selectedTraining.id}/attendance`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(attendanceFormData)
      });
      if (res.ok) {
        fetchAttendance(selectedTraining.id);
        fetchData(searchQuery, trainerMeta.page, selectedCategoryId);
        setAttendanceFormData({ name: '', email: '', status: 'Present' });
        showNotification('Attendance recorded successfully!');
      } else {
        const data = await res.json();
        showNotification(data.error || 'Failed to record attendance', 'error');
      }
    } catch (err) {
      console.error(err);
      showNotification('An error occurred while recording attendance', 'error');
    }
  };

  const handleAttendanceDelete = async (id: number, name: string = '') => {
    if (!deleteModal.isOpen) {
      setDeleteModal({ isOpen: true, type: 'attendance', id, title: name || 'this record' });
      return;
    }
    try {
      const res = await fetch(`/api/attendance/${id}`, { method: 'DELETE' });
      if (res.ok) {
        if (selectedTraining) fetchAttendance(selectedTraining.id);
        fetchData(searchQuery, trainerMeta.page, selectedCategoryId);
        showNotification('Attendance record removed');
        setDeleteModal({ ...deleteModal, isOpen: false });
      } else {
        const data = await res.json();
        showNotification(data.error || 'Failed to remove attendance record', 'error');
        setDeleteModal({ ...deleteModal, isOpen: false });
      }
    } catch (err) {
      console.error(err);
      showNotification('An error occurred while removing the attendance record', 'error');
      setDeleteModal({ ...deleteModal, isOpen: false });
    }
  };

  useEffect(() => {
    if (view === 'dashboard') {
      fetchStats();
    }
  }, [view]);

  useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      fetchData(searchQuery, trainerMeta.page, selectedCategoryId, trainerSort, trainerOrder);
    }, 300);

    return () => clearTimeout(delayDebounceFn);
  }, [searchQuery, trainerMeta.page, selectedCategoryId, trainerSort, trainerOrder]);

  useEffect(() => {
    if (view === 'show' && !selectedTraining && trainings.length > 0) {
      openShow(trainings[0]);
    }
  }, [view, selectedTraining, trainings]);

  // Trainer CRUD Handlers
  const handleTrainerCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/trainers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(trainerFormData)
      });
      if (res.ok) {
        fetchData();
        setView('trainers_index');
        setTrainerFormData({ name: '', email: '' });
        showNotification('Trainer successfully added!');
      } else {
        const data = await res.json();
        showNotification(data.error, 'error');
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleTrainerUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTrainer) return;
    try {
      const res = await fetch(`/api/trainers/${selectedTrainer.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(trainerFormData)
      });
      if (res.ok) {
        fetchData();
        setView('trainers_index');
        showNotification('Trainer successfully updated!');
      } else {
        const data = await res.json();
        showNotification(data.error || 'Failed to update trainer', 'error');
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleTrainerDelete = async (id: number, name: string, reassignTo?: string) => {
    if (!reassignTo && !deleteModal.isOpen) {
      setDeleteModal({ isOpen: true, type: 'trainer', id, title: name });
      return;
    }
    
    try {
      const url = `/api/trainers/${id}${reassignTo ? `?reassignTo=${reassignTo}` : ''}`;
      const res = await fetch(url, { method: 'DELETE' });
      
      if (res.ok) {
        setReassignModal({ isOpen: false, trainerToDelete: null, targetTrainerId: '', trainingCount: 0 });
        setDeleteModal({ ...deleteModal, isOpen: false });
        if (view === 'trainers_show') {
          setView('trainers_index');
          setSelectedTrainer(null);
        }
        fetchData(searchQuery, trainerMeta.page, selectedCategoryId);
        showNotification('Trainer successfully deleted!');
      } else {
        const data = await res.json();
        if (data.error === 'TRAINER_IN_USE') {
          setDeleteModal({ ...deleteModal, isOpen: false });
          const trainer = trainers.find(t => t.id === id) || allTrainers.find(t => t.id === id);
          setReassignModal({
            isOpen: true,
            trainerToDelete: trainer || null,
            targetTrainerId: '',
            trainingCount: data.count
          });
        } else {
          setDeleteModal({ ...deleteModal, isOpen: false });
          showNotification(data.error || 'Failed to delete trainer', 'error');
        }
      }
    } catch (err) {
      console.error(err);
      setDeleteModal({ ...deleteModal, isOpen: false });
      showNotification('An error occurred while deleting the trainer', 'error');
    }
  };

  const openTrainerEdit = (trainer: Trainer) => {
    setSelectedTrainer(trainer);
    setTrainerFormData({ name: trainer.name, email: trainer.email });
    setView('trainers_edit');
  };

  const openTrainerShow = async (trainer: Trainer) => {
    setSelectedTrainer(trainer);
    setView('trainers_show');
    setLoading(true);
    try {
      const res = await fetch(`/api/trainings?trainer_id=${trainer.id}`);
      const data = await res.json();
      setTrainerTrainings(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/trainings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });
      if (res.ok) {
        fetchData(searchQuery, trainerMeta.page, selectedCategoryId);
        setView('index');
        setFormData({ 
          title: '', 
          description: '', 
          trainer_id: '', 
          date: '', 
          end_date: '',
          location: '', 
          category_ids: []
        });
        showNotification('Training successfully created!');
      } else {
        const data = await res.json();
        showNotification(data.error || 'Failed to create training', 'error');
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleUpdate = async (e: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!selectedTraining) return;
    try {
      const res = await fetch(`/api/trainings/${selectedTraining.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });
      if (res.ok) {
        fetchData(searchQuery, trainerMeta.page, selectedCategoryId);
        setView('index');
        showNotification('Training successfully updated!');
      } else {
        const data = await res.json();
        showNotification(data.error || 'Failed to update training', 'error');
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleDelete = async (id: number, title: string) => {
    if (!deleteModal.isOpen) {
      setDeleteModal({ isOpen: true, type: 'training', id, title });
      return;
    }
    try {
      const url = `/api/trainings/${id}`;
      const res = await fetch(url, { method: 'DELETE' });
      if (res.ok) {
        setDeleteModal({ ...deleteModal, isOpen: false });
        if (view === 'show') {
          setView('index');
          setSelectedTraining(null);
        }
        fetchData(searchQuery, trainerMeta.page, selectedCategoryId);
        showNotification('Training successfully deleted!');
      } else {
        const data = await res.json();
        setDeleteModal({ ...deleteModal, isOpen: false });
        showNotification(data.error || 'Failed to delete training', 'error');
      }
    } catch (err) {
      console.error(err);
      setDeleteModal({ ...deleteModal, isOpen: false });
      showNotification('An error occurred while deleting the training', 'error');
    }
  };

  const openEdit = (training: Training) => {
    setSelectedTraining(training);
    setFormData({
      title: training.title,
      description: training.description || '',
      trainer_id: training.trainer_id?.toString() || '',
      date: format(parseISO(training.date), 'yyyy-MM-dd'),
      end_date: training.end_date ? format(parseISO(training.end_date), 'yyyy-MM-dd') : '',
      location: training.location,
      category_ids: training.categories?.map(c => c.id.toString()) || []
    });
    setView('edit');
  };

  const openShow = (training: Training) => {
    setSelectedTraining(training);
    setView('show');
    fetchAttendance(training.id);
    fetchFeedback(training.id);
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  if (!isLoggedIn) {
    return (
      <LoginPage
        isSignUp={isSignUp}
        authError={authError}
        authLoading={authLoading}
        loginForm={loginForm}
        showPassword={showPassword}
        onSubmit={handleAuth}
        onGoogleLogin={handleGoogleLogin}
        onToggleSignUp={() => setIsSignUp(!isSignUp)}
        onTogglePassword={() => setShowPassword(!showPassword)}
        onLoginFormChange={setLoginForm}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 font-sans">
      {/* Notifications */}
      <AnimatePresence>
        {notification && (
          <motion.div 
            initial={{ opacity: 0, y: -20, x: '-50%' }}
            animate={{ opacity: 1, y: 20, x: '-50%' }}
            exit={{ opacity: 0, y: -20, x: '-50%' }}
            className={`fixed top-4 left-1/2 z-50 px-6 py-3 rounded-2xl shadow-xl flex items-center gap-3 min-w-[320px] ${
              notification.type === 'success' ? 'bg-emerald-500 text-white' : 
              notification.type === 'error' ? 'bg-rose-500 text-white' : 
              'bg-indigo-500 text-white'
            }`}
          >
            <div className="flex-grow font-medium">{notification.message}</div>
            <button onClick={() => setNotification(null)} className="p-1 hover:bg-white/20 rounded-lg transition-colors">
              <Plus className="rotate-45" size={18} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Navigation */}
      <nav className="bg-white border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center">
            <div className="flex items-center gap-2 cursor-pointer" onClick={() => setView('index')}>
              <div className="bg-indigo-600 p-2 rounded-lg">
                <BookOpen className="text-white w-5 h-5" />
              </div>
              <span className="text-xl font-bold tracking-tight text-slate-800">Trainly</span>
            </div>
            <div className="flex items-center gap-6">
              <div className="flex items-center gap-1">
                <button 
                  onClick={() => setView('index')}
                  className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${view === 'index' ? 'text-indigo-600 bg-indigo-50' : 'text-slate-500 hover:text-slate-800'}`}
                >
                  Trainings
                </button>
                <button 
                  onClick={() => setView('trainers_index')}
                  className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${view === 'trainers_index' ? 'text-indigo-600 bg-indigo-50' : 'text-slate-500 hover:text-slate-800'}`}
                >
                  Trainers
                </button>
              </div>
              <button 
                onClick={() => {
                  if (view.startsWith('trainers')) {
                    setView('trainers_create');
                  } else {
                    setFormData({ 
                      title: '', 
                      description: '', 
                      trainer_id: '', 
                      date: '', 
                      end_date: '',
                      location: '', 
                      category_ids: []
                    });
                    setView('create');
                  }
                }}
                className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg font-medium transition-all flex items-center gap-2 shadow-sm"
              >
                <Plus size={18} />
                {view.startsWith('trainers') ? 'New Trainer' : 'New Training'}
              </button>
              <button 
                onClick={handleLogout}
                className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-all"
                title="Logout"
              >
                <LogOut size={20} />
              </button>
            </div>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <AnimatePresence mode="wait">
          {view === 'trainers_index' && (
            <motion.div 
              key="trainers_index"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
            >
              <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4">
                <div>
                  <h1 className="text-3xl font-bold text-slate-900">Trainer Management</h1>
                  <p className="text-slate-500 mt-1">Manage your team of professional trainers.</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {trainers.map(trainer => (
                  <motion.div 
                    key={trainer.id}
                    whileHover={{ y: -4 }}
                    className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm hover:shadow-md transition-all group relative overflow-hidden"
                  >
                    <div className="absolute top-0 left-0 w-1 h-full bg-indigo-600 opacity-0 group-hover:opacity-100 transition-opacity"></div>
                    <div className="flex items-center gap-4 mb-4">
                      <div className="w-12 h-12 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center font-bold text-lg shadow-inner">
                        {trainer.name.charAt(0)}
                      </div>
                      <div>
                        <h3 
                          onClick={() => openTrainerShow(trainer)}
                          className="font-bold text-slate-800 hover:text-indigo-600 cursor-pointer transition-colors text-lg"
                        >
                          {trainer.name}
                        </h3>
                        <p className="text-slate-500 text-sm flex items-center gap-1">
                          <User size={12} />
                          Professional Trainer
                        </p>
                      </div>
                    </div>
                    
                    <div className="space-y-2 mb-6">
                      <div className="flex items-center gap-2 text-sm text-slate-600">
                        <div className="w-6 h-6 rounded bg-slate-50 flex items-center justify-center text-slate-400">
                          <Search size={12} className="rotate-45" />
                        </div>
                        <span className="truncate">{trainer.email}</span>
                      </div>
                    </div>

                    <div className="flex gap-2 pt-4 border-t border-slate-50">
                      <button 
                        onClick={() => openTrainerShow(trainer)}
                        className="flex-1 bg-slate-50 hover:bg-indigo-50 text-slate-600 hover:text-indigo-600 py-2 rounded-xl text-sm font-bold transition-all"
                      >
                        View Profile
                      </button>
                      <button onClick={() => openTrainerEdit(trainer)} className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-xl transition-colors">
                        <Edit size={18} />
                      </button>
                      <button onClick={() => handleTrainerDelete(trainer.id, trainer.name)} className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-colors">
                        <Trash2 size={18} />
                      </button>
                    </div>
                  </motion.div>
                ))}
              </div>

              {/* Pagination Controls */}
              <div className="mt-8 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="text-sm text-slate-500 bg-white px-4 py-2 rounded-full border border-slate-200 shadow-sm">
                  Showing <span className="font-bold text-indigo-600">{trainers.length}</span> of <span className="font-bold text-slate-800">{trainerMeta.total}</span> trainers
                </div>
                <div className="flex items-center gap-1 bg-white p-1 rounded-2xl border border-slate-200 shadow-sm">
                  <button 
                    disabled={trainerMeta.page === 1}
                    onClick={() => setTrainerMeta({...trainerMeta, page: trainerMeta.page - 1})}
                    className="p-2 text-slate-600 hover:text-indigo-600 hover:bg-indigo-50 rounded-xl disabled:opacity-30 disabled:hover:bg-transparent transition-all"
                    title="Previous Page"
                  >
                    <ChevronLeft size={20} />
                  </button>
                  
                  {[...Array(trainerMeta.last_page)].map((_, i) => (
                    <button
                      key={i + 1}
                      onClick={() => setTrainerMeta({...trainerMeta, page: i + 1})}
                      className={`w-10 h-10 rounded-xl text-sm font-bold transition-all ${
                        trainerMeta.page === i + 1 
                          ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/30' 
                          : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'
                      }`}
                    >
                      {i + 1}
                    </button>
                  ))}

                  <button 
                    disabled={trainerMeta.page === trainerMeta.last_page}
                    onClick={() => setTrainerMeta({...trainerMeta, page: trainerMeta.page + 1})}
                    className="p-2 text-slate-600 hover:text-indigo-600 hover:bg-indigo-50 rounded-xl disabled:opacity-30 disabled:hover:bg-transparent transition-all"
                    title="Next Page"
                  >
                    <ArrowRight size={20} className="rotate-0" />
                  </button>
                </div>
              </div>
            </motion.div>
          )}

          {(view === 'trainers_create' || view === 'trainers_edit') && (
            <motion.div 
              key="trainer_form"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="max-w-xl mx-auto"
            >
              <button 
                onClick={() => setView('trainers_index')}
                className="flex items-center gap-2 text-slate-500 hover:text-slate-800 mb-6 transition-colors"
              >
                <ChevronLeft size={20} />
                Back to Trainers
              </button>
              
              <div className="bg-white border border-slate-200 rounded-3xl p-8 shadow-sm">
                <h2 className="text-2xl font-bold text-slate-900 mb-8">
                  {view === 'trainers_create' ? 'Add New Trainer' : 'Edit Trainer'}
                </h2>
                
                <form onSubmit={view === 'trainers_create' ? handleTrainerCreate : handleTrainerUpdate} className="space-y-6">
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-2">Full Name</label>
                    <input 
                      required
                      type="text" 
                      value={trainerFormData.name}
                      onChange={(e) => setTrainerFormData({...trainerFormData, name: e.target.value})}
                      placeholder="e.g. John Smith"
                      className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-2">Email Address</label>
                    <input 
                      required
                      type="email" 
                      value={trainerFormData.email}
                      onChange={(e) => setTrainerFormData({...trainerFormData, email: e.target.value})}
                      placeholder="e.g. john@example.com"
                      className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all"
                    />
                  </div>

                  <div className="pt-4 flex gap-4">
                    <button 
                      type="submit"
                      className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white py-3 rounded-xl font-bold shadow-lg shadow-indigo-500/20 transition-all"
                    >
                      {view === 'trainers_create' ? 'Save Trainer' : 'Update Trainer'}
                    </button>
                    <button 
                      type="button"
                      onClick={() => setView('trainers_index')}
                      className="px-6 py-3 rounded-xl border border-slate-200 font-semibold text-slate-600 hover:bg-slate-50 transition-all"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              </div>
            </motion.div>
          )}

          {view === 'trainers_show' && selectedTrainer && (
            <motion.div 
              key="trainer_profile"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
            >
              <button 
                onClick={() => setView('trainers_index')}
                className="flex items-center gap-2 text-slate-500 hover:text-slate-800 mb-6 transition-colors"
              >
                <ChevronLeft size={20} />
                Back to Trainers
              </button>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Profile Card */}
                <div className="lg:col-span-1">
                  <div className="bg-white border border-slate-200 rounded-3xl p-8 shadow-sm">
                    <div className="flex flex-col items-center text-center mb-8">
                      <div className="w-24 h-24 rounded-full bg-indigo-600 flex items-center justify-center text-white text-4xl font-bold mb-4 shadow-xl shadow-indigo-500/20">
                        {selectedTrainer.name.charAt(0)}
                      </div>
                      <h2 className="text-2xl font-bold text-slate-900">{selectedTrainer.name}</h2>
                      <p className="text-slate-500">{selectedTrainer.email}</p>
                    </div>

                    <div className="space-y-4 pt-6 border-t border-slate-100">
                      <div className="flex justify-between items-center text-sm">
                        <span className="text-slate-500 font-medium">Member Since</span>
                        <span className="text-slate-900 font-bold">
                          {new Date(selectedTrainer.created_at).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}
                        </span>
                      </div>
                      <div className="flex justify-between items-center text-sm">
                        <span className="text-slate-500 font-medium">Total Sessions</span>
                        <span className="text-indigo-600 font-bold">{trainerTrainings.length} Sessions</span>
                      </div>
                    </div>

                    <div className="mt-8 flex gap-3">
                      <button 
                        onClick={() => openTrainerEdit(selectedTrainer)}
                        className="flex-1 bg-slate-900 text-white py-3 rounded-xl font-bold hover:bg-slate-800 transition-all"
                      >
                        Edit Profile
                      </button>
                      <button 
                        onClick={() => handleTrainerDelete(selectedTrainer.id, selectedTrainer.name)}
                        className="px-4 text-red-600 hover:bg-red-50 rounded-xl transition-all flex items-center justify-center border border-red-100"
                        title="Delete Trainer"
                      >
                        <Trash2 size={20} />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Training Sessions */}
                <div className="lg:col-span-2">
                  <div className="bg-white border border-slate-200 rounded-3xl p-8 shadow-sm min-h-[400px]">
                    <h3 className="text-xl font-bold text-slate-900 mb-6 flex items-center gap-2">
                      <BookOpen className="text-indigo-600" size={20} />
                      Assigned Training Sessions
                    </h3>

                    {loading ? (
                      <div className="flex justify-center py-20">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
                      </div>
                    ) : trainerTrainings.length === 0 ? (
                      <div className="text-center py-20 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                        <CalendarIcon className="mx-auto text-slate-300 mb-4" size={48} />
                        <p className="text-slate-500 font-medium">No training sessions assigned yet.</p>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {trainerTrainings.map(t => (
                          <div 
                            key={t.id}
                            onClick={() => openShow(t)}
                            className="group p-5 border border-slate-100 rounded-3xl hover:border-indigo-200 hover:bg-indigo-50/30 transition-all cursor-pointer flex items-center justify-between"
                          >
                            <div className="flex-grow">
                              <div className="flex items-center gap-3 mb-1">
                                <h4 className="font-bold text-slate-900 group-hover:text-indigo-600 transition-colors">{t.title}</h4>
                                <div className="flex flex-wrap gap-1">
                                  {t.categories?.map(cat => (
                                    <span key={cat.id} className="text-[9px] font-bold uppercase tracking-wider bg-white px-2 py-0.5 rounded-full border border-slate-200 text-slate-500">
                                      {cat.name}
                                    </span>
                                  ))}
                                </div>
                              </div>
                              <div className="flex items-center gap-4 text-xs text-slate-500">
                                <div className="flex items-center gap-1">
                                  <CalendarIcon size={12} />
                                  {new Date(t.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                                </div>
                                <div className="flex items-center gap-1">
                                  <MapPin size={12} />
                                  {t.location}
                                </div>
                              </div>
                            </div>
                            <div className="w-10 h-10 rounded-full bg-slate-50 flex items-center justify-center text-slate-400 group-hover:bg-indigo-600 group-hover:text-white transition-all">
                              <ArrowRight size={18} />
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {(view === 'index' || view === 'calendar' || view === 'dashboard') && (
            <motion.div 
              key={view === 'dashboard' ? 'dashboard' : 'catalog'}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
            >
              <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4">
                <div>
                  <h1 className="text-3xl font-bold text-slate-900">
                    {view === 'dashboard' ? 'Performance Analytics' : 'Training Catalog'}
                  </h1>
                  <p className="text-slate-500 mt-1">
                    {view === 'dashboard' ? 'Real-time insights into training quality and organizational workload.' : 'Manage and monitor all scheduled training sessions.'}
                  </p>
                </div>
                <div className="flex flex-col md:flex-row gap-4 items-center">
                  <div className="flex items-center gap-1 bg-white p-1 rounded-2xl border border-slate-200 shadow-sm">
                    <button 
                      onClick={() => setView('index')}
                      className={`p-2 rounded-xl transition-all flex items-center gap-2 text-sm font-bold ${view === 'index' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/30' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'}`}
                      title="List View"
                    >
                      <LayoutGrid size={18} />
                      <span className="hidden sm:inline">List</span>
                    </button>
                    <button 
                      onClick={() => setView('calendar')}
                      className={`p-2 rounded-xl transition-all flex items-center gap-2 text-sm font-bold ${view === 'calendar' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/30' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'}`}
                      title="Calendar View"
                    >
                      <CalendarDays size={18} />
                      <span className="hidden sm:inline">Calendar</span>
                    </button>
                    <button 
                      onClick={() => setView('dashboard')}
                      className={`p-2 rounded-xl transition-all flex items-center gap-2 text-sm font-bold ${view === 'dashboard' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/30' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'}`}
                      title="Dashboard"
                    >
                      <LayoutDashboard size={18} />
                      <span className="hidden sm:inline">Dashboard</span>
                    </button>
                  </div>

                  {view !== 'dashboard' && (
                    <>
                      <button 
                        onClick={exportToCSV}
                        className="p-2.5 bg-white border border-slate-200 rounded-2xl text-slate-600 hover:text-indigo-600 hover:border-indigo-200 hover:bg-indigo-50 transition-all shadow-sm flex items-center gap-2 text-sm font-bold"
                        title="Export to CSV"
                      >
                        <Download size={18} />
                        <span className="hidden lg:inline">Export CSV</span>
                      </button>

                      {view === 'index' && (
                        <>
                          <div className="relative w-full md:w-auto">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
                            <input 
                              type="text" 
                              placeholder="Search trainings..." 
                              value={searchQuery}
                              onChange={(e) => setSearchQuery(e.target.value)}
                              className="pl-10 pr-4 py-2 bg-white border border-slate-200 rounded-xl w-full md:w-64 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
                            />
                          </div>
                          <select 
                            value={selectedCategoryId}
                            onChange={(e) => setSelectedCategoryId(e.target.value)}
                            className="px-4 py-2 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all text-sm w-full md:w-auto"
                          >
                            <option value="">All Categories</option>
                            {categories.map(c => (
                              <option key={c.id} value={c.id}>{c.name}</option>
                            ))}
                          </select>
                        </>
                      )}
                    </>
                  )}
                </div>
              </div>

              {view === 'calendar' ? (
                <CalendarView
                  currentMonth={currentMonth}
                  setCurrentMonth={setCurrentMonth}
                  searchQuery={searchQuery}
                  setSearchQuery={setSearchQuery}
                  selectedCategoryId={selectedCategoryId}
                  setSelectedCategoryId={setSelectedCategoryId}
                  categories={categories}
                  trainings={trainings}
                  onOpenTraining={openShow}
                />
              ) : view === 'dashboard' ? (
                <Dashboard statsLoading={statsLoading} stats={stats} />
              ) : (
                <>
                  {loading ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                      {[1, 2, 3, 4, 5, 6].map((i) => (
                        <div key={i} className="bg-white border border-slate-100 rounded-3xl p-6 animate-pulse">
                          <div className="flex justify-between items-start mb-5">
                            <div className="flex gap-1.5">
                              <div className="h-5 w-16 bg-slate-100 rounded-full"></div>
                              <div className="h-5 w-20 bg-slate-100 rounded-full"></div>
                            </div>
                            <div className="flex gap-1">
                              <div className="h-8 w-8 bg-slate-50 rounded-xl"></div>
                              <div className="h-8 w-8 bg-slate-50 rounded-xl"></div>
                            </div>
                          </div>
                          <div className="h-7 w-3/4 bg-slate-100 rounded-lg mb-3"></div>
                          <div className="space-y-2 mb-6">
                            <div className="h-4 w-full bg-slate-50 rounded"></div>
                            <div className="h-4 w-5/6 bg-slate-50 rounded"></div>
                          </div>
                          <div className="space-y-3 pt-5 border-t border-slate-50">
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-full bg-slate-50"></div>
                              <div className="h-4 w-24 bg-slate-50 rounded"></div>
                            </div>
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-full bg-slate-50"></div>
                              <div className="h-4 w-32 bg-slate-50 rounded"></div>
                            </div>
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-full bg-slate-50"></div>
                              <div className="h-4 w-28 bg-slate-50 rounded"></div>
                            </div>
                          </div>
                          <div className="mt-6 h-12 w-full bg-slate-50 rounded-xl"></div>
                        </div>
                      ))}
                    </div>
                  ) : trainings.length === 0 ? (
                    <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-12 text-center">
                      <div className="bg-slate-50 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4">
                        <BookOpen className="text-slate-400 w-8 h-8" />
                      </div>
                      <h3 className="text-lg font-semibold text-slate-800">No trainings found</h3>
                      <p className="text-slate-500 mb-6">Get started by creating your first training session.</p>
                      <button 
                        onClick={() => setView('create')}
                        className="inline-flex items-center gap-2 text-indigo-600 font-semibold hover:text-indigo-700"
                      >
                        Create Training <ArrowRight size={16} />
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                      {trainings.map((t) => (
                        <motion.div 
                          layoutId={`card-${t.id}`}
                          key={t.id} 
                          whileHover={{ y: -6, boxShadow: "0 25px 50px -12px rgba(79, 70, 229, 0.15)" }}
                          className="bg-white border border-slate-200 rounded-[2rem] p-7 hover:border-indigo-200 transition-all group flex flex-col h-full relative"
                        >
                          <div className="flex justify-between items-start mb-6">
                            <div className="flex flex-wrap gap-2">
                              <span className="bg-indigo-50 text-indigo-600 text-[10px] font-extrabold px-3 py-1.5 rounded-xl uppercase tracking-widest border border-indigo-100">
                                {t.categories && t.categories.length > 0 ? (
                                  t.categories.map(cat => cat.name).join(', ')
                                ) : (
                                  'General'
                                )}
                              </span>
                            </div>
                            <div className="flex gap-1.5 opacity-0 group-hover:opacity-100 transition-all translate-y-1 group-hover:translate-y-0">
                              <button onClick={(e) => { e.stopPropagation(); openEdit(t); }} className="p-2.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-2xl transition-colors bg-white border border-slate-100 shadow-sm" title="Edit">
                                <Edit size={16} />
                              </button>
                              <button onClick={(e) => { e.stopPropagation(); handleDelete(t.id, t.title); }} className="p-2.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-2xl transition-colors bg-white border border-slate-100 shadow-sm" title="Delete">
                                <Trash2 size={16} />
                              </button>
                            </div>
                          </div>

                          <div className="flex-grow">
                            <div className="flex items-center gap-2 mb-3">
                              {new Date(t.date) > new Date() ? (
                                <span className="flex items-center gap-1 text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-100">
                                  <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></div>
                                  Upcoming
                                </span>
                              ) : (
                                <span className="flex items-center gap-1 text-[10px] font-bold text-slate-500 bg-slate-50 px-2 py-0.5 rounded-full border border-slate-200">
                                  Completed
                                </span>
                              )}
                              {t.feedback_count && t.feedback_count > 0 ? (
                                <div className="flex items-center gap-1 text-[10px] font-bold text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-100">
                                  <Star size={10} className="fill-amber-500 text-amber-500" />
                                  {t.average_rating?.toFixed(1)} ({t.feedback_count})
                                </div>
                              ) : null}
                            </div>
                            <h3 
                              onClick={() => openShow(t)}
                              className="text-2xl font-black text-slate-900 mb-4 cursor-pointer hover:text-indigo-600 transition-colors leading-tight tracking-tight"
                            >
                              {t.title}
                            </h3>
                            <p className="text-slate-500 text-sm line-clamp-3 mb-8 leading-relaxed font-medium">
                              {t.description || "No description provided for this training session."}
                            </p>
                          </div>
                          
                          <div className="grid grid-cols-2 gap-y-6 gap-x-4 py-6 border-y border-slate-50 mb-6">
                            <div className="flex flex-col gap-1">
                              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Trainer</span>
                              <div className="flex items-center gap-2 text-sm font-bold text-slate-700">
                                <div className="w-6 h-6 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center text-[10px]">
                                  {t.trainer.charAt(0)}
                                </div>
                                <span className="truncate">{t.trainer}</span>
                              </div>
                            </div>
                            <div className="flex flex-col gap-1">
                              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Date</span>
                              <div className="flex items-center gap-2 text-sm font-bold text-slate-700">
                                <CalendarIcon size={14} className="text-indigo-500" />
                                <span>
                                  {displayDate(t.date, 'MMM d')}
                                  {t.end_date && ` - ${displayDate(t.end_date, 'MMM d')}`}
                                </span>
                              </div>
                            </div>
                            <div className="flex flex-col gap-1">
                              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Location</span>
                              <div className="flex items-center gap-2 text-sm font-bold text-slate-700">
                                <MapPin size={14} className="text-indigo-600" />
                                <span className="truncate">{t.location}</span>
                              </div>
                            </div>
                            <div className="flex flex-col gap-1">
                              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                                Participants
                              </span>
                              <div className="flex items-center gap-2 text-sm font-bold text-slate-700">
                                <Users size={14} className="text-indigo-600" />
                                <span>
                                  {t.attendance_count || 0}
                                </span>
                              </div>
                            </div>
                          </div>

                          <button 
                            onClick={() => openShow(t)}
                            className="w-full py-4 rounded-2xl bg-slate-900 text-white font-bold text-sm hover:bg-indigo-600 transition-all flex items-center justify-center gap-2 group/btn shadow-lg shadow-slate-900/10"
                          >
                            Explore Session
                            <ArrowRight size={16} className="transition-transform group-hover/btn:translate-x-1" />
                          </button>
                        </motion.div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </motion.div>
          )}

          {(view === 'create' || view === 'edit') && (
            <motion.div 
              key="form"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="max-w-2xl mx-auto"
            >
              <button 
                onClick={() => setView('index')}
                className="flex items-center gap-2 text-slate-500 hover:text-slate-800 mb-6 transition-colors"
              >
                <ChevronLeft size={20} />
                Back to List
              </button>
              
              <div className="bg-white border border-slate-200 rounded-3xl p-8 shadow-sm">
                <h2 className="text-2xl font-bold text-slate-900 mb-8">
                  {view === 'create' ? 'Create New Training' : 'Edit Training Session'}
                </h2>
                
                <form onSubmit={(e) => {
                  e.preventDefault();
                  if (view === 'create') {
                    handleCreate(e);
                  } else {
                    handleUpdate(e);
                  }
                }} className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="md:col-span-2">
                      <label className="block text-sm font-semibold text-slate-700 mb-2">Training Title</label>
                      <input 
                        required
                        type="text" 
                        value={formData.title}
                        onChange={(e) => setFormData({...formData, title: e.target.value})}
                        placeholder="e.g. Advanced React Patterns"
                        className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="md:col-span-2">
                      <label className="block text-sm font-semibold text-slate-700 mb-2">Categories</label>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {categories.map(c => (
                          <label key={c.id} className="flex items-center gap-2 p-3 border border-slate-200 rounded-xl cursor-pointer hover:bg-slate-50 transition-colors">
                            <input 
                              type="checkbox"
                              checked={(formData.category_ids || []).includes(c.id.toString())}
                              onChange={(e) => {
                                const id = c.id.toString();
                                if (e.target.checked) {
                                  setFormData({...formData, category_ids: [...formData.category_ids, id]});
                                } else {
                                  setFormData({...formData, category_ids: formData.category_ids.filter(cid => cid !== id)});
                                }
                              }}
                              className="w-4 h-4 text-indigo-600 rounded focus:ring-indigo-500"
                            />
                            <span className="text-sm text-slate-700">{c.name}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-2">Trainer</label>
                      <select 
                        required
                        value={formData.trainer_id}
                        onChange={(e) => setFormData({...formData, trainer_id: e.target.value})}
                        className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all bg-white"
                      >
                        <option value="">Select Trainer</option>
                        {allTrainers.map(t => (
                          <option key={t.id} value={t.id}>{t.name}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-2">Start Date</label>
                      <DatePicker
                        selected={formData.date ? parseISO(formData.date) : null}
                        onChange={(date: Date | null) => setFormData({...formData, date: date ? format(date, 'yyyy-MM-dd') : ''})}
                        dateFormat="yyyy-MM-dd"
                        className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all"
                        placeholderText="Select start date"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-2">End Date (Optional)</label>
                      <DatePicker
                        selected={formData.end_date ? parseISO(formData.end_date) : null}
                        onChange={(date: Date | null) => setFormData({...formData, end_date: date ? format(date, 'yyyy-MM-dd') : ''})}
                        dateFormat="yyyy-MM-dd"
                        className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all"
                        placeholderText="Select end date"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-2">Location</label>
                      <input 
                        required
                        type="text" 
                        value={formData.location}
                        onChange={(e) => setFormData({...formData, location: e.target.value})}
                        placeholder="e.g. Room 402 or Zoom"
                        className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all"
                      />
                    </div>
                  </div>

                  {/* Recurrence UI removed */}

                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-2">Description</label>
                    <textarea 
                      rows={4}
                      value={formData.description}
                      onChange={(e) => setFormData({...formData, description: e.target.value})}
                      placeholder="What will participants learn?"
                      className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all resize-none"
                    ></textarea>
                  </div>

                  <div className="pt-4 flex gap-4">
                    <button 
                      type="submit"
                      className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white py-3 rounded-xl font-bold shadow-lg shadow-indigo-500/20 transition-all"
                    >
                      {view === 'create' ? 'Save Training' : 'Update Training'}
                    </button>
                    <button 
                      type="button"
                      onClick={() => setView('index')}
                      className="px-6 py-3 rounded-xl border border-slate-200 font-semibold text-slate-600 hover:bg-slate-50 transition-all"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              </div>
            </motion.div>
          )}

          {view === 'show' && selectedTraining && (
            <motion.div 
              key="show"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="max-w-3xl mx-auto"
            >
              <button 
                onClick={() => setView('index')}
                className="flex items-center gap-2 text-slate-500 hover:text-slate-800 mb-6 transition-colors"
              >
                <ChevronLeft size={20} />
                Back to List
              </button>

              <div className="bg-white border border-slate-200 rounded-[2.5rem] overflow-hidden shadow-2xl shadow-indigo-500/5">
                <div className="h-64 bg-indigo-600 relative overflow-hidden group">
                  <div className="absolute inset-0 bg-[url('https://picsum.photos/seed/training/1200/600')] bg-cover bg-center opacity-40 group-hover:scale-105 transition-transform duration-700"></div>
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-900 via-slate-900/40 to-transparent"></div>
                  <div className="absolute bottom-8 left-10 right-10">
                    <div className="flex flex-wrap gap-2 mb-4">
                      <span className="bg-white/20 backdrop-blur-md text-white text-[10px] font-black px-3 py-1 rounded-lg uppercase tracking-widest border border-white/20">
                        {selectedTraining.categories && selectedTraining.categories.length > 0 
                          ? selectedTraining.categories.map(cat => cat.name).join(', ')
                          : 'General'}
                      </span>
                    </div>
                    <h1 className="text-4xl md:text-5xl font-black text-white mb-4 tracking-tight leading-tight">{selectedTraining.title}</h1>
                    <div className="flex flex-wrap items-center gap-6 text-indigo-100 text-sm font-bold">
                      <span className="flex items-center gap-2 bg-white/10 px-3 py-1.5 rounded-xl backdrop-blur-sm border border-white/10">
                        <User size={16} className="text-indigo-300" /> 
                        {selectedTraining.trainer}
                      </span>
                      <span className="flex items-center gap-2 bg-white/10 px-3 py-1.5 rounded-xl backdrop-blur-sm border border-white/10">
                        <CalendarIcon size={16} className="text-indigo-300" /> 
                        {displayDate(selectedTraining.date, 'EEEE, MMMM do, yyyy')}
                      </span>
                    </div>
                  </div>
                </div>
                
                <div className="p-10">
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
                    <div className="lg:col-span-2">
                      <div className="flex items-center gap-3 mb-6">
                        <div className="w-1.5 h-8 bg-indigo-600 rounded-full"></div>
                        <h3 className="text-2xl font-black text-slate-900 tracking-tight">Session Overview</h3>
                      </div>
                      <p className="text-slate-600 text-lg leading-relaxed whitespace-pre-wrap font-medium">
                        {selectedTraining.description || "Join us for this comprehensive training session designed to enhance your skills and knowledge in this domain. Our expert trainers will guide you through practical examples and theoretical frameworks."}
                      </p>
                      
                      <div className="mt-12 grid grid-cols-1 sm:grid-cols-2 gap-6">
                        <div className="bg-slate-50 p-6 rounded-[2rem] border border-slate-100 group hover:border-indigo-200 transition-all">
                          <div className="w-12 h-12 rounded-2xl bg-white shadow-sm flex items-center justify-center text-indigo-600 mb-4 group-hover:scale-110 transition-transform">
                            <MapPin size={24} />
                          </div>
                          <h4 className="text-sm font-black text-slate-400 uppercase tracking-widest mb-1">Venue / Platform</h4>
                          <p className="text-xl font-bold text-slate-900">{selectedTraining.location}</p>
                        </div>
                        <div className="bg-slate-50 p-6 rounded-[2rem] border border-slate-100 group hover:border-indigo-200 transition-all">
                          <div className="w-12 h-12 rounded-2xl bg-white shadow-sm flex items-center justify-center text-indigo-600 mb-4 group-hover:scale-110 transition-transform">
                            <CalendarIcon size={24} />
                          </div>
                          <h4 className="text-sm font-black text-slate-400 uppercase tracking-widest mb-1">Schedule</h4>
                          <p className="text-xl font-bold text-slate-900">
                            {displayDate(selectedTraining.date, 'MMM d, yyyy')}
                            {selectedTraining.end_date && ` - ${displayDate(selectedTraining.end_date, 'MMM d, yyyy')}`}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-6">
                      <div className="bg-indigo-600 p-8 rounded-[2.5rem] text-white shadow-xl shadow-indigo-500/20 relative overflow-hidden group">
                        <div className="absolute -right-4 -top-4 w-24 h-24 bg-white/10 rounded-full blur-2xl group-hover:scale-150 transition-transform duration-500"></div>
                        <h4 className="text-lg font-black mb-4 relative z-10">Quick Actions</h4>
                        <div className="space-y-3 relative z-10">
                          <button 
                            onClick={() => openEdit(selectedTraining)}
                            className="w-full flex items-center justify-center gap-3 bg-white text-indigo-600 py-4 rounded-2xl font-black hover:bg-indigo-50 transition-all shadow-lg"
                          >
                            <Edit size={20} /> Edit Session
                          </button>
                          <button 
                            onClick={() => handleDelete(selectedTraining.id, selectedTraining.title)}
                            className="w-full flex items-center justify-center gap-3 bg-indigo-700 text-white py-4 rounded-2xl font-black hover:bg-indigo-800 transition-all border border-indigo-500/30"
                          >
                            <Trash2 size={20} /> Delete Session
                          </button>
                        </div>
                      </div>

                      <div className="bg-white border border-slate-200 p-8 rounded-[2.5rem] shadow-sm">
                        <h4 className="text-sm font-black text-slate-400 uppercase tracking-widest mb-6">Trainer Information</h4>
                        <div className="flex items-center gap-4 mb-6">
                          <div className="w-16 h-16 rounded-2xl bg-indigo-100 text-indigo-600 flex items-center justify-center text-2xl font-black shadow-inner">
                            {selectedTraining.trainer.charAt(0)}
                          </div>
                          <div>
                            <p className="font-black text-slate-900 text-lg leading-tight">{selectedTraining.trainer}</p>
                            <p className="text-slate-500 text-sm font-bold">Lead Instructor</p>
                          </div>
                        </div>
                        <button 
                          onClick={() => {
                            const trainer = allTrainers.find(t => t.id === selectedTraining.trainer_id);
                            if (trainer) openTrainerShow(trainer);
                          }}
                          className="w-full py-3 rounded-xl border-2 border-slate-100 text-slate-600 font-bold text-sm hover:border-indigo-600 hover:text-indigo-600 transition-all"
                        >
                          View Full Profile
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Attendance Section */}
                  <div className="mt-12 pt-12 border-t border-slate-100">
                    <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4">
                      <div>
                        <h3 className="text-2xl font-black text-slate-900 tracking-tight">Attendance List</h3>
                        <p className="text-slate-500 font-medium">Track participants who attended this session.</p>
                      </div>
                      <div className="bg-indigo-50 px-4 py-2 rounded-2xl border border-indigo-100">
                        <span className="text-indigo-600 font-black">{attendance.length}</span>
                        <span className="text-indigo-400 text-sm font-bold ml-2 uppercase tracking-widest">Participants</span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                      {/* Attendance Form */}
                      <div className="lg:col-span-1">
                        <div className="bg-slate-50 p-6 rounded-[2rem] border border-slate-100">
                          <h4 className="text-sm font-black text-slate-900 uppercase tracking-widest mb-4">Add Participant</h4>
                          
                          <form onSubmit={handleAttendanceSubmit} className="space-y-4">
                              <div>
                                <input 
                                  required
                                  type="text" 
                                  placeholder="Full Name"
                                  value={attendanceFormData.name}
                                  onChange={(e) => setAttendanceFormData({...attendanceFormData, name: e.target.value})}
                                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all text-sm"
                                />
                              </div>
                              <div>
                                <input 
                                  type="email" 
                                  placeholder="Email (Optional)"
                                  value={attendanceFormData.email}
                                  onChange={(e) => setAttendanceFormData({...attendanceFormData, email: e.target.value})}
                                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all text-sm"
                                />
                              </div>
                              <button 
                                type="submit"
                                className="w-full bg-indigo-600 hover:bg-indigo-700 text-white py-2.5 rounded-xl font-bold text-sm transition-all shadow-lg shadow-indigo-500/20"
                              >
                                Mark Present
                              </button>
                            </form>
                          {/* Closing brace for the conditional removed */}
                        </div>
                      </div>

                      {/* Attendance Table */}
                      <div className="lg:col-span-2">
                        {attendanceLoading ? (
                          <div className="flex justify-center py-12">
                            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
                          </div>
                        ) : attendance.length === 0 ? (
                          <div className="text-center py-12 bg-white border border-dashed border-slate-200 rounded-[2rem]">
                            <User className="mx-auto text-slate-300 mb-3" size={32} />
                            <p className="text-slate-500 font-bold">No participants recorded yet.</p>
                          </div>
                        ) : (
                          <div className="bg-white border border-slate-200 rounded-[2rem] overflow-hidden">
                            <table className="w-full text-left border-collapse">
                              <thead>
                                <tr className="bg-slate-50 border-b border-slate-100">
                                  <th className="px-6 py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest">Participant</th>
                                  <th className="px-6 py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest">Status</th>
                                  <th className="px-6 py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Actions</th>
                                </tr>
                              </thead>
                              <tbody>
                                {attendance.map(record => (
                                  <tr key={record.id} className="border-b border-slate-50 hover:bg-slate-50/50 transition-colors group">
                                    <td className="px-6 py-4">
                                      <div className="flex items-center gap-3">
                                        <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center font-bold text-xs uppercase">
                                          {record.name.charAt(0)}
                                        </div>
                                        <div>
                                          <p className="font-bold text-slate-800 text-sm leading-tight">{record.name}</p>
                                          <p className="text-slate-400 text-[10px]">{record.email || 'No email'}</p>
                                        </div>
                                      </div>
                                    </td>
                                    <td className="px-6 py-4">
                                      <span className="bg-emerald-50 text-emerald-600 text-[10px] font-black px-2 py-0.5 rounded-full border border-emerald-100 uppercase tracking-widest">
                                        {record.status}
                                      </span>
                                    </td>
                                    <td className="px-6 py-4 text-right">
                                      <button 
                                        onClick={() => handleAttendanceDelete(record.id, record.name)}
                                        className="p-2 text-slate-300 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all opacity-0 group-hover:opacity-100"
                                      >
                                        <Trash2 size={14} />
                                      </button>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Feedback Section */}
                  <div className="mt-12 pt-12 border-t border-slate-100">


                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                      {/* Feedback Form (Only for past sessions) */}
                      <div className="lg:col-span-1">
                        {new Date(selectedTraining.date) <= new Date() ? (
                          <div className="bg-white p-6 rounded-[2rem] border border-slate-200 shadow-sm">
                            <h4 className="text-sm font-black text-slate-900 uppercase tracking-widest mb-4">Leave Feedback</h4>
                            <form onSubmit={handleFeedbackSubmit} className="space-y-4">
                              <div>
                                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Rating</label>
                                <div className="flex gap-2">
                                  {[1, 2, 3, 4, 5].map((star) => (
                                    <button
                                      key={star}
                                      type="button"
                                      onClick={() => setFeedbackFormData({...feedbackFormData, rating: star})}
                                      className="transition-transform active:scale-90"
                                    >
                                      <Star 
                                        size={24} 
                                        className={`${star <= feedbackFormData.rating ? 'fill-amber-500 text-amber-500' : 'text-slate-200 hover:text-amber-200'}`} 
                                      />
                                    </button>
                                  ))}
                                </div>
                              </div>
                              <div>
                                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Participant (Optional)</label>
                                <select
                                  value={feedbackFormData.attendance_id}
                                  onChange={(e) => setFeedbackFormData({...feedbackFormData, attendance_id: e.target.value})}
                                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all text-sm bg-white"
                                >
                                  <option value="">Anonymous</option>
                                  {attendance.map(a => (
                                    <option key={a.id} value={a.id}>{a.name}</option>
                                  ))}
                                </select>
                              </div>
                              <div>
                                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Comment</label>
                                <textarea 
                                  required
                                  rows={3}
                                  placeholder="How was the session?"
                                  value={feedbackFormData.comment}
                                  onChange={(e) => setFeedbackFormData({...feedbackFormData, comment: e.target.value})}
                                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all text-sm resize-none"
                                ></textarea>
                              </div>
                              <button 
                                type="submit"
                                className="w-full bg-amber-500 hover:bg-amber-600 text-white py-2.5 rounded-xl font-bold text-sm transition-all shadow-lg shadow-amber-500/20"
                              >
                                Submit Review
                              </button>
                            </form>
                          </div>
                        ) : (
                          <div className="bg-slate-50 p-6 rounded-[2rem] border border-dashed border-slate-200 text-center">

                            <p className="text-slate-500 text-sm font-bold">Feedback will be available after the session is completed.</p>
                          </div>
                        )}
                      </div>

                      {/* Feedback List */}
                      <div className="lg:col-span-2 space-y-4">
                        {feedbackLoading ? (
                          <div className="flex justify-center py-12">
                            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-amber-500"></div>
                          </div>
                        ) : feedback.length === 0 ? (
                          <div className="text-center py-12 bg-white border border-dashed border-slate-200 rounded-[2rem]">
                            <MessageSquare className="mx-auto text-slate-300 mb-3" size={32} />
                            <p className="text-slate-500 font-bold">No feedback received yet.</p>
                          </div>
                        ) : (
                          feedback.map(f => (
                            <div key={f.id} className="bg-white border border-slate-100 p-6 rounded-[2rem] shadow-sm hover:shadow-md transition-shadow">
                              <div className="flex justify-between items-start mb-3">
                                <div className="flex items-center gap-3">
                                  <div className="w-10 h-10 rounded-full bg-slate-50 flex items-center justify-center text-slate-400">
                                    <User size={20} />
                                  </div>
                                  <div>
                                    <p className="font-black text-slate-900 text-sm leading-tight">{f.participant_name || 'Anonymous Participant'}</p>
                                    <p className="text-slate-400 text-[10px] uppercase tracking-widest font-bold">{new Date(f.created_at).toLocaleDateString()}</p>
                                  </div>
                                </div>
                                <div className="flex gap-0.5">
                                  {[1, 2, 3, 4, 5].map(star => (
                                    <Star 
                                      key={star} 
                                      size={12} 
                                      className={`${star <= f.rating ? 'fill-amber-500 text-amber-500' : 'text-slate-100'}`} 
                                    />
                                  ))}
                                </div>
                              </div>
                              <p className="text-slate-600 text-sm leading-relaxed font-medium italic">
                                "{f.comment}"
                              </p>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Reassign Modal */}
      <AnimatePresence>
        {reassignModal.isOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-3xl p-8 max-w-md w-full shadow-2xl"
            >
              <h3 className="text-2xl font-bold text-slate-900 mb-4">Cannot Delete Trainer</h3>
              <p className="text-slate-600 mb-6 leading-relaxed">
                The trainer <span className="font-bold text-slate-900">"{reassignModal.trainerToDelete?.name}"</span> cannot be deleted because they are currently assigned to <span className="font-bold text-indigo-600">{reassignModal.trainingCount}</span> active training sessions.
              </p>
              
              <div className="bg-indigo-50 border border-indigo-100 rounded-2xl p-4 mb-6">
                <p className="text-sm text-indigo-700">
                  To proceed with deletion, you must reassign these sessions to another professional.
                </p>
              </div>

              <div className="mb-8">
                <label className="block text-sm font-semibold text-slate-700 mb-2">Reassign all sessions to:</label>
                <div className="space-y-3">
                  <select 
                    value={reassignModal.targetTrainerId}
                    onChange={(e) => setReassignModal({...reassignModal, targetTrainerId: e.target.value})}
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all bg-white"
                  >
                    <option value="">Select New Trainer</option>
                    {allTrainers
                      .filter(t => t.id !== reassignModal.trainerToDelete?.id)
                      .map(t => (
                        <option key={t.id} value={t.id}>{t.name}</option>
                      ))
                    }
                  </select>
                  
                  {allTrainers.find(t => t.name === 'Default Trainer' && t.id !== reassignModal.trainerToDelete?.id) && (
                    <button 
                      onClick={() => {
                        const defaultTrainer = allTrainers.find(t => t.name === 'Default Trainer');
                        if (defaultTrainer) {
                          setReassignModal({...reassignModal, targetTrainerId: defaultTrainer.id.toString()});
                        }
                      }}
                      className="text-xs text-indigo-600 font-semibold hover:underline"
                    >
                      Quick Select: Default Trainer
                    </button>
                  )}
                </div>
              </div>

              <div className="flex gap-4">
                <button 
                  disabled={!reassignModal.targetTrainerId || !reassignModal.trainerToDelete}
                  onClick={() => {
                    if (reassignModal.trainerToDelete) {
                      handleTrainerDelete(reassignModal.trainerToDelete.id, reassignModal.trainerToDelete.name, reassignModal.targetTrainerId);
                    }
                  }}
                  className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white py-3 rounded-xl font-bold shadow-lg shadow-indigo-500/20 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Reassign & Delete
                </button>
                <button 
                  onClick={() => setReassignModal({ ...reassignModal, isOpen: false })}
                  className="px-6 py-3 rounded-xl border border-slate-200 font-semibold text-slate-600 hover:bg-slate-50 transition-all"
                >
                  Cancel
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Recurrence Action Modal removed */}

      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {deleteModal.isOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="bg-white rounded-[2.5rem] p-10 max-w-md w-full shadow-2xl relative overflow-hidden"
            >
              <div className="absolute top-0 left-0 w-full h-2 bg-rose-500"></div>
              
              <div className="w-20 h-20 bg-rose-50 rounded-3xl flex items-center justify-center text-rose-500 mb-8 mx-auto">
                <Trash2 size={40} />
              </div>
              
              <h3 className="text-3xl font-black text-slate-900 mb-4 text-center tracking-tight">Confirm Deletion</h3>
              <p className="text-slate-500 mb-10 text-center leading-relaxed font-medium">
                Are you sure you want to delete <span className="font-bold text-slate-900">"{deleteModal.title}"</span>? This action is permanent and cannot be undone.
              </p>
              
              <div className="flex flex-col gap-3">
                <button 
                  onClick={() => {
                    if (deleteModal.type === 'training') handleDelete(deleteModal.id, deleteModal.title);
                    else if (deleteModal.type === 'trainer') handleTrainerDelete(deleteModal.id, deleteModal.title);
                    else if (deleteModal.type === 'attendance') handleAttendanceDelete(deleteModal.id, deleteModal.title);
                  }}
                  className="w-full bg-rose-500 hover:bg-rose-600 text-white py-4 rounded-2xl font-black transition-all shadow-lg shadow-rose-500/20"
                >
                  Yes, Delete Permanently
                </button>
                <button 
                  onClick={() => setDeleteModal({ ...deleteModal, isOpen: false })}
                  className="w-full py-4 rounded-2xl border-2 border-slate-100 text-slate-600 font-bold hover:bg-slate-50 transition-all"
                >
                  No, Keep It
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
