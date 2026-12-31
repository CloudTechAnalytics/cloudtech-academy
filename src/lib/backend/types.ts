import type { CourseSalesFields } from "@/content/catalog";
import type { AssessmentDef, AssessmentPublic, Course, Lesson, Module, ProjectDef } from "@/content/types";

export type Role = "student" | "admin";

export type User = {
  id: string;
  email: string;
  fullName: string;
  role: Role;
};

export type Enrollment = {
  courseId: string;
  enrolledAt: string;
  completedAt: string | null;
  lastLessonId: string | null;
  /** Last time the learner opened a lesson, completed something or took an assessment in this course. */
  lastActiveAt: string;
  /** How they got in: free enrolment, a payment, an admin granting access, or a Professional Programme that includes the course. */
  source: "free" | "purchase" | "granted" | "programme";
};

/** A learner's order for a paid course or, when trackId is set, for a Professional Programme. */
export type CourseOrder = {
  id: string;
  courseId: string | null;
  trackId: string | null;
  currency: string;
  /** The price when the order was made. */
  listAmount: number;
  /** What is charged, after any discount. */
  amount: number;
  status: "pending" | "partial" | "paid" | "granted" | "failed" | "cancelled";
  createdAt: string;
  paidAt: string | null;
};

/** A place a learner can pay into: bank transfer details or another method. Admins manage these. */
export type PaymentAccount = {
  id: string;
  label: string;
  bankName: string | null;
  accountName: string | null;
  accountNumber: string | null;
  instructions: string | null;
  currency: string;
  active: boolean;
  position: number;
};

export type PaymentSettings = {
  /** "manual": learners pay into the Academy's account and an admin confirms. "paystack": card payment. */
  mode: "manual" | "paystack";
  /** Whether a receipt must be uploaded with each payment. */
  proofRequired: boolean;
  instructions: string | null;
};

export type PaymentStatus = "pending" | "submitted" | "confirmed" | "rejected";

/** One payment toward an order: the whole price, or one of two parts. */
export type OrderPayment = {
  id: string;
  orderId: string;
  part: 1 | 2;
  amount: number;
  currency: string;
  /** When this part falls due. Set for the second part once the first is confirmed. */
  dueAt: string | null;
  status: PaymentStatus;
  accountLabel: string | null;
  reference: string;
  payerName: string | null;
  paidOn: string | null;
  proofPath: string | null;
  note: string | null;
  rejectedReason: string | null;
  source: "student" | "admin";
  confirmedAt: string | null;
  createdAt: string;
};

/** The two emails the Academy sends by itself. Admins edit the wording; {{name}}, {{course}} and {{link}} are filled in. */
export type EmailTemplate = { key: "welcome" | "enrolment" | "application" | "application_paid" | "forum_reply"; label: string; subject: string; body: string; enabled: boolean };

export type EmailLogEntry = {
  id: string;
  toEmail: string;
  toName: string | null;
  /** "welcome", "enrolment" or "message" (written by an admin). */
  template: string | null;
  subject: string;
  body: string;
  status: "queued" | "sent" | "failed" | "skipped";
  error: string | null;
  createdAt: string;
  sentAt: string | null;
};

export type EmailSetup = {
  /** Master switch: when off, nothing is queued or sent. */
  enabled: boolean;
  replyTo: string | null;
  /** True once the mail provider's key and sender address are set on the server. */
  configured: boolean;
  from: string | null;
  /** How mail is sent: through Gmail (entered in the dashboard) or Resend (server secrets). */
  provider: "gmail" | "resend" | null;
  /** The Gmail address saved in the dashboard, if any. The app password is never sent back. */
  smtpUser: string | null;
};

/** The ids used to measure visits and ads. Any of them can be empty. */
/* ---------- course overview videos ---------- */

export type VideoStatus = "draft" | "published" | "unpublished";
export type VideoSource = "upload" | "url";

/** What an admin saves for a course's overview video. */
export type CourseVideoInput = {
  courseId: string;
  title: string;
  description: string;
  source: VideoSource;
  /** For a link: the address pasted by the admin (YouTube, Vimeo or a direct file). */
  videoUrl: string | null;
  /** For an upload: where the file is in the private course-videos bucket. */
  storagePath: string | null;
  thumbnailPath: string | null;
  mimeType: string | null;
  sizeBytes: number | null;
  /** The video's length, read from an uploaded file when the browser can. Shown to learners. */
  durationSeconds?: number | null;
  status: VideoStatus;
};

/** A lesson's (section's) instructional video: the same details as a course video, filed under a lesson. */
export type LessonVideoInput = CourseVideoInput & { lessonId: string };
export type LessonVideoAdmin = CourseVideoAdmin & { lessonId: string };

/** A course video as the admin sees it, in any status, with short-lived links to preview the files. */
export type CourseVideoAdmin = CourseVideoInput & { updatedAt: string; publishedAt: string | null; previewUrl: string | null; thumbnailUrl: string | null };

/** A published video, ready to play. */
export type CourseVideoPublic = { title: string; description: string; kind: "file" | "youtube" | "vimeo"; src: string; poster: string | null; durationSeconds?: number | null };

export type TrackingSettings = { ga4Id: string | null; googleAdsId: string | null; metaPixelId: string | null };

export type ManualOrder = { order: CourseOrder; payments: OrderPayment[] };

export type AdminPayment = OrderPayment & {
  userId: string;
  fullName: string;
  email: string;
  courseId: string | null;
  trackId: string | null;
  targetTitle: string;
  orderStatus: CourseOrder["status"];
  orderAmount: number;
};

export type RegisterPaymentInput = {
  userId: string;
  kind: "course" | "programme";
  targetId: string;
  amount: number;
  method: string;
  reference: string;
  note: string;
  paidOn: string;
};

export type AdminCourseOrder = CourseOrder & {
  userId: string;
  studentName: string;
  studentEmail: string;
  courseTitle: string;
  provider: string | null;
  providerRef: string | null;
  note: string | null;
};

/** Someone's place in a Professional Programme. */
export type ProgrammeEnrollment = {
  trackId: string;
  enrolledAt: string;
  source: "purchase" | "granted";
  /** The batch the student is in, when they've been placed in one. */
  batchId: string | null;
};

export type AdminProgrammeEnrollment = {
  userId: string;
  fullName: string;
  email: string;
  trackId: string;
  trackTitle: string;
  source: "purchase" | "granted";
  enrolledAt: string;
  completedAt: string | null;
  amount: number | null;
  currency: string | null;
  orderStatus: string | null;
};

export type ProgrammeStats = {
  trackId: string;
  title: string;
  published: boolean;
  price: number | null;
  currency: string;
  enrollments: number;
  paidEnrollments: number;
  grantedEnrollments: number;
  completions: number;
  revenue: Record<string, number>;
  /** Buyers who had taken a free course before buying. */
  converted: number;
};

export type AdminEnrollment = {
  userId: string;
  fullName: string;
  email: string;
  courseId: string;
  courseTitle: string;
  source: "free" | "purchase" | "granted" | "programme";
  enrolledAt: string;
  completedAt: string | null;
  amount: number | null;
  currency: string | null;
  orderStatus: string | null;
};

export type CourseStats = {
  courseId: string;
  title: string;
  courseType: "free" | "professional";
  accessType: "free" | "paid";
  published: boolean;
  price: number | null;
  currency: string;
  enrollments: number;
  freeEnrollments: number;
  paidEnrollments: number;
  grantedEnrollments: number;
  completions: number;
  /** Revenue from paid orders, by currency. */
  revenue: Record<string, number>;
  /** For a paid course: buyers who had taken a free course first. For a free course: learners who later bought a paid course. */
  converted: number;
};

export type Progress = {
  completedLessons: string[];
  completedExercises: string[];
};

export type AttemptResult = {
  id: string;
  score: number;
  passed: boolean;
  correct: number;
  total: number;
  submittedAt: string;
};

export type SubmissionStatus = "submitted" | "accepted" | "needs_changes";

export type ProjectSubmission = {
  id: string;
  projectId: string;
  userId: string;
  content: string;
  url: string;
  status: SubmissionStatus;
  submittedAt: string;
  feedback: string | null;
};

export type CertificateStatus = "valid" | "revoked";

export type CredentialKind = "module_badge" | "course_completion" | "track_completion" | "project_badge";

