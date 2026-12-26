import { NextResponse } from 'next/server';
import { withApiHandler } from '@/server/nextBridge';

import * as authCtrl from '@/server/controllers/authController';
import * as classCtrl from '@/server/controllers/classController';
import * as teacherCtrl from '@/server/controllers/teacherController';
import * as studentCtrl from '@/server/controllers/studentController';
import * as attendanceCtrl from '@/server/controllers/attendanceController';
import * as homeworkCtrl from '@/server/controllers/homeworkController';
import * as examCtrl from '@/server/controllers/examController';
import * as marksCtrl from '@/server/controllers/marksController';
import * as noticeCtrl from '@/server/controllers/noticeController';
import * as adminExtrasCtrl from '@/server/controllers/adminExtrasController';
import * as eventCtrl from '@/server/controllers/eventController';
import * as syllabusCtrl from '@/server/controllers/syllabusController';
import * as feeCtrl from '@/server/controllers/feeController';
import * as salaryCtrl from '@/server/controllers/salaryController';
import * as cellCtrl from '@/server/controllers/cellController';
import * as mgmtCtrl from '@/server/controllers/managementController';
import * as participationCtrl from '@/server/controllers/participationController';
import * as mockTestCtrl from '@/server/controllers/mockTestController';
import * as busTrackingCtrl from '@/server/controllers/busTrackingController';

const teacherRoles = ['Teacher', 'Admin', 'ExamCell', 'AdmissionCell', 'DisciplineCell', 'SportsCell', 'ManagementCell'];
const staffRoles = ['Admin', 'AdmissionCell', 'ExamCell', 'DisciplineCell', 'SportsCell', 'ManagementCell'];
const mgmtRoles = ['Admin', 'ManagementCell'];
const transportRoles = ['Admin', 'ManagementCell', 'AdmissionCell'];
const feeManagerRoles = ['AdmissionCell', 'Admin', 'ManagementCell', 'Teacher'];
const driverRoles = ['BusDriver', 'Admin', 'ManagementCell'];

