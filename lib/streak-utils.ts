import { SupabaseClient } from '@supabase/supabase-js';

export async function updateStreaksAndStats(
  supabase: SupabaseClient,
  userId: string,
  courseId: string,
  durationMinutes: number
) {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    // Get user stats
    const { data: statsData } = await supabase
      .from('user_stats')
      .select('*')
      .eq('user_id', userId)
      .single();

    let currentStreak = statsData?.current_streak || 0;
    const lastStudyDate = statsData?.last_study_date
      ? new Date(statsData.last_study_date)
      : null;

    // Calculate if streak should continue
    if (lastStudyDate) {
      lastStudyDate.setHours(0, 0, 0, 0);
      if (lastStudyDate.getTime() === today.getTime()) {
        // Already studied today, don't increment
      } else if (lastStudyDate.getTime() === yesterday.getTime()) {
        // Studied yesterday, continue streak
        currentStreak += 1;
      } else {
        // Gap in streak, reset
        currentStreak = 1;
      }
    } else {
      currentStreak = 1;
    }

    const longestStreak = Math.max(
      statsData?.longest_streak || 0,
      currentStreak
    );
    const xpGain = durationMinutes; // 1 XP per minute
    const totalXp = (statsData?.total_xp || 0) + xpGain;

    // Update user stats
    await supabase.from('user_stats').upsert([
      {
        user_id: userId,
        current_streak: currentStreak,
        longest_streak: longestStreak,
        total_xp: totalXp,
        last_study_date: today.toISOString().split('T')[0],
      },
    ]);

    // Update course streak
    const { data: courseStreakData } = await supabase
      .from('course_streaks')
      .select('*')
      .eq('user_id', userId)
      .eq('course_id', courseId)
      .single();

    let courseCurrentStreak = courseStreakData?.current_streak || 0;
    const courseLastStudyDate = courseStreakData?.last_study_date
      ? new Date(courseStreakData.last_study_date)
      : null;

    if (courseLastStudyDate) {
      courseLastStudyDate.setHours(0, 0, 0, 0);
      if (courseLastStudyDate.getTime() === today.getTime()) {
        // Already studied today, don't increment
      } else if (courseLastStudyDate.getTime() === yesterday.getTime()) {
        // Studied yesterday, continue streak
        courseCurrentStreak += 1;
      } else {
        // Gap in streak, reset
        courseCurrentStreak = 1;
      }
    } else {
      courseCurrentStreak = 1;
    }

    await supabase.from('course_streaks').upsert([
      {
        user_id: userId,
        course_id: courseId,
        current_streak: courseCurrentStreak,
        last_study_date: today.toISOString().split('T')[0],
      },
    ]);

    return { currentStreak, totalXp };
  } catch (err) {
    console.error('Error updating streaks:', err);
    return null;
  }
}