/** A free credential: a module badge or a course completion badge. */
export type Credential = {
  id: string;
  credentialId: string;
  userId: string;
  kind: CredentialKind;
  /** The course it belongs to; empty for a track badge or a project badge. */
  courseId: string;
  /** The career track, for a track badge. */
  trackId: string | null;
  moduleId: string | null;
  /** The practice project, for project badges. */
  projectId?: string | null;
  /** Project badges: the learner's work, and whether an admin has reviewed it. */
  workUrl?: string | null;
  reviewed?: boolean;
  badgeName: string;
  courseTitle: string;
  moduleTitle: string | null;
  recipientName: string;
  skills: string[];
  issuedAt: string;
  status: CertificateStatus;
  revokedReason: string | null;
};

/** What anyone can see on a public credential page. No email or account details. */
export type PublicCredential = Pick<
  Credential,
  "credentialId" | "kind" | "badgeName" | "courseId" | "trackId" | "courseTitle" | "moduleTitle" | "recipientName" | "skills" | "issuedAt" | "status" | "projectId" | "workUrl" | "reviewed"
>;

/** A learner's submission for a practice project (/projects/:id). */
export type PracticeSubmission = {
  id: string;
  userId: string;
  projectId: string;
  workUrl: string;
  summary: string;
  /** What was sent for each check: a number, normalised text, or null. */
  answers: Record<string, number | string | null>;
  correct: number;
  total: number;
  /** Stays true once every answer has been right. */
  passed: boolean;
  attempts: number;
  submittedAt: string;
  updatedAt: string;
  reviewedAt: string | null;
  reviewNote: string | null;
};

/** The result of submitting: which checks were right (never the answers), and the badge if earned. */
export type PracticeResult = { passed: boolean; correct: number; total: number; results: Record<string, boolean>; credentialId: string | null };

export type AdminPracticeSubmission = PracticeSubmission & { learnerName: string; learnerEmail: string; projectTitle: string; credentialId: string | null };

/** valid: active. replaced: corrected by a reissue; the replacement is the valid one. */
export type OfficialCertificateStatus = "valid" | "revoked" | "replaced";

export type TrainingType = "academy_course" | "academy_programme" | "one_on_one" | "corporate" | "bootcamp" | "workshop" | "private" | "other";

export type CertificateType = "completion" | "participation" | "professional_training" | "achievement" | "workshop" | "professional_programme";

/**
 * An official certificate. source "course": the optional, paid certificate for a completed Academy
 * course. source "manual": issued by an admin for any CloudTech training, with or without an account.
 */
export type Certificate = {
  id: string;
  certificateId: string;
  source: "course" | "manual" | "programme";
  /** The course or track completion credential it certifies (course and programme certificates). */
  credentialId: string | null;
  /** The career track, for a Professional Programme certificate. */
  trackId: string | null;
  /** The recipient's Academy account, if they have one. */
  userId: string | null;
  courseId: string | null;
  recipientName: string;
  recipientEmail: string | null;
  /** e.g. "Data Analytics Professional Training". Course certificates may leave it empty. */
  certificateTitle: string | null;
  /** The course or programme name. */
  courseTitle: string;
  trainingType: TrainingType;
  certificateType: CertificateType;
  instructorName: string | null;
  /** Description or skills covered. */
  description: string | null;
  /** YYYY-MM-DD */
  startDate: string | null;
  completionDate: string | null;
  /** The issue date (stored as midday UTC on that date). */
  issuedAt: string;
  grade: string | null;
  duration: string | null;
  templateId: string;
  status: OfficialCertificateStatus;
  revokedAt: string | null;
  revokedReason: string | null;
  /** The certificate this one replaced, when it was reissued. */
  replacedCertificateId: string | null;
  updatedAt: string;
};

/** Admin list rows: who issued it (from the audit log) and what replaced it. */
export type AdminCertificate = Certificate & { issuedBy: string | null; replacedBy: string | null };

/** What anyone can see on the verification page: only what is printed on the certificate, and its status. */
export type PublicCertificate = Pick<
  Certificate,
  | "certificateId"
  | "credentialId"
  | "recipientName"
  | "certificateTitle"
  | "courseTitle"
  | "trainingType"
  | "certificateType"
  | "instructorName"
  | "description"
  | "startDate"
  | "completionDate"
  | "issuedAt"
  | "grade"
  | "duration"
  | "templateId"
  | "status"
  | "revokedAt"
> & { replacedBy: string | null };

/** What an admin enters to issue (or reissue) a certificate. The number is assigned by the server. */
export type CertificateInput = {
  recipientName: string;
  recipientEmail: string;
  /** Optional link to an Academy account. */
  userId: string;
  /** Optional link to an Academy course. */
  courseId: string;
  certificateTitle: string;
  programmeName: string;
  trainingType: TrainingType;
  certificateType: CertificateType;
  instructorName: string;
  description: string;
  startDate: string;
  completionDate: string;
  issueDate: string;
  grade: string;
  duration: string;
  templateId: string;
};

/** What can change without reissuing: nothing printed on the certificate. */
export type CertificateEdit = Pick<CertificateInput, "recipientEmail" | "userId" | "courseId" | "templateId">;

export type CertificateEventAction = "created" | "edited" | "issued" | "downloaded" | "revoked" | "reissued";

export type CertificateEvent = {
  id: number;
  certificateId: string;
  action: CertificateEventAction;
  actorName: string;
  details: Record<string, unknown>;
  createdAt: string;
};

export type CertificateTemplate = { id: string; name: string; description: string; active: boolean };

/** A learner's public skills profile settings. The page lives at /learners/<slug>. */
export type PublicProfileSettings = { isPublic: boolean; slug: string; headline: string };

/** What anyone can see on a public skills profile: valid badges and certificates only, never an email. */
export type PublicProfile = {
  slug: string;
  name: string;
  headline: string;
  memberSince: string;
  credentials: PublicCredential[];
  certificates: Pick<PublicCertificate, "certificateId" | "credentialId" | "recipientName" | "courseTitle" | "issuedAt" | "status">[];
};

/** What a certificate costs: course certificates and Professional Programme certificates are priced separately. */
export type CertificateKind = "course" | "programme";

export type CertificatePrice = { kind: CertificateKind; currency: string; amount: number; active: boolean; position: number };

export type OrderStatus = "pending" | "paid" | "granted" | "failed" | "cancelled";

export type CertificateOrder = {
  id: string;
  userId: string;
  /** Set for a course certificate order; trackId is set for a programme order. */
  courseId: string | null;
  trackId: string | null;
  credentialId: string;
  currency: string;
  amount: number;
  status: OrderStatus;
  provider: string | null;
  providerRef: string | null;
  note: string | null;
  createdAt: string;
  paidAt: string | null;
};

export type AdminOrder = CertificateOrder & { learnerName: string; learnerEmail: string; courseTitle: string; certificateId: string | null };

/* ---------------------------------------------------------------- community and events */

/** The Academy's WhatsApp community, controlled by admins. */
export type CommunitySettings = {
  name: string;
  description: string;
  /** Null until an admin adds one; the community can't be switched on without it. */
  whatsappUrl: string | null;
  welcomeMessage: string;
  buttonText: string;
  isActive: boolean;
};

/** What learners and visitors get: only while the community is active. */
export type PublicCommunity = Omit<CommunitySettings, "isActive" | "whatsappUrl"> & { whatsappUrl: string };

/** Where a Community button was pressed, for the lightweight click count. */
export type CommunitySource = "homepage" | "welcome" | "dashboard" | "community_page" | "navbar" | "events" | "event_page" | "sign_up";

export type EventType =
  | "workshop"
  | "webinar"
  | "seminar"
  | "community_day"
  | "practical_session"
  | "bootcamp"
  | "masterclass"
  | "career_session"
  | "guest_session"
  | "networking"
  | "competition"
  | "conference"
  | "training"
  | "other";

export type EventFormat = "online" | "physical" | "hybrid";

export type EventStatus = "draft" | "published" | "registration_open" | "registration_closed" | "completed" | "cancelled";

