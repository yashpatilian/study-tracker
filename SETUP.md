# Study Tracker — Setup Instructions

## 1. Initialize Database Schema

You need to run the SQL migration to set up all the tables and Row Level Security policies.

### Steps:

1. Go to [Supabase Dashboard](https://app.supabase.com)
2. Select your `study-tracker` project
3. Go to **SQL Editor** in the left sidebar
4. Click **New Query**
5. Copy the entire contents of `migrations/01_initial_schema.sql` from this project
6. Paste it into the SQL editor
7. Click **Run** to execute

This will create:
- `courses` table
- `topics` table (for hierarchical syllabus)
- `study_sessions` table
- `flashcards` table
- `flashcard_reviews` table
- `milestones` table (for engineering project)
- `assessments` table
- `daily_plans` table
- `user_stats` table
- `course_streaks` table

And all associated indexes + Row Level Security policies.

## 2. Run the Development Server

```bash
npm run dev
```

Open http://localhost:3000 in your browser.

## 3. Create Your Account

- Go to the Sign Up page
- Create an account with your email
- You'll be redirected to the dashboard

## 4. Add Your Courses

- Go to **Courses** from the sidebar
- Add your three courses:
  - Thermodynamics 2
  - Molecular Mechanisms of Disease
  - Final Year Engineering Project (or whatever you want to call it)
- Set target weekly study hours for each

## Environment Variables

Already configured in `.env.local` with your Supabase credentials.

## What's Working (Day 1 MVP)

✅ User authentication (signup/login/logout)
✅ Course creation and management
✅ Dashboard with course overview
✅ Navigation sidebar
✅ Row Level Security for data protection

## What's Coming Next

**Day 2-3**: 
- Database schema setup (you'll do this above)
- Topic/syllabus management
- Course detail pages

**Day 4-5**:
- Study timer (Pomodoro)
- Session logging to database

**Days 6+**:
- Flashcards with FSRS algorithm
- Time analytics
- Project milestone tracker
- Smart daily planner
- Streaks & gamification

## Troubleshooting

**"Sign up works but account isn't created"**
- Supabase might require email verification. Check spam folder or disable email verification in Supabase Auth settings (Settings → Auth → Email Auth).

**"Can't access dashboard after login"**
- Make sure the database schema is created (step 1 above)
- Check browser console for errors

**"Courses page shows 'Loading...' forever"**
- Check Supabase RLS policies are set correctly (they are in the migration)
- Verify your user is authenticated in Supabase dashboard

## Next Steps

Once you've set up the database, let me know and we'll move to Day 2 (adding topics/syllabus management).