// Ordered route registry matching exact Express precedence
const ROUTES = [
  // Auth
  ['POST', 'auth/register', authCtrl.register, {}],
  ['POST', 'auth/login', authCtrl.login, {}],
  ['PUT', 'auth/update-profile', authCtrl.updateProfile, { auth: true }],

  // Class
  ['POST', 'class/create', classCtrl.createClass, { auth: true, roles: ['Admin'] }],
  ['PUT', 'class/assign-teacher', classCtrl.assignTeacher, { auth: true, roles: ['Admin'] }],
  ['PUT', 'class/update-subjects', classCtrl.updateSubjects, { auth: true, roles: ['Admin'] }],
  ['GET', 'class/unassigned', classCtrl.getUnassignedStudents, { auth: true, roles: ['Admin'] }],
  ['POST', 'class/reassign', classCtrl.reassignStudentToClass, { auth: true, roles: ['Admin', 'AdmissionCell'] }],
  ['GET', 'class/getall', classCtrl.getClasses, { auth: true }],
  ['GET', 'class/fee-structure', classCtrl.getClassFeeStructures, { auth: true, roles: feeManagerRoles }],
  ['PUT', 'class/fee-structure/:classId', classCtrl.upsertClassFeeStructure, { auth: true, roles: ['Admin'] }],
  ['DELETE', 'class/fee-structure/:classId', classCtrl.deleteClassFeeStructure, { auth: true, roles: ['Admin'] }],
  ['GET', 'class/details/:id', classCtrl.getClassDetails, { auth: true }],
  ['DELETE', 'class/:id', classCtrl.deleteClass, { auth: true, roles: ['Admin'] }],

  // Teacher
  ['POST', 'teacher/register', teacherCtrl.registerTeacher, { auth: true, roles: ['Admin'] }],
  ['GET', 'teacher/getall', teacherCtrl.getTeachers, { auth: true }],
  ['GET', 'teacher/profile', teacherCtrl.getTeacherProfile, { auth: true }],
  ['PUT', 'teacher/update/:id', teacherCtrl.updateTeacher, { auth: true, roles: ['Admin', 'Teacher'] }],
  ['GET', 'teacher/assignments/:id', teacherCtrl.getTeacherAssignments, { auth: true, roles: ['Admin'] }],
  ['DELETE', 'teacher/:id', teacherCtrl.deleteTeacher, { auth: true, roles: ['Admin'] }],

  // Student
  ['POST', 'student/register', studentCtrl.registerStudent, { auth: true, roles: ['Admin', 'AdmissionCell'] }],
  ['GET', 'student/form-fields', studentCtrl.getStudentFormFields, { auth: true, roles: staffRoles }],
  ['PUT', 'student/form-fields', studentCtrl.updateStudentFormFields, { auth: true, roles: ['Admin', 'AdmissionCell'] }],
  ['POST', 'student/transfer-class', studentCtrl.transferClass, { auth: true, roles: ['Admin', 'AdmissionCell'] }],
  ['POST', 'student/unassign-class', studentCtrl.unassignClass, { auth: true, roles: ['Admin', 'AdmissionCell'] }],
  ['GET', 'student/getall', studentCtrl.getStudents, { auth: true, roles: staffRoles }],
  ['GET', 'student/class/:id', studentCtrl.getStudentsByClass, { auth: true, roles: staffRoles }],
  ['GET', 'student/profile', studentCtrl.getStudentProfile, { auth: true }],
  ['PUT', 'student/update/:id', studentCtrl.updateStudent, { auth: true, roles: [...staffRoles, 'Student'] }],
  ['POST', 'student/review/:id', studentCtrl.addStudentReview, { auth: true, roles: staffRoles }],
  ['DELETE', 'student/:id', studentCtrl.deleteStudent, { auth: true, roles: ['Admin'] }],

  // Attendance
  ['GET', 'attendance/admin/summary', attendanceCtrl.getAdminAttendanceSummary, { auth: true, roles: ['Admin'] }],
  ['POST', 'attendance/admin/teacher-mark', attendanceCtrl.markTeacherAttendance, { auth: true, roles: ['Admin'] }],
  ['POST', 'attendance/mark', attendanceCtrl.markAttendance, { auth: true, roles: teacherRoles }],
  ['GET', 'attendance/stats/:sClass', attendanceCtrl.getClassAttendanceStats, { auth: true }],
  ['GET', 'attendance/student/:studentId', attendanceCtrl.getStudentAttendance, { auth: true }],
  ['GET', 'attendance/:sClass/:date', attendanceCtrl.getAttendance, { auth: true }],

  // Homework
  ['POST', 'homework/create', homeworkCtrl.createHomework, { auth: true, roles: teacherRoles }],
  ['GET', 'homework/submissions/:homeworkId', homeworkCtrl.getHomeworkSubmissions, { auth: true, roles: teacherRoles }],
  ['GET', 'homework/:sClass', homeworkCtrl.getHomework, { auth: true }],
  ['PUT', 'homework/status', homeworkCtrl.updateHomeworkStatus, { auth: true, roles: ['Student'] }],
  ['PUT', 'homework/:id', homeworkCtrl.updateHomework, { auth: true, roles: teacherRoles }],

  // Exam
  ['GET', 'exam/all', examCtrl.getAllExams, { auth: true }],
  ['POST', 'exam/create', examCtrl.createExam, { auth: true, roles: teacherRoles }],
  ['POST', 'exam/bulk-create', examCtrl.bulkCreateExams, { auth: true, roles: teacherRoles }],
  ['DELETE', 'exam/delete/:id', examCtrl.deleteExam, { auth: true, roles: teacherRoles }],
  ['PUT', 'exam/update/:id', examCtrl.updateExam, { auth: true, roles: teacherRoles }],
  ['GET', 'exam/:sClass', examCtrl.getExams, { auth: true }],

  // Marks
  ['POST', 'marks/add', marksCtrl.addMarks, { auth: true, roles: teacherRoles }],
  ['GET', 'marks/student/:studentId', marksCtrl.getStudentAllMarks, { auth: true }],
  ['GET', 'marks/exam/:examId', marksCtrl.getMarksByExam, { auth: true, roles: teacherRoles }],
  ['GET', 'marks/:examId/:studentId', marksCtrl.getMarks, { auth: true }],

  // Notice
  ['POST', 'notice/create', noticeCtrl.createNotice, { auth: true, roles: ['Admin'] }],
  ['GET', 'notice/getall', noticeCtrl.getNotices, { optionalAuth: true }],

  // Admin Extras
  ['GET', 'admin/users/pending', adminExtrasCtrl.getPendingUsers, { auth: true, roles: ['Admin'] }],
  ['PUT', 'admin/users/status', adminExtrasCtrl.updateUserStatus, { auth: true, roles: ['Admin'] }],
  ['POST', 'admin/comms/send', adminExtrasCtrl.sendMessage, {}],
  ['POST', 'admin/comms/send-auth', adminExtrasCtrl.sendMessage, { auth: true }],
  ['GET', 'admin/comms/all', adminExtrasCtrl.getAllMessages, { auth: true, roles: ['Admin'] }],
  ['GET', 'admin/comms/my-inbox', adminExtrasCtrl.getMessagesForUser, { auth: true }],
  ['PUT', 'admin/comms/status', adminExtrasCtrl.updateMessageStatus, { auth: true, roles: teacherRoles }],

  // Events
  ['GET', 'events/getall', eventCtrl.getEvents, {}],
  ['POST', 'events/create', eventCtrl.createEvent, { auth: true, roles: ['Admin'] }],
  ['DELETE', 'events/delete/:id', eventCtrl.deleteEvent, { auth: true, roles: ['Admin'] }],
  ['PUT', 'events/update/:id', eventCtrl.updateEvent, { auth: true, roles: ['Admin'] }],

  // Syllabus
  ['POST', 'syllabus/create', syllabusCtrl.createSyllabus, { auth: true, roles: ['Admin', 'ExamCell', 'ManagementCell'] }],
  ['GET', 'syllabus/all', syllabusCtrl.getAllSyllabus, { auth: true, roles: ['Admin', 'ManagementCell', 'ExamCell'] }],
  ['DELETE', 'syllabus/delete/:id', syllabusCtrl.deleteSyllabus, { auth: true, roles: ['Admin'] }],
  ['GET', 'syllabus/class/:id', syllabusCtrl.getSyllabusByClass, { auth: true }],
  ['GET', 'syllabus/details/:id', syllabusCtrl.getSyllabusById, { auth: true }],
  ['PUT', 'syllabus/update-chapter/:id', syllabusCtrl.updateChapter, { auth: true, roles: [...teacherRoles, 'Admin'] }],
  ['PUT', 'syllabus/update-topic/:id/:chapterNo', syllabusCtrl.updateTopics, { auth: true, roles: [...teacherRoles, 'Admin'] }],

  // Fee
  ['GET', 'fee/late-fee/config', feeCtrl.getLateFeeConfig, { auth: true, roles: ['Admin', 'AdmissionCell', 'ManagementCell'] }],
  ['PUT', 'fee/late-fee/config', feeCtrl.updateLateFeeConfig, { auth: true, roles: ['Admin'] }],
  ['POST', 'fee/late-fee/apply', feeCtrl.recalculateLateFees, { auth: true, roles: ['Admin', 'AdmissionCell'] }],
  ['GET', 'fee/all', feeCtrl.getAllFees, { auth: true, roles: feeManagerRoles }],
  ['GET', 'fee/student/:studentId', feeCtrl.getStudentFee, { auth: true }],
  ['GET', 'fee/student', feeCtrl.getStudentFee, { auth: true }],
  ['POST', 'fee/razorpay/create-order', feeCtrl.createRazorpayOrder, { auth: true, roles: ['Student', ...feeManagerRoles] }],
  ['POST', 'fee/razorpay/verify', feeCtrl.verifyRazorpayPayment, { auth: true, roles: ['Student', ...feeManagerRoles] }],
  ['POST', 'fee/upi/request', feeCtrl.createUpiAmountRequest, { auth: true, roles: feeManagerRoles }],
  ['POST', 'fee/upi/qr', feeCtrl.generateUpiQr, { auth: true, roles: feeManagerRoles }],
  ['POST', 'fee/upi/check-status', feeCtrl.checkUpiRequestStatus, { auth: true, roles: ['Student', ...feeManagerRoles] }],
  ['POST', 'fee/update/:studentId', feeCtrl.updateFeeStatus, { auth: true, roles: feeManagerRoles }],
  ['POST', 'fee/apply-charges/:studentId', feeCtrl.addAppliedCharges, { auth: true, roles: feeManagerRoles }],
  ['POST', 'fee/bulk-apply', feeCtrl.bulkApplyCharges, { auth: true, roles: feeManagerRoles }],
  ['POST', 'fee/bulk-defaulter', feeCtrl.bulkUpdateDefaulterStatus, { auth: true, roles: feeManagerRoles }],
  ['PATCH', 'fee/defaulter/:studentId', feeCtrl.toggleDefaulterStatus, { auth: true, roles: feeManagerRoles }],
  ['POST', 'fee/create', feeCtrl.createFeeRecord, { auth: true, roles: feeManagerRoles }],

  // Salary
  ['GET', 'salary/all', salaryCtrl.getAllSalaries, { auth: true, roles: ['Admin'] }],
  ['GET', 'salary/teacher/:teacherId', salaryCtrl.getTeacherSalaryHistory, { auth: true }],
  ['GET', 'salary/teacher', salaryCtrl.getTeacherSalaryHistory, { auth: true }],
  ['POST', 'salary/record', salaryCtrl.addSalaryRecord, { auth: true, roles: ['Admin'] }],
  ['POST', 'salary/pay/:id', salaryCtrl.markSalaryAsPaid, { auth: true, roles: ['Admin'] }],

  // Cells (Discipline & Sports)
  ['POST', 'cells/assign', cellCtrl.assignTeacherToCell, { auth: true, roles: ['Admin'] }],
  ['POST', 'cells/discipline/report', cellCtrl.reportIncident, { auth: true, roles: staffRoles }],
  ['GET', 'cells/discipline/all', cellCtrl.getAllIncidents, { auth: true, roles: staffRoles }],
  ['PUT', 'cells/discipline/:id', cellCtrl.updateIncident, { auth: true, roles: staffRoles }],
  ['DELETE', 'cells/discipline/:id', cellCtrl.deleteIncident, { auth: true, roles: staffRoles }],
  ['GET', 'cells/sports/events/all', cellCtrl.getSportsEvents, {}],
  ['POST', 'cells/sports/events', cellCtrl.addSportsEvent, { auth: true, roles: staffRoles }],
  ['PUT', 'cells/sports/events/:id', cellCtrl.updateSportsEvent, { auth: true, roles: staffRoles }],
  ['DELETE', 'cells/sports/events/:id', cellCtrl.deleteSportsEvent, { auth: true, roles: staffRoles }],
  ['POST', 'cells/sports/record', cellCtrl.addSportsRecord, { auth: true, roles: staffRoles }],
  ['GET', 'cells/sports/all', cellCtrl.getSportsRecords, { auth: true, roles: staffRoles }],
  ['PUT', 'cells/sports/:id', cellCtrl.updateSportsRecord, { auth: true, roles: staffRoles }],
  ['DELETE', 'cells/sports/:id', cellCtrl.deleteSportsRecord, { auth: true, roles: staffRoles }],

  // Management
  ['POST', 'management/staff/add', mgmtCtrl.addStaff, { auth: true, roles: mgmtRoles }],
  ['GET', 'management/staff/all', mgmtCtrl.getAllStaff, { auth: true, roles: transportRoles }],
  ['GET', 'management/staff/form-fields', mgmtCtrl.getStaffFormFields, { auth: true, roles: mgmtRoles }],
  ['PUT', 'management/staff/form-fields', mgmtCtrl.updateStaffFormFields, { auth: true, roles: mgmtRoles }],
  ['POST', 'management/salary/save', mgmtCtrl.saveSalary, { auth: true, roles: mgmtRoles }],
  ['GET', 'management/salary/all', mgmtCtrl.getSalaries, { auth: true, roles: mgmtRoles }],
  ['GET', 'management/salary/history/:staffId', mgmtCtrl.getStaffSalaryHistory, { auth: true }],
  ['GET', 'management/salary/receipt/:id', mgmtCtrl.getSalaryReceipt, { auth: true }],
  ['POST', 'management/bus/add', mgmtCtrl.addBus, { auth: true, roles: transportRoles }],
  ['GET', 'management/bus/all', mgmtCtrl.getAllBuses, { auth: true }],
  ['PUT', 'management/bus/nickname', mgmtCtrl.updateBusNickname, { auth: true }],
  ['POST', 'management/bus/assign-student', mgmtCtrl.assignStudentToBus, { auth: true, roles: transportRoles }],
  ['GET', 'management/bus/:busId/students', mgmtCtrl.getStudentsByBus, { auth: true, roles: transportRoles }],
  ['PUT', 'management/bus/:id', mgmtCtrl.updateBus, { auth: true, roles: transportRoles }],
  ['DELETE', 'management/bus/:id', mgmtCtrl.deleteBus, { auth: true, roles: transportRoles }],
  ['POST', 'management/schedule/phase/add', mgmtCtrl.addSchedulePhase, { auth: true, roles: mgmtRoles }],
  ['POST', 'management/schedule/phase/update/:id', mgmtCtrl.updateSchedulePhase, { auth: true, roles: mgmtRoles }],
  ['GET', 'management/schedule/phase/all', mgmtCtrl.getSchedulePhases, { auth: true, roles: staffRoles }],
  ['DELETE', 'management/schedule/phase/:id', mgmtCtrl.deleteSchedulePhase, { auth: true, roles: ['Admin'] }],
  ['GET', 'management/schedule/timetable/:classId/:phaseId', mgmtCtrl.getTimetable, { auth: true, roles: mgmtRoles }],
  ['POST', 'management/schedule/timetable/update', mgmtCtrl.updateTimetable, { auth: true, roles: mgmtRoles }],
  ['DELETE', 'management/schedule/timetable/:classId/:phaseId', mgmtCtrl.deleteTimetable, { auth: true, roles: ['Admin'] }],
  ['GET', 'management/schedule/teacher/:teacherId', mgmtCtrl.getTeacherSchedule, { auth: true }],
  ['POST', 'management/leave/request', mgmtCtrl.requestLeave, { auth: true, roles: teacherRoles }],
  ['GET', 'management/leave/my-leaves', mgmtCtrl.getTeacherLeaves, { auth: true, roles: teacherRoles }],
  ['GET', 'management/leave/all', mgmtCtrl.getAllLeaves, { auth: true, roles: mgmtRoles }],
  ['PATCH', 'management/leave/status/:id', mgmtCtrl.updateLeaveStatus, { auth: true, roles: mgmtRoles }],
  ['GET', 'management/school/config', mgmtCtrl.getSchoolConfig, { optionalAuth: true }],
  ['PUT', 'management/school/config', mgmtCtrl.updateSchoolConfig, { auth: true, roles: mgmtRoles }],
  ['GET', 'management/carousel/all', mgmtCtrl.getCarouselItems, {}],
  ['GET', 'management/gallery/all', mgmtCtrl.getGalleryItems, {}],
  ['POST', 'management/gallery/add', mgmtCtrl.addGalleryItem, { auth: true, roles: mgmtRoles }],
  ['POST', 'management/achievement/add', mgmtCtrl.addAchievement, { auth: true, roles: mgmtRoles }],
  ['POST', 'management/carousel/add', mgmtCtrl.addCarouselItem, { auth: true, roles: mgmtRoles }],
  ['GET', 'management/messages', mgmtCtrl.getMessages, { auth: true, roles: mgmtRoles }],
  ['PUT', 'management/messages/:id/read', mgmtCtrl.markMessageRead, { auth: true, roles: mgmtRoles }],

  // Participation Forms
  ['GET', 'participation/forms/public', participationCtrl.getActiveParticipationForms, { optionalAuth: true }],
  ['GET', 'participation/forms/admin/all', participationCtrl.getAllParticipationFormsAdmin, { auth: true, roles: mgmtRoles }],
  ['GET', 'participation/forms/:id/public', participationCtrl.getParticipationFormById, { optionalAuth: true }],
  ['POST', 'participation/forms/:id/razorpay-order', participationCtrl.createParticipationRazorpayOrder, { optionalAuth: true }],
  ['POST', 'participation/forms/:id/upi-qr', participationCtrl.generateParticipationUpiQr, { optionalAuth: true }],
  ['POST', 'participation/forms/:id/submit', participationCtrl.submitParticipationEntry, { optionalAuth: true }],
  ['GET', 'participation/my-submissions', participationCtrl.getMyParticipationEntries, { auth: true }],
  ['POST', 'participation/forms', participationCtrl.createParticipationForm, { auth: true, roles: mgmtRoles }],
  ['GET', 'participation/forms/:id/responses', participationCtrl.getFormResponses, { auth: true, roles: mgmtRoles }],
  ['PUT', 'participation/forms/:id', participationCtrl.updateParticipationForm, { auth: true, roles: mgmtRoles }],
  ['DELETE', 'participation/forms/:id', participationCtrl.deleteParticipationForm, { auth: true, roles: mgmtRoles }],
  ['PATCH', 'participation/entries/:entryId/status', participationCtrl.updateEntryStatus, { auth: true, roles: mgmtRoles }],

  // Mock Tests & Quizzes
  ['GET', 'mock-tests/student/list', mockTestCtrl.getStudentMockTests, { auth: true, roles: ['Student'] }],
  ['POST', 'mock-tests/:id/start', mockTestCtrl.startMockTestAttempt, { auth: true, roles: ['Student'] }],
  ['PATCH', 'mock-tests/attempts/:attemptId/progress', mockTestCtrl.saveAttemptProgress, { auth: true, roles: ['Student'] }],
  ['POST', 'mock-tests/attempts/:attemptId/submit', mockTestCtrl.submitMockTestAttempt, { auth: true, roles: ['Student'] }],
  ['PATCH', 'mock-tests/attempts/:attemptId/reward', mockTestCtrl.updateAttemptRewardOrCert, { auth: true, roles: teacherRoles }],
  ['GET', 'mock-tests/attempts/:attemptId', mockTestCtrl.getAttemptDetails, { auth: true, roles: ['Student', ...teacherRoles] }],
  ['GET', 'mock-tests/manage/all', mockTestCtrl.getAuthorMockTests, { auth: true, roles: teacherRoles }],
  ['POST', 'mock-tests/manage', mockTestCtrl.createMockTest, { auth: true, roles: teacherRoles }],
  ['GET', 'mock-tests/manage/:id/analytics', mockTestCtrl.getMockTestAnalytics, { auth: true, roles: teacherRoles }],
  ['PUT', 'mock-tests/manage/:id', mockTestCtrl.updateMockTest, { auth: true, roles: teacherRoles }],
  ['DELETE', 'mock-tests/manage/:id', mockTestCtrl.deleteMockTest, { auth: true, roles: teacherRoles }],

  // Bus Live Tracking
  ['GET', 'bus-tracking/driver/bus', busTrackingCtrl.getDriverAssignedBus, { auth: true, roles: driverRoles }],
  ['POST', 'bus-tracking/trip/start', busTrackingCtrl.startBusTrip, { auth: true, roles: driverRoles }],
  ['POST', 'bus-tracking/trip/ping', busTrackingCtrl.pingBusLocation, { auth: true, roles: driverRoles }],
  ['POST', 'bus-tracking/trip/stop-reached', busTrackingCtrl.markStopReached, { auth: true, roles: driverRoles }],
  ['POST', 'bus-tracking/trip/end', busTrackingCtrl.endBusTrip, { auth: true, roles: driverRoles }],
  ['GET', 'bus-tracking/my-bus', busTrackingCtrl.getMyBusLiveStatus, { auth: true, roles: ['Student'] }],
  ['GET', 'bus-tracking/vapid-public-key', busTrackingCtrl.getVapidPublicKey, { auth: true }],
  ['POST', 'bus-tracking/alerts/subscribe', busTrackingCtrl.subscribeBusAlerts, { auth: true, roles: ['Student'] }],
  ['POST', 'bus-tracking/alerts/test', busTrackingCtrl.sendTestBusAlert, { auth: true, roles: ['Student'] }],
  ['GET', 'bus-tracking/fleet/live', busTrackingCtrl.getAllFleetLiveStatus, { auth: true, roles: mgmtRoles }],
];

