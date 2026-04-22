'use client';

import { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';
import { updateStreaksAndStats } from '@/lib/streak-utils';
import { Play, Pause, RotateCcw } from 'lucide-react';

interface Course {
  id: string;
  name: string;
  color: string;
}

interface Topic {
  id: string;
  title: string;
  course_id: string;
}

type TimerMode = 'pomodoro' | 'freeform';

export default function TimerPage() {
  const supabase = createClient();

  const [courses, setCourses] = useState<Course[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [selectedCourse, setSelectedCourse] = useState<string>('');
  const [selectedTopic, setSelectedTopic] = useState<string>('');
  const [timerMode, setTimerMode] = useState<TimerMode>('pomodoro');
  const [workDuration, setWorkDuration] = useState(25);
  const [breakDuration, setBreakDuration] = useState(5);
  const [timeLeft, setTimeLeft] = useState(25 * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [isWorkPhase, setIsWorkPhase] = useState(true);
  const [sessionsCompleted, setSessionsCompleted] = useState(0);

  useEffect(() => {
    fetchCourses();
  }, []);

  useEffect(() => {
    if (selectedCourse) {
      fetchTopics(selectedCourse);
    } else {
      setTopics([]);
      setSelectedTopic('');
    }
  }, [selectedCourse]);

  useEffect(() => {
    setTimeLeft(isWorkPhase ? workDuration * 60 : breakDuration * 60);
  }, [workDuration, breakDuration]);

  useEffect(() => {
    if (!isRunning) return;

    const interval = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          playNotification();
          if (timerMode === 'pomodoro') {
            setIsWorkPhase(!isWorkPhase);
            return !isWorkPhase ? breakDuration * 60 : workDuration * 60;
          } else {
            setIsRunning(false);
            saveSession();
            return 0;
          }
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [isRunning, isWorkPhase, workDuration, breakDuration, timerMode]);

  const fetchCourses = async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { data } = await supabase
        .from('courses')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at');

      setCourses(data || []);
    } catch (err) {
      console.error('Error fetching courses:', err);
    }
  };

  const fetchTopics = async (courseId: string) => {
    try {
      const { data } = await supabase
        .from('topics')
        .select('*')
        .eq('course_id', courseId)
        .order('order_index');

      setTopics(data || []);
    } catch (err) {
      console.error('Error fetching topics:', err);
    }
  };

  const playNotification = () => {
    const audioContext = new (window.AudioContext ||
      (window as any).webkitAudioContext)();
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();

    oscillator.connect(gain);
    gain.connect(audioContext.destination);

    oscillator.frequency.value = 1000;
    oscillator.type = 'sine';

    gain.gain.setValueAtTime(0.3, audioContext.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.5);

    oscillator.start(audioContext.currentTime);
    oscillator.stop(audioContext.currentTime + 0.5);
  };

  const saveSession = async () => {
    if (!selectedCourse) return;

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const now = new Date();
      const endTime = new Date(now.getTime() - timeLeft * 1000);
      const startTime = new Date(
        endTime.getTime() - (workDuration * 60 - timeLeft) * 1000
      );

      await supabase.from('study_sessions').insert([
        {
          user_id: user.id,
          course_id: selectedCourse,
          topic_id: selectedTopic || null,
          duration_minutes: workDuration,
          session_type: 'focus',
          started_at: startTime.toISOString(),
          ended_at: now.toISOString(),
        },
      ]);

      // Update streaks and stats
      await updateStreaksAndStats(supabase, user.id, selectedCourse, workDuration);
    } catch (err) {
      console.error('Error saving session:', err);
    }
  };

  const handleStopSession = async () => {
    setIsRunning(false);
    if (selectedCourse && timeLeft < workDuration * 60) {
      await saveSession();
      setSessionsCompleted((prev) => prev + 1);
      resetTimer();
    }
  };

  const resetTimer = () => {
    setIsWorkPhase(true);
    setTimeLeft(workDuration * 60);
    setTimeLeft(workDuration * 60);
    setIsRunning(false);
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs
      .toString()
      .padStart(2, '0')}`;
  };

  const canStartSession = selectedCourse && (timerMode === 'freeform' || true);

  return (
    <div>
      <h2 className="text-3xl font-bold text-gray-900 mb-8">Study Timer</h2>

      <div className="grid md:grid-cols-2 gap-8">
        {/* Timer Setup */}
        <div className="bg-white rounded-lg shadow p-8 space-y-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Course
            </label>
            <select
              value={selectedCourse}
              onChange={(e) => setSelectedCourse(e.target.value)}
              disabled={isRunning}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">Select a course...</option>
              {courses.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.name}
                </option>
              ))}
            </select>
          </div>

          {selectedCourse && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Topic (Optional)
              </label>
              <select
                value={selectedTopic}
                onChange={(e) => setSelectedTopic(e.target.value)}
                disabled={isRunning}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">All topics</option>
                {topics.map((topic) => (
                  <option key={topic.id} value={topic.id}>
                    {topic.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="border-t pt-6">
            <h3 className="font-semibold text-gray-900 mb-4">Timer Mode</h3>
            <div className="space-y-4">
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="radio"
                  value="pomodoro"
                  checked={timerMode === 'pomodoro'}
                  onChange={(e) => {
                    setTimerMode(e.target.value as TimerMode);
                    setIsWorkPhase(true);
                    resetTimer();
                  }}
                  disabled={isRunning}
                />
                <span className="text-gray-700">Pomodoro (Focus/Break cycles)</span>
              </label>

              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="radio"
                  value="freeform"
                  checked={timerMode === 'freeform'}
                  onChange={(e) => {
                    setTimerMode(e.target.value as TimerMode);
                    resetTimer();
                  }}
                  disabled={isRunning}
                />
                <span className="text-gray-700">Freeform (Manual start/stop)</span>
              </label>
            </div>
          </div>

          {timerMode === 'pomodoro' && (
            <div className="border-t pt-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Focus Duration (minutes)
                </label>
                <input
                  type="number"
                  value={workDuration}
                  onChange={(e) => setWorkDuration(Math.max(1, parseInt(e.target.value) || 1))}
                  disabled={isRunning}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Break Duration (minutes)
                </label>
                <input
                  type="number"
                  value={breakDuration}
                  onChange={(e) => setBreakDuration(Math.max(1, parseInt(e.target.value) || 1))}
                  disabled={isRunning}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
          )}
        </div>

        {/* Timer Display */}
        <div className="bg-white rounded-lg shadow p-8 flex flex-col items-center justify-center space-y-8">
          <div className="text-center">
            {selectedCourse && (
              <>
                <p className="text-gray-600 mb-4">
                  {timerMode === 'pomodoro'
                    ? isWorkPhase
                      ? '🎯 Focus Time'
                      : '☕ Break Time'
                    : '⏱️ Study Session'}
                </p>

                <div className="text-7xl font-bold font-mono text-blue-600 mb-8 tracking-tight">
                  {formatTime(timeLeft)}
                </div>

                <div className="flex gap-4 justify-center mb-8">
                  <button
                    onClick={() => setIsRunning(!isRunning)}
                    className="flex items-center gap-2 px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg transition"
                  >
                    {isRunning ? (
                      <>
                        <Pause size={20} /> Pause
                      </>
                    ) : (
                      <>
                        <Play size={20} /> Start
                      </>
                    )}
                  </button>

                  {isRunning && (
                    <button
                      onClick={handleStopSession}
                      className="px-6 py-3 bg-red-600 hover:bg-red-700 text-white font-medium rounded-lg transition"
                    >
                      Stop & Save
                    </button>
                  )}

                  {!isRunning && timeLeft < (isWorkPhase ? workDuration * 60 : breakDuration * 60) && (
                    <button
                      onClick={resetTimer}
                      className="flex items-center gap-2 px-6 py-3 bg-gray-600 hover:bg-gray-700 text-white font-medium rounded-lg transition"
                    >
                      <RotateCcw size={20} /> Reset
                    </button>
                  )}
                </div>

                {timerMode === 'pomodoro' && (
                  <p className="text-sm text-gray-600">
                    Completed sessions: {sessionsCompleted}
                  </p>
                )}
              </>
            )}

            {!selectedCourse && (
              <div className="text-gray-600 text-lg">
                Select a course to start studying
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
