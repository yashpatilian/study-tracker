'use client';

import { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';
import Link from 'next/link';
import { Flame, Zap, Trophy } from 'lucide-react';

interface Course {
  id: string;
  name: string;
  color: string;
  target_weekly_hours: number;
}

interface UserStats {
  current_streak: number;
  longest_streak: number;
  total_xp: number;
}

interface CourseStreak {
  course_id: string;
  current_streak: number;
}

export default function DashboardPage() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [userStats, setUserStats] = useState<UserStats | null>(null);
  const [courseStreaks, setCourseStreaks] = useState<CourseStreak[]>([]);
  const [loading, setLoading] = useState(true);
  const supabase = createClient();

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

      // Fetch user stats
      const { data: statsData } = await supabase
        .from('user_stats')
        .select('*')
        .eq('user_id', user.id)
        .single();

      if (statsData) {
        setUserStats(statsData);
      }

      // Fetch course streaks
      const { data: streaksData } = await supabase
        .from('course_streaks')
        .select('*')
        .eq('user_id', user.id);

      setCourseStreaks(streaksData || []);
    } catch (err) {
      console.error('Error fetching data:', err);
    } finally {
      setLoading(false);
    }
  };

  const getCourseStreak = (courseId: string) => {
    return courseStreaks.find((s) => s.course_id === courseId)?.current_streak || 0;
  };

  if (loading) {
    return <div className="text-center py-12">Loading...</div>;
  }

  return (
    <div>
      <div className="mb-8">
        <h2 className="text-3xl font-bold text-gray-900 mb-2">Dashboard</h2>
        <p className="text-gray-600">Welcome back! Here's an overview of your progress.</p>
      </div>

      {/* Stats Cards */}
      {userStats && (
        <div className="grid md:grid-cols-3 gap-6 mb-8">
          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-600 text-sm font-medium mb-1">Daily Streak</p>
                <p className="text-3xl font-bold text-gray-900">
                  {userStats.current_streak}
                </p>
              </div>
              <Flame size={32} className="text-orange-500" />
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-600 text-sm font-medium mb-1">Total XP</p>
                <p className="text-3xl font-bold text-gray-900">
                  {userStats.total_xp}
                </p>
              </div>
              <Zap size={32} className="text-yellow-500" />
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-600 text-sm font-medium mb-1">
                  Longest Streak
                </p>
                <p className="text-3xl font-bold text-gray-900">
                  {userStats.longest_streak}
                </p>
              </div>
              <Trophy size={32} className="text-purple-500" />
            </div>
          </div>
        </div>
      )}

      {/* Courses */}
      {courses.length === 0 ? (
        <div className="bg-white rounded-lg shadow p-8 text-center">
          <p className="text-gray-600 mb-4">No courses yet. Let's get started!</p>
          <Link
            href="/courses"
            className="inline-block bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-6 rounded-lg transition"
          >
            Create Your First Course
          </Link>
        </div>
      ) : (
        <div>
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Your Courses</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {courses.map((course) => {
              const streak = getCourseStreak(course.id);
              return (
                <Link key={course.id} href={`/courses/${course.id}`}>
                  <div
                    className={`bg-white rounded-lg shadow hover:shadow-lg transition p-6 border-l-4`}
                    style={{ borderLeftColor: course.color || '#3b82f6' }}
                  >
                    <h3 className="text-lg font-semibold text-gray-900 mb-2">
                      {course.name}
                    </h3>
                    <p className="text-sm text-gray-600 mb-4">
                      Target: {course.target_weekly_hours} hours/week
                    </p>

                    {streak > 0 && (
                      <div className="flex items-center gap-1 text-sm text-orange-600 font-medium">
                        <Flame size={16} />
                        {streak}-day streak
                      </div>
                    )}

                    <div className="mt-4 w-full bg-gray-200 rounded-full h-2">
                      <div
                        className="h-2 rounded-full transition-all"
                        style={{ width: '0%', backgroundColor: course.color }}
                      />
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