/** An Academy event. Only title, date and start time are needed; everything else is optional. */
export type AcademyEvent = {
  id: string;
  slug: string;
  title: string;
  eventType: EventType;
  shortDescription: string | null;
  description: string | null;
  /** "What attendees will learn", one point each. */
  learnPoints: string[];
  coverImage: string | null;
  /** ISO instant (UTC). Shown in the event's own time zone. */
  startDatetime: string;
  endDatetime: string | null;
  timezone: string;
  venue: string | null;
  format: EventFormat;
  meetingUrl: string | null;
  registrationUrl: string | null;
  /** The event's own WhatsApp link. It never falls back to the main community link. */
  whatsappUrl: string | null;
  speakerName: string | null;
  speakerTitle: string | null;
  speakerImage: string | null;
  maxParticipants: number | null;
  registrationRequired: boolean;
  status: EventStatus;
  isFeatured: boolean;
  /** Groups recurring events, e.g. "community-day". */
  series: string | null;
  /** How many people are registered (everyone can see the count, never who). */
  registeredCount: number;
  createdAt: string;
  updatedAt: string;
};

/** What an admin enters. The id is set when editing. */
export type EventInput = Omit<AcademyEvent, "id" | "registeredCount" | "createdAt" | "updatedAt"> & { id?: string };

export type AttendanceStatus = "registered" | "attended" | "did_not_attend";

export type EventRegistration = {
  id: string;
  eventId: string;
  userId: string | null;
  fullName: string;
  email: string;
  phone: string | null;
  registrationStatus: "registered" | "cancelled";
  attendanceStatus: AttendanceStatus;
  registeredAt: string;
  attendedAt: string | null;
};

export type CommunityStats = {
  clicksTotal: number;
  clicks30d: number;
  upcomingEvents: number;
  registrationsTotal: number;
  registrationsUpcoming: number;
  clickSources: { source: string; clicks: number }[];
};

/** A recent registration, with the event it was for. */
export type RecentRegistration = EventRegistration & { eventTitle: string };

/* ---------- the programme classroom ---------- */

/** A live class for a programme, or for one of its batches. */
export type ClassSession = {
  id: string;
  trackId: string;
  batchId: string | null;
  title: string;
  description: string | null;
  startsAt: string;
  endsAt: string | null;
  joinUrl: string | null;
  recordingUrl: string | null;
};
export type SessionInput = Omit<ClassSession, "id"> & { id?: string };

export type ClassAttendance = "present" | "late" | "absent" | "excused";

export type Announcement = {
  id: string;
  trackId: string;
  batchId: string | null;
  title: string;
  body: string;
  emailed: boolean;
  createdAt: string;
};

export type Assignment = {
  id: string;
  trackId: string;
  batchId: string | null;
  courseId: string | null;
  title: string;
  /** Markdown. */
  brief: string;
  dueAt: string | null;
  maxScore: number;
  passScore: number | null;
  required: boolean;
  published: boolean;
};
export type AssignmentInput = Omit<Assignment, "id"> & { id?: string };

export type SubmissionState = "submitted" | "graded" | "returned";

export type AssignmentSubmission = {
  id: string;
  assignmentId: string;
  userId: string;
  content: string;
  url: string | null;
  status: SubmissionState;
  score: number | null;
  feedback: string | null;
  submittedAt: string;
  gradedAt: string | null;
};

/** Everything a programme student sees in their classroom besides the courses. */
export type ClassroomData = {
  batch: ProgrammeBatch | null;
  sessions: ClassSession[];
  announcements: Announcement[];
  assignments: (Assignment & { submission: AssignmentSubmission | null })[];
  attendance: { sessionId: string; status: ClassAttendance }[];
};

/* ---------- the community forum and class discussions ---------- */

export type ForumAuthor = {
  id: string | null;
  name: string;
  /** The Academy team. */
  team: boolean;
  /** In a course discussion: they have finished the course. */
  completed?: boolean;
};

/** A course discussion's numbers: learning now (active in the last 30 days) and finished. */
export type CourseDiscussionStats = { learning: number; completed: number };

/* ---------- feedback ---------- */

/** The feedback form. Keys for blockers and bringBack come from src/lib/feedback.ts. */
export type FeedbackInput = { hoped: string; blockers: string[]; bringBack: string[]; comment: string; name?: string; email?: string; source?: string | null };
export type FeedbackResponse = {
  id: string;
  userId: string | null;
  name: string | null;
  email: string | null;
  hoped: string | null;
  blockers: string[];
  bringBack: string[];
  comment: string | null;
  source: string | null;
  createdAt: string;
};
/** A learner's star rating of a course (moduleId null) or of one module. */
export type CourseRating = {
  id: string;
  courseId: string;
  courseTitle: string;
  moduleId: string | null;
  rating: number;
  comment: string | null;
  name: string;
  email: string | null;
  createdAt: string;
};
export type FeedbackReport = {
  responses: FeedbackResponse[];
  courses: { courseId: string; title: string; ratings: number; average: number | null; moduleRatings: number; moduleAverage: number | null }[];
  ratings: CourseRating[];
};

export type ForumCategory = {
  id: string;
  name: string;
  description: string;
  /** A short name for the icon: megaphone, wave, help, sparkles, trophy, briefcase, message. */
  icon: string;
  /** Only admins start posts here, e.g. Announcements. */
  adminOnly: boolean;
  posts: number;
  lastActivityAt: string | null;
};

/** A category as admins edit it. */
export type ForumCategoryInput = { id: string; name: string; description: string; icon: string; adminOnly: boolean; position: number; active: boolean };

export type ForumOverview = {
  enabled: boolean;
  guidelines: string;
  acceptedGuidelines: boolean;
  muted: boolean;
  /** Email me when someone replies to my posts or comments. */
  emailReplies: boolean;
  isAdmin: boolean;
  categories: ForumCategory[];
};

/** A class discussion that counts as attendance for a live class. */
export type ForumAttendance = { sessionId: string; sessionTitle: string | null; minComments: number; myComments: number; counted: boolean };

export type ForumPost = {
  id: string;
  /** A community category, or null for a class or course discussion. */
  categoryId: string | null;
  trackId: string | null;
  batchId: string | null;
  /** A course's own discussion, for the learners taking it. */
  courseId: string | null;
  author: ForumAuthor;
  mine: boolean;
  title: string;
  /** The feed has the first 280 characters; the post page has all of it. Empty once deleted. */
  body: string;
  deleted: boolean;
  isPinned: boolean;
  isLocked: boolean;
  createdAt: string;
  editedAt: string | null;
  lastActivityAt: string;
  comments: number;
  likes: number;
  likedByMe: boolean;
  attendance: ForumAttendance | null;
};

export type ForumComment = {
  id: string;
  /** The top-level comment this replies to. */
  parentId: string | null;
  author: ForumAuthor;
  mine: boolean;
  body: string;
  deleted: boolean;
  createdAt: string;
  likes: number;
  likedByMe: boolean;
};

export type ForumThread = ForumPost & { thread: ForumComment[] };

export type ForumPostInput = {
  /** A category for the community, a programme (and optionally a batch) for its class discussions, or a course. */
  categoryId?: string | null;
  trackId?: string | null;
  batchId?: string | null;
  courseId?: string | null;
  title: string;
  body: string;
  /** Admins: count the discussion as attendance for this class, once a student comments minComments times. */
  sessionId?: string | null;
  minComments?: number | null;
};

export type ForumTarget = "post" | "comment";

export type ForumReport = {
  targetType: ForumTarget;
  targetId: string;
  postId: string | null;
  postTitle: string | null;
  trackId: string | null;
  courseId?: string | null;
  body: string;
  author: ForumAuthor;
  alreadyDeleted: boolean;
  reports: number;
  reasons: string[];
  createdAt: string;
};

/** The numbers for the weekly community review. */
export type ForumStats = {
  /** Learners who accepted the guidelines. */
  members: number;
  learners: number;
  active7: number;
  active30: number;
  /** Visited this week and on an earlier day in the last 30. */
  returning: number;
  contributors7: number;
  posts7: number;
  comments7: number;
  openReports: number;
  categories: { id: string; name: string; posts30: number }[];
  popular: { id: string; title: string; categoryId: string | null; author: ForumAuthor; comments: number; likes: number }[];
};

/** One student's attendance in a programme, for follow-ups. */
export type AttendanceReportRow = {
  userId: string;
  fullName: string;
  email: string;
  /** From their application, when there is one. */
  whatsapp: string | null;
  batchId: string | null;
  /** Classes that have ended and were meant for them (excused ones left out). */
  held: number;
  attended: number;
  /** Null while no class has ended. */
  percent: number | null;
  /** Classes missed in a row, counting back from the latest. */
  missedInRow: number;
  lastAttended: string | null;
};

