'use client';

import { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Calendar, Plus, Trash2, Edit2 } from 'lucide-react';

interface Assessment {
  id: string;
  course_id: string;
  title: string;
  type: 'exam' | 'assignment' | 'lab' | 'other';
  due_date: string;
  weight_pct: number | null;
  score: number | null;
  max_score: number;
  created_at: string;
}

interface Course {
  id: string;
  name: string;
  color: string;
}

interface CourseAssessments {
  course: Course;
  assessments: Assessment[];
}

export default function AssessmentsPage() {
  const supabase = createClient();

  const [courses, setCourses] = useState<Course[]>([]);
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCourse, setSelectedCourse] = useState<string>('');
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({
    title: '',
    type: 'exam' as const,
    due_date: '',
    weight_pct: '',
    score: '',
    max_score: '100',
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { data: coursesData } = await supabase
        .from('courses')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at');

      setCourses(coursesData || []);

      if (coursesData && coursesData.length > 0) {
        setSelectedCourse(coursesData[0].id);
        const { data: assessmentsData } = await supabase
          .from('assessments')
          .select('*')
          .eq('course_id', coursesData[0].id)
          .order('due_date');

        setAssessments(assessmentsData || []);
      }
    } catch (err) {
      console.error('Error fetching data:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchAssessmentsByCourse = async (courseId: string) => {
    try {
      const { data } = await supabase
        .from('assessments')
        .select('*')
        .eq('course_id', courseId)
        .order('due_date');

      setAssessments(data || []);
    } catch (err) {
      console.error('Error fetching assessments:', err);
    }
  };

  const handleAddAssessment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title || !formData.due_date || !selectedCourse) return;

    try {
      const { error } = await supabase.from('assessments').insert([
        {
          course_id: selectedCourse,
          title: formData.title,
          type: formData.type,
          due_date: formData.due_date,
          weight_pct: formData.weight_pct ? parseFloat(formData.weight_pct) : null,
          score: formData.score ? parseFloat(formData.score) : null,
          max_score: parseFloat(formData.max_score),
        },
      ]);

      if (error) throw error;

      setFormData({
        title: '',
        type: 'exam',
        due_date: '',
        weight_pct: '',
        score: '',
        max_score: '100',
      });
      setShowForm(false);
      await fetchAssessmentsByCourse(selectedCourse);
    } catch (err) {
      console.error('Error adding assessment:', err);
    }
  };

  const deleteAssessment = async (id: string) => {
    try {
      const { error } = await supabase
        .from('assessments')
        .delete()
        .eq('id', id);

      if (error) throw error;
      await fetchAssessmentsByCourse(selectedCourse);
    } catch (err) {
      console.error('Error deleting assessment:', err);
    }
  };

  const getDaysUntil = (dueDate: string) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const due = new Date(dueDate);
    const diffTime = due.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
  };

  const getStatusColor = (daysUntil: number) => {
    if (daysUntil < 0) return 'bg-red-50 border-red-200';
    if (daysUntil <= 3) return 'bg-orange-50 border-orange-200';
    if (daysUntil <= 7) return 'bg-yellow-50 border-yellow-200';
    return 'bg-green-50 border-green-200';
  };

  const typeLabels = {
    exam: '📝 Exam',
    assignment: '📋 Assignment',
    lab: '🔬 Lab Report',
    other: '📌 Other',
  };

  if (loading) {
    return <div className="text-center py-12">Loading...</div>;
  }

  return (
    <div>
      <div className="flex items-center gap-3 mb-8">
        <Calendar size={32} className="text-blue-600" />
        <h2 className="text-3xl font-bold text-gray-900">Assessments & Deadlines</h2>
      </div>

      {courses.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-lg">
          <p className="text-gray-600">Create a course first to add assessments.</p>
        </div>
      ) : (
        <>
          <div className="mb-8">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Course
            </label>
            <select
              value={selectedCourse}
              onChange={(e) => {
                setSelectedCourse(e.target.value);
                fetchAssessmentsByCourse(e.target.value);
              }}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 md:w-64"
            >
              {courses.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.name}
                </option>
              ))}
            </select>
          </div>

          {/* Add Assessment Form */}
          <div className="bg-white rounded-lg shadow p-6 mb-8">
            <button
              onClick={() => setShowForm(!showForm)}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg transition"
            >
              <Plus size={20} />
              Add Assessment
            </button>

            {showForm && (
              <form onSubmit={handleAddAssessment} className="mt-6 space-y-4">
                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Title
                    </label>
                    <input
                      type="text"
                      value={formData.title}
                      onChange={(e) =>
                        setFormData({ ...formData, title: e.target.value })
                      }
                      placeholder="e.g., Midterm Exam"
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Type
                    </label>
                    <select
                      value={formData.type}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          type: e.target.value as any,
                        })
                      }
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="exam">Exam</option>
                      <option value="assignment">Assignment</option>
                      <option value="lab">Lab Report</option>
                      <option value="other">Other</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Due Date
                    </label>
                    <input
                      type="date"
                      value={formData.due_date}
                      onChange={(e) =>
                        setFormData({ ...formData, due_date: e.target.value })
                      }
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Weight (%)
                    </label>
                    <input
                      type="number"
                      value={formData.weight_pct}
                      onChange={(e) =>
                        setFormData({ ...formData, weight_pct: e.target.value })
                      }
                      placeholder="Optional"
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Your Score
                    </label>
                    <input
                      type="number"
                      value={formData.score}
                      onChange={(e) =>
                        setFormData({ ...formData, score: e.target.value })
                      }
                      placeholder="Optional"
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Max Score
                    </label>
                    <input
                      type="number"
                      value={formData.max_score}
                      onChange={(e) =>
                        setFormData({ ...formData, max_score: e.target.value })
                      }
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg transition"
                >
                  Add Assessment
                </button>
              </form>
            )}
          </div>

          {/* Assessments List */}
          <div className="space-y-4">
            {assessments.length === 0 ? (
              <div className="text-center py-8 bg-white rounded-lg text-gray-600">
                No assessments yet. Add one above!
              </div>
            ) : (
              assessments.map((assessment) => {
                const daysUntil = getDaysUntil(assessment.due_date);
                const dueText =
                  daysUntil < 0
                    ? `Overdue by ${Math.abs(daysUntil)} day${Math.abs(daysUntil) !== 1 ? 's' : ''}`
                    : daysUntil === 0
                      ? 'Due today'
                      : daysUntil === 1
                        ? 'Due tomorrow'
                        : `Due in ${daysUntil} day${daysUntil !== 1 ? 's' : ''}`;

                return (
                  <div
                    key={assessment.id}
                    className={`bg-white rounded-lg shadow p-6 border-l-4 ${getStatusColor(daysUntil)}`}
                    style={{
                      borderLeftColor:
                        courses.find((c) => c.id === assessment.course_id)?.color ||
                        '#3b82f6',
                    }}
                  >
                    <div className="flex items-start justify-between mb-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <span className="text-lg">
                            {typeLabels[assessment.type as keyof typeof typeLabels]}
                          </span>
                          <h3 className="text-lg font-semibold text-gray-900">
                            {assessment.title}
                          </h3>
                        </div>
                        <p
                          className={`text-sm font-medium ${
                            daysUntil < 0 ? 'text-red-600' : 'text-gray-600'
                          }`}
                        >
                          {dueText}
                        </p>
                      </div>
                      <button
                        onClick={() => deleteAssessment(assessment.id)}
                        className="p-2 text-red-600 hover:bg-red-50 rounded transition"
                      >
                        <Trash2 size={20} />
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-4 text-sm text-gray-600">
                      <div>Due: {new Date(assessment.due_date).toLocaleDateString()}</div>
                      {assessment.weight_pct && (
                        <div>Weight: {assessment.weight_pct}%</div>
                      )}
                      {assessment.score !== null && (
                        <div>
                          Score: {assessment.score}/{assessment.max_score}
                          {' '}
                          ({((assessment.score / assessment.max_score) * 100).toFixed(1)}%)
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </>
      )}
    </div>
  );
}