function matchRoute(method, slugSegments) {
  for (const [routeMethod, pattern, handler, options] of ROUTES) {
    if (routeMethod !== method) continue;
    const patSegments = pattern.split('/');
    if (patSegments.length !== slugSegments.length) continue;

    const params = {};
    let matched = true;
    for (let i = 0; i < patSegments.length; i += 1) {
      const p = patSegments[i];
      const s = slugSegments[i];
      if (p.startsWith(':')) {
        params[p.slice(1)] = decodeURIComponent(s);
      } else if (p !== s) {
        matched = false;
        break;
      }
    }
    if (matched) {
      return { handler, options, params };
    }
  }
  return null;
}

async function dispatch(request, context) {
  const resolved = await context.params;
  const slug = Array.isArray(resolved?.slug) ? resolved.slug : [];
  const hit = matchRoute(request.method, slug);
  if (!hit) {
    return NextResponse.json(
      { message: `API route not found: ${request.method} /api/${slug.join('/')}` },
      { status: 404 }
    );
  }
  return withApiHandler(hit.handler, { ...hit.options, extraParams: hit.params })(
    request,
    context
  );
}

export const dynamic = 'force-dynamic';

export async function GET(request, context) {
  return dispatch(request, context);
}
export async function POST(request, context) {
  return dispatch(request, context);
}
export async function PUT(request, context) {
  return dispatch(request, context);
}
export async function PATCH(request, context) {
  return dispatch(request, context);
}
export async function DELETE(request, context) {
  return dispatch(request, context);
}
