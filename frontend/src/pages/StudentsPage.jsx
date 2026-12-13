import { CheckCircle2, Edit3, Plus, Search, Trash2, UserPlus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState, ErrorBanner, LoadingState } from '../components/StateViews';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiRequest } from '../services/api';

export function StudentsPage() {
  const { user, addNotification } = useAuth();
  const toast = useToast();
  const [students, setStudents] = useState([]);
  const [selected, setSelected] = useState(null);
  const [detail, setDetail] = useState(null);
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Forms
  const [showAddStudent, setShowAddStudent] = useState(false);
  const [newStu, setNewStu] = useState({ full_name: '', email: '', register_number: '', department: 'CSE', semester: 6, cgpa: 7.5 });
  const [attForm, setAttForm] = useState({ subject_code: 'CS601', subject_name: 'Machine Learning', status: 'present' });
  const [markForm, setMarkForm] = useState({ subject_code: 'CS601', subject_name: 'Machine Learning', exam_type: 'internal_1', marks_obtained: 80 });
  const [asgForm, setAsgForm] = useState({ subject_code: 'CS601', subject_name: 'Machine Learning', title: '' });
  const [editGoal, setEditGoal] = useState('');
  const [editingProfile, setEditingProfile] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [skillInput, setSkillInput] = useState('');

  const isStaff = user.role === 'faculty' || user.role === 'admin';

  async function loadStudents() {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (deptFilter) params.set('department', deptFilter);
      if (search) params.set('search', search);
      const res = await apiRequest(`/students?${params.toString()}`);
      setStudents(res.students || []);
      if (res.students?.length && !selected) {
        loadDetail(res.students[0].id);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function loadDetail(id) {
    setSelected(id);
    try {
      const res = await apiRequest(`/students/${id}`);
      setDetail(res);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    loadStudents();
  }, [deptFilter]);

  async function handleCreateStudent(e) {
    e.preventDefault();
    try {
      const res = await apiRequest('/students', {
        method: 'POST',
        body: JSON.stringify(newStu),
      });
      setShowAddStudent(false);
      setNewStu({ full_name: '', email: '', register_number: '', department: 'CSE', semester: 6, cgpa: 7.5 });
      addNotification('Student Registered', `${res.student.full_name} added successfully.`);
      await loadStudents();
      loadDetail(res.student.id);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleRecordAttendance(e) {
    e.preventDefault();
    if (!selected) return;
    try {
      await apiRequest(`/students/${selected}/attendance`, {
        method: 'POST',
        body: JSON.stringify({ ...attForm, semester: detail?.student?.semester || 6 }),
      });
      loadDetail(selected);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleRecordMarks(e) {
    e.preventDefault();
    if (!selected) return;
    try {
      await apiRequest(`/students/${selected}/marks`, {
        method: 'POST',
        body: JSON.stringify({ ...markForm, semester: detail?.student?.semester || 6 }),
      });
      loadDetail(selected);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleAddSkill(e) {
    e.preventDefault();
    if (!selected || !skillInput.trim()) return;
    try {
      await apiRequest(`/students/${selected}/skills`, {
        method: 'POST',
        body: JSON.stringify({ skill_name: skillInput.trim() }),
      });
      setSkillInput('');
      loadDetail(selected);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleMarkSubmitted(assignmentId) {
    try {
      await apiRequest(`/students/assignments/${assignmentId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'submitted' }),
      });
      toast.success('Assignment marked as submitted.');
      loadDetail(selected);
    } catch (err) {
      toast.error(err.message);
    }
  }

  async function handleCreateAssignment(e) {
    e.preventDefault();
    if (!selected || !asgForm.title.trim()) return;
    try {
      await apiRequest(`/students/${selected}/assignments`, {
        method: 'POST',
        body: JSON.stringify(asgForm),
      });
      setAsgForm({ ...asgForm, title: '' });
      toast.success('Assignment created.');
      loadDetail(selected);
    } catch (err) {
      toast.error(err.message);
    }
  }

  async function handleSaveGoal(e) {
    e.preventDefault();
    if (!selected) return;
    try {
      await apiRequest(`/students/${selected}`, {
        method: 'PATCH',
        body: JSON.stringify({ career_goal: editGoal }),
      });
      setEditingProfile(false);
      toast.success('Student profile updated.');
      loadDetail(selected);
    } catch (err) {
      toast.error(err.message);
    }
  }

  async function handleDeleteStudent() {
    if (!selected) return;
    try {
      await apiRequest(`/students/${selected}`, { method: 'DELETE' });
      setConfirmDelete(false);
      setSelected(null);
      setDetail(null);
      toast.success('Student record removed.');
      await loadStudents();
    } catch (err) {
      toast.error(err.message);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Smart Student Management</h1>
          <p className="text-sm text-slate-500">
            Profiles, attendance logs, internal/semester marks, assignments, and verified skills.
          </p>
        </div>
        {isStaff && (
          <button
            onClick={() => setShowAddStudent((v) => !v)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 transition"
          >
            <UserPlus className="h-4 w-4" />
            Register Student
          </button>
        )}
      </div>

      <ErrorBanner error={error} onRetry={loadStudents} />

      {showAddStudent && isStaff && (
        <form onSubmit={handleCreateStudent} className="bg-white rounded-2xl border border-blue-200 p-5 shadow-sm grid sm:grid-cols-3 gap-4">
          <input
            required
            placeholder="Full Name"
            value={newStu.full_name}
            onChange={(e) => setNewStu({ ...newStu, full_name: e.target.value })}
            className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
          />
          <input
            required
            placeholder="Register No. (e.g. 23CSE099)"
            value={newStu.register_number}
            onChange={(e) => setNewStu({ ...newStu, register_number: e.target.value })}
            className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
          />
          <input
            type="email"
            placeholder="Email"
            value={newStu.email}
            onChange={(e) => setNewStu({ ...newStu, email: e.target.value })}
            className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
          />
          <select
            value={newStu.department}
            onChange={(e) => setNewStu({ ...newStu, department: e.target.value })}
            className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
          >
            <option value="CSE">CSE</option>
            <option value="AI&DS">AI&amp;DS</option>
            <option value="ECE">ECE</option>
            <option value="IT">IT</option>
            <option value="MECH">MECH</option>
          </select>
          <input
            type="number"
            min="1"
            max="8"
            value={newStu.semester}
            onChange={(e) => setNewStu({ ...newStu, semester: Number(e.target.value) })}
            placeholder="Semester"
            className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
          />
          <div className="flex gap-2">
            <button type="submit" className="flex-1 bg-blue-600 text-white rounded-xl text-sm font-semibold hover:bg-blue-700">
              Save
            </button>
            <button type="button" onClick={() => setShowAddStudent(false)} className="px-3 rounded-xl border border-slate-200 text-sm">
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Search & Filter */}
      {isStaff && (
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && loadStudents()}
              placeholder="Search by name, register number, or department..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm"
            />
          </div>
          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm"
          >
            <option value="">All Departments</option>
            <option value="CSE">CSE</option>
            <option value="AI&DS">AI&amp;DS</option>
            <option value="ECE">ECE</option>
            <option value="IT">IT</option>
          </select>
          <button
            onClick={loadStudents}
            className="px-4 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800"
          >
            Search
          </button>
        </div>
      )}

      {loading ? (
        <LoadingState />
      ) : students.length === 0 ? (
        <EmptyState title="No students found" description="Try adjusting your search filter or register a new student." />
      ) : (
        <div className="grid lg:grid-cols-3 gap-6">
          {/* Student List */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-2 h-fit">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400 px-2 mb-2">
              Students ({students.length})
            </h2>
            {students.map((s) => (
              <button
                key={s.id}
                onClick={() => loadDetail(s.id)}
                className={`w-full text-left p-3 rounded-xl border transition ${
                  selected === s.id
                    ? 'border-blue-500 bg-blue-50/70'
                    : 'border-slate-100 hover:bg-slate-50'
                }`}
              >
                <p className="text-sm font-semibold text-slate-900">{s.full_name}</p>
                <p className="text-xs text-slate-500">
                  {s.register_number} • {s.department} • Sem {s.semester} • CGPA {s.cgpa}
                </p>
              </button>
            ))}
          </div>

          {/* Student Detail */}
          <div className="lg:col-span-2 space-y-6">
            {detail && (
              <>
                <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h2 className="text-xl font-bold text-slate-900">{detail.student.full_name}</h2>
                        <p className="text-sm text-slate-500">
                          {detail.student.register_number} • {detail.student.department} • Semester {detail.student.semester}
                        </p>
                        <p className="text-xs text-blue-700 font-medium mt-1">
                          Career Goal: {detail.student.career_goal || 'Not set'}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="px-3 py-1 rounded-full bg-blue-100 text-blue-800 text-xs font-bold">
                          CGPA: {detail.student.cgpa}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setEditGoal(detail.student.career_goal || '');
                            setEditingProfile((v) => !v);
                          }}
                          className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
                          title="Edit Profile"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        {user.role === 'admin' && (
                          <button
                            type="button"
                            onClick={() => setConfirmDelete(true)}
                            className="p-2 rounded-xl border border-red-200 text-red-600 hover:bg-red-50"
                            title="Delete Student"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    {editingProfile && (
                      <form onSubmit={handleSaveGoal} className="mt-4 flex gap-2 max-w-md">
                        <input
                          value={editGoal}
                          onChange={(e) => setEditGoal(e.target.value)}
                          placeholder="Update career goal..."
                          className="flex-1 px-3 py-1.5 rounded-xl border border-slate-200 text-xs"
                        />
                        <button type="submit" className="px-3 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-semibold">
                          Save
                        </button>
                      </form>
                    )}

                  {/* Skills */}
                  <div className="mt-5">
                    <p className="text-xs font-bold uppercase text-slate-400 mb-2">Skills</p>
                    <div className="flex flex-wrap gap-2 mb-3">
                      {detail.skills.map((sk) => (
                        <span key={sk.id} className="px-3 py-1 rounded-full bg-sky-50 border border-sky-200 text-sky-800 text-xs font-medium">
                          {sk.skill_name}
                        </span>
                      ))}
                    </div>
                    <form onSubmit={handleAddSkill} className="flex gap-2 max-w-sm">
                      <input
                        value={skillInput}
                        onChange={(e) => setSkillInput(e.target.value)}
                        placeholder="Add skill (e.g. Docker)"
                        className="flex-1 px-3 py-1.5 rounded-xl border border-slate-200 text-xs"
                      />
                      <button type="submit" className="px-3 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-semibold inline-flex items-center gap-1">
                        <Plus className="h-3.5 w-3.5" /> Add
                      </button>
                    </form>
                  </div>
                </div>

                {/* Attendance & Marks */}
                <div className="grid md:grid-cols-2 gap-6">
                  <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                    <h3 className="text-sm font-bold text-slate-900 mb-3">Attendance Records ({detail.attendance.length})</h3>
                    {isStaff && (
                      <form onSubmit={handleRecordAttendance} className="flex flex-wrap gap-2 mb-4">
                        <input
                          value={attForm.subject_code}
                          onChange={(e) => setAttForm({ ...attForm, subject_code: e.target.value })}
                          className="w-20 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
                          placeholder="Code"
                        />
                        <input
                          value={attForm.subject_name}
                          onChange={(e) => setAttForm({ ...attForm, subject_name: e.target.value })}
                          className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
                          placeholder="Subject"
                        />
                        <select
                          value={attForm.status}
                          onChange={(e) => setAttForm({ ...attForm, status: e.target.value })}
                          className="px-2 py-1.5 rounded-lg border border-slate-200 text-xs bg-white"
                        >
                          <option value="present">Present</option>
                          <option value="absent">Absent</option>
                          <option value="late">Late</option>
                        </select>
                        <button type="submit" className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold">
                          Log
                        </button>
                      </form>
                    )}
                    <div className="space-y-2 max-h-48 overflow-y-auto">
                      {detail.attendance.map((a) => (
                        <div key={a.id} className="flex items-center justify-between text-xs p-2 rounded-lg bg-slate-50">
                          <span>{a.subject_code} • {a.attendance_date}</span>
                          <span className={`font-semibold capitalize ${a.status === 'present' ? 'text-emerald-600' : 'text-red-600'}`}>
                            {a.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                    <h3 className="text-sm font-bold text-slate-900 mb-3">Internal &amp; Semester Marks</h3>
                    {isStaff && (
                      <form onSubmit={handleRecordMarks} className="flex flex-wrap gap-2 mb-4">
                        <input
                          value={markForm.subject_code}
                          onChange={(e) => setMarkForm({ ...markForm, subject_code: e.target.value })}
                          className="w-20 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
                        />
                        <input
                          value={markForm.subject_name}
                          onChange={(e) => setMarkForm({ ...markForm, subject_name: e.target.value })}
                          className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
                        />
                        <input
                          type="number"
                          min="0"
                          max="100"
                          value={markForm.marks_obtained}
                          onChange={(e) => setMarkForm({ ...markForm, marks_obtained: Number(e.target.value) })}
                          className="w-16 px-2 py-1.5 rounded-lg border border-slate-200 text-xs"
                        />
                        <button type="submit" className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold">
                          Save
                        </button>
                      </form>
                    )}
                    <div className="space-y-2 max-h-48 overflow-y-auto">
                      {detail.marks.map((m) => (
                        <div key={m.id} className="flex items-center justify-between text-xs p-2 rounded-lg bg-slate-50">
                          <span>{m.subject_name} ({m.exam_type})</span>
                          <span className="font-bold text-slate-900">
                            {m.marks_obtained}/{m.max_marks} ({m.grade})
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Assignments */}
                <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                  <h3 className="text-sm font-bold text-slate-900 mb-3">Assignments</h3>
                  {isStaff && (
                    <form onSubmit={handleCreateAssignment} className="flex flex-wrap gap-2 mb-4">
                      <input
                        value={asgForm.subject_code}
                        onChange={(e) => setAsgForm({ ...asgForm, subject_code: e.target.value })}
                        className="w-20 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
                        placeholder="Code"
                      />
                      <input
                        value={asgForm.title}
                        onChange={(e) => setAsgForm({ ...asgForm, title: e.target.value })}
                        className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
                        placeholder="New assignment title..."
                      />
                      <button type="submit" className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold">
                        Assign
                      </button>
                    </form>
                  )}
                  <div className="space-y-2">
                    {detail.assignments.map((asg) => (
                      <div key={asg.id} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100">
                        <div>
                          <p className="text-sm font-semibold text-slate-800">{asg.title}</p>
                          <p className="text-xs text-slate-500">{asg.subject_name} • Status: {asg.status}</p>
                        </div>
                        {asg.status === 'pending' ? (
                          <button
                            onClick={() => handleMarkSubmitted(asg.id)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Mark Submitted
                          </button>
                        ) : (
                          <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
                            {asg.score !== null ? `Score: ${asg.score}` : asg.status}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}
      <ConfirmDialog
        open={confirmDelete}
        title="Delete Student Record"
        description="Are you sure you want to remove this student record? This action cannot be undone."
        confirmLabel="Delete"
        destructive
        onConfirm={handleDeleteStudent}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  );
}
