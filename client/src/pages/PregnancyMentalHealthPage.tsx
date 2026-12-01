import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  Smile,
  Heart,
  PhoneCall,
  Sparkles,
  BookOpen,
  Calendar,
  AlertCircle,
  CheckCircle2,
  Play,
  RotateCcw,
  Shield,
  HelpCircle,
} from 'lucide-react';

interface PregnancyMentalHealthPageProps {
  onNavigate: (tab: string) => void;
}

interface MoodEntry {
  id: string;
  mood: string;
  emoji: string;
  notes: string;
  date: string;
}

const MOOD_OPTIONS = [
  { label: 'Calm & Content', emoji: '🌸', color: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  { label: 'Joyful & Excited', emoji: '✨', color: 'bg-amber-50 text-amber-800 border-amber-200' },
  { label: 'Fatigued & Low', emoji: '🌙', color: 'bg-slate-100 text-slate-800 border-slate-300' },
  { label: 'Anxious / Restless', emoji: '🌧️', color: 'bg-rose-50 text-rose-800 border-rose-200' },
  { label: 'Overwhelmed', emoji: '🌪️', color: 'bg-purple-50 text-purple-800 border-purple-200' },
];

export const PregnancyMentalHealthPage: React.FC<PregnancyMentalHealthPageProps> = ({
  onNavigate,
}) => {
  const { user } = useAuth();
  const profile = user?.profile;

  const [selectedMood, setSelectedMood] = useState(MOOD_OPTIONS[0].label);
  const [journalNote, setJournalNote] = useState('');
  const [moodEntries, setMoodEntries] = useState<MoodEntry[]>(() => {
    try {
      const saved = localStorage.getItem('careerbridge_pregnancy_moods');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // 4-7-8 Breathing Guide State
  const [breathingActive, setBreathingActive] = useState(false);
  const [breathStage, setBreathStage] = useState<'Inhale (4s)' | 'Hold (7s)' | 'Exhale (8s)'>('Inhale (4s)');
  const [breathCounter, setBreathCounter] = useState(4);

  useEffect(() => {
    localStorage.setItem('careerbridge_pregnancy_moods', JSON.stringify(moodEntries));
  }, [moodEntries]);

  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (breathingActive) {
      timer = setInterval(() => {
        setBreathCounter((prev) => {
          if (prev > 1) return prev - 1;
          if (breathStage === 'Inhale (4s)') {
            setBreathStage('Hold (7s)');
            return 7;
          } else if (breathStage === 'Hold (7s)') {
            setBreathStage('Exhale (8s)');
            return 8;
          } else {
            setBreathStage('Inhale (4s)');
            return 4;
          }
        });
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [breathingActive, breathStage]);

  const handleSaveMood = (e: React.FormEvent) => {
    e.preventDefault();
    const opt = MOOD_OPTIONS.find((m) => m.label === selectedMood) || MOOD_OPTIONS[0];
    const newEntry: MoodEntry = {
      id: Date.now().toString(),
      mood: selectedMood,
      emoji: opt.emoji,
      notes: journalNote.trim(),
      date: new Date().toLocaleDateString('en-CA'),
    };
    setMoodEntries((prev) => [newEntry, ...prev]);
    setJournalNote('');
  };

  return (
    <div className="space-y-6 animate-fade-in pb-12">
      {/* Header Banner */}
      <div className="relative overflow-hidden p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-[#243B5A] via-[#1B2E46] to-[#A84F70] text-white shadow-xl">
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold backdrop-blur-md mb-3 border border-white/20">
              <Smile className="w-3.5 h-3.5 text-[#F8E8ED]" />
              <span>Maternal Mental Wellbeing Space</span>
            </div>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Emotional Health, Stress Reduction & Support
            </h1>
            <p className="mt-1.5 text-sm text-[#E8F0F8] max-w-2xl">
              Nurture your mental wellness, track hormonal shifts with private journaling, and access 24x7 verified maternal counseling resources.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('pregnancy-wellness')}
            className="px-4 py-2 rounded-xl bg-white text-[#243B5A] font-bold text-xs hover:bg-[#F8E8ED] transition-all flex items-center gap-1.5 shrink-0 shadow-sm"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#A84F70]" />
            <span>Nutrition & Wellness</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Mood Tracker & Breathing */}
        <div className="lg:col-span-2 space-y-6">
          {/* Daily Mood Check-In */}
          <div className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs space-y-4">
            <div>
              <h3 className="font-serif text-base font-bold text-[#243B5A]">Daily Emotional Check-in</h3>
              <p className="text-xs text-[#525666]">Private reflections strictly protected from external eyes</p>
            </div>

            <div className="flex flex-wrap gap-2">
              {MOOD_OPTIONS.map((m) => (
                <button
                  key={m.label}
                  type="button"
                  onClick={() => setSelectedMood(m.label)}
                  className={`px-3.5 py-2 rounded-2xl text-xs font-bold border transition-all flex items-center gap-1.5 ${
                    selectedMood === m.label
                      ? 'bg-[#243B5A] text-white border-[#243B5A] shadow-xs'
                      : 'bg-[#FFFCFA] text-[#243B5A] border-[#E9E4E5] hover:border-[#A84F70]'
                  }`}
                >
                  <span>{m.emoji}</span>
                  <span>{m.label}</span>
                </button>
              ))}
            </div>

            <form onSubmit={handleSaveMood} className="space-y-3">
              <textarea
                rows={3}
                placeholder="How are you feeling today? Any worries about checkups, work, sleep or hormones?"
                value={journalNote}
                onChange={(e) => setJournalNote(e.target.value)}
                className="w-full p-3 rounded-2xl border border-[#E9E4E5] bg-[#FFFCFA] text-xs text-[#243B5A]"
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#A84F70] text-white font-bold text-xs hover:bg-[#8E3F5C] transition-colors"
                >
                  Save Reflection
                </button>
              </div>
            </form>

            {moodEntries.length > 0 && (
              <div className="pt-3 border-t border-[#E9E4E5] space-y-2">
                <h4 className="text-xs font-bold text-[#243B5A]">Recent Journal Entries</h4>
                <div className="space-y-2">
                  {moodEntries.slice(0, 3).map((item) => (
                    <div
                      key={item.id}
                      className="p-3 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-[#243B5A]">
                          {item.emoji} {item.mood}
                        </span>
                        <span className="text-[10px] text-[#525666]">{item.date}</span>
                      </div>
                      {item.notes && <p className="text-[#525666] text-[11px]">{item.notes}</p>}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Interactive Guided Breathing */}
          <div className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-serif text-base font-bold text-[#243B5A]">
                  4-7-8 Parasympathetic Relaxation Exercise
                </h3>
                <p className="text-xs text-[#525666]">
                  Reduces cortisol, stabilizes blood pressure, and calms pre-natal anxiety.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setBreathingActive((prev) => !prev);
                  setBreathStage('Inhale (4s)');
                  setBreathCounter(4);
                }}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                  breathingActive
                    ? 'bg-rose-50 text-rose-700 border border-rose-200'
                    : 'bg-[#243B5A] text-white hover:bg-[#1B2E46]'
                }`}
              >
                {breathingActive ? <RotateCcw className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{breathingActive ? 'Stop Exercise' : 'Start 2-Minute Breathing'}</span>
              </button>
            </div>

            <div className="p-8 rounded-3xl bg-gradient-to-b from-[#F8E8ED]/30 to-white border border-[#D58AA0]/30 text-center flex flex-col items-center justify-center">
              <div
                className={`w-32 h-32 rounded-full border-4 flex flex-col items-center justify-center transition-all duration-1000 ${
                  breathingActive
                    ? 'scale-110 border-[#A84F70] bg-[#F8E8ED]'
                    : 'border-[#E9E4E5] bg-white'
                }`}
              >
                <div className="text-2xl font-bold font-serif text-[#243B5A]">
                  {breathingActive ? breathCounter : '4-7-8'}
                </div>
                <div className="text-[10px] font-semibold text-[#A84F70]">
                  {breathingActive ? breathStage : 'Press Start'}
                </div>
              </div>
              <p className="text-xs text-[#525666] mt-4 max-w-sm">
                Inhale gently through your nose for 4 seconds, hold gently for 7 seconds, and exhale slowly through your mouth for 8 seconds.
              </p>
            </div>
          </div>
        </div>

        {/* Right Col: Verified Helplines & Resources */}
        <div className="space-y-6">
          <div className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs space-y-4">
            <h3 className="font-serif text-base font-bold text-[#243B5A]">Verified Support Helplines</h3>
            <p className="text-xs text-[#525666]">24x7 confidential maternal crisis lines in India</p>

            <div className="space-y-3">
              <div className="p-3.5 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs text-[#243B5A]">Tele-MANAS (Govt of India)</span>
                  <span className="text-[10px] bg-emerald-50 text-emerald-700 font-bold px-1.5 py-0.5 rounded">Toll-Free</span>
                </div>
                <p className="text-[11px] text-[#525666]">National 24x7 tele-mental health support</p>
                <a href="tel:14416" className="font-bold text-xs text-[#A84F70] hover:underline flex items-center gap-1 pt-1">
                  <PhoneCall className="w-3 h-3" /> 14416 / 1800 891 4416
                </a>
              </div>

              <div className="p-3.5 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs text-[#243B5A]">Vandrevala Foundation</span>
                  <span className="text-[10px] bg-emerald-50 text-emerald-700 font-bold px-1.5 py-0.5 rounded">24x7</span>
                </div>
                <p className="text-[11px] text-[#525666]">Free professional counseling & anxiety support</p>
                <a href="tel:9999666555" className="font-bold text-xs text-[#A84F70] hover:underline flex items-center gap-1 pt-1">
                  <PhoneCall className="w-3 h-3" /> +91 9999 666 555
                </a>
              </div>

              <div className="p-3.5 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs text-[#243B5A]">NIMHANS Perinatal Psychiatry</span>
                  <span className="text-[10px] bg-[#E8F0F8] text-[#243B5A] font-bold px-1.5 py-0.5 rounded">Specialist</span>
                </div>
                <p className="text-[11px] text-[#525666]">Dedicated maternal & postpartum wellness clinic</p>
                <a href="tel:08026995000" className="font-bold text-xs text-[#A84F70] hover:underline flex items-center gap-1 pt-1">
                  <PhoneCall className="w-3 h-3" /> 080-2699-5000
                </a>
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-[11px] text-amber-800 space-y-1">
              <div className="font-bold flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5" /> Clinical Notice
              </div>
              <p>
                This module offers self-care guidance and does not provide formal medical diagnoses. If you experience severe distress, please contact a healthcare practitioner immediately.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

