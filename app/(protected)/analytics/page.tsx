'use client';

import { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { AlertCircle, TrendingUp } from 'lucide-react';

interface Course {
  id: string;
  name: string;
  color: string;
  target_weekly_hours: number;
}

interface StudySession {
  id: string;
  course_id: string;
  duration_minutes: number;
  started_at: string;
}

interface WeeklyData {
  day: string;
  [key: string]: string | number;
}

interface CourseStats {
  courseId: string;
  courseName: string;
  color: string;
  targetHours: number;
  weeklyHours: number;
  totalHours: number;
  lastStudied: string | null;
  sessionsCount: number;
}

export default function AnalyticsPage() {
  const supabase = createClient();

  const [courses, setCourses] = useState<Course[]>([]);
  const [sessions, setSessions] = useState<StudySession[]>([]);
  const [loading, setLoading] = useState(true);
  const [courseStats, setCourseStats] = useState<CourseStats[]>([]);
  const [weeklyData, setWeeklyData] = useState<WeeklyData[]>([]);
  const [totalHours, setTotalHours] = useState(0);
  const [neglectedCourses, setNeglectedCourses] = useState<CourseStats[]>([]);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      // Fetch courses
      const { data: coursesData } = await supabase
        .from('courses')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at');

      setCourses(coursesData || []);

      // Fetch sessions for the past 30 days
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

      const { data: sessionsData } = await supabase
        .from('study_sessions')
        .select('*')
        .eq('user_id', user.id)
        .gte('started_at', thirtyDaysAgo.toISOString())
        .order('started_at', { ascending: false });

      setSessions(sessionsData || []);

      processData(coursesData || [], sessionsData || []);
    } catch (err) {
      console.error('Error fetching data:', err);
    } finally {
      setLoading(false);
    }
  };

  const processData = (coursesData: Course[], sessionsData: StudySession[]) => {
    // Calculate weekly data (last 7 days)
    const weeklyMap: WeeklyData[] = [];
    for (let i = 6; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const dayName = date.toLocaleDateString('en-US', { weekday: 'short' });
      const dateStr = date.toISOString().split('T')[0];

      const dayData: WeeklyData = { day: dayName };

      coursesData.forEach((course) => {
        const dayHours = sessionsData
          .filter(
            (s) =>
              s.course_id === course.id &&
              s.started_at.startsWith(dateStr)
          )
          .reduce((sum, s) => sum + s.duration_minutes / 60, 0);

        dayData[course.id] = parseFloat(dayHours.toFixed(2));
      });

      weeklyMap.push(dayData);
    }
    setWeeklyData(weeklyMap);

    // Calculate course stats
    const stats: CourseStats[] = coursesData.map((course) => {
      const courseSessions = sessionsData.filter(
        (s) => s.course_id === course.id
      );

      const weekHours = courseSessions
        .filter((s) => {
          const sevenDaysAgo = new Date();
          sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
          return new Date(s.started_at) >= sevenDaysAgo;
        })
        .reduce((sum, s) => sum + s.duration_minutes / 60, 0);

      const totalHours = courseSessions.reduce(
        (sum, s) => sum + s.duration_minutes / 60,
        0
      );

      const lastSession = courseSessions[0];
      const lastStudied = lastSession
        ? new Date(lastSession.started_at).toLocaleDateString()
        : null;

      return {
        courseId: course.id,
        courseName: course.name,
        color: course.color,
        targetHours: course.target_weekly_hours,
        weeklyHours: parseFloat(weekHours.toFixed(2)),
        totalHours: parseFloat(totalHours.toFixed(2)),
        lastStudied,
        sessionsCount: courseSessions.length,
      };
    });

    setCourseStats(stats);

    // Find neglected courses (less than half of target hours this week)
    const neglected = stats.filter(
      (s) => s.weeklyHours < s.targetHours / 2 && s.targetHours > 0
    );
    setNeglectedCourses(neglected);

    // Calculate total hours
    const total = stats.reduce((sum, s) => sum + s.totalHours, 0);
    setTotalHours(parseFloat(total.toFixed(2)));
  };

  if (loading) {
    return <div className="text-center py-12">Loading analytics...</div>;
  }

  return (
    <div>
      <div className="flex items-center gap-3 mb-8">
        <TrendingUp size={32} className="text-blue-600" />
        <h2 className="text-3xl font-bold text-gray-900">Study Analytics</h2>
      </div>

      {/* Key Metrics */}
      <div className="grid md:grid-cols-3 gap-6 mb-8">
        <div className="bg-white rounded-lg shadow p-6">
          <p className="text-gray-600 text-sm font-medium mb-2">Total Study Hours</p>
          <p className="text-3xl font-bold text-gray-900">{totalHours.toFixed(1)}h</p>
        </div>
        <div className="bg-white rounded-lg shadow p-6">
          <p className="text-gray-600 text-sm font-medium mb-2">Study Sessions</p>
          <p className="text-3xl font-bold text-gray-900">
            {sessions.length}
          </p>
        </div>
        <div className="bg-white rounded-lg shadow p-6">
          <p className="text-gray-600 text-sm font-medium mb-2">Average Session</p>
          <p className="text-3xl font-bold text-gray-900">
            {(sessions.length > 0
              ? ((totalHours * 60) / sessions.length).toFixed(0)
              : 0
            )}m
          </p>
        </div>
      </div>

      {/* Alerts */}
      {neglectedCourses.length > 0 && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-6 mb-8">
          <div className="flex items-start gap-3">
            <AlertCircle size={20} className="text-yellow-600 mt-0.5 flex-shrink-0" />
            <div>
              <h3 className="font-semibold text-yellow-900 mb-2">Neglected Courses</h3>
              <p className="text-yellow-800 text-sm">
                You haven't studied enough this week:
              </p>
              <ul className="mt-2 space-y-1">
                {neglectedCourses.map((course) => (
                  <li key={course.courseId} className="text-yellow-800 text-sm">
                    <strong>{course.courseName}</strong>: {course.weeklyHours}h /{' '}
                    {course.targetHours}h target
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Weekly Chart */}
      <div className="bg-white rounded-lg shadow p-6 mb-8">
        <h3 className="text-lg font-semibold text-gray-900 mb-6">
          Weekly Study Hours
        </h3>
        {weeklyData.length > 0 && (
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={weeklyData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="day" />
              <YAxis label={{ value: 'Hours', angle: -90, position: 'insideLeft' }} />
              <Tooltip />
              <Legend />
              {courseStats.map((course) => (
                <Bar
                  key={course.courseId}
                  dataKey={course.courseId}
                  fill={course.color}
                  name={course.courseName}
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Course Details */}
      <div className="space-y-4">
        <h3 className="text-lg font-semibold text-gray-900">Course Breakdown</h3>
        {courseStats.map((course) => {
          const progress = Math.min(
            100,
            (course.weeklyHours / course.targetHours) * 100
          );

          return (
            <div key={course.courseId} className="bg-white rounded-lg shadow p-6">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-3">
                  <div
                    className="w-4 h-4 rounded"
                    style={{ backgroundColor: course.color }}
                  />
                  <h4 className="font-semibold text-gray-900">
                    {course.courseName}
                  </h4>
                </div>
                <div className="text-sm text-gray-600">
                  {course.weeklyHours}h / {course.targetHours}h this week
                </div>
              </div>

              <div className="w-full bg-gray-200 rounded-full h-2 mb-3">
                <div
                  className="h-2 rounded-full transition-all"
                  style={{
                    width: `${progress}%`,
                    backgroundColor: course.color,
                  }}
                />
              </div>

              <div className="grid grid-cols-3 gap-4 text-sm text-gray-600">
                <div>Total: {course.totalHours.toFixed(1)}h</div>
                <div>Sessions: {course.sessionsCount}</div>
                <div>
                  Last studied:{' '}
                  {course.lastStudied ? course.lastStudied : 'Never'}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
