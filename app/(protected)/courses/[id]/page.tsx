'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { ChevronDown, ChevronRight, Plus, Trash2, Edit2 } from 'lucide-react';

interface Topic {
  id: string;
  course_id: string;
  parent_id: string | null;
  title: string;
  depth: number;
  status: 'not_started' | 'in_progress' | 'needs_review' | 'mastered';
  order_index: number;
  created_at: string;
  updated_at: string;
}

interface Course {
  id: string;
  name: string;
  color: string;
  target_weekly_hours: number;
}

export default function CourseDetailPage() {
  const params = useParams();
  const courseId = params.id as string;
  const supabase = createClient();

  const [course, setCourse] = useState<Course | null>(null);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedTopics, setExpandedTopics] = useState<Set<string>>(new Set());
  const [newTopicTitle, setNewTopicTitle] = useState('');
  const [newTopicParent, setNewTopicParent] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const statusColors = {
    not_started: 'bg-gray-100 text-gray-800',
    in_progress: 'bg-blue-100 text-blue-800',
    needs_review: 'bg-yellow-100 text-yellow-800',
    mastered: 'bg-green-100 text-green-800',
  };

  useEffect(() => {
    fetchCourseAndTopics();
  }, []);

  const fetchCourseAndTopics = async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) return;

      // Fetch course
      const { data: courseData, error: courseError } = await supabase
        .from('courses')
        .select('*')
        .eq('id', courseId)
        .eq('user_id', user.id)
        .single();

      if (courseError) throw courseError;
      setCourse(courseData);

      // Fetch topics
      const { data: topicsData, error: topicsError } = await supabase
        .from('topics')
        .select('*')
        .eq('course_id', courseId)
        .order('order_index');

      if (topicsError) throw topicsError;
      setTopics(topicsData || []);
    } catch (err) {
      console.error('Error fetching:', err);
    } finally {
      setLoading(false);
    }
  };

  const addTopic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTopicTitle.trim()) return;

    setSubmitting(true);
    try {
      const maxOrder = topics
        .filter((t) => t.parent_id === newTopicParent)
        .reduce((max, t) => Math.max(max, t.order_index), -1);

      const { error } = await supabase.from('topics').insert([
        {
          course_id: courseId,
          parent_id: newTopicParent,
          title: newTopicTitle,
          depth: newTopicParent
            ? (topics.find((t) => t.id === newTopicParent)?.depth || 0) + 1
            : 0,
          order_index: maxOrder + 1,
          status: 'not_started',
        },
      ]);

      if (error) throw error;

      setNewTopicTitle('');
      setNewTopicParent(null);
      await fetchCourseAndTopics();
    } catch (err) {
      console.error('Error adding topic:', err);
    } finally {
      setSubmitting(false);
    }
  };

  const deleteTopic = async (id: string) => {
    try {
      const { error } = await supabase.from('topics').delete().eq('id', id);

      if (error) throw error;
      await fetchCourseAndTopics();
    } catch (err) {
      console.error('Error deleting topic:', err);
    }
  };

  const updateTopicStatus = async (
    id: string,
    status: 'not_started' | 'in_progress' | 'needs_review' | 'mastered'
  ) => {
    try {
      const { error } = await supabase
        .from('topics')
        .update({ status })
        .eq('id', id);

      if (error) throw error;
      await fetchCourseAndTopics();
    } catch (err) {
      console.error('Error updating topic:', err);
    }
  };

  const toggleExpand = (id: string) => {
    const newExpanded = new Set(expandedTopics);
    if (newExpanded.has(id)) {
      newExpanded.delete(id);
    } else {
      newExpanded.add(id);
    }
    setExpandedTopics(newExpanded);
  };

  const buildTopicTree = (parentId: string | null = null, depth: number = 0) => {
    const parentTopics = topics.filter(
      (t) => t.parent_id === parentId && t.depth === depth
    );

    return parentTopics.map((topic) => {
      const children = topics.filter((t) => t.parent_id === topic.id);
      const hasChildren = children.length > 0;

      return (
        <div key={topic.id} className={`ml-${depth * 4}`}>
          <div
            className="flex items-center gap-3 py-3 px-4 rounded hover:bg-gray-50 group"
            style={{ marginLeft: `${depth * 1.5}rem` }}
          >
            {hasChildren && (
              <button
                onClick={() => toggleExpand(topic.id)}
                className="p-1"
              >
                {expandedTopics.has(topic.id) ? (
                  <ChevronDown size={18} />
                ) : (
                  <ChevronRight size={18} />
                )}
              </button>
            )}
            {!hasChildren && <div className="w-6" />}

            <div className="flex-1">
              <h4 className="font-medium text-gray-900">{topic.title}</h4>
            </div>

            <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100">
              <select
                value={topic.status}
                onChange={(e) =>
                  updateTopicStatus(
                    topic.id,
                    e.target.value as
                      | 'not_started'
                      | 'in_progress'
                      | 'needs_review'
                      | 'mastered'
                  )
                }
                className={`px-3 py-1 text-sm rounded ${statusColors[topic.status]} border-0 cursor-pointer focus:outline-none`}
              >
                <option value="not_started">Not Started</option>
                <option value="in_progress">In Progress</option>
                <option value="needs_review">Needs Review</option>
                <option value="mastered">Mastered</option>
              </select>

              <button
                onClick={() => deleteTopic(topic.id)}
                className="p-1 text-red-600 hover:bg-red-50 rounded"
              >
                <Trash2 size={18} />
              </button>
            </div>
          </div>

          {expandedTopics.has(topic.id) && (
            <div>
              {buildTopicTree(topic.id, depth + 1)}

              {depth < 3 && (
                <div
                  className="py-2 px-4 flex items-center gap-2 text-blue-600 hover:bg-blue-50 rounded cursor-pointer group"
                  style={{ marginLeft: `${(depth + 1) * 1.5}rem` }}
                  onClick={() => {
                    setNewTopicParent(topic.id);
                    setTimeout(() => {
                      const input = document.querySelector('#topic-input') as HTMLInputElement;
                      input?.focus();
                    }, 0);
                  }}
                >
                  <Plus size={16} />
                  <span className="text-sm">Add subtopic</span>
                </div>
              )}
            </div>
          )}
        </div>
      );
    });
  };

  if (loading) {
    return <div className="text-center py-12">Loading...</div>;
  }

  if (!course) {
    return <div className="text-center py-12 text-red-600">Course not found</div>;
  }

  return (
    <div>
      <div className="flex items-center gap-4 mb-8">
        <div
          className="w-6 h-6 rounded"
          style={{ backgroundColor: course.color }}
        />
        <div>
          <h2 className="text-3xl font-bold text-gray-900">{course.name}</h2>
          <p className="text-gray-600">
            Target: {course.target_weekly_hours} hours/week
          </p>
        </div>
      </div>

      {/* Add Topic Form */}
      <div className="bg-white rounded-lg shadow p-6 mb-8">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">
          {newTopicParent
            ? 'Add Subtopic'
            : 'Add Topic'}
        </h3>
        <form onSubmit={addTopic} className="flex gap-4">
          <input
            id="topic-input"
            type="text"
            value={newTopicTitle}
            onChange={(e) => setNewTopicTitle(e.target.value)}
            placeholder={
              newTopicParent ? 'Subtopic title...' : 'Chapter, topic, or section...'
            }
            className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          {newTopicParent && (
            <button
              type="button"
              onClick={() => setNewTopicParent(null)}
              className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg"
            >
              Cancel
            </button>
          )}
          <button
            type="submit"
            disabled={submitting}
            className="px-6 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white font-medium rounded-lg transition"
          >
            Add
          </button>
        </form>
      </div>

      {/* Topics Tree */}
      <div className="bg-white rounded-lg shadow">
        {topics.filter((t) => t.parent_id === null).length === 0 ? (
          <div className="p-8 text-center text-gray-600">
            No topics yet. Add one above to get started!
          </div>
        ) : (
          <div>{buildTopicTree()}</div>
        )}
      </div>
    </div>
  );
}
