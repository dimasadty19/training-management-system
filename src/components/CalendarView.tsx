import { useMemo, useState } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, Clock, MapPin, Search, User } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek,
  subMonths,
} from 'date-fns';
import { CATEGORY_COLORS } from '../constants/trainingUi';
import { Category, Training } from '../types';

interface CalendarViewProps {
  currentMonth: Date;
  setCurrentMonth: (next: Date) => void;
  searchQuery: string;
  setSearchQuery: (next: string) => void;
  selectedCategoryId: string;
  setSelectedCategoryId: (next: string) => void;
  categories: Category[];
  trainings: Training[];
  onOpenTraining: (training: Training) => void;
}

export default function CalendarView({
  currentMonth,
  setCurrentMonth,
  searchQuery,
  setSearchQuery,
  selectedCategoryId,
  setSelectedCategoryId,
  categories,
  trainings,
  onOpenTraining,
}: CalendarViewProps) {
  const [hoveredTraining, setHoveredTraining] = useState<Training | null>(null);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(monthStart);
  const startDate = startOfWeek(monthStart);
  const endDate = endOfWeek(monthEnd);

  const calendarDays = eachDayOfInterval({
    start: startDate,
    end: endDate,
  });

  const trainingsByDay = useMemo(() => {
    const map: Record<string, Training[]> = {};
    trainings.forEach((t) => {
      if (!t.date) return;
      try {
        const dateKey = t.date.split('T')[0];
        if (!map[dateKey]) map[dateKey] = [];
        map[dateKey].push(t);
      } catch (err) {
        console.error('Calendar mapping error:', err);
      }
    });
    return map;
  }, [trainings]);

  return (
    <div className="bg-white border border-slate-200 rounded-3xl overflow-hidden shadow-sm">
      <div className="flex items-center justify-between p-6 border-b border-slate-100 bg-slate-50/50">
        <div className="flex items-center gap-4">
          <h2 className="text-2xl font-bold text-slate-800 tracking-tight">{format(currentMonth, 'MMMM yyyy')}</h2>
          <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-slate-200 shadow-sm">
            <button
              onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}
              className="p-2 text-slate-600 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all"
            >
              <ChevronLeft size={20} />
            </button>
            <button
              onClick={() => setCurrentMonth(new Date())}
              className="px-3 py-1 text-xs font-bold text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all"
            >
              Today
            </button>
            <button
              onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
              className="p-2 text-slate-600 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all"
            >
              <ChevronRight size={20} />
            </button>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
            <input
              type="text"
              placeholder="Search by title or trainer..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 pr-4 py-2 bg-white border border-slate-200 rounded-xl w-48 lg:w-64 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all text-sm"
            />
          </div>
          <select
            value={selectedCategoryId}
            onChange={(e) => setSelectedCategoryId(e.target.value)}
            className="px-4 py-2 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all text-sm"
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <div className="flex items-center gap-2 px-3 py-1.5 bg-emerald-50 text-emerald-700 rounded-full text-xs font-bold border border-emerald-100">
            <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></div>
            {trainings.length} Sessions
          </div>
        </div>
      </div>

      <div className="grid grid-cols-7 border-b border-slate-100">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
          <div key={day} className="py-3 text-center text-xs font-bold text-slate-400 uppercase tracking-wider">
            {day}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7">
        {calendarDays.map((day, i) => {
          const dateKey = format(day, 'yyyy-MM-dd');
          const dayTrainings = trainingsByDay[dateKey] || [];
          const isCurrentMonth = isSameMonth(day, monthStart);
          const isToday = isSameDay(day, new Date());

          return (
            <div
              key={i}
              className={`min-h-[140px] border-r border-b border-slate-100 p-2 transition-colors ${
                !isCurrentMonth ? 'bg-slate-50/30' : 'bg-white'
              } ${isToday ? 'bg-indigo-50/20' : ''}`}
            >
              <div className="flex justify-between items-start mb-2">
                <span
                  className={`text-sm font-bold w-7 h-7 flex items-center justify-center rounded-full transition-all ${
                    isToday
                      ? 'bg-indigo-600 text-white shadow-md shadow-indigo-200'
                      : isCurrentMonth
                        ? 'text-slate-700'
                        : 'text-slate-300'
                  }`}
                >
                  {format(day, 'd')}
                </span>
              </div>
              <div className="space-y-1">
                {dayTrainings.map((t) => {
                  const primaryCategory = t.categories?.[0]?.name || 'default';
                  const colors = CATEGORY_COLORS[primaryCategory] || CATEGORY_COLORS.default;

                  return (
                    <motion.div
                      key={t.id}
                      whileHover={{ scale: 1.02 }}
                      onClick={() => onOpenTraining(t)}
                      onMouseEnter={(e) => {
                        setHoveredTraining(t);
                        setTooltipPos({ x: e.clientX, y: e.clientY });
                      }}
                      onMouseMove={(e) => {
                        setTooltipPos({ x: e.clientX, y: e.clientY });
                      }}
                      onMouseLeave={() => setHoveredTraining(null)}
                      className={`px-2 py-1.5 ${colors.bg} border ${colors.border} rounded-lg shadow-sm cursor-pointer hover:shadow-md transition-all group overflow-hidden relative`}
                    >
                      <div className={`absolute left-0 top-0 w-1 h-full ${colors.accent}`}></div>
                      <p className={`text-[10px] font-bold ${colors.text} truncate group-hover:text-indigo-600`}>{t.title}</p>
                      <div className="flex items-center gap-1 mt-0.5">
                        <MapPin size={8} className="text-slate-400" />
                        <span className="text-[8px] text-slate-500 truncate">{t.location}</span>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      <AnimatePresence>
        {hoveredTraining && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 10 }}
            style={{
              position: 'fixed',
              left: tooltipPos.x + 15,
              top: tooltipPos.y + 15,
              zIndex: 100,
            }}
            className="bg-slate-900 text-white p-4 rounded-2xl shadow-2xl min-w-[240px] pointer-events-none"
          >
            <div className="flex items-center gap-2 mb-2">
              <div className="w-2 h-2 rounded-full bg-indigo-400 animate-pulse"></div>
              <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Session Details</span>
            </div>
            <h4 className="font-black text-sm mb-1 leading-tight">{hoveredTraining.title}</h4>
            <p className="text-xs text-slate-400 mb-3 line-clamp-2">{hoveredTraining.description}</p>

            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-[10px] font-bold text-slate-300">
                <User size={10} className="text-indigo-400" />
                {hoveredTraining.trainer}
              </div>
              <div className="flex items-center gap-2 text-[10px] font-bold text-slate-300">
                <MapPin size={10} className="text-indigo-400" />
                {hoveredTraining.location}
              </div>
              <div className="flex items-center gap-2 text-[10px] font-bold text-slate-300">
                <Clock size={10} className="text-indigo-400" />
                {format(parseISO(hoveredTraining.date), 'HH:mm')}
              </div>
            </div>

            {hoveredTraining.categories.length > 0 && (
              <div className="mt-3 pt-3 border-t border-white/10 flex flex-wrap gap-1">
                {hoveredTraining.categories.map((c) => (
                  <span key={c.id} className="px-2 py-0.5 bg-white/10 rounded-full text-[8px] font-black uppercase tracking-widest">
                    {c.name}
                  </span>
                ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