export type RosterStudent = { userId: string; fullName: string; email: string; batchId: string | null; enrolledAt: string; source: "purchase" | "granted" };

export type AdminAssignmentSubmission = AssignmentSubmission & { fullName: string; email: string };

/* ---------- programme applications (the shareable enrolment form) ---------- */

export type BatchMode = "online" | "physical" | "hybrid";

/** One intake of a Professional Programme: when it starts and how classes run. */
export type ProgrammeBatch = {
  id: string;
  trackId: string;
  name: string;
  startsOn: string | null;
  /** Class days and times, e.g. "Tue & Thu, 7–9pm WAT". */
  schedule: string | null;
  mode: BatchMode;
  location: string | null;
  /** Last day to apply. */
  applyBy: string | null;
  seats: number | null;
  /** Applicants who have paid or enrolled. */
  seatsTaken: number;
  status: "open" | "closed";
};

export type BatchInput = Omit<ProgrammeBatch, "id" | "seatsTaken"> & { id?: string };

export type Occupation = "student" | "professional" | "business_owner" | "job_seeker" | "other";
export type Experience = "none" | "some" | "experienced";

export type ApplicationInput = {
  trackId: string;
  batchId: string | null;
  fullName: string;
  email: string;
  whatsapp: string;
  occupation: Occupation;
  experience: Experience;
  plan: "full" | "two_part";
  heardFrom: string;
  message: string;
};

/** What an applicant sees after applying: their reference and how to pay. */
export type ApplicationReceipt = {
  reference: string;
  trackId: string;
  programme: string;
  batch: string | null;
  fullName: string;
  email: string;
  plan: "full" | "two_part";
  currency: string;
  amount: number;
  listAmount: number;
  firstAmount: number | null;
  secondAmount: number | null;
  secondDueDays: number;
  accounts: Pick<PaymentAccount, "label" | "bankName" | "accountName" | "accountNumber" | "instructions" | "currency">[];
  instructions: string | null;
};

export type ApplicationStatus = "new" | "contacted" | "paid" | "enrolled" | "declined";

/* ---------- challenges & promotions (campaigns) ---------- */

export type CampaignCategory = "data_analytics" | "business_analysis" | "data_science" | "ai" | "cloud" | "other";
export type CampaignStatus = "draft" | "published" | "unpublished" | "archived";
export type CampaignRegistrationState = "not_open" | "open" | "closed" | "full";
export type CampaignFaq = { q: string; a: string };

/** A challenge or promotion: everything its landing page, promo card and registration form use. */
export type Campaign = {
  id: string;
  slug: string;
  title: string;
  headline: string | null;
  shortDescription: string | null;
  description: string | null;
  category: CampaignCategory;
  coverImage: string | null;
  videoUrl: string | null;
  tools: string[];
  /** Dates as YYYY-MM-DD. */
  startsOn: string | null;
  endsOn: string | null;
  /** ISO instants. */
  registrationOpens: string | null;
  registrationCloses: string | null;
  sessionTime: string | null;
  deliveryFormat: "online" | "physical" | "hybrid";
  location: string | null;
  capacity: number | null;
  audience: string[];
  outcomes: string[];
  benefits: string[];
  activities: string[];
  faqs: CampaignFaq[];
  currency: string;
  /** null or 0: free. */
  price: number | null;
  earlyPrice: number | null;
  earlyDeadline: string | null;
  pricingNote: string | null;
  paymentInstructions: string | null;
  whatsappUrl: string | null;
  showOnDashboard: boolean;
  showBanner: boolean;
  showOnHomepage: boolean;
  isFeatured: boolean;
  visibility: "public" | "students";
  status: CampaignStatus;
  createdAt: string;
  updatedAt: string;
  /** Live numbers, worked out by the server. */
  seatsTaken: number;
  currentPrice: number;
  registrationState: CampaignRegistrationState;
};

export type CampaignInput = Omit<Campaign, "id" | "createdAt" | "updatedAt" | "seatsTaken" | "currentPrice" | "registrationState"> & { id?: string };

export type CampaignRegistrationStatus = "pending_payment" | "payment_submitted" | "payment_verified" | "confirmed" | "cancelled";
export type SkillLevel = "none" | "beginner" | "intermediate" | "advanced";
export type ParticipantStatus = "student" | "graduate" | "nysc" | "professional" | "other";

export type CampaignRegisterInput = {
  fullName: string;
  email: string;
  whatsapp: string;
  currentStatus: ParticipantStatus;
  excelLevel: SkillLevel;
  powerbiLevel: SkillLevel;
  sqlLevel: SkillLevel;
  hasLaptop: boolean;
  goal: string;
  heardFrom: string;
};

/** A registration as its owner sees it (after registering, by reference + email, or on their dashboard). */
export type CampaignTicket = {
  reference: string;
  status: CampaignRegistrationStatus;
  fullName: string;
  email: string;
  amountDue: number;
  currency: string;
  amountPaid: number | null;
  payerReference: string | null;
  submittedAt: string | null;
  verifiedAt: string | null;
  createdAt: string;
  campaign: {
    id: string;
    slug: string;
    title: string;
    startsOn: string | null;
    endsOn: string | null;
    sessionTime: string | null;
    whatsappUrl: string | null;
    paymentInstructions: string | null;
    coverImage: string | null;
  };
  accounts: Pick<PaymentAccount, "label" | "bankName" | "accountName" | "accountNumber" | "instructions" | "currency">[];
};

/** A registration as an admin sees it. */
export type CampaignRegistration = CampaignRegisterInput & {
  id: string;
  reference: string;
  campaignId: string;
  userId: string | null;
  amountDue: number;
  currency: string;
  status: CampaignRegistrationStatus;
  payerReference: string | null;
  payerNote: string | null;
  submittedAt: string | null;
  amountPaid: number | null;
  verifiedAt: string | null;
  adminNote: string | null;
  createdAt: string;
  updatedAt: string;
};

/** One day of a challenge's outline, as the admin writes it. */
export type CampaignDay = {
  id: string;
  campaignId: string;
  dayNumber: number;
  /** YYYY-MM-DD */
  date: string | null;
  title: string;
  summary: string | null;
  tasks: string | null;
  sessionUrl: string | null;
  recordingUrl: string | null;
  resources: { label: string; url: string }[];
  unlocked: boolean;
};
export type CampaignDayInput = Omit<CampaignDay, "id"> & { id?: string };
/** The public day-by-day plan. */
export type CampaignOutlineDay = Pick<CampaignDay, "dayNumber" | "date" | "title" | "summary">;
/** A day in the participants' room: locked days carry only their title and summary. */
export type RoomDay = Pick<CampaignDay, "id" | "dayNumber" | "date" | "title" | "summary" | "tasks" | "sessionUrl" | "recordingUrl" | "resources" | "unlocked"> & { done: boolean };
export type CampaignRoom = {
  /** none: not registered; pending: registered, payment not verified yet; open: in. */
  access: "none" | "pending" | "open";
  reference: string | null;
  status: CampaignRegistrationStatus | null;
  campaign: { id: string; slug: string; title: string; headline: string | null; startsOn: string | null; endsOn: string | null; sessionTime: string | null; whatsappUrl: string | null; coverImage: string | null };
  days: RoomDay[];
};

export type CampaignStats = {
  campaignId: string;
  registrations: number;
  pending: number;
  submitted: number;
  verified: number;
  cancelled: number;
  revenue: number;
  views: number;
  impressions: number;
  clicks: number;
  submissions: number;
  seatsTaken: number;
};

/* ---------- referrals ---------- */

/** The referral programme as an admin set it up. While it's off, learners don't see it. */
export type AdminBadgeSection = "students" | "applications" | "referrals" | "feedback" | "enrollments" | "challenges" | "introductions" | "payments" | "submissions" | "classroom";

/** Someone who asked for an introductory Zoom conversation on the CloudTech website's Meet CloudTech page. */
export type IntroductionStatus = "new" | "contacted" | "scheduled" | "closed";
export type IntroductionRequest = {
  id: string;
  name: string;
  email: string;
  organisation: string | null;
  country: string;
  interests: string[];
  message: string | null;
  source: string | null;
  status: IntroductionStatus;
  adminNote: string | null;
  createdAt: string;
  updatedAt: string;
};
export type AdminBadgeCounts = Partial<Record<AdminBadgeSection, number>>;

export type ReferralRateType = "percent" | "fixed";

