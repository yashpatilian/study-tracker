-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Courses table
CREATE TABLE courses (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  color TEXT DEFAULT '#3b82f6',
  icon TEXT,
  target_weekly_hours INTEGER DEFAULT 10,
  order_index INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Topics table (hierarchical)
CREATE TABLE topics (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  course_id UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  parent_id UUID REFERENCES topics(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  depth INTEGER DEFAULT 0,
  status TEXT DEFAULT 'not_started', -- not_started | in_progress | needs_review | mastered
  order_index INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Study sessions table
CREATE TABLE study_sessions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  course_id UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  topic_id UUID REFERENCES topics(id) ON DELETE SET NULL,
  duration_minutes INTEGER NOT NULL,
  session_type TEXT DEFAULT 'focus', -- focus | flashcard | other
  started_at TIMESTAMP WITH TIME ZONE NOT NULL,
  ended_at TIMESTAMP WITH TIME ZONE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Flashcards table
CREATE TABLE flashcards (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  topic_id UUID NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
  question TEXT NOT NULL,
  answer TEXT NOT NULL,
  fsrs_state JSONB DEFAULT '{"difficulty":0.5,"stability":0,"retrievability":0.9}'::jsonb,
  next_review_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Flashcard reviews table
CREATE TABLE flashcard_reviews (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  flashcard_id UUID NOT NULL REFERENCES flashcards(id) ON DELETE CASCADE,
  rating INTEGER NOT NULL, -- 1-5, where 1 = again, 5 = easy
  reviewed_at TIMESTAMP WITH TIME ZONE NOT NULL,
  elapsed_days INTEGER,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Milestones table (for project)
CREATE TABLE milestones (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  course_id UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  parent_id UUID REFERENCES milestones(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  status TEXT DEFAULT 'todo', -- todo | in_progress | done
  due_date DATE,
  order_index INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Assessments table
CREATE TABLE assessments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  course_id UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  type TEXT DEFAULT 'exam', -- exam | assignment | lab | other
  due_date DATE NOT NULL,
  weight_pct DECIMAL(5,2),
  score DECIMAL(5,2),
  max_score DECIMAL(5,2) DEFAULT 100,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Daily plans table
CREATE TABLE daily_plans (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  date DATE NOT NULL,
  plan_items JSONB DEFAULT '[]'::jsonb,
  completed_items JSONB DEFAULT '[]'::jsonb,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(user_id, date)
);

-- User stats table
CREATE TABLE user_stats (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  current_streak INTEGER DEFAULT 0,
  longest_streak INTEGER DEFAULT 0,
  total_xp INTEGER DEFAULT 0,
  last_study_date DATE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Course streaks table
CREATE TABLE course_streaks (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  course_id UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  current_streak INTEGER DEFAULT 0,
  last_study_date DATE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(user_id, course_id)
);

-- Indexes for performance
CREATE INDEX idx_courses_user_id ON courses(user_id);
CREATE INDEX idx_topics_course_id ON topics(course_id);
CREATE INDEX idx_topics_parent_id ON topics(parent_id);
CREATE INDEX idx_study_sessions_user_id ON study_sessions(user_id);
CREATE INDEX idx_study_sessions_course_id ON study_sessions(course_id);
CREATE INDEX idx_study_sessions_started_at ON study_sessions(started_at);
CREATE INDEX idx_flashcards_topic_id ON flashcards(topic_id);
CREATE INDEX idx_flashcards_next_review_at ON flashcards(next_review_at);
CREATE INDEX idx_flashcard_reviews_flashcard_id ON flashcard_reviews(flashcard_id);
CREATE INDEX idx_milestones_course_id ON milestones(course_id);
CREATE INDEX idx_assessments_course_id ON assessments(course_id);
CREATE INDEX idx_assessments_due_date ON assessments(due_date);
CREATE INDEX idx_daily_plans_user_id ON daily_plans(user_id);
CREATE INDEX idx_daily_plans_date ON daily_plans(date);
CREATE INDEX idx_course_streaks_user_id ON course_streaks(user_id);

-- Row Level Security (RLS) policies

-- Courses: Users can only access their own courses
ALTER TABLE courses ENABLE ROW LEVEL SECURITY;
CREATE POLICY courses_user_access ON courses FOR ALL USING (auth.uid() = user_id);

-- Topics: Users can only access topics from their courses
ALTER TABLE topics ENABLE ROW LEVEL SECURITY;
CREATE POLICY topics_user_access ON topics FOR ALL
  USING (course_id IN (SELECT id FROM courses WHERE user_id = auth.uid()));

-- Study sessions: Users can only access their own sessions
ALTER TABLE study_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY study_sessions_user_access ON study_sessions FOR ALL USING (auth.uid() = user_id);

-- Flashcards: Users can only access flashcards from their topics
ALTER TABLE flashcards ENABLE ROW LEVEL SECURITY;
CREATE POLICY flashcards_user_access ON flashcards FOR ALL
  USING (topic_id IN (
    SELECT t.id FROM topics t
    JOIN courses c ON t.course_id = c.id
    WHERE c.user_id = auth.uid()
  ));

-- Flashcard reviews: Users can only access reviews of their flashcards
ALTER TABLE flashcard_reviews ENABLE ROW LEVEL SECURITY;
CREATE POLICY flashcard_reviews_user_access ON flashcard_reviews FOR ALL
  USING (flashcard_id IN (
    SELECT f.id FROM flashcards f
    JOIN topics t ON f.topic_id = t.id
    JOIN courses c ON t.course_id = c.id
    WHERE c.user_id = auth.uid()
  ));

-- Milestones: Users can only access milestones from their courses
ALTER TABLE milestones ENABLE ROW LEVEL SECURITY;
CREATE POLICY milestones_user_access ON milestones FOR ALL
  USING (course_id IN (SELECT id FROM courses WHERE user_id = auth.uid()));

-- Assessments: Users can only access assessments from their courses
ALTER TABLE assessments ENABLE ROW LEVEL SECURITY;
CREATE POLICY assessments_user_access ON assessments FOR ALL
  USING (course_id IN (SELECT id FROM courses WHERE user_id = auth.uid()));

-- Daily plans: Users can only access their own plans
ALTER TABLE daily_plans ENABLE ROW LEVEL SECURITY;
CREATE POLICY daily_plans_user_access ON daily_plans FOR ALL USING (auth.uid() = user_id);

-- User stats: Users can only access their own stats
ALTER TABLE user_stats ENABLE ROW LEVEL SECURITY;
CREATE POLICY user_stats_user_access ON user_stats FOR ALL USING (auth.uid() = user_id);

-- Course streaks: Users can only access their own streaks
ALTER TABLE course_streaks ENABLE ROW LEVEL SECURITY;
CREATE POLICY course_streaks_user_access ON course_streaks FOR ALL USING (auth.uid() = user_id);
