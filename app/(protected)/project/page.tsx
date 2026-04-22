'use client';

import { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Plus, Trash2, Calendar } from 'lucide-react';

interface Milestone {
  id: string;
  course_id: string;
  parent_id: string | null;
  title: string;
  description: string | null;
  status: 'todo' | 'in_progress' | 'done';
  due_date: string | null;
  order_index: number;
  created_at: string;
  updated_at: string;
}

interface Course {
  id: string;
  name: string;
  color: string;
}

export default function ProjectPage() {
  const supabase = createClient();

  const [courses, setCourses] = useState<Course[]>([]);
  const [selectedCourse, setSelectedCourse] = useState<string>('');
  const [milestones, setMilestones] = useState<Milestone[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    due_date: '',
  });
  const [draggedId, setDraggedId] = useState<string | null>(null);

  useEffect(() => {
    fetchCourses();
  }, []);

  useEffect(() => {
    if (selectedCourse) {
      fetchMilestones(selectedCourse);
    }
  }, [selectedCourse]);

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
      if (data && data.length > 0) {
        setSelectedCourse(data[data.length - 1].id);
      }
      setLoading(false);
    } catch (err) {
      console.error('Error fetching courses:', err);
      setLoading(false);
    }
  };

  const fetchMilestones = async (courseId: string) => {
    try {
      const { data } = await supabase
        .from('milestones')
        .select('*')
        .eq('course_id', courseId)
        .eq('parent_id', null)
        .order('order_index');

      setMilestones(data || []);
    } catch (err) {
      console.error('Error fetching milestones:', err);
    }
  };

  const addMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title || !selectedCourse) return;

    try {
      const { error } = await supabase.from('milestones').insert([
        {
          course_id: selectedCourse,
          title: formData.title,
          description: formData.description || null,
          due_date: formData.due_date || null,
          status: 'todo',
          order_index: milestones.length,
        },
      ]);

      if (error) throw error;

      setFormData({ title: '', description: '', due_date: '' });
      setShowForm(false);
      await fetchMilestones(selectedCourse);
    } catch (err) {
      console.error('Error adding milestone:', err);
    }
  };

  const updateMilestoneStatus = async (
    id: string,
    status: 'todo' | 'in_progress' | 'done'
  ) => {
    try {
      const { error } = await supabase
        .from('milestones')
        .update({ status })
        .eq('id', id);

      if (error) throw error;
      await fetchMilestones(selectedCourse);
    } catch (err) {
      console.error('Error updating milestone:', err);
    }
  };

  const deleteMilestone = async (id: string) => {
    try {
      const { error } = await supabase
        .from('milestones')
        .delete()
        .eq('id', id);

      if (error) throw error;
      await fetchMilestones(selectedCourse);
    } catch (err) {
      console.error('Error deleting milestone:', err);
    }
  };

  const getMilestonesByStatus = (status: 'todo' | 'in_progress' | 'done') => {
    return milestones.filter((m) => m.status === status);
  };

  const getDaysUntilDue = (dueDate: string | null) => {
    if (!dueDate) return null;
    const due = new Date(dueDate);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    due.setHours(0, 0, 0, 0);
    const diffTime = due.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
  };

  if (loading) {
    return <div className="text-center py-12">Loading...</div>;
  }

  if (courses.length === 0) {
    return (
      <div className="text-center py-12 bg-white rounded-lg">
        <p className="text-gray-600">Create a course first to add milestones.</p>
      </div>
    );
  }

  const selectedCourseData = courses.find((c) => c.id === selectedCourse);

  return (
    <div>
      <div className="flex items-center gap-3 mb-8">
        <div
          className="w-8 h-8 rounded"
          style={{ backgroundColor: selectedCourseData?.color }}
        />
        <h2 className="text-3xl font-bold text-gray-900">
          {selectedCourseData?.name} - Milestones
        </h2>
      </div>

      {courses.length > 1 && (
        <div className="mb-8">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Project Course
          </label>
          <select
            value={selectedCourse}
            onChange={(e) => setSelectedCourse(e.target.value)}
            className="px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 md:w-64"
          >
            {courses.map((course) => (
              <option key={course.id} value={course.id}>
                {course.name}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Add Milestone Button */}
      <button
        onClick={() => setShowForm(!showForm)}
        className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg transition mb-8"
      >
        <Plus size={20} />
        New Milestone
      </button>

      {showForm && (
        <form onSubmit={addMilestone} className="bg-white rounded-lg shadow p-6 mb-8">
          <div className="space-y-4">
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
                placeholder="Milestone title..."
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Description
              </label>
              <textarea
                value={formData.description}
                onChange={(e) =>
                  setFormData({ ...formData, description: e.target.value })
                }
                placeholder="What needs to be done?"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                rows={3}
              />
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
            <div className="flex gap-4">
              <button
                type="submit"
                className="px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg transition"
              >
                Create Milestone
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowForm(false);
                  setFormData({ title: '', description: '', due_date: '' });
                }}
                className="px-6 py-2 text-gray-600 hover:bg-gray-100 rounded-lg transition"
              >
                Cancel
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Kanban Board */}
      <div className="grid md:grid-cols-3 gap-6">
        {(['todo', 'in_progress', 'done'] as const).map((status) => {
          const statusMilestones = getMilestonesByStatus(status);
          const statusLabels = {
            todo: 'To Do',
            in_progress: 'In Progress',
            done: 'Done',
          };
          const statusColors = {
            todo: 'bg-gray-50',
            in_progress: 'bg-blue-50',
            done: 'bg-green-50',
          };

          return (
            <div
              key={status}
              className={`${statusColors[status]} rounded-lg p-6 min-h-96`}
            >
              <h3 className="font-semibold text-gray-900 mb-4">
                {statusLabels[status]} ({statusMilestones.length})
              </h3>

              <div className="space-y-3">
                {statusMilestones.map((milestone) => {
                  const daysUntil = getDaysUntilDue(milestone.due_date);

                  return (
                    <div
                      key={milestone.id}
                      draggable
                      onDragStart={() => setDraggedId(milestone.id)}
                      onDrop={(e) => {
                        e.preventDefault();
                        if (draggedId && draggedId !== milestone.id) {
                          updateMilestoneStatus(draggedId, status);
                          setDraggedId(null);
                        }
                      }}
                      onDragOver={(e) => e.preventDefault()}
                      className="bg-white rounded-lg shadow p-4 cursor-move hover:shadow-md transition border-l-4"
                      style={{
                        borderLeftColor: selectedCourseData?.color || '#3b82f6',
                        opacity: draggedId === milestone.id ? 0.5 : 1,
                      }}
                    >
                      <div className="flex items-start justify-between mb-2">
                        <h4 className="font-medium text-gray-900 flex-1">
                          {milestone.title}
                        </h4>
                        <button
                          onClick={() => deleteMilestone(milestone.id)}
                          className="p-1 text-red-600 hover:bg-red-50 rounded"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>

                      {milestone.description && (
                        <p className="text-sm text-gray-600 mb-2">
                          {milestone.description}
                        </p>
                      )}

                      {milestone.due_date && (
                        <div
                          className={`flex items-center gap-1 text-xs ${
                            daysUntil !== null && daysUntil < 0
                              ? 'text-red-600'
                              : daysUntil !== null && daysUntil <= 3
                                ? 'text-orange-600'
                                : 'text-gray-600'
                          }`}
                        >
                          <Calendar size={14} />
                          {daysUntil !== null && daysUntil < 0
                            ? `Overdue (${Math.abs(daysUntil)}d)`
                            : daysUntil === 0
                              ? 'Due today'
                              : `Due in ${daysUntil}d`}
                        </div>
                      )}

                      <div className="mt-2 text-xs text-gray-500">
                        {new Date(milestone.created_at).toLocaleDateString()}
                      </div>
                    </div>
                  );
                })}
              </div>

              {statusMilestones.length === 0 && (
                <div className="text-center py-8 text-gray-500">
                  No milestones
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