export type ReferralSettings = {
  enabled: boolean;
  /** Optional extra words about the reward. The commission rates below are what's actually paid. */
  reward: string;
  terms: string | null;
  /** Commission when a referred friend pays for a Professional programme: a % of what they paid, or a fixed amount per programme. */
  programmeRateType: ReferralRateType;
  programmeRate: number;
  /** Commission when a referred friend pays for a challenge: a % of the fee, or a fixed amount per paid challenge. */
  challengeRateType: ReferralRateType;
  challengeRate: number;
  currency: string;
};

/** How far a referred person has got: paid for a programme, paid for a challenge, applied, registered for a challenge, or just signed up. */
export type ReferralStatus = "signed_up" | "registered" | "applied" | "challenge" | "enrolled";

/** What a referred friend has paid for, and the commission it earned. */
export type ReferralEarnings = {
  programmePaid: number;
  programmeCount: number;
  programmeEarned: number;
  challengePaid: number;
  challengeCount: number;
  challengeEarned: number;
  earned: number;
};

/** Someone a learner referred, as the learner sees them: first name only. */
export type MyReferral = { firstName: string; status: ReferralStatus; earned: number; paidOut: number; rewardPaid: boolean; joinedAt: string };

export type ReferrerStatus = "pending" | "approved" | "rejected" | "suspended";

/** Where a referrer's commission is paid, and where their request stands. */
export type ReferrerAccount = {
  status: ReferrerStatus;
  bankName: string | null;
  accountName: string | null;
  accountNumber: string | null;
  phone: string | null;
  /** Our note to them, e.g. why a request was rejected. */
  adminNote: string | null;
  appliedAt: string;
};

export type ReferrerApplication = { bankName: string; accountName: string; accountNumber: string; phone: string };

/** code is null until an admin approves them as a referrer. */
export type MyReferrals = { code: string | null; account: ReferrerAccount | null; people: MyReferral[]; earned: number; paidOut: number };

/** A referrer as admins see them: their payout details and what they've earned. */
export type AdminReferrer = ReferrerAccount & {
  userId: string;
  fullName: string;
  email: string;
  code: string | null;
  detailsUpdatedAt: string | null;
  reviewedAt: string | null;
  referred: number;
  paying: number;
  earned: number;
  paidOut: number;
};

export type AdminReferral = {
  id: string;
  referrerId: string;
  referrerName: string;
  referrerEmail: string;
  code: string | null;
  fullName: string | null;
  email: string;
  source: "signup" | "application" | "challenge";
  status: ReferralStatus;
  /** The programme they applied for or enrolled in, when there is one. */
  programme: string | null;
  /** The challenge they registered for, when there is one. */
  challenge: string | null;
  earnings: ReferralEarnings;
  /** Commission already paid out to the referrer for this friend. */
  paidOut: number;
  rewardPaid: boolean;
  rewardNote: string | null;
  createdAt: string;
};

export type ProgrammeApplication = {
  id: string;
  reference: string;
  trackId: string;
  batchId: string | null;
  batchLabel: string | null;
  fullName: string;
  email: string;
  whatsapp: string;
  occupation: Occupation;
  experience: Experience;
  plan: "full" | "two_part";
  heardFrom: string | null;
  message: string | null;
  status: ApplicationStatus;
  adminNote: string | null;
  userId: string | null;
  /** A fee agreed with this applicant (a special offer), or null for the programme's normal price. */
  agreedAmount: number | null;
  /** Total recorded against this application. */
  amountPaid: number;
  createdAt: string;
  updatedAt: string;
};

/** One payment recorded on an application. linked: it has been moved onto the learner's account (they signed up), so it also shows among their payments. */
export type ApplicationPaymentRow = {
  id: string;
  applicationId: string;
  applicationReference: string;
  fullName: string;
  email: string;
  trackId: string;
  amount: number;
  method: string | null;
  reference: string | null;
  paidOn: string | null;
  note: string | null;
  linked: boolean;
};

export type ApplicationPaymentInput = { amount: number; method: string; reference: string; paidOn: string; note: string };

export type StudentSummary = {
  userId: string;
  fullName: string;
  email: string;
  joinedAt: string;
  enrollments: number;
  completedCourses: number;
  certificates: number;
  lessonsCompleted: number;
  /** Valid credentials: module badges and course completions. */
  badges: number;
  /** The latest enrolment, lesson, exercise or assessment; null if they haven't started. */
  lastActiveAt: string | null;
};

export type StudentDetail = {
  summary: StudentSummary;
  courses: { courseId: string; courseTitle: string; enrolledAt: string; completedLessons: number; totalLessons: number; completedAt: string | null }[];
  credentials: Credential[];
};

export type AdminSubmission = ProjectSubmission & { studentName: string; projectTitle: string };

export type CourseInput = Omit<Course, "modules">;
export type ModuleInput = Omit<Module, "lessons">;
export type LessonInput = Omit<Lesson, "requiredExercises">;

export interface Backend {
  readonly mode: "supabase" | "demo";

