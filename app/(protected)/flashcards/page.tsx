'use client';

import { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';
import { getReviewStatus, getCardColor } from '@/lib/fsrs';
import { BookOpen, RefreshCw } from 'lucide-react';

interface Flashcard {
  id: string;
  topic_id: string;
  question: string;
  answer: string;
  fsrs_state: {
    difficulty: number;
    stability: number;
    retrievability: number;
  };
  next_review_at: string | null;
  created_at: string;
}

interface Topic {
  id: string;
  title: string;
  course_id: string;
}

interface Course {
  id: string;
  name: string;
  color: string;
}

export default function FlashcardsPage() {
  const supabase = createClient();

  const [courses, setCourses] = useState<Course[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [selectedCourse, setSelectedCourse] = useState<string>('');
  const [selectedTopic, setSelectedTopic] = useState<string>('');
  const [flashcards, setFlashcards] = useState<Flashcard[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchCourses();
  }, []);

  useEffect(() => {
    if (selectedCourse) {
      fetchTopics(selectedCourse);
    } else {
      setTopics([]);
      setSelectedTopic('');
      setFlashcards([]);
    }
  }, [selectedCourse]);

  useEffect(() => {
    if (selectedTopic) {
      fetchFlashcards(selectedTopic);
    } else {
      setFlashcards([]);
    }
  }, [selectedTopic]);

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
      setLoading(false);
    } catch (err) {
      console.error('Error fetching courses:', err);
      setLoading(false);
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

  const fetchFlashcards = async (topicId: string) => {
    try {
      const { data } = await supabase
        .from('flashcards')
        .select('*')
        .eq('topic_id', topicId)
        .order('created_at');

      setFlashcards(data || []);
    } catch (err) {
      console.error('Error fetching flashcards:', err);
    }
  };

  const addFlashcard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim() || !answer.trim() || !selectedTopic) return;

    setSubmitting(true);
    try {
      const { error } = await supabase.from('flashcards').insert([
        {
          topic_id: selectedTopic,
          question: question.trim(),
          answer: answer.trim(),
          fsrs_state: {
            difficulty: 0.5,
            stability: 0,
            retrievability: 0.9,
          },
        },
      ]);

      if (error) throw error;

      setQuestion('');
      setAnswer('');
      setShowForm(false);
      await fetchFlashcards(selectedTopic);
    } catch (err) {
      console.error('Error adding flashcard:', err);
    } finally {
      setSubmitting(false);
    }
  };

  const deleteFlashcard = async (id: string) => {
    try {
      const { error } = await supabase
        .from('flashcards')
        .delete()
        .eq('id', id);

      if (error) throw error;
      if (selectedTopic) {
        await fetchFlashcards(selectedTopic);
      }
    } catch (err) {
      console.error('Error deleting flashcard:', err);
    }
  };

  const dueForReviewCount = flashcards.filter((fc) => {
    if (!fc.next_review_at) return true;
    return new Date(fc.next_review_at) <= new Date();
  }).length;

  if (loading) {
    return <div className="text-center py-12">Loading...</div>;
  }

  return (
    <div>
      <div className="flex items-center gap-3 mb-8">
        <BookOpen size={32} className="text-blue-600" />
        <h2 className="text-3xl font-bold text-gray-900">Flashcards</h2>
      </div>

      <div className="grid md:grid-cols-2 gap-6 mb-8">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Course
          </label>
          <select
            value={selectedCourse}
            onChange={(e) => setSelectedCourse(e.target.value)}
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
              Topic
            </label>
            <select
              value={selectedTopic}
              onChange={(e) => setSelectedTopic(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">Select a topic...</option>
              {topics.map((topic) => (
                <option key={topic.id} value={topic.id}>
                  {topic.title}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {selectedTopic && (
        <>
          <div className="bg-white rounded-lg shadow p-6 mb-8">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-900">
                Topic Flashcards ({flashcards.length})
              </h3>
              {dueForReviewCount > 0 && (
                <div className="flex items-center gap-2 bg-red-100 text-red-800 px-3 py-1 rounded-full text-sm">
                  <RefreshCw size={14} />
                  {dueForReviewCount} due for review
                </div>
              )}
            </div>

            <button
              onClick={() => setShowForm(!showForm)}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg transition"
            >
              {showForm ? 'Cancel' : '+ New Card'}
            </button>

            {showForm && (
              <form onSubmit={addFlashcard} className="mt-6 space-y-4 p-4 bg-gray-50 rounded-lg">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Question
                  </label>
                  <textarea
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    placeholder="Ask a question..."
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    rows={3}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Answer
                  </label>
                  <textarea
                    value={answer}
                    onChange={(e) => setAnswer(e.target.value)}
                    placeholder="Provide the answer..."
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    rows={3}
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white font-medium rounded-lg transition"
                >
                  {submitting ? 'Creating...' : 'Create Card'}
                </button>
              </form>
            )}
          </div>

          {/* Flashcards List */}
          <div className="space-y-4">
            {flashcards.length === 0 ? (
              <div className="text-center py-8 bg-white rounded-lg text-gray-600">
                No flashcards yet. Create one above!
              </div>
            ) : (
              flashcards.map((card) => (
                <div
                  key={card.id}
                  className={`bg-white rounded-lg shadow p-6 border ${getCardColor(
                    card.fsrs_state.difficulty,
                    card.next_review_at
                  )}`}
                >
                  <div className="flex justify-between items-start mb-4">
                    <div className="flex-1">
                      <p className="text-sm text-gray-600 font-medium mb-2">Q:</p>
                      <p className="text-gray-900 mb-4">{card.question}</p>
                      <p className="text-sm text-gray-600 font-medium mb-2">A:</p>
                      <p className="text-gray-700">{card.answer}</p>
                    </div>
                    <button
                      onClick={() => deleteFlashcard(card.id)}
                      className="ml-4 text-red-600 hover:bg-red-50 px-3 py-2 rounded transition"
                    >
                      Delete
                    </button>
                  </div>
                  <div className="flex gap-4 text-xs text-gray-600">
                    <span>
                      {getReviewStatus(card.next_review_at)}
                    </span>
                    <span>Difficulty: {Math.round(card.fsrs_state.difficulty * 100)}%</span>
                  </div>
                </div>
              ))
            )}
          </div>

          {flashcards.length > 0 && dueForReviewCount > 0 && (
            <div className="mt-8">
              <a
                href={`/flashcards/${selectedTopic}/review`}
                className="block bg-blue-600 hover:bg-blue-700 text-white font-medium py-3 px-6 rounded-lg text-center transition"
              >
                Review {dueForReviewCount} Cards
              </a>
            </div>
          )}
        </>
      )}
    </div>
  );
}
