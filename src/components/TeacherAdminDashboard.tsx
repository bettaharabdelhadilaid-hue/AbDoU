import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileText,
  Plus,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { CurriculumLevelId, DifficultyMode, OperationMode } from '../engines/exerciseGenerator';
import {
  addClassroomStudent,
  adminListAllUsers,
  adminListTeacherRequests,
  adminResolveTeacherRequest,
  adminUpdateUserRole,
  ClassroomAssignmentRecord,
  ClassroomRecord,
  ClassroomStudentRecord,
  createClassroom,
  createClassroomAssignment,
  deleteClassroom,
  deleteClassroomStudent,
  fetchClassroomAssignments,
  fetchClassroomStudents,
  fetchOwnTeacherRequest,
  fetchTeacherClassrooms,
  submitTeacherRequest,
  TeacherRequestRecord,
  updateClassroomStudent,
  UserProfile,
  UserRole,
} from '../services/firestoreService';

interface TeacherAdminDashboardProps {
  profile: UserProfile;
  isCloudSignedIn: boolean;
  onOpenWorksheetForStudent: (studentName: string, level: CurriculumLevelId) => void;
}

const LOCAL_CLASSES_KEY = 'soroban_local_classrooms_v1';

export const TeacherAdminDashboard: React.FC<TeacherAdminDashboardProps> = ({
  profile,
  isCloudSignedIn,
  onOpenWorksheetForStudent,
}) => {
  const isTeacherOrAdmin = profile.role === 'teacher' || profile.role === 'admin';
  const isAdmin = profile.role === 'admin';

  const [classrooms, setClassrooms] = useState<ClassroomRecord[]>([]);
  const [selectedClassId, setSelectedClassId] = useState<string>('');
  const [students, setStudents] = useState<ClassroomStudentRecord[]>([]);
  const [assignments, setAssignments] = useState<ClassroomAssignmentRecord[]>([]);
  const [loading, setLoading] = useState(false);

  // New classroom form
  const [newClassName, setNewClassName] = useState('');
  const [newClassLevel, setNewClassLevel] = useState<CurriculumLevelId>(1);

  // New student form
  const [newStudentName, setNewStudentName] = useState('');
  const [newStudentLevel, setNewStudentLevel] = useState<CurriculumLevelId>(1);
  const [newStudentNotes, setNewStudentNotes] = useState('');

  // New assignment form
  const [asgTitle, setAsgTitle] = useState('');
  const [asgLevel, setAsgLevel] = useState<CurriculumLevelId>(1);
  const [asgOp, setAsgOp] = useState<OperationMode>('mixed');
  const [asgDifficulty, setAsgDifficulty] = useState<DifficultyMode>('beginner');
  const [asgTerms, setAsgTerms] = useState(4);
  const [asgCount, setAsgCount] = useState(20);

  // Teacher elevation request (for signed-in students)
  const [schoolName, setSchoolName] = useState('');
  const [ownRequest, setOwnRequest] = useState<TeacherRequestRecord | null>(null);
  const [reqMessage, setReqMessage] = useState('');

  // Admin panel state
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [teacherRequests, setTeacherRequests] = useState<TeacherRequestRecord[]>([]);

  // Local fallback storage when not signed in
  const loadLocalSandbox = () => {
    try {
      const raw = localStorage.getItem(LOCAL_CLASSES_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        setClassrooms(parsed.classrooms || []);
        if (parsed.classrooms?.[0]) {
          const cid = parsed.classrooms[0].id;
          setSelectedClassId(cid);
          setStudents(parsed.studentsByClass?.[cid] || []);
          setAssignments(parsed.assignmentsByClass?.[cid] || []);
        }
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (!isCloudSignedIn) {
      loadLocalSandbox();
      return;
    }

    const loadCloud = async () => {
      setLoading(true);
      try {
        if (isTeacherOrAdmin) {
          const list = await fetchTeacherClassrooms(profile.uid);
          setClassrooms(list);
          if (list.length > 0 && !selectedClassId) {
            setSelectedClassId(list[0].id);
          }
        } else {
          const req = await fetchOwnTeacherRequest(profile.uid);
          setOwnRequest(req);
        }

        if (isAdmin) {
          const [usersList, reqs] = await Promise.all([
            adminListAllUsers(),
            adminListTeacherRequests(),
          ]);
          setAllUsers(usersList);
          setTeacherRequests(reqs);
        }
      } finally {
        setLoading(false);
      }
    };
    loadCloud();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isCloudSignedIn, profile.uid, profile.role]);

  useEffect(() => {
    if (!selectedClassId) {
      setStudents([]);
      setAssignments([]);
      return;
    }
    if (!isCloudSignedIn) {
      try {
        const raw = localStorage.getItem(LOCAL_CLASSES_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          setStudents(parsed.studentsByClass?.[selectedClassId] || []);
          setAssignments(parsed.assignmentsByClass?.[selectedClassId] || []);
        }
      } catch {
        // ignore
      }
      return;
    }

    const loadDetails = async () => {
      const [stList, asList] = await Promise.all([
        fetchClassroomStudents(selectedClassId, profile.uid),
        fetchClassroomAssignments(selectedClassId, profile.uid),
      ]);
      setStudents(stList);
      setAssignments(asList);
    };
    loadDetails();
  }, [selectedClassId, isCloudSignedIn, profile.uid]);

  const saveLocalSandbox = (
    nextClasses: ClassroomRecord[],
    nextStudents: ClassroomStudentRecord[],
    nextAssignments: ClassroomAssignmentRecord[],
    cid: string
  ) => {
    try {
      const raw = localStorage.getItem(LOCAL_CLASSES_KEY);
      const parsed = raw ? JSON.parse(raw) : { studentsByClass: {}, assignmentsByClass: {} };
      parsed.classrooms = nextClasses;
      if (cid) {
        parsed.studentsByClass[cid] = nextStudents;
        parsed.assignmentsByClass[cid] = nextAssignments;
      }
      localStorage.setItem(LOCAL_CLASSES_KEY, JSON.stringify(parsed));
    } catch {
      // ignore
    }
  };

  const handleCreateClassroom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClassName.trim()) return;
    if (!isCloudSignedIn) {
      const id = `local_cls_${Date.now()}`;
      const cls: ClassroomRecord = {
        id,
        teacherId: 'local',
        teacherName: profile.displayName,
        name: newClassName.trim(),
        level: newClassLevel,
      };
      const next = [...classrooms, cls];
      setClassrooms(next);
      setSelectedClassId(id);
      saveLocalSandbox(next, [], [], id);
      setNewClassName('');
      return;
    }

    const id = await createClassroom(profile.uid, profile.displayName, newClassName.trim(), newClassLevel);
    const list = await fetchTeacherClassrooms(profile.uid);
    setClassrooms(list);
    setSelectedClassId(id);
    setNewClassName('');
  };

  const handleDeleteClassroom = async (cid: string) => {
    if (!isCloudSignedIn) {
      const next = classrooms.filter((c) => c.id !== cid);
      setClassrooms(next);
      setSelectedClassId(next[0]?.id || '');
      saveLocalSandbox(next, [], [], '');
      return;
    }
    await deleteClassroom(cid);
    const list = await fetchTeacherClassrooms(profile.uid);
    setClassrooms(list);
    setSelectedClassId(list[0]?.id || '');
  };

  const handleAddStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClassId || !newStudentName.trim()) return;
    if (!isCloudSignedIn) {
      const stu: ClassroomStudentRecord = {
        id: `local_stu_${Date.now()}`,
        classroomId: selectedClassId,
        teacherId: 'local',
        fullName: newStudentName.trim(),
        level: newStudentLevel,
        accuracyAvg: 0,
        completedExercises: 0,
        notes: newStudentNotes.trim(),
      };
      const next = [...students, stu];
      setStudents(next);
      saveLocalSandbox(classrooms, next, assignments, selectedClassId);
      setNewStudentName('');
      setNewStudentNotes('');
      return;
    }

    await addClassroomStudent(
      selectedClassId,
      profile.uid,
      newStudentName.trim(),
      newStudentLevel,
      newStudentNotes.trim()
    );
    const list = await fetchClassroomStudents(selectedClassId, profile.uid);
    setStudents(list);
    setNewStudentName('');
    setNewStudentNotes('');
  };

  const handlePromoteStudentLevel = async (stu: ClassroomStudentRecord, delta: 1 | -1) => {
    const nextLvl = Math.max(0, Math.min(7, stu.level + delta)) as CurriculumLevelId;
    if (!isCloudSignedIn) {
      const next = students.map((s) => (s.id === stu.id ? { ...s, level: nextLvl } : s));
      setStudents(next);
      saveLocalSandbox(classrooms, next, assignments, selectedClassId);
      return;
    }
    await updateClassroomStudent(selectedClassId, stu.id, {
      fullName: stu.fullName,
      level: nextLvl,
      accuracyAvg: stu.accuracyAvg,
      completedExercises: stu.completedExercises,
      notes: stu.notes,
    });
    const list = await fetchClassroomStudents(selectedClassId, profile.uid);
    setStudents(list);
  };

  const handleDeleteStudent = async (studentId: string) => {
    if (!isCloudSignedIn) {
      const next = students.filter((s) => s.id !== studentId);
      setStudents(next);
      saveLocalSandbox(classrooms, next, assignments, selectedClassId);
      return;
    }
    await deleteClassroomStudent(selectedClassId, studentId);
    const list = await fetchClassroomStudents(selectedClassId, profile.uid);
    setStudents(list);
  };

  const handleAddAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClassId || !asgTitle.trim()) return;
    if (!isCloudSignedIn) {
      const asg: ClassroomAssignmentRecord = {
        id: `local_asg_${Date.now()}`,
        classroomId: selectedClassId,
        teacherId: 'local',
        title: asgTitle.trim(),
        level: asgLevel,
        operation: asgOp,
        termsCount: asgTerms,
        exerciseCount: asgCount,
        difficulty: asgDifficulty,
      };
      const next = [asg, ...assignments];
      setAssignments(next);
      saveLocalSandbox(classrooms, students, next, selectedClassId);
      setAsgTitle('');
      return;
    }

    await createClassroomAssignment(selectedClassId, profile.uid, {
      title: asgTitle.trim(),
      level: asgLevel,
      operation: asgOp,
      termsCount: asgTerms,
      exerciseCount: asgCount,
      difficulty: asgDifficulty,
    });
    const list = await fetchClassroomAssignments(selectedClassId, profile.uid);
    setAssignments(list);
    setAsgTitle('');
  };

  const handleExportCsv = () => {
    const activeCls = classrooms.find((c) => c.id === selectedClassId);
    const headers = ['Student Name', 'Level', 'Accuracy %', 'Completed Exercises', 'Notes'];
    const rows = students.map((s) => [
      `"${s.fullName.replace(/"/g, '""')}"`,
      s.level,
      s.accuracyAvg,
      s.completedExercises,
      `"${(s.notes || '').replace(/"/g, '""')}"`,
    ]);
    const csv = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `soroban-report-${activeCls?.name || 'classroom'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSubmitTeacherReq = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schoolName.trim()) return;
    await submitTeacherRequest(profile.uid, profile.displayName, schoolName.trim());
    const req = await fetchOwnTeacherRequest(profile.uid);
    setOwnRequest(req);
    setReqMessage('تم إرسال طلب تفعيل حساب المعلم إلى مدير المنصة للمراجعة.');
  };

  const activeClassroom = classrooms.find((c) => c.id === selectedClassId);

  // If signed in as Student only, show Teacher Access Request card cleanly
  if (isCloudSignedIn && !isTeacherOrAdmin) {
    return (
      <div className="bg-white border border-neutral-200 rounded-xl p-6 max-w-2xl mx-auto space-y-4">
        <div className="flex items-center gap-2 text-red-700">
          <ShieldCheck className="w-5 h-5" />
          <h2 className="font-display text-xl font-bold text-neutral-900">
            بوابة المعلمين والإدارة
          </h2>
        </div>
        <p className="text-sm text-neutral-600 leading-relaxed">
          حسابك مسجل حالياً بدور <strong>طالب</strong>. لإنشاء الفصول وإدارة الطلاب وإرسال التقارير،
          يمكنك تقديم طلب تفعيل صلاحية معلم ليقوم مدير المنصة باعتماده.
        </p>

        {ownRequest ? (
          <div className="p-4 rounded-lg bg-neutral-50 border border-neutral-200 text-sm">
            حالة طلبك للمدرسة/المركز (<strong>{ownRequest.schoolName}</strong>):{' '}
            <span className="font-bold text-red-700">
              {ownRequest.status === 'pending'
                ? 'قيد المراجعة'
                : ownRequest.status === 'approved'
                  ? 'مقبول'
                  : 'مرفوض'}
            </span>
          </div>
        ) : (
          <form onSubmit={handleSubmitTeacherReq} className="space-y-3 pt-2">
            <label className="block">
              <span className="text-xs font-semibold text-neutral-700">
                اسم المدرسة أو المركز التعليمي
              </span>
              <input
                type="text"
                required
                value={schoolName}
                onChange={(e) => setSchoolName(e.target.value)}
                placeholder="مثال: أكاديمية النخبة للحساب الذهني"
                className="mt-1 w-full px-3 py-2 text-sm bg-neutral-50 border border-neutral-300 rounded-lg"
              />
            </label>
            <button
              type="submit"
              className="px-5 py-2.5 bg-red-700 text-white text-xs font-semibold rounded-lg hover:bg-red-800 transition-colors"
            >
              إرسال طلب صلاحية معلم
            </button>
          </form>
        )}
        {reqMessage && <p className="text-xs text-emerald-700 font-semibold">{reqMessage}</p>}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {!isCloudSignedIn && (
        <div className="bg-neutral-900 text-white rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs">
            <strong>وضع المعاينة المحلية للمعلم:</strong> يمكنك تجربة إنشاء الفصول وإضافة الطلاب
            وتعيين الواجبات وتصدير التقارير محلياً. سجّل الدخول بحساب Google للمزامنة السحابية عبر
            الأجهزة.
          </div>
        </div>
      )}

      {/* Teacher Classrooms & Students Management */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Classrooms Sidebar */}
        <div className="lg:col-span-4 bg-white border border-neutral-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-neutral-200">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-red-700" />
              <h3 className="font-display text-base font-bold text-neutral-900">
                الفصول والمجموعات
              </h3>
            </div>
            <span className="text-xs font-mono-math text-neutral-500">{classrooms.length}</span>
          </div>

          <form onSubmit={handleCreateClassroom} className="space-y-2">
            <input
              type="text"
              value={newClassName}
              onChange={(e) => setNewClassName(e.target.value)}
              placeholder="اسم الفصل (مثال: مجموعة أبطال السوروبان)"
              className="w-full px-3 py-2 text-xs bg-neutral-50 border border-neutral-300 rounded-lg"
            />
            <div className="flex gap-2">
              <select
                value={newClassLevel}
                onChange={(e) => setNewClassLevel(Number(e.target.value) as CurriculumLevelId)}
                className="flex-1 px-3 py-2 text-xs bg-neutral-50 border border-neutral-300 rounded-lg"
              >
                {[0, 1, 2, 3, 4, 5, 6, 7].map((l) => (
                  <option key={l} value={l}>
                    المستوى {l}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="inline-flex items-center gap-1 px-4 py-2 bg-red-700 text-white text-xs font-semibold rounded-lg hover:bg-red-800"
              >
                <Plus className="w-3.5 h-3.5" />
                إنشاء
              </button>
            </div>
          </form>

          {loading ? (
            <div className="text-xs text-neutral-500 py-4 text-center">جارٍ التحميل...</div>
          ) : classrooms.length === 0 ? (
            <div className="text-xs text-neutral-500 py-6 text-center">
              لا توجد فصول بعد. أنشئ فصلك الأول من الأعلى.
            </div>
          ) : (
            <div className="space-y-2">
              {classrooms.map((cls) => (
                <div
                  key={cls.id}
                  onClick={() => setSelectedClassId(cls.id)}
                  className={`p-3 rounded-lg border cursor-pointer flex items-center justify-between gap-2 transition-colors ${
                    cls.id === selectedClassId
                      ? 'bg-red-50 border-red-300'
                      : 'bg-neutral-50 border-neutral-200 hover:bg-neutral-100'
                  }`}
                >
                  <div>
                    <div className="text-xs font-bold text-neutral-900">{cls.name}</div>
                    <div className="text-[11px] text-neutral-500">
                      المستوى <span className="font-mono-math">{cls.level}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label="حذف الفصل"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteClassroom(cls.id);
                    }}
                    className="p-1.5 text-neutral-400 hover:text-red-700"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Active Classroom Workspace */}
        <div className="lg:col-span-8 space-y-6">
          {activeClassroom ? (
            <>
              {/* Students Roster */}
              <div className="bg-white border border-neutral-200 rounded-xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-neutral-200">
                  <div>
                    <h3 className="font-display text-lg font-bold text-neutral-900">
                      طلاب فصل: {activeClassroom.name}
                    </h3>
                    <p className="text-xs text-neutral-500">
                      إدارة الطلاب · متابعة المستوى · توليد أوراق عمل وتصدير التقارير
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-neutral-900 text-white rounded-lg hover:bg-neutral-800"
                  >
                    <Download className="w-3.5 h-3.5" />
                    تصدير تقرير CSV
                  </button>
                </div>

                <form
                  onSubmit={handleAddStudent}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center"
                >
                  <input
                    type="text"
                    value={newStudentName}
                    onChange={(e) => setNewStudentName(e.target.value)}
                    placeholder="اسم الطالب الكامل"
                    className="sm:col-span-4 px-3 py-2 text-xs bg-neutral-50 border border-neutral-300 rounded-lg"
                  />
                  <select
                    value={newStudentLevel}
                    onChange={(e) => setNewStudentLevel(Number(e.target.value) as CurriculumLevelId)}
                    className="sm:col-span-2 px-3 py-2 text-xs bg-neutral-50 border border-neutral-300 rounded-lg"
                  >
                    {[0, 1, 2, 3, 4, 5, 6, 7].map((l) => (
                      <option key={l} value={l}>
                        L{l}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={newStudentNotes}
                    onChange={(e) => setNewStudentNotes(e.target.value)}
                    placeholder="ملاحظة (اختياري)"
                    className="sm:col-span-4 px-3 py-2 text-xs bg-neutral-50 border border-neutral-300 rounded-lg"
                  />
                  <button
                    type="submit"
                    className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-2 bg-red-700 text-white text-xs font-semibold rounded-lg hover:bg-red-800"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    إضافة
                  </button>
                </form>

                {students.length === 0 ? (
                  <p className="text-xs text-neutral-500 py-6 text-center">
                    لا يوجد طلاب في هذا الفصل بعد.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-right">
                      <thead>
                        <tr className="border-b border-neutral-200 text-neutral-500">
                          <th className="py-2 font-semibold">الطالب</th>
                          <th className="py-2 font-semibold">المستوى</th>
                          <th className="py-2 font-semibold">ملاحظات</th>
                          <th className="py-2 font-semibold">إجراءات</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-100">
                        {students.map((stu) => (
                          <tr key={stu.id} className="hover:bg-neutral-50">
                            <td className="py-2.5 font-semibold text-neutral-900">{stu.fullName}</td>
                            <td className="py-2.5">
                              <div className="inline-flex items-center gap-1.5 font-mono-math">
                                <button
                                  type="button"
                                  onClick={() => handlePromoteStudentLevel(stu, -1)}
                                  className="px-1.5 py-0.5 border border-neutral-300 rounded hover:bg-neutral-100"
                                >
                                  -
                                </button>
                                <span className="font-bold">L{stu.level}</span>
                                <button
                                  type="button"
                                  onClick={() => handlePromoteStudentLevel(stu, 1)}
                                  className="px-1.5 py-0.5 border border-neutral-300 rounded hover:bg-neutral-100"
                                >
                                  +
                                </button>
                              </div>
                            </td>
                            <td className="py-2.5 text-neutral-500">{stu.notes || '—'}</td>
                            <td className="py-2.5">
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => onOpenWorksheetForStudent(stu.fullName, stu.level)}
                                  className="inline-flex items-center gap-1 text-red-700 font-semibold hover:underline"
                                >
                                  <FileText className="w-3.5 h-3.5" />
                                  ورقة عمل
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteStudent(stu.id)}
                                  className="text-neutral-400 hover:text-red-700"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Classroom Assignments */}
              <div className="bg-white border border-neutral-200 rounded-xl p-5 space-y-4">
                <h3 className="font-display text-base font-bold text-neutral-900 pb-3 border-b border-neutral-200">
                  تعيين تمارين وواجبات للفصل
                </h3>

                <form
                  onSubmit={handleAddAssignment}
                  className="grid grid-cols-2 sm:grid-cols-6 gap-2 items-center"
                >
                  <input
                    type="text"
                    value={asgTitle}
                    onChange={(e) => setAsgTitle(e.target.value)}
                    placeholder="عنوان الواجب"
                    className="col-span-2 px-3 py-2 text-xs bg-neutral-50 border border-neutral-300 rounded-lg"
                  />
                  <select
                    value={asgLevel}
                    onChange={(e) => setAsgLevel(Number(e.target.value) as CurriculumLevelId)}
                    className="px-2 py-2 text-xs bg-neutral-50 border border-neutral-300 rounded-lg"
                  >
                    {[0, 1, 2, 3, 4, 5, 6, 7].map((l) => (
                      <option key={l} value={l}>
                        L{l}
                      </option>
                    ))}
                  </select>
                  <select
                    value={asgOp}
                    onChange={(e) => setAsgOp(e.target.value as OperationMode)}
                    className="px-2 py-2 text-xs bg-neutral-50 border border-neutral-300 rounded-lg"
                  >
                    <option value="mixed">± جمع وطرح</option>
                    <option value="add">+ جمع</option>
                    <option value="sub">- طرح</option>
                    <option value="mul">× ضرب</option>
                    <option value="div">÷ قسمة</option>
                  </select>
                  <select
                    value={asgDifficulty}
                    onChange={(e) => setAsgDifficulty(e.target.value as DifficultyMode)}
                    className="px-2 py-2 text-xs bg-neutral-50 border border-neutral-300 rounded-lg"
                  >
                    <option value="beginner">مبتدئ</option>
                    <option value="intermediate">متوسط</option>
                    <option value="advanced">متقدم</option>
                  </select>
                  <button
                    type="submit"
                    className="px-3 py-2 bg-neutral-900 text-white text-xs font-semibold rounded-lg hover:bg-neutral-800"
                  >
                    إسناد واجب
                  </button>
                </form>

                {assignments.length > 0 && (
                  <div className="divide-y divide-neutral-100">
                    {assignments.map((a) => (
                      <div key={a.id} className="py-2.5 flex items-center justify-between text-xs">
                        <div>
                          <div className="font-bold text-neutral-900">{a.title}</div>
                          <div className="text-neutral-500">
                            المستوى <span className="font-mono-math">L{a.level}</span> ·{' '}
                            <span className="font-mono-math">{a.exerciseCount}</span> تمريناً ·{' '}
                            <span className="font-mono-math">{a.termsCount}</span> حدود
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onOpenWorksheetForStudent(activeClassroom.name, a.level)}
                          className="text-xs font-semibold text-red-700 hover:underline"
                        >
                          توليد ورقة PDF
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="bg-white border border-neutral-200 rounded-xl p-10 text-center text-sm text-neutral-500">
              اختر فصلاً أو أنشئ فصلاً جديداً للبدء بإدارة الطلاب والواجبات.
            </div>
          )}
        </div>
      </div>

      {/* Administrator Panel (Visible exclusively to Admin role) */}
      {isAdmin && isCloudSignedIn && (
        <div className="bg-white border border-neutral-200 rounded-xl p-6 space-y-5">
          <div className="flex items-center gap-2 pb-3 border-b border-neutral-200">
            <ShieldCheck className="w-5 h-5 text-red-700" />
            <h3 className="font-display text-lg font-bold text-neutral-900">
              لوحة إدارة النظام والصلاحيات (Administrator)
            </h3>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Teacher Requests */}
            <div>
              <h4 className="text-sm font-bold text-neutral-800 mb-3">طلبات صلاحية معلم</h4>
              {teacherRequests.length === 0 ? (
                <p className="text-xs text-neutral-500">لا توجد طلبات معلّقة حالياً.</p>
              ) : (
                <div className="space-y-2">
                  {teacherRequests.map((req) => (
                    <div
                      key={req.id}
                      className="p-3 rounded-lg border border-neutral-200 flex items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <div className="font-bold text-neutral-900">{req.displayName}</div>
                        <div className="text-neutral-500">
                          {req.schoolName} · الحالة: {req.status}
                        </div>
                      </div>
                      {req.status === 'pending' && (
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={async () => {
                              await adminResolveTeacherRequest(req.uid, 'approved');
                              const [u, r] = await Promise.all([
                                adminListAllUsers(),
                                adminListTeacherRequests(),
                              ]);
                              setAllUsers(u);
                              setTeacherRequests(r);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-700 text-white rounded font-semibold"
                          >
                            <CheckCircle2 className="w-3 h-3" /> قبول
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await adminResolveTeacherRequest(req.uid, 'rejected');
                              setTeacherRequests(await adminListTeacherRequests());
                            }}
                            className="px-2.5 py-1 bg-neutral-200 text-neutral-800 rounded font-semibold"
                          >
                            رفض
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Users Role Directory */}
            <div>
              <h4 className="text-sm font-bold text-neutral-800 mb-3">إدارة أدوار المستخدمين</h4>
              <div className="max-h-64 overflow-y-auto divide-y divide-neutral-100 border border-neutral-200 rounded-lg px-3">
                {allUsers.map((u) => (
                  <div key={u.uid} className="py-2.5 flex items-center justify-between text-xs">
                    <div>
                      <div className="font-semibold text-neutral-900">{u.displayName}</div>
                      <div className="text-[11px] text-neutral-500 font-mono-math">
                        L{u.currentLevel} · {u.exercisesCompleted} تمارين
                      </div>
                    </div>
                    <select
                      value={u.role}
                      onChange={async (e) => {
                        await adminUpdateUserRole(u.uid, e.target.value as UserRole);
                        setAllUsers(await adminListAllUsers());
                      }}
                      className="px-2 py-1 border border-neutral-300 rounded bg-neutral-50 text-xs"
                    >
                      <option value="student">طالب</option>
                      <option value="teacher">معلم</option>
                      <option value="admin">مدير</option>
                    </select>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