  /* ---------- accounts ---------- */
  getUser(): Promise<User | null>;
  onAuthChange(callback: (user: User | null) => void): () => void;
  signUp(input: { fullName: string; email: string; password: string }): Promise<{ needsConfirmation: boolean }>;
  signIn(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
  requestPasswordReset(email: string): Promise<void>;
  updatePassword(password: string): Promise<void>;
  updateProfile(input: { fullName: string }): Promise<void>;
  getPublicProfileSettings(): Promise<PublicProfileSettings>;
  savePublicProfileSettings(input: PublicProfileSettings): Promise<void>;
  /** A learner's public page, or null if it doesn't exist or is switched off. */
  getPublicProfile(slug: string): Promise<PublicProfile | null>;

  /* ---------- content ---------- */
  listCourses(opts?: { includeUnpublished?: boolean }): Promise<Course[]>;
  getCourse(slug: string, opts?: { includeUnpublished?: boolean }): Promise<Course | null>;
  /** The course's overview video, only while it is published (and its course is). Null when there is none. */
  getCourseVideo(courseId: string): Promise<CourseVideoPublic | null>;
  /** A lesson's video, only while it is published and the learner may read the lesson. Null when there is none. */
  getLessonVideo(lessonId: string): Promise<CourseVideoPublic | null>;
  /** The course's final assessment, or a module's check when moduleId is given. */
  getAssessment(courseId: string, moduleId?: string): Promise<AssessmentPublic | null>;
  getProject(courseId: string): Promise<ProjectDef | null>;

  /* ---------- learning ---------- */
  listEnrollments(): Promise<Enrollment[]>;
  enroll(courseId: string): Promise<void>;
  setLastLesson(courseId: string, lessonId: string): Promise<void>;
  /** Deletes a free course from My Learning, with everything done in it: progress, attempts, the project submission and its badges. Refused for paid and programme courses, and when an official certificate was issued for it. */
  removeCourse(courseId: string): Promise<void>;
  /** Starts over unfinished courses untouched for 14 days. Returns the ids of courses whose progress was cleared. */
  applyInactivityResets(): Promise<string[]>;
  getProgress(courseId: string): Promise<Progress>;
  setLessonComplete(courseId: string, lessonId: string, done: boolean): Promise<void>;
  recordExercise(courseId: string, lessonId: string, exerciseId: string): Promise<void>;
  submitAssessment(assessmentId: string, answers: Record<string, number>): Promise<AttemptResult>;
  listAttempts(assessmentId: string): Promise<AttemptResult[]>;
  getSubmission(projectId: string): Promise<ProjectSubmission | null>;
  submitProject(projectId: string, input: { content: string; url: string }): Promise<ProjectSubmission>;

  /* ---------- buying a course ---------- */
  /** Starts (or refreshes) the learner's pending order for a paid course, at today's price. */
  startCourseOrder(courseId: string): Promise<CourseOrder>;
  listMyCourseOrders(): Promise<CourseOrder[]>;
  /** Demo mode only: stands in for a successful payment, and enrols the learner. */
  simulateCoursePayment?(orderId: string): Promise<void>;
  /** Online payment: the provider's payment page for a pending course order. */
  startCourseCheckout?(orderId: string, returnUrl: string): Promise<string>;
  /** Online payment: confirms a payment on the server after the learner returns, and enrols them. Returns what was bought. */
  confirmCoursePayment?(reference: string): Promise<{ courseId: string | null; trackId: string | null }>;

  /** Public: the measurement ids an admin has set. Empty when none, or when the database predates them. */
  getTrackingSettings(): Promise<TrackingSettings>;

  /* ---------- manual payments ---------- */
  getPaymentSettings(): Promise<PaymentSettings>;
  /** The accounts a learner can pay into (active ones). */
  listPaymentAccounts(): Promise<PaymentAccount[]>;
  /** Starts the learner's order for a course or programme and its payment parts. plan "two_part" is for programmes that allow instalments. */
  startManualOrder(kind: "course" | "programme", id: string, plan: "full" | "two_part"): Promise<ManualOrder>;
  /** The learner's orders that have payments, newest first. */
  listMyManualOrders(): Promise<ManualOrder[]>;
  /** Tells the Academy a part has been paid: which account, who paid, when, and a receipt. An admin confirms it. */
  submitPayment(input: { paymentId: string; accountId: string; payerName: string; paidOn: string; note: string; proof?: File | null }): Promise<void>;

  /* ---------- Professional Programmes ---------- */
  /** What admins have set for each programme: access, price, discount, delivery, enrolment window and sales content. Keyed by track id. */
  listProgrammeSales(): Promise<Record<string, CourseSalesFields>>;
  /** The programmes the signed-in learner holds. */
  listMyProgrammes(): Promise<ProgrammeEnrollment[]>;
  /** Starts (or refreshes) the learner's pending order for a programme, at today's price. */
  startProgrammePurchase(trackId: string): Promise<CourseOrder>;
  /** The official programme certificate, included for programme holders who have earned the programme badge. */
  claimProgrammeCertificate(trackId: string): Promise<Certificate>;

  /* ---------- credentials (free) ---------- */
  /** Awards (or returns) a module's badge. The server checks the module check was passed. */
  claimModuleBadge(moduleId: string): Promise<Credential>;
  /** Issues (or returns) the course completion credential. The server checks every requirement. */
  issueCourseCredential(courseId: string): Promise<Credential>;
  /** Issues (or returns) a career track's badge. The server checks every required course is complete. */
  issueTrackCredential(trackId: string): Promise<Credential>;
  listMyCredentials(): Promise<Credential[]>;
  verifyCredential(credentialId: string): Promise<PublicCredential | null>;

  /* ---------- practice projects ---------- */
  getPracticeSubmission(projectId: string): Promise<PracticeSubmission | null>;
  listMyPracticeSubmissions(): Promise<PracticeSubmission[]>;
  /** Saves the work, grades the checks on the server, and issues the project badge when every answer is right. */
  submitPracticeProject(input: { projectId: string; workUrl: string; summary: string; answers: Record<string, number | string | null> }): Promise<PracticeResult>;

  /* ---------- official certificate (optional, paid) ---------- */
  listCertificatePrices(kind?: CertificateKind): Promise<CertificatePrice[]>;
  /** Starts (or reuses) an order. The course must be complete. */
  startCertificateOrder(courseId: string, currency: string): Promise<CertificateOrder>;
  /** Starts (or reuses) an order for a Professional Programme certificate. The programme badge must be held first. */
  startProgrammeOrder(trackId: string, currency: string): Promise<CertificateOrder>;
  listMyOrders(): Promise<CertificateOrder[]>;
  /** Whether online payment is switched on. Until it is, admins grant certificates by hand. */
  readonly paymentsEnabled: boolean;
  /** Demo mode only: stands in for a successful payment so the flow can be tried. */
  simulatePayment?(orderId: string): Promise<Certificate>;
  /** Online payment: returns the provider's payment page for a pending order. */
  startCheckout?(orderId: string, returnUrl: string): Promise<string>;
  /** Online payment: confirms a payment on the server after the learner returns, and issues the certificate. */
  confirmPayment?(reference: string): Promise<Certificate>;
  listMyCertificates(): Promise<Certificate[]>;
  getMyCertificate(certificateId: string): Promise<Certificate | null>;
  verifyCertificate(certificateId: string): Promise<PublicCertificate | null>;
  /** Records a download in the certificate's audit log (admins, and the certificate's owner). */
  recordCertificateDownload(certificateId: string): Promise<void>;

  /* ---------- community and events ---------- */
  /** The community's wording and WhatsApp link, or null while it's switched off or not set up. */
  getCommunity(): Promise<PublicCommunity | null>;
  /** Counts a press of a Community button. Never blocks the button. */
  trackCommunityClick(source: CommunitySource): Promise<void>;
  /** Every event that isn't a draft, soonest first. */
  /** Published challenges this visitor may see ("students" ones only when signed in). */
  listCampaigns(): Promise<Campaign[]>;
  /** One challenge by address. Admins also get drafts (the preview). */
  getCampaign(slug: string): Promise<Campaign | null>;
  registerForCampaign(slug: string, input: CampaignRegisterInput): Promise<CampaignTicket>;
  lookupCampaignRegistration(reference: string, email: string): Promise<CampaignTicket | null>;
  submitCampaignPayment(reference: string, email: string, payerReference: string, note: string): Promise<CampaignTicket>;
  listMyCampaignRegistrations(): Promise<CampaignTicket[]>;
  getCampaignOutline(slug: string): Promise<CampaignOutlineDay[]>;
  /** The participants' room. Needs a signed-in learner. */
  getCampaignRoom(slug: string): Promise<CampaignRoom>;
  setCampaignDayDone(dayId: string, done: boolean): Promise<void>;
  /** Anonymous counts for a published challenge. Never throws. */
  trackCampaign(campaignId: string, kind: "view" | "impression" | "click"): Promise<void>;
  listEvents(): Promise<AcademyEvent[]>;
  getEvent(slug: string): Promise<AcademyEvent | null>;
  /** Registers for an event. Anyone can; a signed-in learner's account is linked automatically. Registering twice returns the same registration. */
  registerForEvent(eventId: string, input: { fullName: string; email: string; phone: string }): Promise<EventRegistration>;
  /**
   * The event's meeting link. Events open to everyone show it on the page; for events that need registration it's
   * revealed only to people who registered: by their account, or straight after registering, by the email they used.
   */
  revealEventLink(eventId: string, email?: string): Promise<string | null>;
  listMyRegistrations(): Promise<EventRegistration[]>;
  cancelMyRegistration(eventId: string): Promise<void>;

  /* ---------- programme applications ---------- */
  /** A programme's batches that are taking applications, soonest first. */
  listProgrammeBatches(trackId: string): Promise<ProgrammeBatch[]>;
  /** Anyone can apply, signed in or not. Applying again for the same programme updates the open application. */
  submitProgrammeApplication(input: ApplicationInput): Promise<ApplicationReceipt>;

  /* ---------- referrals ---------- */
  getReferralSettings(): Promise<ReferralSettings>;
  /** The signed-in learner's code (created on first use) and the people they've referred. */
  getMyReferrals(): Promise<MyReferrals>;
  /** Credits the person whose code this is, straight after the learner creates their account. Never throws. */
  claimReferral(code: string): Promise<void>;
  /** Credits the person whose code this is for an application just made. Never throws. */
  attachApplicationReferral(reference: string, email: string, code: string): Promise<void>;
  /** Asks to become a referrer (or updates the bank details). Returns where the request stands. */
  applyAsReferrer(input: ReferrerApplication): Promise<ReferrerStatus>;
  /** The first name of the approved referrer who owns this code, or null. For the "Referred by" line on forms. */
  checkReferralCode(code: string): Promise<string | null>;
  /** Credits a challenge registration to the referral link it came through. Never throws. */
  attachCampaignReferral(reference: string, email: string, code: string): Promise<void>;

  /* ---------- the programme classroom ---------- */
  /** Live classes, announcements, assignments (with the student's submission) and their attendance, for a programme they hold. */
  getClassroom(trackId: string): Promise<ClassroomData>;
  /** Hands in (or hands in again) an assignment. */
  submitAssignment(assignmentId: string, input: { content: string; url: string }): Promise<AssignmentSubmission>;
  /**
   * Checks the student in to a live class when they press Join: present, or late after the first 10 minutes. Only from
   * 15 minutes before the start until the end; null outside that, or when they aren't a student. Never throws.
   */
  checkInSession(sessionId: string): Promise<ClassAttendance | null>;
  /** Marks a free-class registrant attended when they open the class link around the start time. Never throws. */
  eventCheckIn(eventId: string, email?: string): Promise<void>;

  /* ---------- the community forum ---------- */
  /** Whether the forum is on, the guidelines, where the learner stands, and the categories. Counts as a visit. */
  getForum(): Promise<ForumOverview>;
  /** Posts in one category, every category (no category), or one programme's class discussions. Pinned first. */
  listForumPosts(query: { categoryId?: string | null; trackId?: string | null; courseId?: string | null; search?: string; before?: string | null }): Promise<ForumPost[]>;
  /** How many are learning a course now and how many finished it. Null unless you take the course. Never throws. */
  courseStats(courseId: string): Promise<CourseDiscussionStats | null>;
  /** Turns reply emails on or off for the signed-in learner. */
  setForumEmailReplies(on: boolean): Promise<void>;
  getForumPost(id: string): Promise<ForumThread>;
  acceptForumGuidelines(): Promise<void>;
  /** Returns the new post's id. */
  createForumPost(input: ForumPostInput): Promise<string>;
  editForumPost(id: string, title: string, body: string): Promise<void>;
  /** Soft delete: shows as "This message was deleted". Your own, or any for admins. */
  deleteForumItem(type: ForumTarget, id: string): Promise<void>;
  /** Comments on a post, or replies to a comment. Returns the comment's id. */
  commentOnForumPost(postId: string, parentId: string | null, body: string): Promise<string>;
  /** Returns whether it's now liked. */
  toggleForumLike(type: ForumTarget, id: string): Promise<boolean>;
  reportForumItem(type: ForumTarget, id: string, reason: string): Promise<void>;

  /* ---------- feedback ---------- */
  /** Anyone can send it, signed in or not. */
  submitFeedback(input: FeedbackInput): Promise<void>;
  /** 1 to 5 stars for a course (moduleId null) or a module. Rating again replaces it. */
  rateCourse(courseId: string, moduleId: string | null, rating: number, comment: string): Promise<void>;
  /** The learner's own rating, or null. Never throws. */
  myCourseRating(courseId: string, moduleId: string | null): Promise<{ rating: number; comment: string } | null>;

  /* ---------- admin ---------- */
  admin: {
    feedbackReport(): Promise<FeedbackReport>;
    deleteFeedback(id: string): Promise<void>;
    /** The community settings as saved, including while inactive. */
    getCommunitySettings(): Promise<CommunitySettings>;
    saveCommunitySettings(settings: CommunitySettings): Promise<void>;
    communityStats(): Promise<CommunityStats>;
    recentRegistrations(limit?: number): Promise<RecentRegistration[]>;
    /** Every event, drafts included, soonest first. */
    listAllEvents(): Promise<AcademyEvent[]>;
    getEventById(id: string): Promise<AcademyEvent | null>;
    /** Creates the event, or updates it when input.id is set. */
    saveEvent(input: EventInput): Promise<AcademyEvent>;
    setEventStatus(id: string, status: EventStatus): Promise<void>;
    /** A new draft with the same details. */
    duplicateEvent(id: string): Promise<AcademyEvent>;
    /** Permanently deletes the event and its registrations. */
    deleteEvent(id: string): Promise<void>;
    listRegistrations(eventId: string): Promise<EventRegistration[]>;
    setAttendance(registrationId: string, status: AttendanceStatus): Promise<void>;
    /** Uploads a cover or speaker image (PNG, JPEG or WebP, up to 2 MB) and returns its public URL. */
    uploadEventImage(file: File): Promise<string>;
    listAllCampaigns(): Promise<Campaign[]>;
    saveCampaign(input: CampaignInput): Promise<Campaign>;
    /** Only a campaign nobody has registered for can be deleted; archive the others. */
    deleteCampaign(id: string): Promise<void>;
    campaignStats(): Promise<CampaignStats[]>;
    listCampaignRegistrations(campaignId?: string): Promise<CampaignRegistration[]>;
    updateCampaignRegistration(id: string, status: CampaignRegistrationStatus, amountPaid: number | null, note: string): Promise<void>;
    /** Remove a registration for good, with its challenge progress. */
    deleteCampaignRegistration(id: string): Promise<void>;
    listCampaignDays(campaignId: string): Promise<CampaignDay[]>;
    saveCampaignDay(input: CampaignDayInput): Promise<CampaignDay>;
    deleteCampaignDay(id: string): Promise<void>;
    /** Days completed, by registration id. */
    campaignProgress(campaignId: string): Promise<Record<string, number>>;
    /** Every batch of every programme, open or closed. */
    listAllBatches(): Promise<ProgrammeBatch[]>;
    /** Creates the batch, or updates it when input.id is set. */
    saveBatch(input: BatchInput): Promise<void>;
    deleteBatch(id: string): Promise<void>;
    /** Every application, newest first. */
    listApplications(): Promise<ProgrammeApplication[]>;
    /** Follow-up status (new, contacted or declined) and a private note. */
    updateApplication(id: string, status: ApplicationStatus, note: string): Promise<void>;
    /** Money received. Opens the programme when the applicant has an account; otherwise emails them a link to create one. Returns the new status. */
    recordApplicationPayment(id: string, input: ApplicationPaymentInput): Promise<ApplicationStatus>;
    listApplicationPayments(): Promise<ApplicationPaymentRow[]>;
    /** Sets the fee agreed with an applicant, or null for the programme's normal price. Re-prices their open order. */
    setApplicationFee(id: string, amount: number | null): Promise<void>;
    deleteApplication(id: string): Promise<void>;
    /** The programme's students and their batches. */
    listRoster(trackId: string): Promise<RosterStudent[]>;
    setStudentBatch(trackId: string, userId: string, batchId: string | null): Promise<void>;
    listSessions(trackId: string): Promise<ClassSession[]>;
    saveSession(input: SessionInput): Promise<void>;
    deleteSession(id: string): Promise<void>;
    /** Attendance marked for a class, by student. */
    listAttendance(sessionId: string): Promise<{ userId: string; status: ClassAttendance }[]>;
    /** Marks one student; null clears the mark. */
    setClassAttendance(sessionId: string, userId: string, status: ClassAttendance | null): Promise<void>;
    listAnnouncements(trackId: string): Promise<Announcement[]>;
    /** Posts an announcement, and emails the students who can see it when asked. Returns how many were emailed. */
    postAnnouncement(input: { trackId: string; batchId: string | null; title: string; body: string; email: boolean }): Promise<number>;
    deleteAnnouncement(id: string): Promise<void>;
    listAssignments(trackId: string): Promise<Assignment[]>;
    saveAssignment(input: AssignmentInput): Promise<void>;
    deleteAssignment(id: string): Promise<void>;
    listAssignmentSubmissions(assignmentId: string): Promise<AdminAssignmentSubmission[]>;
    /** "graded" is final; "returned" asks the student to improve it and resubmit. */
    gradeSubmission(id: string, status: "graded" | "returned", score: number | null, feedback: string): Promise<void>;
    saveCourse(course: CourseInput): Promise<void>;
    /** The course's video in any status, or null when it has none. */
    getCourseVideo(courseId: string): Promise<CourseVideoAdmin | null>;
    /** Creates or updates the video's details and returns the saved video. */
    saveCourseVideo(input: CourseVideoInput): Promise<CourseVideoAdmin>;
    /** A lesson's video in any status, or null when it has none. */
    getLessonVideo(lessonId: string): Promise<LessonVideoAdmin | null>;
    saveLessonVideo(input: LessonVideoInput): Promise<LessonVideoAdmin>;
    setLessonVideoStatus(lessonId: string, status: VideoStatus): Promise<LessonVideoAdmin>;
    /** Deletes the lesson video's record and files. The lesson text and learners' progress are untouched. */
    removeLessonVideo(lessonId: string): Promise<void>;
    /** The video status of each lesson of a course that has one, by lesson id. */
    listLessonVideoStatuses(courseId: string): Promise<Record<string, VideoStatus>>;
    /** Uploads a video file to private storage, reporting progress from 0 to 100, and returns where it was stored. */
    uploadCourseVideoFile(courseId: string, file: File, onProgress: (percent: number) => void): Promise<{ path: string; mimeType: string; sizeBytes: number }>;
    /** Uploads a thumbnail (PNG, JPEG or WebP, up to 2 MB) and returns where it was stored. */
    uploadCourseVideoThumbnail(courseId: string, file: File): Promise<string>;
    /** Deletes files from private storage. Used when a file is replaced or a video removed. */
    deleteCourseVideoFiles(paths: string[]): Promise<void>;
    setCourseVideoStatus(courseId: string, status: VideoStatus): Promise<CourseVideoAdmin>;
    /** Deletes the video's record and its files. The course itself is untouched. */
    removeCourseVideo(courseId: string): Promise<void>;
    /** The largest video file, in megabytes, that may be uploaded. */
    getCourseVideoMaxMb(): Promise<number>;
    saveCourseVideoMaxMb(mb: number): Promise<void>;
    /** One row per course: enrolments by source, completions, revenue and conversion. */
    listCourseStats(): Promise<CourseStats[]>;
    saveProgramme(trackId: string, sales: CourseSalesFields): Promise<void>;
    saveTrackingSettings(s: TrackingSettings): Promise<void>;
    saveReferralSettings(s: ReferralSettings): Promise<void>;
    saveForumSettings(input: { enabled: boolean; guidelines: string }): Promise<void>;
    /** Every category, including hidden ones, in order. */
    listForumCategories(): Promise<ForumCategoryInput[]>;
    saveForumCategory(input: ForumCategoryInput): Promise<void>;
    moderateForumPost(id: string, change: { pinned?: boolean; locked?: boolean }): Promise<void>;
    muteForumMember(userId: string, muted: boolean): Promise<void>;
    listForumReports(): Promise<ForumReport[]>;
    /** Closes the reports on an item, removing it or keeping it. */
    resolveForumReport(type: ForumTarget, id: string, remove: boolean): Promise<void>;
    forumStats(): Promise<ForumStats>;
    /** Every student in a programme with their attendance and how many classes in a row they've missed. */
    attendanceReport(trackId: string): Promise<AttendanceReportRow[]>;
    /** Everyone referred, newest first, with who referred them and how far they've got. */
    listReferrals(): Promise<AdminReferral[]>;
    setReferralReward(id: string, paid: boolean, note: string): Promise<void>;
    listReferrers(): Promise<AdminReferrer[]>;
    reviewReferrer(userId: string, status: ReferrerStatus, note: string): Promise<void>;
    /** For each admin menu item, how many new or waiting things to show beside it. Empty if the database doesn't have the counts yet. */
    badgeCounts(): Promise<AdminBadgeCounts>;
    /** The admin has opened a menu item, so what's in it now is no longer new. */
    markSeen(section: AdminBadgeSection): Promise<void>;
    /** Requests for an introductory Zoom conversation, newest first. Empty if the database doesn't have them yet. */
    listIntroductions(): Promise<IntroductionRequest[]>;
    updateIntroduction(id: string, patch: { status: IntroductionStatus; adminNote: string }): Promise<void>;
    deleteIntroduction(id: string): Promise<void>;
    listEmailTemplates(): Promise<EmailTemplate[]>;
    saveEmailTemplate(t: EmailTemplate): Promise<void>;
    listEmailLog(): Promise<EmailLogEntry[]>;
    /** Deletes entries from the email log. Emails already sent can't be recalled. */
    deleteEmails(ids: string[]): Promise<void>;
    emailSetup(): Promise<EmailSetup>;
    saveEmailSettings(s: { enabled: boolean; replyTo: string | null }): Promise<void>;
    /** Connects email through a Gmail address and an app password. Leave the password empty to keep the saved one. */
    saveEmailCredentials(gmail: string, appPassword: string): Promise<void>;
    clearEmailCredentials(): Promise<void>;
    /** Sends the admin's own message to the chosen students. Returns how many were queued. */
    sendMessage(userIds: string[], subject: string, body: string): Promise<number>;
    /** Puts failed emails back in the queue and sends. Returns how many. */
    retryEmails(): Promise<number>;
    /** Sends whatever is queued now. */
    sendQueuedEmails(): Promise<{ configured: boolean; sent: number; failed: number }>;
    /** Removes a student and their learning data. Refused while they hold certificates. */
    deleteStudent(userId: string): Promise<void>;
    listPayments(): Promise<AdminPayment[]>;
    confirmPayment(paymentId: string, note: string): Promise<void>;
    rejectPayment(paymentId: string, reason: string): Promise<void>;
    registerPayment(input: RegisterPaymentInput): Promise<void>;
    updatePayment(paymentId: string, patch: { amount: number; status: PaymentStatus; method: string; note: string; paidOn: string | null }): Promise<void>;
    deletePayment(paymentId: string): Promise<void>;
    listAllPaymentAccounts(): Promise<PaymentAccount[]>;
    savePaymentAccount(account: Omit<PaymentAccount, "id" | "position"> & { id?: string }): Promise<void>;
    deletePaymentAccount(id: string): Promise<void>;
    savePaymentSettings(settings: PaymentSettings): Promise<void>;
    /** A short-lived link to a receipt, or null when there is none to open. */
    proofUrl(path: string): Promise<string | null>;
    listProgrammeStats(): Promise<ProgrammeStats[]>;
    listProgrammeEnrollments(trackId?: string): Promise<AdminProgrammeEnrollment[]>;
    grantProgrammeAccess(userId: string, trackId: string, note: string): Promise<void>;
    revokeProgrammeAccess(userId: string, trackId: string, reason: string): Promise<void>;
    listCourseEnrollments(courseId?: string): Promise<AdminEnrollment[]>;
    listCourseOrders(): Promise<AdminCourseOrder[]>;
    /** Deletes an order and its payment parts, closing any access the order opened. */
    deleteCourseOrder(orderId: string): Promise<void>;
    /** Gives a student access to a course without a payment (e.g. after a bank transfer, or a scholarship). */
    grantCourseAccess(userId: string, courseId: string, note: string): Promise<void>;
    /** Removes a student's access to a course. */
    revokeCourseAccess(userId: string, courseId: string, reason: string): Promise<void>;
    saveModule(module: ModuleInput): Promise<void>;
    deleteModule(moduleId: string): Promise<void>;
    reorderModules(courseId: string, moduleIds: string[]): Promise<void>;
    saveLesson(lesson: LessonInput): Promise<void>;
    deleteLesson(lessonId: string): Promise<void>;
    getAssessment(courseId: string, moduleId?: string): Promise<AssessmentDef | null>;
    saveAssessment(assessment: AssessmentDef): Promise<void>;
    listStudents(): Promise<StudentSummary[]>;
    getStudent(userId: string): Promise<StudentDetail | null>;
    listCredentials(search?: string): Promise<Credential[]>;
    revokeCredential(id: string, reason: string): Promise<void>;
    /** Permanently deletes a badge. Blocked while an official certificate was issued from it. The deletion is logged. */
    deleteCredential(credentialId: string, reason: string): Promise<void>;
    /** Every certificate, newest first; filter with the search text (name, email, title or number). */
    listCertificates(search?: string): Promise<AdminCertificate[]>;
    getCertificate(certificateId: string): Promise<AdminCertificate | null>;
    /** Issues a certificate; the server assigns its number. */
    issueCertificate(input: CertificateInput): Promise<Certificate>;
    /** Changes what isn't printed: email, linked account and course, template. */
    updateCertificate(certificateId: string, edit: CertificateEdit): Promise<Certificate>;
    /** Replaces a certificate with a corrected one under a new number. The original is kept as "replaced". */
    reissueCertificate(certificateId: string, input: CertificateInput, reason: string): Promise<Certificate>;
    revokeCertificate(certificateId: string, reason: string): Promise<void>;
    /** Permanently deletes a certificate and its activity log. Its public page then says "not found". The deletion is logged. */
    deleteCertificate(certificateId: string, reason: string): Promise<void>;
    listCertificateEvents(certificateId?: string): Promise<CertificateEvent[]>;
    listCertificateTemplates(): Promise<CertificateTemplate[]>;
    listOrders(): Promise<AdminOrder[]>;
    listPracticeSubmissions(): Promise<AdminPracticeSubmission[]>;
    /** Marks the work "Reviewed by CloudTech" (or removes the mark), with an optional note to the learner. */
    reviewPracticeSubmission(id: string, reviewed: boolean, note: string): Promise<void>;
    grantCertificate(orderId: string, note: string): Promise<Certificate>;
    /** Every price, including ones switched off. */
    listPrices(): Promise<CertificatePrice[]>;
    savePrice(price: CertificatePrice): Promise<void>;
    listSubmissions(): Promise<AdminSubmission[]>;
    reviewSubmission(submissionId: string, status: SubmissionStatus, feedback: string): Promise<void>;
  };
}

/** Friendly error the UI can show as-is. */
export class BackendError extends Error {}
