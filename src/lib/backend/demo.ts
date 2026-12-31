/**
 * Demo backend: everything is stored in this browser's localStorage.
 * Used when Supabase isn't configured, so the whole learning journey can be tried
 * locally. Accounts here are not real accounts, and credentials and certificates can only be
 * verified in the same browser; the UI says so wherever it matters. Payment is simulated.
 */
import { demoCampaigns, type CampaignStore } from "./demo-campaigns";
import { BUNDLED_ASSESSMENTS, BUNDLED_COURSES, BUNDLED_PROJECTS } from "@/content";
import type { AssessmentDef, Course } from "@/content/types";
import { requiredExerciseIds } from "../lesson-format";
import { certificateNumber, eligibility, matchesCertificate, moduleTaskIds, newCredentialId } from "../certificates";
import { isStale } from "../inactivity";
import { DEFAULT_VIDEO_MAX_MB, MAX_VIDEO_MB_CEILING, parseVideoUrl, storageKey, thumbnailProblem, videoFileProblem } from "../video";
import { coursePrice, enrolmentState as enrolmentOf, isPaid, programmeCourseIds, salesOf, withSales } from "../commerce";
import type { CourseSalesFields } from "@/content/catalog";
import { programmeCertificateAvailable, requiredCourses, TRACKS } from "@/content/tracks";
import { PROFILE_SLUG_RE, SLUG_HELP } from "../profile";
import { DEFAULT_REFERRAL_SETTINGS, earningsFor, hasReward } from "../referral-rules";
import { PRACTICE_PROJECTS } from "@/content/projects";
import { PROJECT_ANSWERS } from "@/content/project-answers";
import { SUMMARY_MAX, SUMMARY_MIN, gradeCheck, gradingKey, isWorkUrl } from "../project-grading";
import {
  BackendError,
  type AttemptResult,
  type ReferralSettings,
  type ReferralStatus,
  type ReferrerAccount,
  type AttendanceReportRow,
  type ClassAttendance as ClassMark,
  type FeedbackResponse,
  type ForumAuthor,
  type ForumCategoryInput,
  type ForumComment,
  type ForumPost,
  type ForumReport,
  type ForumTarget,
  type Backend,
  type AcademyEvent,
  type AttendanceStatus,
  type CommunitySettings,
  type CourseVideoAdmin,
  type CourseVideoInput,
  type CommunitySource,
  type EventInput,
  type EventRegistration,
  type ApplicationPaymentInput,
  type RegisterPaymentInput,
  type ApplicationReceipt,
  type ProgrammeApplication,
  type ProgrammeBatch,
  type Announcement,
  type Assignment,
  type AssignmentSubmission,
  type ClassAttendance,
  type ClassSession,
  type EventStatus,
  type AdminCertificate,
  type AdminCourseOrder,
  type AdminEnrollment,
  type Certificate,
  type CourseOrder,
  type CourseStats,
  type PaymentAccount,
  type PaymentSettings,
  type OrderPayment,
  type AdminPayment,
  type EmailTemplate,
  type EmailLogEntry,
  type EmailSetup,
  type TrackingSettings,
  type ProgrammeStats,
  type AdminProgrammeEnrollment,
  type CertificateEvent,
  type CertificateEventAction,
  type CertificateInput,
  type CertificateOrder,
  type CertificateTemplate,
  type PublicCertificate,
  type CertificatePrice,
  type Credential,
  type PracticeSubmission,
  type PublicCredential,
  type Enrollment,
  type ProjectSubmission,
  type User,
  type IntroductionRequest,
} from "./types";

type StoredUser = User & { passwordHash: string; salt: string; joinedAt: string; publicSlug?: string; profilePublic?: boolean; headline?: string };
type Store = CampaignStore & {
  users: StoredUser[];
  sessionUserId: string | null;
  enrollments: Record<string, Enrollment[]>;
  lessons: Record<string, string[]>; // `${userId}|${courseId}` -> lesson ids
  exercises: Record<string, string[]>;
  attempts: Record<string, (AttemptResult & { assessmentId: string })[]>; // userId -> attempts
  submissions: ProjectSubmission[];
  credentials: Credential[];
  orders: CertificateOrder[];
  courseOrders: (CourseOrder & { userId: string; provider: string | null; providerRef: string | null; note: string | null })[];
  /** Programmes learners hold, and what admins changed about each programme's sales settings. */
  programmes: { userId: string; trackId: string; source: "purchase" | "granted"; enrolledAt: string; batchId?: string | null }[];
  sessions: ClassSession[];
  attendance: { sessionId: string; userId: string; status: ClassAttendance }[];
  announcements: Announcement[];
  assignments: Assignment[];
  assignmentSubmissions: AssignmentSubmission[];
  orderPayments: (OrderPayment & { userId: string; proofName?: string | null })[];
  emails: EmailLogEntry[];
  tracking: TrackingSettings | null;
  emailTemplates: EmailTemplate[] | null;
  emailSettings: { enabled: boolean; replyTo: string | null } | null;
  paymentAccounts: PaymentAccount[] | null;
  paymentSettings: PaymentSettings | null;
  programmeSales: Record<string, CourseSalesFields> | null;
  certificates: Certificate[];
  certificateSeq: number;
  certificateEvents: CertificateEvent[];
  community: CommunitySettings;
  communityClicks: { source: CommunitySource | "other"; userId: string | null; at: string }[];
  events: Omit<AcademyEvent, "registeredCount">[];
  registrations: EventRegistration[];
  batches: Omit<ProgrammeBatch, "seatsTaken">[];
  applications: (Omit<ProgrammeApplication, "amountPaid"> & { payments: (ApplicationPaymentInput & { applied: boolean })[] })[];
  prices: CertificatePrice[] | null; // admin edits (null = defaults)
  courses: Course[] | null; // admin edits (null = bundled content)
  assessments: AssessmentDef[] | null;
  activity: Record<string, string>; // userId -> last active
  practice: PracticeSubmission[];
  referralSettings?: ReferralSettings;
  referralCodes?: Record<string, string>; // userId -> code
  referrals?: { id: string; referrerId: string; userId: string | null; email: string; fullName: string | null; source: "signup" | "application" | "challenge"; rewardPaid: boolean; paidOut?: number; rewardNote: string | null; createdAt: string }[];
  adminSeen?: Record<string, string>;
  introductions?: IntroductionRequest[];
  referrers?: Record<string, ReferrerAccount & { detailsUpdatedAt: string | null; reviewedAt: string | null }>;
  forum?: DemoForum;
  feedback?: FeedbackResponse[];
  ratings?: { id: string; userId: string; courseId: string; moduleId: string | null; rating: number; comment: string | null; createdAt: string }[];
};

type DemoPost = {
  id: string;
  categoryId: string | null;
  trackId: string | null;
  batchId: string | null;
  courseId?: string | null;
  authorId: string | null;
  title: string;
  body: string;
  isPinned: boolean;
  isLocked: boolean;
  sessionId: string | null;
  minComments: number | null;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
  lastActivityAt: string;
};
type DemoForum = {
  enabled: boolean;
  guidelines: string;
  categories: ForumCategoryInput[];
  members: Record<string, { accepted: string | null; muted: boolean; visits: string[]; emailReplies?: boolean }>;
  /** `${userId}:${postId}` -> when they were last emailed about a reply there. */
  replyNotices?: Record<string, string>;
  posts: DemoPost[];
  comments: { id: string; postId: string; parentId: string | null; authorId: string | null; body: string; deletedAt: string | null; createdAt: string }[];
  /** `${type}:${id}:${userId}` */
  likes: string[];
  reports: { id: string; type: ForumTarget; targetId: string; reporterId: string; reason: string; status: "open" | "removed" | "dismissed"; createdAt: string }[];
};

/** The same starting point as migration 0029: six categories, the guidelines and a pinned welcome post. */
const newForum = (): DemoForum => ({
  enabled: false,
  guidelines: [
    "1. Be kind and respectful. Disagree with ideas, never with people.",
    "2. Help others the way you would like to be helped. There are no silly questions.",
    "3. Post in the right category, and give your post a clear title.",
    "4. Share your work and give honest, constructive feedback.",
    "5. Keep personal details private: no phone numbers, bank details or passwords in posts.",
    "6. No spam, selling or self-promotion outside Careers & Opportunities.",
    "7. Don't share answers to graded assignments. Explain the idea instead.",
    "The Academy team may remove posts that break these guidelines.",
  ].join("\n"),
  categories: [
    { id: "announcements", name: "Announcements", description: "News from the Academy team: new courses, classes and opportunities.", icon: "megaphone", adminOnly: true, position: 1, active: true },
    { id: "introductions", name: "Introductions", description: "New here? Say hello: who you are, what you're learning and what you'd like to build.", icon: "wave", adminOnly: false, position: 2, active: true },
    { id: "help", name: "Ask for Help", description: "Stuck on a lesson, a formula or some code? Ask here. Say what you tried.", icon: "help", adminOnly: false, position: 3, active: true },
    { id: "show-your-work", name: "Show Your Work", description: "Share a dashboard, a model, a project or a win, and get feedback.", icon: "sparkles", adminOnly: false, position: 4, active: true },
    { id: "weekly-challenge", name: "Weekly Challenge", description: "A new practical challenge every week. Post your answer and learn from others.", icon: "trophy", adminOnly: false, position: 5, active: true },
    { id: "careers", name: "Careers & Opportunities", description: "Jobs, internships, CV and interview tips, and events worth knowing about.", icon: "briefcase", adminOnly: false, position: 6, active: true },
  ],
  members: {},
  posts: [
    {
      id: "welcome",
      categoryId: "announcements",
      trackId: null,
      batchId: null,
      authorId: null,
      title: "Welcome to the CloudTech Academy community 👋",
      body: "This is our home for learning together: ask questions, share what you're building, and help each other grow.\n\n**Start here**\n1. Read the community guidelines (they take a minute).\n2. Say hello in **Introductions**: your name, what you're learning, and one thing you'd like to build this year.\n3. Stuck on something? Post in **Ask for Help**, and say what you've tried.\n4. Every week there's a new practical task in **Weekly Challenge**.\n5. Finished something? Show it off in **Show Your Work**.\n\nWe're glad you're here.\nThe CloudTech Academy team",
      isPinned: true,
      isLocked: false,
      sessionId: null,
      minComments: null,
      deletedAt: null,
      createdAt: "2026-11-30T09:00:00.000Z",
      updatedAt: "2026-11-30T09:00:00.000Z",
      lastActivityAt: "2026-11-30T09:00:00.000Z",
    },
  ],
  comments: [],
  likes: [],
  reports: [],
});

// v2: credentials, orders and paid certificates replaced the v1 certificates.
const KEY = "ct-academy-demo-v2";

/** Same starting prices as the database. */
const DEFAULT_PRICES: CertificatePrice[] = [
  { kind: "course", currency: "NGN", amount: 3000, active: true, position: 1 },
  { kind: "course", currency: "USD", amount: 7, active: true, position: 2 },
  { kind: "programme", currency: "NGN", amount: 15000, active: true, position: 1 },
  { kind: "programme", currency: "USD", amount: 30, active: true, position: 2 },
];
const empty = (): Store => ({
  users: [],
  sessionUserId: null,
  enrollments: {},
  lessons: {},
  exercises: {},
  attempts: {},
  submissions: [],
  credentials: [],
  orders: [],
  courseOrders: [],
  programmes: [],
  orderPayments: [],
  emails: [],
  tracking: null,
  emailTemplates: null,
  emailSettings: null,
  paymentAccounts: null,
  paymentSettings: null,
  programmeSales: null,
  certificates: [],
  certificateSeq: 0,
  certificateEvents: [],
  community: {
    name: "CloudTech Academy Community",
    description: "Connect with other learners, share your progress, ask questions, discover opportunities and participate in Academy activities.",
    whatsappUrl: null,
    welcomeMessage: "Connect with other learners, ask questions, share what you're building and hear about Academy sessions and opportunities.",
    buttonText: "Join Community",
    isActive: false,
  },
  communityClicks: [],
  events: [],
  registrations: [],
  batches: [],
  applications: [],
  sessions: [],
  attendance: [],
  announcements: [],
  assignments: [],
  assignmentSubmissions: [],
  prices: null,
  courses: null,
  assessments: null,
  activity: {},
  practice: [],
});

function load(): Store {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...empty(), ...JSON.parse(raw) } : empty();
  } catch {
    return empty();
  }
}
function save(s: Store) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    throw new BackendError("Your browser blocked storage, so demo progress can't be saved.");
  }
}
const now = () => new Date().toISOString();
const uid = () => crypto.randomUUID();
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

async function hash(password: string, salt: string) {
  const data = new TextEncoder().encode(`${salt}:${password}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

const publicUser = ({ id, email, fullName, role }: StoredUser): User => ({ id, email, fullName, role });

/** Prices saved by an older demo version had no kind and were all course prices; programme prices are added if missing. */
const prices = (s = load()): CertificatePrice[] => {
  const saved = (s.prices ?? DEFAULT_PRICES).map((p) => ({ ...p, kind: p.kind ?? "course" }));
  return saved.some((p) => p.kind === "programme") ? saved : [...saved, ...DEFAULT_PRICES.filter((p) => p.kind === "programme")];
};

function recipientName(u: User) {
  if (!u.fullName.trim()) throw new BackendError("Add your full name to your profile first. It appears on your badges and certificate.");
  return u.fullName.trim();
}

/** Adds a credential to the store (the caller saves). */
function newCredential(
  s: Store,
  u: User,
  f: Pick<Credential, "kind" | "courseId" | "moduleId" | "badgeName" | "courseTitle" | "moduleTitle" | "skills" | "projectId"> & { code: string; trackId?: string | null },
): Credential {
  let credentialId = newCredentialId(f.code);
  while (s.credentials.some((c) => c.credentialId === credentialId)) credentialId = newCredentialId(f.code);
  const { code: _code, ...fields } = f;
  void _code;
  const cred: Credential = { id: uid(), credentialId, userId: u.id, recipientName: recipientName(u), issuedAt: now(), status: "valid", revokedReason: null, ...fields, trackId: fields.trackId ?? null };
  s.credentials.push(cred);
  s.activity[u.id] = now();
  return cred;
}

/** A project badge also shows the learner's work and whether it was reviewed. */
function withWork(s: Store, c: Credential): Credential {
  if (c.kind !== "project_badge") return c;
  const sub = s.practice.find((p) => p.userId === c.userId && p.projectId === c.projectId);
  return { ...c, workUrl: sub?.workUrl ?? null, reviewed: !!sub?.reviewedAt };
}

function publicCredential(s: Store, c: Credential): PublicCredential {
  const { credentialId, kind, badgeName, courseId, trackId, courseTitle, moduleTitle, recipientName, skills, issuedAt, status } = c;
  const w = withWork(s, c);
  return { credentialId, kind, badgeName, courseId, trackId: trackId ?? null, courseTitle, moduleTitle, recipientName, skills, issuedAt, status, projectId: c.projectId ?? null, workUrl: w.workUrl ?? null, reviewed: !!w.reviewed };
}

/** Issues the certificate for a paid or granted order (the caller saves). */
function issueCertificate(s: Store, order: CertificateOrder): Certificate {
  if (order.trackId) {
    const track = TRACKS.find((t) => t.id === order.trackId)!;
    const had = s.certificates.find((c) => c.userId === order.userId && c.trackId === order.trackId && c.status === "valid" && c.source === "programme");
    if (had) return had;
    const cred = s.credentials.find((c) => c.credentialId === order.credentialId)!;
    s.certificateSeq += 1;
    const programme: Certificate = {
      ...blankCertificate(),
      certificateId: certificateNumber(s.certificateSeq),
      source: "programme",
      credentialId: cred.credentialId,
      trackId: track.id,
      userId: order.userId,
      recipientName: cred.recipientName,
      courseTitle: track.title,
      certificateTitle: track.programmeTitle ?? track.title,
      trainingType: "academy_programme",
      certificateType: "professional_programme",
      description: track.skills.join(", ").slice(0, 600),
      completionDate: cred.issuedAt.slice(0, 10),
      templateId: "signature",
    };
    s.certificates.push(programme);
    logEvent(s, programme.certificateId, "issued", null, { order: order.id, payment: order.status, programme: track.id });
    return programme;
  }
  const existing = s.certificates.find((c) => c.userId === order.userId && c.courseId === order.courseId && c.status === "valid" && c.source === "course");
  if (existing) return existing;
  const cred = s.credentials.find((c) => c.credentialId === order.credentialId)!;
  s.certificateSeq += 1;
  const cert: Certificate = {
    ...blankCertificate(),
    certificateId: certificateNumber(s.certificateSeq),
    source: "course",
    credentialId: cred.credentialId,
    userId: order.userId,
    courseId: order.courseId,
    recipientName: cred.recipientName,
    courseTitle: cred.courseTitle,
    certificateTitle: "Certificate of Completion",
    completionDate: cred.issuedAt.slice(0, 10),
  };
  s.certificates.push(cert);
  logEvent(s, cert.certificateId, "issued", null, { order: order.id, payment: order.status });
  return cert;
}

const DEMO_TEMPLATES: CertificateTemplate[] = [
  { id: "signature", name: "CloudTech Signature", description: "Dark brand panel, gold seal and QR code. For professional training, bootcamps and workshops.", active: true },
  { id: "classic", name: "CloudTech Classic", description: "The original Academy course certificate: cream and gold, centred.", active: true },
];

function blankCertificate(): Certificate {
  const t = now();
  return {
    id: uid(),
    certificateId: "",
    source: "manual",
    credentialId: null,
    trackId: null,
    userId: null,
    courseId: null,
    recipientName: "",
    recipientEmail: null,
    certificateTitle: null,
    courseTitle: "",
    trainingType: "academy_course",
    certificateType: "completion",
    instructorName: null,
    description: null,
    startDate: null,
    completionDate: null,
    issuedAt: t,
    grade: null,
    duration: null,
    templateId: "classic",
    status: "valid",
    revokedAt: null,
    revokedReason: null,
    replacedCertificateId: null,
    updatedAt: t,
  };
}

/** Certificates saved by an older demo version lack the newer fields. */
const normalise = (c: Certificate): Certificate => ({ ...blankCertificate(), ...c, source: c.source ?? "course" });

function logEvent(s: Store, certificateId: string, action: CertificateEventAction, actor: User | null, details: Record<string, unknown> = {}) {
  s.certificateEvents.push({
    id: s.certificateEvents.length + 1,
    certificateId,
    action,
    actorName: actor ? actor.fullName.trim() || actor.email : "System",
    details,
    createdAt: now(),
  });
}

const blank = (v: string) => v.trim() || null;

const WHATSAPP_RE = /^https:\/\/(chat\.whatsapp\.com|wa\.me|whatsapp\.com|www\.whatsapp\.com)\/\S+$/i;
const THREE_HOURS = 3 * 3_600_000;
const eventEndMs = (e: Pick<AcademyEvent, "startDatetime" | "endDatetime">) => (e.endDatetime ? new Date(e.endDatetime).getTime() : new Date(e.startDatetime).getTime() + THREE_HOURS);

/** An event with how many people are registered. */
const withCount = (s: Store, e: Omit<AcademyEvent, "registeredCount">): AcademyEvent => ({
  ...e,
  registeredCount: s.registrations.filter((r) => r.eventId === e.id && r.registrationStatus === "registered").length,
});

/** The same checks the database makes on an event. */
function checkEvent(s: Store, i: EventInput) {
  if (i.title.trim().length < 3) throw new BackendError("Give the event a title (at least 3 characters).");
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(i.slug)) throw new BackendError("Use lowercase letters, numbers and hyphens only for the web address.");
  if (s.events.some((e) => e.slug === i.slug && e.id !== i.id)) throw new BackendError("Another event already uses that web address. Change the address and save again.");
  if (!i.startDatetime) throw new BackendError("Choose the date and start time.");
  if (i.endDatetime && i.endDatetime <= i.startDatetime) throw new BackendError("The end time must be after the start time.");
  for (const u of [i.meetingUrl, i.registrationUrl]) if (u && !/^https?:\/\/\S+$/i.test(u)) throw new BackendError("Links must start with https://");
  if (i.whatsappUrl && !WHATSAPP_RE.test(i.whatsappUrl)) throw new BackendError("Use a WhatsApp link, such as https://chat.whatsapp.com/…");
  if (i.maxParticipants !== null && i.maxParticipants < 1) throw new BackendError("Maximum participants must be at least 1.");
}

/** The same checks the database makes. Returns the certificate's printed and linked fields. */
function certificateFields(s: Store, i: CertificateInput): Partial<Certificate> {
  const name = i.recipientName.trim();
  if (name.length < 2) throw new BackendError("Enter the recipient's full name.");
  if (!i.certificateTitle.trim()) throw new BackendError("Enter the certificate title.");
  if (!i.programmeName.trim()) throw new BackendError("Enter the course or programme name.");
  const email = i.recipientEmail.trim().toLowerCase();
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new BackendError("That email address doesn't look right.");
  if (!i.completionDate) throw new BackendError("Enter the training completion date.");
  if (i.startDate && i.startDate > i.completionDate) throw new BackendError("The start date must be on or before the completion date.");
  const issue = i.issueDate || new Date().toISOString().slice(0, 10);
  if (issue < i.completionDate) throw new BackendError("The issue date can't be before the completion date.");
  if (!DEMO_TEMPLATES.some((t) => t.id === i.templateId)) throw new BackendError("Choose a certificate template.");
  if (i.userId && !s.users.some((u) => u.id === i.userId)) throw new BackendError("That Academy account wasn't found.");
  return {
    recipientName: name,
    recipientEmail: email || null,
    userId: i.userId || null,
    courseId: i.courseId || null,
    certificateTitle: i.certificateTitle.trim(),
    courseTitle: i.programmeName.trim(),
    trainingType: i.trainingType,
    certificateType: i.certificateType,
    instructorName: blank(i.instructorName),
    description: blank(i.description),
    startDate: i.startDate || null,
    completionDate: i.completionDate,
    issuedAt: `${issue}T12:00:00.000Z`,
    grade: blank(i.grade),
    duration: blank(i.duration),
    templateId: i.templateId,
  };
}

function publicCertificate(s: Store, c: Certificate): PublicCertificate {
  const n = normalise(c);
  return {
    certificateId: n.certificateId,
    credentialId: n.credentialId,
    recipientName: n.recipientName,
    certificateTitle: n.certificateTitle,
    courseTitle: n.courseTitle,
    trainingType: n.trainingType,
    certificateType: n.certificateType,
    instructorName: n.instructorName,
    description: n.description,
    startDate: n.startDate,
    completionDate: n.completionDate,
    issuedAt: n.issuedAt,
    grade: n.grade,
    duration: n.duration,
    templateId: n.templateId,
    status: n.status,
    revokedAt: n.revokedAt,
    replacedBy: s.certificates.find((x) => x.replacedCertificateId === n.certificateId)?.certificateId ?? null,
  };
}

function adminCertificate(s: Store, c: Certificate): AdminCertificate {
  return {
    ...normalise(c),
    issuedBy: s.certificateEvents.find((e) => e.certificateId === c.certificateId && e.action === "issued")?.actorName ?? null,
    replacedBy: s.certificates.find((x) => x.replacedCertificateId === c.certificateId)?.certificateId ?? null,
  };
}

// ---- course overview videos (demo): details live in localStorage; an uploaded file lives only until the page is reloaded ----
const VIDEO_KEY = "cta-demo-course-videos";
const VIDEO_LIMIT_KEY = "cta-demo-video-max-mb";
const demoFiles = new Map<string, string>();
type DemoVideo = CourseVideoInput & { updatedAt: string; publishedAt: string | null };
function readVideos(): Record<string, DemoVideo> {
  try {
    return JSON.parse(localStorage.getItem(VIDEO_KEY) ?? "{}") as Record<string, DemoVideo>;
  } catch {
    return {};
  }
}
function writeVideos(v: Record<string, DemoVideo>) {
  try {
    localStorage.setItem(VIDEO_KEY, JSON.stringify(v));
  } catch {
    throw new BackendError("Your browser blocked storage, so the demo can't save the video.");
  }
}
function demoVideoProblem(v: Pick<CourseVideoInput, "title" | "description" | "source" | "videoUrl" | "storagePath" | "status">): string | null {
  if (v.title.trim().length < 3 || v.title.trim().length > 140) return "Give the video a title of 3 to 140 characters.";
  if (v.description.length > 2000) return "The description is over 2,000 characters.";
  if (v.source === "url") {
    if (v.videoUrl || v.status === "published") {
      const parsed = parseVideoUrl(v.videoUrl ?? "");
      if (!parsed.ok) return parsed.error;
    }
  } else if (v.status === "published" && !v.storagePath) return "Upload a video file before publishing.";
  return null;
}
const toDemoAdminVideo = (v: DemoVideo): CourseVideoAdmin => ({ ...v, previewUrl: v.storagePath ? (demoFiles.get(v.storagePath) ?? null) : null, thumbnailUrl: v.thumbnailPath ? (demoFiles.get(v.thumbnailPath) ?? null) : null });

const LESSON_VIDEO_KEY = "cta-demo-lesson-videos";
type DemoLessonVideo = DemoVideo & { lessonId: string };
function readLessonVideos(): Record<string, DemoLessonVideo> {
  try {
    return JSON.parse(localStorage.getItem(LESSON_VIDEO_KEY) ?? "{}") as Record<string, DemoLessonVideo>;
  } catch {
    return {};
  }
}
function writeLessonVideos(v: Record<string, DemoLessonVideo>) {
  try {
    localStorage.setItem(LESSON_VIDEO_KEY, JSON.stringify(v));
  } catch {
    throw new BackendError("Your browser blocked storage, so the demo can't save the video.");
  }
}
const toDemoLessonAdmin = (v: DemoLessonVideo) => ({ ...toDemoAdminVideo(v), lessonId: v.lessonId });

/** The learner's referral code, made the first time it's needed. The caller saves the store. */
/** The approved referrer who owns a code, if any: only approved referrers' codes earn credit. */
const approvedReferrer = (s: Store, code: string) => {
  const id = Object.entries(s.referralCodes ?? {}).find(([, c]) => c === code.trim().toUpperCase())?.[0];
  return id && s.referrers?.[id]?.status === "approved" ? id : undefined;
};

function referralCode(s: Store, u: Pick<User, "id" | "fullName">) {
  s.referralCodes ??= {};
  if (!s.referralCodes[u.id]) {
    const stem = (u.fullName.split(" ")[0] ?? "").toUpperCase().replace(/[^A-Z]/g, "").slice(0, 6) || "CT";
    let code: string;
    do code = stem + crypto.randomUUID().replace(/-/g, "").slice(0, 4).toUpperCase().replace(/0/g, "X").replace(/1/g, "Y");
    while (Object.values(s.referralCodes).includes(code));
    s.referralCodes[u.id] = code;
  }
  return s.referralCodes[u.id];
}

type StoredReferral = NonNullable<Store["referrals"]>[number];

/** A referred friend's challenge registrations: by their email, or their account once they have one. */
const referralRegs = (s: Store, r: StoredReferral) => {
  const userId = r.userId ?? s.users.find((x) => x.email.toLowerCase() === r.email)?.id;
  return (s.campaignRegs ?? []).filter((c) => c.email.toLowerCase() === r.email || (!!userId && c.userId === userId));
};
const paidChallenge = (c: { status: string; amountPaid: number | null; amountDue: number }) => (c.status === "payment_verified" || c.status === "confirmed") && (c.amountPaid ?? c.amountDue) > 0;

function referralStatus(s: Store, r: StoredReferral): ReferralStatus {
  const apps = s.applications.filter((a) => a.email === r.email);
  const userId = r.userId ?? s.users.find((x) => x.email.toLowerCase() === r.email)?.id;
  if (apps.some((a) => a.status === "paid" || a.status === "enrolled") || s.programmes.some((p) => p.userId === userId && p.source === "purchase")) return "enrolled";
  const regs = referralRegs(s, r);
  if (regs.some(paidChallenge)) return "challenge";
  if (apps.length) return "applied";
  return regs.some((c) => c.status !== "cancelled") ? "registered" : "signed_up";
}

/** What a referred friend has paid for, and the commission it earned (see referral_earnings in the database). */
function referralEarnings(s: Store, r: StoredReferral) {
  const userId = r.userId ?? s.users.find((x) => x.email.toLowerCase() === r.email)?.id;
  const tracks = new Set<string>();
  let programmePaid = 0;
  for (const p of s.orderPayments) {
    const o = s.courseOrders.find((x) => x.id === p.orderId);
    if (!userId || p.userId !== userId || p.status !== "confirmed" || !o?.trackId) continue;
    programmePaid += p.amount;
    tracks.add(o.trackId);
  }
  for (const a of s.applications.filter((x) => x.email === r.email))
    for (const p of a.payments.filter((x) => !x.applied)) {
      programmePaid += p.amount;
      tracks.add(a.trackId);
    }
  const paid = referralRegs(s, r).filter(paidChallenge);
  const settings = { ...DEFAULT_REFERRAL_SETTINGS, ...s.referralSettings };
  return earningsFor(settings, programmePaid, tracks.size, paid.reduce((n, c) => n + (c.amountPaid ?? c.amountDue), 0), paid.length);
}

export function createDemoBackend(): Backend {
  const listeners = new Set<(u: User | null) => void>();
  const current = () => {
    const s = load();
    const u = s.users.find((x) => x.id === s.sessionUserId);
    return u ? publicUser(u) : null;
  };
  const notify = () => listeners.forEach((cb) => cb(current()));
  const requireUser = () => {
    const u = current();
    if (!u) throw new BackendError("Please sign in first.");
    return u;
  };
  const requireAdmin = () => {
    const u = requireUser();
    if (u.role !== "admin") throw new BackendError("Admins only.");
    return u;
  };
  const courses = (s = load()) => s.courses ?? BUNDLED_COURSES;
  const assessments = (s = load()) => s.assessments ?? BUNDLED_ASSESSMENTS;
  const mutateCourses = (fn: (courses: Course[]) => void) => {
    const s = load();
    const list = clone(courses(s));
    fn(list);
    s.courses = list;
    save(s);
  };
  const key = (userId: string, courseId: string) => `${userId}|${courseId}`;
  /** The same rule the database enforces: free courses are open; paid ones need an enrolment (or an admin). */
  const accessTo = (s: Store, userId: string | null, courseId: string) => {
    const c = courses(s).find((x) => x.id === courseId);
    if (!c) return false;
    if (!isPaid(c)) return true;
    if (!userId) return false;
    if (s.users.find((x) => x.id === userId)?.role === "admin") return true;
    if (s.programmes.some((p) => p.userId === userId && programmeCourseIds(programmeOf(s, p.trackId)!).includes(courseId))) return true;
    return (s.enrollments[userId] ?? []).some((e) => e.courseId === courseId);
  };
  const DEFAULT_TEMPLATES: EmailTemplate[] = [
    { key: "welcome", label: "Welcome email (when someone signs up)", subject: "Welcome to CloudTech Academy, {{name}}", body: "Hi {{name}},\n\nWelcome to CloudTech Academy. We are glad you are here.\n\nYour account is ready. Pick a free course and start with your first lesson today:\n{{link}}\n\nHappy learning,\nCloudTech Academy", enabled: true },
    { key: "enrolment", label: "Enrolment email (when someone enrols)", subject: "You are enrolled in {{course}}", body: "Hi {{name}},\n\nYou are now enrolled in {{course}}.\n\nContinue learning here:\n{{link}}\n\nCloudTech Academy", enabled: true },
    {
      key: "forum_reply",
      label: "Reply to a discussion (to the person who posted or commented)",
      subject: "{{replier}} replied: {{title}}",
      body: 'Hi {{name}},\n\n{{replier}} replied to {{what}} "{{title}}" in {{place}}:\n\n{{excerpt}}\n\nRead it and reply here:\n{{link}}\n\nYou get this email when someone replies to you, at most once an hour for each discussion. To stop these emails, untick "Email me when someone replies" on your Discussions page.\n\nCloudTech Academy',
      enabled: true,
    },
  ];
  const templatesOf = (s: Store) => [...(s.emailTemplates ?? DEFAULT_TEMPLATES), ...DEFAULT_TEMPLATES.filter((d) => !(s.emailTemplates ?? DEFAULT_TEMPLATES).some((t) => t.key === d.key))];
  const emailsOn = (s: Store) => s.emailSettings?.enabled ?? true;
  const fill = (text: string, vars: Record<string, string>) => Object.entries(vars).reduce((t, [k, v]) => t.split(`{{${k}}}`).join(v), text);
  /** Demo mode has no mail server: emails are written to the log and marked as sent so the Emails page can be explored. */
  const queueEmail = (s: Store, userId: string, template: "welcome" | "enrolment" | "forum_reply", vars: Record<string, string>) => {
    const t = templatesOf(s).find((x) => x.key === template);
    const u = s.users.find((x) => x.id === userId);
    if (!t || !t.enabled || !u || !emailsOn(s)) return;
    const v = { name: u.fullName.trim().split(/\s+/)[0] || "there", full_name: u.fullName, site: "https://academy.cloudtechanalytics.com", ...vars };
    s.emails.push({ id: uid(), toEmail: u.email, toName: u.fullName, template, subject: fill(t.subject, v), body: fill(t.body, v), status: "sent", error: null, createdAt: now(), sentAt: now() });
  };
  const DEFAULT_ACCOUNTS: PaymentAccount[] = [
    { id: "acc-demo", label: "Bank transfer", bankName: "Demo Bank", accountName: "CloudTech Analytics", accountNumber: "0123456789", instructions: "Use your payment reference as the transfer narration.", currency: "NGN", active: true, position: 1 },
  ];
  const accountsOf = (s: Store) => s.paymentAccounts ?? DEFAULT_ACCOUNTS;
  const settingsOf = (s: Store): PaymentSettings => s.paymentSettings ?? { mode: "manual", proofRequired: true, instructions: null };
  const reference = (s: Store) => {
    let r: string;
    do r = `PAY-${now().slice(2, 4)}${now().slice(5, 7)}-${uid().replace(/-/g, "").slice(0, 6).toUpperCase()}`;
    while (s.orderPayments.some((p) => p.reference === r));
    return r;
  };
  const stripPayment = ({ userId: _u, proofName: _n, ...pub }: OrderPayment & { userId: string; proofName?: string | null }) => (void [_u, _n], pub as OrderPayment);
  const publicOrder = ({ userId: _u, provider: _p, providerRef: _r, note: _n, ...pub }: Store["courseOrders"][number]) => (void [_u, _p, _r, _n], pub);
  const openForOrder = (s: Store, o: Store["courseOrders"][number]) => {
    if (o.trackId) openProgramme(s, o.userId, o.trackId, "purchase");
    else {
      const list = (s.enrollments[o.userId] ??= []);
      const have = list.find((e) => e.courseId === o.courseId);
      if (have) have.source = have.source === "free" ? "purchase" : have.source;
      else list.push({ courseId: o.courseId!, enrolledAt: now(), completedAt: null, lastLessonId: null, lastActiveAt: now(), source: "purchase" });
    }
  };
  const closeForOrder = (s: Store, o: Store["courseOrders"][number]) => {
    if (o.trackId) {
      s.programmes = s.programmes.filter((p) => !(p.userId === o.userId && p.trackId === o.trackId));
      const keep = new Set(s.programmes.filter((p) => p.userId === o.userId).flatMap((p) => programmeCourseIds(programmeOf(s, p.trackId)!)));
      const closing = new Set(programmeCourseIds(programmeOf(s, o.trackId)!));
      s.enrollments[o.userId] = (s.enrollments[o.userId] ?? []).filter((e) => {
        const c = courses(s).find((x) => x.id === e.courseId);
        return !(closing.has(e.courseId) && c && isPaid(c) && e.source === "purchase" && !keep.has(e.courseId));
      });
      for (const e of s.enrollments[o.userId]) if (e.source === "programme" && closing.has(e.courseId) && !keep.has(e.courseId)) e.source = "free";
    } else s.enrollments[o.userId] = (s.enrollments[o.userId] ?? []).filter((e) => !(e.courseId === o.courseId && e.source === "purchase"));
  };
  /** An order follows its confirmed payments: partial, then paid; access opens with the first money and closes when none is left. */
  const recomputeOrder = (s: Store, orderId: string) => {
    const o = s.courseOrders.find((x) => x.id === orderId);
    if (!o) return;
    const confirmed = s.orderPayments.filter((p) => p.orderId === orderId && p.status === "confirmed");
    const sum = confirmed.reduce((n, p) => n + p.amount, 0);
    if (confirmed.length) {
      o.status = sum >= o.amount ? "paid" : "partial";
      o.paidAt = o.status === "paid" ? (o.paidAt ?? now()) : null;
      openForOrder(s, o);
    } else if (o.status === "paid" || o.status === "partial") {
      o.status = "pending";
      o.paidAt = null;
      closeForOrder(s, o);
    }
  };
  /** A programme with the admin's edits applied. */
  const programmeOf = (s: Store, trackId: string) => {
    const t = TRACKS.find((x) => x.id === trackId);
    return t ? withSales(t, s.programmeSales?.[trackId]) : undefined;
  };
  /** Opens a programme for a learner: the programme itself and every paid course it contains. */
  const openProgramme = (s: Store, userId: string, trackId: string, source: "purchase" | "granted") => {
    if (!s.programmes.some((p) => p.userId === userId && p.trackId === trackId)) {
      const batchId = s.applications.find((a) => a.userId === userId && a.trackId === trackId && a.batchId)?.batchId ?? null;
      s.programmes.push({ userId, trackId, source, enrolledAt: now(), batchId });
      const t = programmeOf(s, trackId)!;
      queueEmail(s, userId, "enrolment", { course: t.programmeName ?? t.title, link: `https://academy.cloudtechanalytics.com/classroom/${t.slug}` });
    }
    const list = (s.enrollments[userId] ??= []);
    for (const courseId of programmeCourseIds(programmeOf(s, trackId)!)) {
      const course = courses(s).find((c) => c.id === courseId);
      if (!course) continue;
      const as = isPaid(course) ? source : "programme";
      const have = list.find((e) => e.courseId === courseId);
      if (have) have.source = have.source === "free" || have.source === "programme" ? as : have.source;
      else list.push({ courseId, enrolledAt: now(), completedAt: null, lastLessonId: null, lastActiveAt: now(), source: as });
    }
  };
  const requireAccess = (s: Store, userId: string, courseId: string | undefined) => {
    if (courseId && !accessTo(s, userId, courseId)) throw new BackendError("This course is for enrolled learners. Enrol to continue.");
  };
  /** A module's check when moduleId is given, otherwise the course's final assessment. */
  const findAssessment = (courseId: string, moduleId?: string) =>
    assessments().find((a) => a.courseId === courseId && (moduleId ? a.kind === "module" && a.moduleId === moduleId : a.kind !== "module"));
  const assessmentCourse = (s: Store, assessmentId: string) => assessments(s).find((a) => a.id === assessmentId)?.courseId;
  /** Marks a course as active now (opening a lesson, completing something, taking an assessment). */
  const touch = (s: Store, userId: string, courseId: string | undefined) => {
    const e = (s.enrollments[userId] ?? []).find((x) => x.courseId === courseId);
    if (e) e.lastActiveAt = now();
  };
  const courseCompleted = (s: Store, userId: string, courseId: string) =>
    (s.enrollments[userId] ?? []).some((e) => e.courseId === courseId && e.completedAt) ||
    s.credentials.some((c) => c.userId === userId && c.courseId === courseId && c.kind === "course_completion" && c.status === "valid");
  /** Clears a learner's lessons, tasks and assessment attempts in one course. Badges stay. */
  const clearCourseProgress = (s: Store, userId: string, courseId: string) => {
    delete s.lessons[key(userId, courseId)];
    delete s.exercises[key(userId, courseId)];
    s.attempts[userId] = (s.attempts[userId] ?? []).filter((t) => assessmentCourse(s, t.assessmentId) !== courseId);
    const e = (s.enrollments[userId] ?? []).find((x) => x.courseId === courseId);
    if (e) {
      e.lastLessonId = null;
      e.lastActiveAt = now();
    }
  };

  if (typeof window !== "undefined") window.addEventListener("storage", (e) => e.key === KEY && notify());

  /** Records money received toward a learner's course or programme order and opens access. The caller saves. */
  /** `charge`, when given, is what a new order charges instead of the price (a fee agreed with an applicant). */
  const recordPayment = (s: Store, i: RegisterPaymentInput, charge?: number | null) => {
    if (!s.users.some((u) => u.id === i.userId)) throw new BackendError("Student not found.");
    if (!(i.amount > 0)) throw new BackendError("Enter the amount received.");
    let order = s.courseOrders.find((o) => o.userId === i.userId && (o.status === "pending" || o.status === "partial") && (i.kind === "programme" ? o.trackId === i.targetId : o.courseId === i.targetId));
    if (!order) {
      const t = i.kind === "programme" ? programmeOf(s, i.targetId) : courses(s).find((c) => c.id === i.targetId);
      if (!t) throw new BackendError(i.kind === "programme" ? "Programme not found." : "Course not found.");
      const price = t.price ?? i.amount;
      const amount = charge ?? (t.price == null ? i.amount : (coursePrice(t)?.amount ?? t.price));
      order = { id: uid(), userId: i.userId, courseId: i.kind === "course" ? i.targetId : null, trackId: i.kind === "programme" ? i.targetId : null, currency: t.currency ?? "NGN", listAmount: price, amount, status: "pending", provider: "manual", providerRef: null, note: null, createdAt: now(), paidAt: null };
      s.courseOrders.push(order);
    }
    const n = s.orderPayments.filter((p) => p.orderId === order!.id).length;
    s.orderPayments.push({
      id: uid(), orderId: order.id, userId: i.userId, part: Math.min(n + 1, 2) as 1 | 2, amount: i.amount, currency: order.currency, dueAt: null, status: "confirmed", accountLabel: i.method.trim() || null,
      reference: i.reference.trim() || reference(s), payerName: null, paidOn: i.paidOn || now().slice(0, 10), proofPath: null, note: i.note.trim() || null, rejectedReason: null, source: "admin", confirmedAt: now(), createdAt: now(),
    });
    recomputeOrder(s, order.id);
  };
  /** Whether a programme student sees an item: whole-programme items, and their batch's (everything while unplaced). */
  const inClassroom = (s: Store, userId: string, trackId: string, batchId: string | null) => {
    if (s.users.find((u) => u.id === userId)?.role === "admin") return true;
    const h = s.programmes.find((p) => p.userId === userId && p.trackId === trackId);
    return !!h && (batchId === null || !h.batchId || h.batchId === batchId);
  };
  /* ---------- the forum and attendance ---------- */
  const forumOf = (s: Store) => (s.forum ??= newForum());
  const forumAuthor = (s: Store, id: string | null, courseId?: string | null): ForumAuthor => {
    if (!id) return { id: null, name: "CloudTech Academy", team: true };
    const u = s.users.find((x) => x.id === id);
    const completed = !!courseId && (s.enrollments[id] ?? []).some((e) => e.courseId === courseId && !!e.completedAt);
    return u ? { id, name: u.fullName.trim() || "Learner", team: u.role === "admin", completed } : { id, name: "Former learner", team: false, completed };
  };
  type Place = { categoryId: string | null; trackId: string | null; batchId: string | null; courseId?: string | null };
  const forumCanSee = (s: Store, userId: string | null, p: Place) => {
    if (!userId) return false;
    if (p.courseId) return s.users.find((u) => u.id === userId)?.role === "admin" || (s.enrollments[userId] ?? []).some((e) => e.courseId === p.courseId);
    if (p.trackId) return inClassroom(s, userId, p.trackId, p.batchId);
    return forumOf(s).enabled || s.users.find((u) => u.id === userId)?.role === "admin";
  };
  const forumWriter = (s: Store, u: { id: string; role: string }, p: Place) => {
    if (!forumCanSee(s, u.id, p)) throw new BackendError(p.courseId ? "Enrol in the course to join its discussion." : "You can't post here.");
    if (u.role === "admin") return;
    const m = forumOf(s).members[u.id];
    if (!m?.accepted) throw new BackendError("Please accept the community guidelines first.");
    if (m.muted) throw new BackendError("Your account can't post in the community right now. Contact the Academy team.");
  };
  const liveComments = (f: DemoForum, postId: string) => f.comments.filter((c) => c.postId === postId && !c.deletedAt);
  const likesOf = (f: DemoForum, type: ForumTarget, id: string) => f.likes.filter((k) => k.startsWith(`${type}:${id}:`));
  const postJson = (s: Store, p: DemoPost, userId: string | null, full: boolean): ForumPost => {
    const f = forumOf(s);
    const session = p.sessionId ? s.sessions.find((x) => x.id === p.sessionId) : undefined;
    return {
      id: p.id,
      categoryId: p.categoryId,
      trackId: p.trackId,
      batchId: p.batchId,
      courseId: p.courseId ?? null,
      author: forumAuthor(s, p.authorId, p.courseId),
      mine: !!p.authorId && p.authorId === userId,
      title: p.deletedAt ? "This post was deleted" : p.title,
      body: p.deletedAt ? "" : full ? p.body : p.body.slice(0, 280),
      deleted: !!p.deletedAt,
      isPinned: p.isPinned,
      isLocked: p.isLocked,
      createdAt: p.createdAt,
      editedAt: !p.deletedAt && Date.parse(p.updatedAt) > Date.parse(p.createdAt) + 60_000 ? p.updatedAt : null,
      lastActivityAt: p.lastActivityAt,
      comments: liveComments(f, p.id).length,
      likes: likesOf(f, "post", p.id).length,
      likedByMe: !!userId && f.likes.includes(`post:${p.id}:${userId}`),
      attendance: p.sessionId
        ? {
            sessionId: p.sessionId,
            sessionTitle: session?.title ?? null,
            minComments: p.minComments ?? 3,
            myComments: liveComments(f, p.id).filter((c) => c.authorId === userId).length,
            counted: s.attendance.some((a) => a.sessionId === p.sessionId && a.userId === userId && (a.status === "present" || a.status === "late")),
          }
        : null,
    };
  };
  const sessionEnd = (x: ClassSession) => (x.endsAt ? Date.parse(x.endsAt) : Date.parse(x.startsAt) + 2 * 3600e3);
  /** Classes that have ended and were meant for the student, newest first, with their mark (excused left out). */
  const heldFor = (s: Store, userId: string, trackId: string) => {
    const h = s.programmes.find((p) => p.userId === userId && p.trackId === trackId);
    if (!h) return [];
    const from = Date.parse(h.enrolledAt) - 7 * 86_400_000;
    return s.sessions
      .filter((x) => x.trackId === trackId && sessionEnd(x) < Date.now() && Date.parse(x.startsAt) >= from && (!x.batchId || !h.batchId || x.batchId === h.batchId))
      .map((x) => ({ session: x, status: s.attendance.find((a) => a.sessionId === x.id && a.userId === userId)?.status ?? null }))
      .filter((m) => m.status !== "excused")
      .sort((a, b) => b.session.startsAt.localeCompare(a.session.startsAt));
  };
  const attendancePercent = (s: Store, userId: string, trackId: string) => {
    const held = heldFor(s, userId, trackId);
    if (!held.length) return null;
    return Math.round((1000 * held.filter((m) => m.status === "present" || m.status === "late").length) / held.length) / 10;
  };
  const checkAttendance = (s: Store, userId: string, trackId: string) => {
    const min = programmeOf(s, trackId)?.minAttendance;
    if (!min) return;
    const pct = attendancePercent(s, userId, trackId);
    if (pct !== null && pct < min) throw new BackendError(`The certificate needs at least ${min}% attendance at live classes. Yours is ${pct.toFixed(1)}%.`);
  };
  const seatsTaken = (s: Store, batchId: string) => s.applications.filter((a) => a.batchId === batchId && (a.status === "paid" || a.status === "enrolled")).length;
  const batchLabel = (b: Omit<ProgrammeBatch, "seatsTaken">) =>
    [
      b.name,
      b.startsOn ? `starts ${new Date(`${b.startsOn}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}` : null,
      b.schedule?.trim() || null,
      b.mode === "online" ? "Online" : `${b.mode === "physical" ? "In person" : "Hybrid"}${b.location?.trim() ? `, ${b.location.trim()}` : ""}`,
    ]
      .filter(Boolean)
      .join(" · ");
  /** Copies an application's payments onto the learner's programme order, through the admin's normal payment recording. */
  const syncApplication = (s: Store, appId: string) => {
    const a = s.applications.find((x) => x.id === appId);
    if (!a?.userId) return;
    for (const p of a.payments) {
      if (p.applied) continue;
      const open = s.courseOrders.find((o) => o.userId === a.userId && o.trackId === a.trackId && (o.status === "pending" || o.status === "partial"));
      if (open && a.agreedAmount && open.amount !== a.agreedAmount) open.amount = a.agreedAmount;
      recordPayment(s, {
        userId: a.userId,
        kind: "programme",
        targetId: a.trackId,
        amount: p.amount,
        method: p.method,
        reference: p.reference,
        paidOn: p.paidOn,
        note: `Application ${a.reference}${p.note ? ` · ${p.note}` : ""}`,
      }, a.agreedAmount);
      p.applied = true;
    }
    if (s.programmes.some((h) => h.userId === a.userId && h.trackId === a.trackId)) a.status = "enrolled";
  };
  const campaigns = demoCampaigns({ load, save, current, requireAdmin, uid, accounts: () => backend.listPaymentAccounts() });
  const backend: Backend = {
    ...campaigns.pub,
    mode: "demo",

    async getUser() {
      return current();
    },
    onAuthChange(cb) {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    async signUp({ fullName, email, password }) {
      const s = load();
      const e = email.trim().toLowerCase();
      if (s.users.some((u) => u.email === e)) throw new BackendError("An account with this email already exists in this browser.");
      const salt = uid();
      // When running locally, the first demo account is an admin so the admin area can be explored.
      // Never on the live site: there, admins exist only in the database.
      const user: StoredUser = { id: uid(), email: e, fullName: fullName.trim(), role: import.meta.env.DEV && !s.users.length ? "admin" : "student", salt, passwordHash: await hash(password, salt), joinedAt: now() };
      s.users.push(user);
      s.sessionUserId = user.id;
      queueEmail(s, user.id, "welcome", { link: "https://academy.cloudtechanalytics.com/courses" });
      // A paid applicant's programme opens as soon as they create their account.
      for (const a of s.applications.filter((x) => x.email === e && !x.userId)) {
        a.userId = user.id;
        syncApplication(s, a.id);
      }
      save(s);
      notify();
      return { needsConfirmation: false };
    },
    async signIn(email, password) {
      const s = load();
      const u = s.users.find((x) => x.email === email.trim().toLowerCase());
      if (!u || (await hash(password, u.salt)) !== u.passwordHash) throw new BackendError("That email and password don't match.");
      s.sessionUserId = u.id;
      save(s);
      notify();
    },
    async signOut() {
      const s = load();
      s.sessionUserId = null;
      save(s);
      notify();
    },
    async requestPasswordReset() {
      throw new BackendError("Password reset emails need the live Academy. In demo mode, create a new account instead.");
    },
    async updatePassword(password) {
      const u = requireUser();
      const s = load();
      const stored = s.users.find((x) => x.id === u.id)!;
      stored.salt = uid();
      stored.passwordHash = await hash(password, stored.salt);
      save(s);
    },
    async updateProfile({ fullName }) {
      const u = requireUser();
      const s = load();
      s.users.find((x) => x.id === u.id)!.fullName = fullName.trim();
      save(s);
      notify();
    },

    async getPublicProfileSettings() {
      const u = requireUser();
      const me = load().users.find((x) => x.id === u.id)!;
      return { isPublic: Boolean(me.profilePublic), slug: me.publicSlug ?? "", headline: me.headline ?? "" };
    },
    async savePublicProfileSettings({ isPublic, slug, headline }) {
      const u = requireUser();
      const s = load();
      const me = s.users.find((x) => x.id === u.id)!;
      const clean = slug.trim().toLowerCase();
      if (clean && !PROFILE_SLUG_RE.test(clean)) throw new BackendError(`Your profile address needs ${SLUG_HELP}`);
      if (isPublic && !clean) throw new BackendError("Choose a profile address first.");
      if (isPublic && !me.fullName.trim())
        throw new BackendError("Add your full name first. It appears on your public profile.");
      if (clean && s.users.some((x) => x.id !== me.id && x.publicSlug === clean))
        throw new BackendError("That profile address is taken. Try another.");
      me.profilePublic = isPublic;
      me.publicSlug = clean || undefined;
      me.headline = headline.trim().slice(0, 120);
      save(s);
    },
    async getPublicProfile(slug) {
      const s = load();
      const me = s.users.find((x) => x.publicSlug === slug.trim().toLowerCase() && x.profilePublic);
      if (!me) return null;
      const byNewest = (a: { issuedAt: string }, b: { issuedAt: string }) => b.issuedAt.localeCompare(a.issuedAt);
      return {
        slug: me.publicSlug!,
        name: me.fullName.trim(),
        headline: me.headline ?? "",
        memberSince: me.joinedAt,
        credentials: s.credentials
          .filter((c) => c.userId === me.id && c.status === "valid")
          .sort(byNewest)
          .map((c) => publicCredential(s, c)),
        certificates: s.certificates
          .filter((c) => c.userId === me.id && c.status === "valid")
          .sort(byNewest)
          .map(({ certificateId, credentialId, recipientName, courseTitle, issuedAt, status }) => ({
            certificateId,
            credentialId,
            recipientName,
            courseTitle,
            issuedAt,
            status,
          })),
      };
    },

    async listCourses(opts) {
      return courses().filter((c) => opts?.includeUnpublished || c.published);
    },
    async getCourse(slug, opts) {
      const s = load();
      const c = courses(s).find((x) => x.slug === slug);
      if (!c || !(opts?.includeUnpublished || c.published)) return null;
      // Like the database, hand out lesson text only to people who have access.
      if (accessTo(s, current()?.id ?? null, c.id)) return c;
      return { ...c, modules: c.modules.map((m) => ({ ...m, lessons: m.lessons.map((l) => ({ ...l, body: "" })) })) };
    },
    async getCourseVideo(courseId) {
      const v = readVideos()[courseId];
      if (!v || v.status !== "published") return null;
      const poster = v.thumbnailPath ? (demoFiles.get(v.thumbnailPath) ?? null) : null;
      if (v.source === "url") {
        const parsed = parseVideoUrl(v.videoUrl ?? "");
        return parsed.ok ? { title: v.title, description: v.description, kind: parsed.value.kind, src: parsed.value.src, poster } : null;
      }
      const src = v.storagePath ? demoFiles.get(v.storagePath) : undefined;
      return src ? { title: v.title, description: v.description, kind: "file", src, poster } : null;
    },
    async getLessonVideo(lessonId) {
      const v = readLessonVideos()[lessonId];
      if (!v || v.status !== "published") return null;
      const poster = v.thumbnailPath ? (demoFiles.get(v.thumbnailPath) ?? null) : null;
      if (v.source === "url") {
        const parsed = parseVideoUrl(v.videoUrl ?? "");
        return parsed.ok ? { title: v.title, description: v.description, kind: parsed.value.kind, src: parsed.value.src, poster, durationSeconds: null } : null;
      }
      const src = v.storagePath ? demoFiles.get(v.storagePath) : undefined;
      return src ? { title: v.title, description: v.description, kind: "file", src, poster, durationSeconds: v.durationSeconds ?? null } : null;
    },
    async getAssessment(courseId, moduleId) {
      const a = findAssessment(courseId, moduleId);
      if (!a) return null;
      return {
        id: a.id,
        courseId: a.courseId,
        kind: a.kind ?? "final",
        moduleId: a.moduleId ?? null,
        title: a.title,
        passingScore: a.passingScore,
        questions: a.questions.map(({ id, prompt, options }) => ({ id, prompt, options })),
      };
    },
    async getProject(courseId) {
      return BUNDLED_PROJECTS.find((p) => p.courseId === courseId) ?? null;
    },

    async listEnrollments() {
      const u = current();
      // Enrollments saved before activity was tracked count as active from when they started.
      return u ? (load().enrollments[u.id] ?? []).map((e) => ({ ...e, lastActiveAt: e.lastActiveAt ?? e.enrolledAt, source: e.source ?? "free" })) : [];
    },
    async enroll(courseId) {
      const u = requireUser();
      const s = load();
      const list = (s.enrollments[u.id] ??= []);
      if (list.some((e) => e.courseId === courseId)) return;
      const course = courses(s).find((c) => c.id === courseId);
      if (course && isPaid(course)) throw new BackendError("This course is paid. Enrol with payment to start it.");
      list.push({ courseId, enrolledAt: now(), completedAt: null, lastLessonId: null, lastActiveAt: now(), source: "free" });
      if (course) queueEmail(s, u.id, "enrolment", { course: course.title, link: `https://academy.cloudtechanalytics.com/courses/${course.slug}` });
      save(s);
    },
    async setLastLesson(courseId, lessonId) {
      const u = current();
      if (!u) return;
      const s = load();
      const e = (s.enrollments[u.id] ?? []).find((x) => x.courseId === courseId);
      if (e) {
        e.lastLessonId = lessonId;
        e.lastActiveAt = now();
        save(s);
      }
    },
    async removeCourse(courseId) {
      const u = requireUser();
      const s = load();
      if ((s.enrollments[u.id] ?? []).some((e) => e.courseId === courseId && (e.source ?? "free") !== "free"))
        throw new BackendError("A course that's part of a payment or programme stays in your account. Contact support if you need it removed.");
      // Deleting a free course deletes its badges too, unless an official certificate was issued from one.
      const badges = s.credentials.filter((c) => c.userId === u.id && c.courseId === courseId && (c.kind === "module_badge" || c.kind === "course_completion"));
      const ids = new Set(badges.map((c) => c.credentialId));
      if (s.certificates.some((c) => !!c.credentialId && ids.has(c.credentialId)) || s.orders.some((o) => !!o.credentialId && ids.has(o.credentialId) && (o.status === "paid" || o.status === "granted")))
        throw new BackendError("You hold an official certificate for this course. It must stay verifiable, so the course can't be deleted. Contact support if you need help.");
      s.credentials = s.credentials.filter((c) => !ids.has(c.credentialId));
      s.orders = s.orders.filter((o) => !o.credentialId || !ids.has(o.credentialId));
      clearCourseProgress(s, u.id, courseId);
      const project = BUNDLED_PROJECTS.find((p) => p.courseId === courseId);
      if (project) s.submissions = s.submissions.filter((x) => !(x.userId === u.id && x.projectId === project.id));
      s.enrollments[u.id] = (s.enrollments[u.id] ?? []).filter((e) => e.courseId !== courseId);
      save(s);
    },
    async applyInactivityResets() {
      const u = current();
      if (!u) return [];
      const s = load();
      const reset: string[] = [];
      for (const e of s.enrollments[u.id] ?? []) {
        if ((e.source ?? "free") !== "free" || !isStale(e.lastActiveAt ?? e.enrolledAt) || courseCompleted(s, u.id, e.courseId)) continue;
        const k = key(u.id, e.courseId);
        const hadProgress = !!(s.lessons[k]?.length || s.exercises[k]?.length || (s.attempts[u.id] ?? []).some((t) => assessmentCourse(s, t.assessmentId) === e.courseId));
        clearCourseProgress(s, u.id, e.courseId);
        if (hadProgress) reset.push(e.courseId);
      }
      save(s);
      return reset;
    },
    async getProgress(courseId) {
      const u = current();
      if (!u) return { completedLessons: [], completedExercises: [] };
      const s = load();
      return { completedLessons: s.lessons[key(u.id, courseId)] ?? [], completedExercises: s.exercises[key(u.id, courseId)] ?? [] };
    },
    async setLessonComplete(courseId, lessonId, done) {
      const u = requireUser();
      await backend.enroll(courseId);
      const s = load();
      requireAccess(s, u.id, courseId);
      const set = new Set(s.lessons[key(u.id, courseId)] ?? []);
      if (done) set.add(lessonId);
      else set.delete(lessonId);
      s.lessons[key(u.id, courseId)] = [...set];
      s.activity[u.id] = now();
      touch(s, u.id, courseId);
      save(s);
    },
    async recordExercise(courseId, _lessonId, exerciseId) {
      const u = requireUser();
      await backend.enroll(courseId);
      const s = load();
      requireAccess(s, u.id, courseId);
      const set = new Set(s.exercises[key(u.id, courseId)] ?? []);
      set.add(exerciseId);
      s.exercises[key(u.id, courseId)] = [...set];
      s.activity[u.id] = now();
      touch(s, u.id, courseId);
      save(s);
    },
    async submitAssessment(assessmentId, answers) {
      const u = requireUser();
      const a = assessments().find((x) => x.id === assessmentId);
      if (!a) throw new BackendError("Assessment not found.");
      requireAccess(load(), u.id, a.courseId);
      const correct = a.questions.filter((q) => answers[q.id] === q.answer).length;
      const score = Math.round((correct / a.questions.length) * 100);
      const result = { id: uid(), assessmentId, score, passed: score >= a.passingScore, correct, total: a.questions.length, submittedAt: now() };
      const s = load();
      (s.attempts[u.id] ??= []).push(result);
      s.activity[u.id] = now();
      touch(s, u.id, a.courseId);
      save(s);
      return result;
    },
    async listAttempts(assessmentId) {
      const u = current();
      if (!u) return [];
      return (load().attempts[u.id] ?? []).filter((a) => a.assessmentId === assessmentId);
    },
    async getSubmission(projectId) {
      const u = current();
      if (!u) return null;
      return load().submissions.find((x) => x.userId === u.id && x.projectId === projectId) ?? null;
    },
    async submitProject(projectId, { content, url }) {
      const u = requireUser();
      const s = load();
      requireAccess(s, u.id, BUNDLED_PROJECTS.find((p) => p.id === projectId)?.courseId);
      let sub = s.submissions.find((x) => x.userId === u.id && x.projectId === projectId);
      if (sub) Object.assign(sub, { content, url, status: "submitted", submittedAt: now() });
      else {
        sub = { id: uid(), projectId, userId: u.id, content, url, status: "submitted", submittedAt: now(), feedback: null };
        s.submissions.push(sub);
      }
      save(s);
      return sub;
    },

    async claimModuleBadge(moduleId) {
      const u = requireUser();
      const s = load();
      const existing = s.credentials.find((c) => c.userId === u.id && c.kind === "module_badge" && c.moduleId === moduleId && c.status === "valid");
      if (existing) return existing;
      const course = courses(s).find((c) => c.modules.some((m) => m.id === moduleId));
      const mod = course?.modules.find((m) => m.id === moduleId);
      if (!course || !mod?.badge) throw new BackendError("This module has no badge.");
      const done = s.exercises[key(u.id, course.id)] ?? [];
      const missing = moduleTaskIds(mod).filter((id) => !done.includes(id)).length;
      if (missing) throw new BackendError(`Complete the tasks in this module first (${missing} left).`);
      const check =assessments(s).find((a) => a.kind === "module" && a.moduleId === moduleId);
      if (!check || !(s.attempts[u.id] ?? []).some((t) => t.assessmentId === check.id && t.passed)) throw new BackendError("Pass the module check first.");
      const cred = newCredential(s, u, {
        kind: "module_badge",
        code: mod.badgeCode ?? course.code,
        courseId: course.id,
        moduleId: mod.id,
        badgeName: mod.badge,
        courseTitle: course.title,
        moduleTitle: mod.title,
        skills: mod.skills,
      });
      save(s);
      return cred;
    },
    async issueCourseCredential(courseId) {
      const u = requireUser();
      const s = load();
      const existing = s.credentials.find((c) => c.userId === u.id && c.kind === "course_completion" && c.courseId === courseId && c.status === "valid");
      if (existing) return existing;
      const course = courses(s).find((c) => c.id === courseId);
      if (!course) throw new BackendError("Course not found.");
      const final = assessments(s).find((a) => a.courseId === courseId && a.kind !== "module");
      const project = BUNDLED_PROJECTS.find((p) => p.courseId === courseId) ?? null;
      const progress = await backend.getProgress(courseId);
      const attempts = final ? await backend.listAttempts(final.id) : [];
      const submission = project ? await backend.getSubmission(project.id) : null;
      const badges = new Set(s.credentials.filter((c) => c.userId === u.id && c.kind === "module_badge" && c.status === "valid").map((c) => c.moduleId ?? ""));
      if (!eligibility(course, progress, attempts, submission, project, badges).eligible)
        throw new BackendError("You haven't met every requirement for this course yet.");
      const cred = newCredential(s, u, {
        kind: "course_completion",
        code: course.code,
        courseId,
        moduleId: null,
        badgeName: course.completionBadge ?? course.title,
        courseTitle: course.title,
        moduleTitle: null,
        skills: course.skills,
      });
      const enr = (s.enrollments[u.id] ?? []).find((e) => e.courseId === courseId);
      if (enr) enr.completedAt = cred.issuedAt;
      save(s);
      return cred;
    },
    async issueTrackCredential(trackId) {
      const u = requireUser();
      const s = load();
      const existing = s.credentials.find((c) => c.userId === u.id && c.kind === "track_completion" && c.trackId === trackId && c.status === "valid");
      if (existing) return existing;
      const track = TRACKS.find((t) => t.id === trackId);
      if (!track) throw new BackendError("Track not found.");
      const published = new Set(courses(s).filter((c) => c.published && c.status === "available").map((c) => c.id));
      const missing = requiredCourses(track).filter(
        (id) => published.has(id) && !s.credentials.some((c) => c.userId === u.id && c.courseId === id && c.kind === "course_completion" && c.status === "valid"),
      );
      if (missing.length) throw new BackendError(`Complete every required course in the track first (${missing.length} left).`);
      const cred = newCredential(s, u, {
        kind: "track_completion",
        code: track.badgeCode,
        courseId: "",
        trackId: track.id,
        moduleId: null,
        badgeName: track.badge,
        courseTitle: track.title,
        moduleTitle: null,
        skills: track.skills,
      });
      save(s);
      return cred;
    },
    async listMyCredentials() {
      const u = current();
      if (!u) return [];
      const s = load();
      return s.credentials.filter((c) => c.userId === u.id).map((c) => withWork(s, { ...c, trackId: c.trackId ?? null }));
    },
    async verifyCredential(credentialId) {
      const s = load();
      const c = s.credentials.find((x) => x.credentialId === credentialId.trim().toUpperCase());
      return c ? publicCredential(s, c) : null;
    },

    async getPracticeSubmission(projectId) {
      const u = current();
      return (u && load().practice.find((p) => p.userId === u.id && p.projectId === projectId)) || null;
    },
    async listMyPracticeSubmissions() {
      const u = current();
      return u ? load().practice.filter((p) => p.userId === u.id).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)) : [];
    },
    // Mirrors submit_practice_project() in supabase/migrations/0006_project_badges.sql.
    async submitPracticeProject({ projectId, workUrl, summary, answers }) {
      const u = requireUser();
      const project = PRACTICE_PROJECTS.find((p) => p.id === projectId);
      if (!project) throw new BackendError("Project not found.");
      const url = workUrl.trim();
      const text = summary.trim();
      if (!isWorkUrl(url)) throw new BackendError("Add a link to your work that starts with https://");
      if (text.length < SUMMARY_MIN) throw new BackendError(`Write a few sentences (at least ${SUMMARY_MIN} characters) about what you found.`);
      if (text.length > SUMMARY_MAX) throw new BackendError("Keep your summary under 3,000 characters.");
      const results: Record<string, boolean> = {};
      for (const c of project.checks) results[c.id] = gradeCheck(gradingKey(c, PROJECT_ANSWERS[c.id]), answers[c.id]);
      const correct = Object.values(results).filter(Boolean).length;
      const total = project.checks.length;
      const s = load();
      let sub = s.practice.find((p) => p.userId === u.id && p.projectId === projectId);
      const t = now();
      if (sub) {
        const sameWork = sub.workUrl === url;
        Object.assign(sub, {
          workUrl: url,
          summary: text,
          answers,
          correct,
          total,
          passed: sub.passed || correct === total,
          attempts: sub.attempts + 1,
          updatedAt: t,
          reviewedAt: sameWork ? sub.reviewedAt : null,
          reviewNote: sameWork ? sub.reviewNote : null,
        });
      } else {
        sub = { id: uid(), userId: u.id, projectId, workUrl: url, summary: text, answers, correct, total, passed: correct === total, attempts: 1, submittedAt: t, updatedAt: t, reviewedAt: null, reviewNote: null };
        s.practice.push(sub);
      }
      let cred = s.credentials.find((c) => c.userId === u.id && c.kind === "project_badge" && c.projectId === projectId && c.status === "valid");
      if (sub.passed && !cred)
        cred = newCredential(s, u, {
          kind: "project_badge",
          code: project.badge.code,
          courseId: "",
          moduleId: null,
          projectId,
          badgeName: project.badge.name,
          courseTitle: project.title,
          moduleTitle: null,
          skills: project.badge.skills,
        });
      s.activity[u.id] = t;
      save(s);
      return { passed: sub.passed, correct, total, results, credentialId: cred?.credentialId ?? null };
    },

    paymentsEnabled: true,
    async listCertificatePrices(kind = "course") {
      return prices().filter((p) => p.kind === kind && p.active);
    },
    async startProgrammeOrder(trackId, currency) {
      const u = requireUser();
      const s = load();
      const track = TRACKS.find((t) => t.id === trackId);
      if (!track) throw new BackendError("Programme not found.");
      if (!programmeCertificateAvailable(track)) throw new BackendError("The certificate for this programme isn't available yet.");
      const cred = s.credentials.find((c) => c.userId === u.id && c.trackId === trackId && c.kind === "track_completion" && c.status === "valid");
      if (!cred) throw new BackendError("Complete every required course and the capstone first, then claim your programme badge.");
      if (s.certificates.some((c) => c.userId === u.id && c.trackId === trackId && c.status === "valid" && c.source === "programme"))
        throw new BackendError("You already have the official certificate for this programme.");
      checkAttendance(s, u.id, trackId);
      const price = prices(s).find((p) => p.kind === "programme" && p.currency === currency.toUpperCase() && p.active);
      if (!price) throw new BackendError("That currency isn't available.");
      const pending = s.orders.find((o) => o.userId === u.id && o.trackId === trackId && o.status === "pending" && o.currency === price.currency);
      if (pending) return pending;
      const order: CertificateOrder = {
        id: uid(),
        userId: u.id,
        courseId: null,
        trackId,
        credentialId: cred.credentialId,
        currency: price.currency,
        amount: price.amount,
        status: "pending",
        provider: null,
        providerRef: null,
        note: null,
        createdAt: now(),
        paidAt: null,
      };
      s.orders.push(order);
      save(s);
      return order;
    },
    async startCertificateOrder(courseId, currency) {
      const u = requireUser();
      const s = load();
      const cred = s.credentials.find((c) => c.userId === u.id && c.courseId === courseId && c.kind === "course_completion" && c.status === "valid");
      if (!cred) throw new BackendError("Complete the course first. Your free completion badge comes first.");
      if (s.certificates.some((c) => c.userId === u.id && c.courseId === courseId && c.status === "valid" && c.source === "course"))
        throw new BackendError("You already have the official certificate for this course.");
      const price = prices(s).find((p) => p.kind === "course" && p.currency === currency.toUpperCase() && p.active);
      if (!price) throw new BackendError("That currency isn't available.");
      const pending = s.orders.find((o) => o.userId === u.id && o.courseId === courseId && o.status === "pending" && o.currency === price.currency);
      if (pending) return pending;
      const order: CertificateOrder = {
        id: uid(),
        userId: u.id,
        courseId,
        trackId: null,
        credentialId: cred.credentialId,
        currency: price.currency,
        amount: price.amount,
        status: "pending",
        provider: null,
        providerRef: null,
        note: null,
        createdAt: now(),
        paidAt: null,
      };
      s.orders.push(order);
      save(s);
      return order;
    },
    async listMyOrders() {
      const u = current();
      return u ? load().orders.filter((o) => o.userId === u.id) : [];
    },
    async startCourseOrder(courseId) {
      const u = requireUser();
      const s = load();
      const course = courses(s).find((c) => c.id === courseId && c.published);
      if (!course) throw new BackendError("Course not found.");
      if (!isPaid(course)) throw new BackendError("This course is free: you can start it without paying.");
      const state = enrolmentOf(course);
      if (state !== "open") throw new BackendError(state === "paused" ? "Payments for this course are paused. Please try again soon." : "Enrolment for this course is not open right now.");
      if ((s.enrollments[u.id] ?? []).some((e) => e.courseId === courseId)) throw new BackendError("You are already enrolled in this course.");
      const price = course.price ?? 0;
      const charge = coursePrice(course)?.amount ?? price;
      let order = s.courseOrders.find((o) => o.userId === u.id && o.courseId === courseId && o.status === "pending");
      if (order) Object.assign(order, { currency: course.currency ?? "NGN", listAmount: price, amount: charge });
      else {
        order = { id: uid(), userId: u.id, courseId, trackId: null, currency: course.currency ?? "NGN", listAmount: price, amount: charge, status: "pending", provider: null, providerRef: null, note: null, createdAt: now(), paidAt: null };
        s.courseOrders.push(order);
      }
      save(s);
      const { userId: _u, provider: _p, providerRef: _r, note: _n, ...pub } = order;
      void [_u, _p, _r, _n];
      return pub;
    },
    async listMyCourseOrders() {
      const u = current();
      return u ? load().courseOrders.filter((o) => o.userId === u.id).map(({ userId: _u, provider: _p, providerRef: _r, note: _n, ...pub }) => (void [_u, _p, _r, _n], pub)) : [];
    },
    async simulateCoursePayment(orderId) {
      const u = requireUser();
      const s = load();
      const order = s.courseOrders.find((o) => o.id === orderId && o.userId === u.id);
      if (!order) throw new BackendError("Order not found.");
      Object.assign(order, { status: "paid", provider: "demo", providerRef: `demo-${order.id.slice(0, 8)}`, paidAt: now() });
      if (order.trackId) openProgramme(s, u.id, order.trackId, "purchase");
      else {
        const list = (s.enrollments[u.id] ??= []);
        const have = list.find((e) => e.courseId === order.courseId);
        if (have) have.source = have.source === "free" ? "purchase" : have.source;
        else list.push({ courseId: order.courseId!, enrolledAt: now(), completedAt: null, lastLessonId: null, lastActiveAt: now(), source: "purchase" });
      }
      save(s);
    },
    async listProgrammeSales() {
      const s = load();
      return Object.fromEntries(TRACKS.map((t) => [t.id, salesOf(programmeOf(s, t.id)!)]));
    },
    async listMyProgrammes() {
      const u = current();
      return u ? load().programmes.filter((p) => p.userId === u.id).map(({ trackId, enrolledAt, source, batchId }) => ({ trackId, enrolledAt, source, batchId: batchId ?? null })) : [];
    },
    async getTrackingSettings() {
      return load().tracking ?? { ga4Id: null, googleAdsId: null, metaPixelId: null };
    },
    async getPaymentSettings() {
      return settingsOf(load());
    },
    async listPaymentAccounts() {
      return accountsOf(load()).filter((a) => a.active);
    },
    async startManualOrder(kind, id, plan) {
      const u = requireUser();
      const s = load();
      let sales: CourseSalesFields;
      let price: number;
      if (kind === "programme") {
        const track = programmeOf(s, id);
        if (!track) throw new BackendError("Programme not found.");
        if (!isPaid(track)) throw new BackendError("This programme is free.");
        const state = enrolmentOf({ enrollmentStatus: track.enrollmentStatus, enrollmentStart: track.enrollmentStart, enrollmentEnd: track.enrollmentEnd, paymentStatus: track.paymentStatus });
        if (!track.price || state !== "open") throw new BackendError(state === "paused" ? "Payments for this programme are paused. Please try again soon." : "Enrolment for this programme is not open right now.");
        if (s.programmes.some((p) => p.userId === u.id && p.trackId === id)) throw new BackendError("You are already enrolled in this programme.");
        if (plan === "two_part" && !track.allowInstalments) throw new BackendError("This programme is paid in one payment.");
        sales = track;
        price = track.price;
      } else {
        const course = courses(s).find((c) => c.id === id && c.published);
        if (!course) throw new BackendError("Course not found.");
        if (!isPaid(course)) throw new BackendError("This course is free: you can start it without paying.");
        const state = enrolmentOf(course);
        if (!course.price || state !== "open") throw new BackendError("Enrolment for this course is not open right now.");
        if ((s.enrollments[u.id] ?? []).some((e) => e.courseId === id)) throw new BackendError("You are already enrolled in this course.");
        if (plan === "two_part") throw new BackendError("Courses are paid in one payment.");
        sales = course;
        price = course.price;
      }
      const charge = coursePrice(sales)?.amount ?? price;
      const cur = sales.currency ?? "NGN";
      let order = s.courseOrders.find((o) => o.userId === u.id && (o.status === "pending" || o.status === "partial") && (kind === "programme" ? o.trackId === id : o.courseId === id));
      if (order) {
        const has = s.orderPayments.some((p) => p.orderId === order!.id && (p.status === "submitted" || p.status === "confirmed"));
        if (order.status === "partial" || has) return { order: publicOrder(order), payments: s.orderPayments.filter((p) => p.orderId === order!.id).map(stripPayment) };
        s.orderPayments = s.orderPayments.filter((p) => p.orderId !== order!.id);
        Object.assign(order, { currency: cur, listAmount: price, amount: charge });
      } else {
        order = { id: uid(), userId: u.id, courseId: kind === "course" ? id : null, trackId: kind === "programme" ? id : null, currency: cur, listAmount: price, amount: charge, status: "pending", provider: "manual", providerRef: null, note: null, createdAt: now(), paidAt: null };
        s.courseOrders.push(order);
      }
      const part = (n: 1 | 2, amount: number): Store["orderPayments"][number] => ({
        id: uid(), orderId: order!.id, userId: u.id, part: n, amount, currency: cur, dueAt: null, status: "pending", accountLabel: null, reference: reference(s), payerName: null, paidOn: null,
        proofPath: null, note: null, rejectedReason: null, source: "student", confirmedAt: null, createdAt: now(),
      });
      if (plan === "full") s.orderPayments.push(part(1, charge));
      else {
        const first = Math.round(((charge * (sales.firstPercent ?? 50)) / 100) * 100) / 100;
        s.orderPayments.push(part(1, first), part(2, Math.round((charge - first) * 100) / 100));
      }
      save(s);
      return { order: publicOrder(order), payments: s.orderPayments.filter((p) => p.orderId === order!.id).map(stripPayment) };
    },
    async listMyManualOrders() {
      const u = current();
      if (!u) return [];
      const s = load();
      return s.courseOrders
        .filter((o) => o.userId === u.id && s.orderPayments.some((p) => p.orderId === o.id))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map((o) => ({ order: publicOrder(o), payments: s.orderPayments.filter((p) => p.orderId === o.id).map(stripPayment) }));
    },
    async submitPayment({ paymentId, accountId, payerName, paidOn, note, proof }) {
      const u = requireUser();
      const s = load();
      const p = s.orderPayments.find((x) => x.id === paymentId && x.userId === u.id);
      if (!p) throw new BackendError("Payment not found.");
      if (p.status !== "pending" && p.status !== "rejected") throw new BackendError("This payment has already been sent for confirmation.");
      if (p.part === 2 && !s.orderPayments.some((x) => x.orderId === p.orderId && x.part === 1 && x.status === "confirmed")) throw new BackendError("The first payment must be confirmed before the second.");
      const account = accountsOf(s).find((a) => a.id === accountId && a.active);
      if (!account) throw new BackendError("Choose a payment method.");
      if (settingsOf(s).proofRequired && !proof) throw new BackendError("Upload your receipt or a screenshot of the payment.");
      if (payerName.trim().length < 2) throw new BackendError("Enter the name on the account you paid from.");
      Object.assign(p, { status: "submitted", accountLabel: account.label, payerName: payerName.trim(), paidOn: paidOn || now().slice(0, 10), note: note.trim() || null, rejectedReason: null, proofPath: proof ? `demo:${proof.name}` : null });
      save(s);
    },
    async startProgrammePurchase(trackId) {
      const u = requireUser();
      const s = load();
      const track = programmeOf(s, trackId);
      if (!track) throw new BackendError("Programme not found.");
      if (!isPaid(track)) throw new BackendError("This programme is free.");
      const state = enrolmentOf({ enrollmentStatus: track.enrollmentStatus, enrollmentStart: track.enrollmentStart, enrollmentEnd: track.enrollmentEnd, paymentStatus: track.paymentStatus });
      if (!track.price || state !== "open") throw new BackendError(state === "paused" ? "Payments for this programme are paused. Please try again soon." : "Enrolment for this programme is not open right now.");
      if (s.programmes.some((p) => p.userId === u.id && p.trackId === trackId)) throw new BackendError("You are already enrolled in this programme.");
      const price = track.price;
      const charge = coursePrice(track)?.amount ?? price;
      let order = s.courseOrders.find((o) => o.userId === u.id && o.trackId === trackId && o.status === "pending");
      if (order) Object.assign(order, { currency: track.currency ?? "NGN", listAmount: price, amount: charge });
      else {
        order = { id: uid(), userId: u.id, courseId: null, trackId, currency: track.currency ?? "NGN", listAmount: price, amount: charge, status: "pending", provider: null, providerRef: null, note: null, createdAt: now(), paidAt: null };
        s.courseOrders.push(order);
      }
      save(s);
      const { userId: _u, provider: _p, providerRef: _r, note: _n, ...pub } = order;
      void [_u, _p, _r, _n];
      return pub;
    },
    async claimProgrammeCertificate(trackId) {
      const u = requireUser();
      const s = load();
      const track = TRACKS.find((t) => t.id === trackId);
      if (!track || !programmeCertificateAvailable(track)) throw new BackendError("The certificate for this programme isn't available yet.");
      if (!s.programmes.some((p) => p.userId === u.id && p.trackId === trackId)) throw new BackendError("The certificate is included for learners enrolled in this programme.");
      const cred = s.credentials.find((c) => c.userId === u.id && c.trackId === trackId && c.kind === "track_completion" && c.status === "valid");
      if (!cred) throw new BackendError("Complete every required course and the capstone first, then claim your programme badge.");
      checkAttendance(s, u.id, trackId);
      const order: CertificateOrder = {
        id: uid(), userId: u.id, courseId: null, trackId, credentialId: cred.credentialId, currency: "NGN", amount: 0, status: "granted",
        provider: null, providerRef: null, note: "Included with programme enrolment", createdAt: now(), paidAt: now(),
      };
      s.orders.push(order);
      const cert = issueCertificate(s, order);
      save(s);
      return cert;
    },
    async simulatePayment(orderId) {
      const u = requireUser();
      const s = load();
      const order = s.orders.find((o) => o.id === orderId && o.userId === u.id);
      if (!order) throw new BackendError("Order not found.");
      Object.assign(order, { status: "paid", provider: "demo", providerRef: `demo-${order.id.slice(0, 8)}`, paidAt: now() });
      const cert = issueCertificate(s, order);
      save(s);
      return cert;
    },
    async listMyCertificates() {
      const u = current();
      return u ? load().certificates.filter((c) => c.userId === u.id).map(normalise) : [];
    },
    async getMyCertificate(certificateId) {
      const u = current();
      const c = u ? load().certificates.find((x) => x.userId === u.id && x.certificateId === certificateId) : undefined;
      return c ? normalise(c) : null;
    },
    async verifyCertificate(certificateId) {
      const s = load();
      const c = s.certificates.find((x) => x.certificateId === certificateId.trim().toUpperCase());
      return c ? publicCertificate(s, c) : null;
    },
    async recordCertificateDownload(certificateId) {
      const u = requireUser();
      const s = load();
      const c = s.certificates.find((x) => x.certificateId === certificateId && (u.role === "admin" || x.userId === u.id));
      if (!c) throw new BackendError("Certificate not found.");
      logEvent(s, c.certificateId, "downloaded", u, { by: u.role === "admin" ? "admin" : "recipient" });
      save(s);
    },

    /* ---------- community and events ---------- */
    async getCommunity() {
      const c = load().community;
      return c.isActive && c.whatsappUrl ? { name: c.name, description: c.description, whatsappUrl: c.whatsappUrl, welcomeMessage: c.welcomeMessage, buttonText: c.buttonText } : null;
    },
    async trackCommunityClick(source) {
      const s = load();
      if (!s.community.isActive) return;
      const known = ["homepage", "welcome", "dashboard", "community_page", "navbar", "events", "event_page", "sign_up"];
      s.communityClicks.push({ source: known.includes(source) ? source : "other", userId: current()?.id ?? null, at: now() });
      save(s);
    },
    async listEvents() {
      const s = load();
      return s.events
        .filter((e) => e.status !== "draft")
        .map((e) => ({ ...withCount(s, e), meetingUrl: e.registrationRequired ? null : e.meetingUrl }))
        .sort((a, b) => a.startDatetime.localeCompare(b.startDatetime));
    },
    async getEvent(slug) {
      return (await backend.listEvents()).find((e) => e.slug === slug) ?? null;
    },
    async registerForEvent(eventId, input) {
      const u = current();
      const s = load();
      const event = s.events.find((e) => e.id === eventId && e.status !== "draft");
      if (!event) throw new BackendError("Event not found.");
      const name = input.fullName.trim();
      const email = input.email.trim().toLowerCase();
      const phone = input.phone.trim() || null;
      if (name.length < 2) throw new BackendError("Enter your full name.");
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new BackendError("Enter a valid email address.");
      if (phone && !/^[0-9+()\-\s]{7,20}$/.test(phone)) throw new BackendError("Enter a valid phone number.");
      if (!event.registrationRequired) throw new BackendError("This event doesn't need registration.");
      if (event.status === "cancelled") throw new BackendError("This event was cancelled.");
      if (event.status === "completed" || eventEndMs(event) < Date.now()) throw new BackendError("This event has ended.");
      if (event.status === "registration_closed") throw new BackendError("Registration for this event has closed.");
      const existing = s.registrations.find((r) => r.eventId === eventId && r.email.toLowerCase() === email);
      if (existing && existing.registrationStatus === "registered") return existing;
      const taken = s.registrations.filter((r) => r.eventId === eventId && r.registrationStatus === "registered").length;
      if (event.maxParticipants !== null && taken >= event.maxParticipants) throw new BackendError("This event is full.");
      if (existing) {
        Object.assign(existing, { registrationStatus: "registered", attendanceStatus: "registered", fullName: name, phone, userId: u?.id ?? existing.userId, registeredAt: now(), attendedAt: null });
        save(s);
        return existing;
      }
      const reg: EventRegistration = { id: uid(), eventId, userId: u?.id ?? null, fullName: name, email, phone, registrationStatus: "registered", attendanceStatus: "registered", registeredAt: now(), attendedAt: null };
      s.registrations.push(reg);
      save(s);
      return reg;
    },
    async revealEventLink(eventId, email) {
      const u = current();
      const s = load();
      const e = s.events.find((x) => x.id === eventId && x.status !== "draft" && x.status !== "cancelled");
      if (!e) return null;
      if (!e.registrationRequired) return e.meetingUrl;
      const mine = s.registrations.some((r) => r.eventId === eventId && r.registrationStatus === "registered" && ((u && r.userId === u.id) || (email && r.email.toLowerCase() === email.trim().toLowerCase())));
      return mine ? e.meetingUrl : null;
    },
    async listMyRegistrations() {
      const u = current();
      return u ? load().registrations.filter((r) => r.userId === u.id && r.registrationStatus === "registered") : [];
    },
    async listProgrammeBatches(trackId) {
      const s = load();
      const today = now().slice(0, 10);
      return s.batches
        .filter((b) => b.trackId === trackId && b.status === "open" && (!b.applyBy || b.applyBy >= today))
        .sort((a, b) => (a.startsOn ?? "9999").localeCompare(b.startsOn ?? "9999"))
        .map((b) => ({ ...b, seatsTaken: seatsTaken(s, b.id) }));
    },
    async getReferralSettings() {
      return { ...DEFAULT_REFERRAL_SETTINGS, ...load().referralSettings };
    },
    async getMyReferrals() {
      const u = requireUser();
      const s = load();
      const account = s.referrers?.[u.id] ?? null;
      const code = account?.status === "approved" ? referralCode(s, u) : null;
      save(s);
      const people = (s.referrals ?? [])
        .filter((r) => r.referrerId === u.id)
        .map((r) => {
          const earned = referralEarnings(s, r).earned;
          const paidOut = r.paidOut ?? 0;
          return { firstName: r.fullName?.split(" ")[0] || "A friend", status: referralStatus(s, r), earned, paidOut, rewardPaid: paidOut > 0 && paidOut >= earned, joinedAt: r.createdAt };
        });
      const mine = account
        ? { status: account.status, bankName: account.bankName, accountName: account.accountName, accountNumber: account.accountNumber, phone: account.phone, adminNote: account.adminNote, appliedAt: account.appliedAt }
        : null;
      return { code, account: mine, people, earned: people.reduce((n, p) => n + p.earned, 0), paidOut: people.reduce((n, p) => n + p.paidOut, 0) };
    },
    async applyAsReferrer(i) {
      const u = requireUser();
      const number = i.accountNumber.replace(/[^0-9]/g, "");
      if (i.bankName.trim().length < 2) throw new BackendError("Enter your bank's name.");
      if (i.accountName.trim().length < 3) throw new BackendError("Enter the name on the account.");
      if (!/^[0-9]{10}$/.test(number)) throw new BackendError("Enter your 10-digit account number.");
      if (i.phone.replace(/[^0-9]/g, "").length < 7) throw new BackendError("Enter a phone number we can reach you on.");
      const s = load();
      s.referrers ??= {};
      const was = s.referrers[u.id];
      const details = { bankName: i.bankName.trim(), accountName: i.accountName.trim().replace(/\s+/g, " "), accountNumber: number, phone: i.phone.trim() };
      s.referrers[u.id] = was
        ? { ...was, ...details, detailsUpdatedAt: now(), ...(was.status === "rejected" ? { status: "pending" as const, appliedAt: now(), adminNote: null } : {}) }
        : { status: "pending", ...details, adminNote: null, appliedAt: now(), detailsUpdatedAt: null, reviewedAt: null };
      save(s);
      return s.referrers[u.id].status;
    },
    async checkReferralCode(code) {
      const s = load();
      const id = approvedReferrer(s, code);
      return id ? (s.users.find((x) => x.id === id)?.fullName.split(" ")[0] ?? "a CloudTech learner") : null;
    },
    async claimReferral(code) {
      const u = current();
      if (!u) return;
      const s = load();
      const referrer = approvedReferrer(s, code);
      const stored = s.users.find((x) => x.id === u.id);
      if (!referrer || referrer === u.id || !stored || Date.now() - new Date(stored.joinedAt).getTime() > 3 * 86_400_000) return;
      if ((s.referrals ?? []).some((r) => r.email === u.email.toLowerCase())) return;
      s.referrals = [...(s.referrals ?? []), { id: uid(), referrerId: referrer, userId: u.id, email: u.email.toLowerCase(), fullName: u.fullName, source: "signup", rewardPaid: false, rewardNote: null, createdAt: now() }];
      save(s);
    },
    async attachApplicationReferral(reference, email, code) {
      const s = load();
      const app = s.applications.find((a) => a.reference === reference && a.email === email.trim().toLowerCase());
      const referrer = approvedReferrer(s, code);
      if (!app || !referrer || s.users.find((x) => x.id === referrer)?.email.toLowerCase() === app.email) return;
      if ((s.referrals ?? []).some((r) => r.email === app.email)) return;
      s.referrals = [...(s.referrals ?? []), { id: uid(), referrerId: referrer, userId: app.userId, email: app.email, fullName: app.fullName, source: "application", rewardPaid: false, rewardNote: null, createdAt: now() }];
      save(s);
    },
    async attachCampaignReferral(reference, email, code) {
      const s = load();
      const reg = (s.campaignRegs ?? []).find((c) => c.reference === reference.trim().toUpperCase() && c.email.toLowerCase() === email.trim().toLowerCase());
      const referrer = approvedReferrer(s, code);
      if (!reg || !referrer || s.users.find((x) => x.id === referrer)?.email.toLowerCase() === reg.email.toLowerCase()) return;
      if ((s.referrals ?? []).some((r) => r.email === reg.email.toLowerCase())) return;
      s.referrals = [...(s.referrals ?? []), { id: uid(), referrerId: referrer, userId: reg.userId, email: reg.email.toLowerCase(), fullName: reg.fullName, source: "challenge", rewardPaid: false, rewardNote: null, createdAt: now() }];
      save(s);
    },
    async submitProgrammeApplication(input) {
      const s = load();
      const track = programmeOf(s, input.trackId);
      if (!track || !isPaid(track)) throw new BackendError("Programme not found.");
      const price = coursePrice(track);
      if (!price || enrolmentOf(track) !== "open") throw new BackendError("Applications for this programme are not open right now.");
      const name = input.fullName.trim().replace(/\s+/g, " ");
      const email = input.email.trim().toLowerCase();
      const phone = input.whatsapp.replace(/[^0-9+]/g, "");
      if (name.length < 3) throw new BackendError("Enter your full name.");
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new BackendError("Enter a valid email address.");
      const digits = phone.replace(/[^0-9]/g, "").length;
      if (digits < 7 || digits > 15) throw new BackendError("Enter your WhatsApp number, with the country code if you are outside Nigeria.");
      if (input.plan === "two_part" && !track.allowInstalments) throw new BackendError("This programme is paid in one payment.");
      const today = now().slice(0, 10);
      const open = s.batches.filter((b) => b.trackId === input.trackId && b.status === "open" && (!b.applyBy || b.applyBy >= today));
      const batch = input.batchId ? open.find((b) => b.id === input.batchId) : undefined;
      if (input.batchId && !batch) throw new BackendError("That batch is no longer taking applications. Choose another.");
      if (batch && batch.seats !== null && seatsTaken(s, batch.id) >= batch.seats) throw new BackendError("That batch is full. Choose another.");
      if (!input.batchId && open.length) throw new BackendError("Choose the batch you want to join.");
      const label = batch ? batchLabel(batch) : null;
      const fields = {
        batchId: batch?.id ?? null,
        batchLabel: label,
        fullName: name,
        email,
        whatsapp: phone,
        occupation: input.occupation,
        experience: input.experience,
        plan: input.plan,
        heardFrom: input.heardFrom.trim() || null,
        message: input.message.trim() || null,
        updatedAt: now(),
      };
      let app = s.applications.find((a) => a.email === email && a.trackId === input.trackId && (a.status === "new" || a.status === "contacted"));
      if (app) Object.assign(app, fields);
      else {
        let ref: string;
        do ref = `APP-${now().slice(2, 4)}${now().slice(5, 7)}-${uid().replace(/-/g, "").slice(0, 5).toUpperCase()}`;
        while (s.applications.some((a) => a.reference === ref));
        app = { id: uid(), reference: ref, trackId: input.trackId, status: "new", adminNote: null, agreedAmount: null, userId: s.users.find((u) => u.email.toLowerCase() === email)?.id ?? null, createdAt: now(), payments: [], ...fields };
        s.applications.push(app);
      }
      save(s);
      const first = input.plan === "two_part" ? Math.round(price.amount * (track.firstPercent ?? 50)) / 100 : null;
      const receipt: ApplicationReceipt = {
        reference: app.reference,
        trackId: track.id,
        programme: track.programmeName ?? track.title,
        batch: label,
        fullName: name,
        email,
        plan: input.plan,
        currency: price.currency,
        amount: price.amount,
        listAmount: price.listAmount,
        firstAmount: first,
        secondAmount: first === null ? null : price.amount - first,
        secondDueDays: track.secondDueDays ?? 30,
        accounts: accountsOf(s)
          .filter((a) => a.active)
          .map(({ label: l, bankName, accountName, accountNumber, instructions, currency }) => ({ label: l, bankName, accountName, accountNumber, instructions, currency })),
        instructions: settingsOf(s).instructions,
      };
      return receipt;
    },
    async getClassroom(trackId) {
      const u = requireUser();
      const s = load();
      const h = s.programmes.find((p) => p.userId === u.id && p.trackId === trackId);
      if (!h && u.role !== "admin") throw new BackendError("This classroom is for students in the programme.");
      const see = (x: { trackId: string; batchId: string | null }) => x.trackId === trackId && inClassroom(s, u.id, trackId, x.batchId);
      const batch = h?.batchId ? s.batches.find((b) => b.id === h.batchId) : undefined;
      return {
        batch: batch ? { ...batch, seatsTaken: seatsTaken(s, batch.id) } : null,
        sessions: s.sessions.filter(see).sort((a, b) => a.startsAt.localeCompare(b.startsAt)),
        announcements: s.announcements.filter(see).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
        assignments: s.assignments
          .filter((a) => a.published && see(a))
          .map((a) => ({ ...a, submission: s.assignmentSubmissions.find((x) => x.assignmentId === a.id && x.userId === u.id) ?? null })),
        attendance: s.attendance.filter((a) => a.userId === u.id).map(({ sessionId, status }) => ({ sessionId, status })),
      };
    },
    async submitAssignment(assignmentId, input) {
      const u = requireUser();
      const s = load();
      const a = s.assignments.find((x) => x.id === assignmentId && x.published);
      if (!a) throw new BackendError("Assignment not found.");
      if (!s.programmes.some((p) => p.userId === u.id && p.trackId === a.trackId) || !inClassroom(s, u.id, a.trackId, a.batchId)) throw new BackendError("This assignment is for students in the programme.");
      const url = input.url.trim();
      if (input.content.trim().length < 2 && !url) throw new BackendError("Write your answer or add a link to your work.");
      if (url && !/^https?:\/\//i.test(url)) throw new BackendError("The link must start with http:// or https://.");
      let sub = s.assignmentSubmissions.find((x) => x.assignmentId === assignmentId && x.userId === u.id);
      if (sub?.status === "graded") throw new BackendError("This assignment has been graded. Ask your instructor if you need to resubmit.");
      if (sub) Object.assign(sub, { content: input.content.trim(), url: url || null, status: "submitted", submittedAt: now() });
      else {
        sub = { id: uid(), assignmentId, userId: u.id, content: input.content.trim(), url: url || null, status: "submitted", score: null, feedback: null, submittedAt: now(), gradedAt: null };
        s.assignmentSubmissions.push(sub);
      }
      save(s);
      return sub;
    },
    async checkInSession(sessionId) {
      const u = current();
      if (!u) return null;
      const s = load();
      const x = s.sessions.find((y) => y.id === sessionId);
      if (!x || !s.programmes.some((p) => p.userId === u.id && p.trackId === x.trackId) || !inClassroom(s, u.id, x.trackId, x.batchId)) return null;
      const t = Date.now();
      if (t < Date.parse(x.startsAt) - 15 * 60_000 || t > sessionEnd(x)) return null;
      let mark = s.attendance.find((a) => a.sessionId === sessionId && a.userId === u.id);
      if (!mark) {
        mark = { sessionId, userId: u.id, status: t <= Date.parse(x.startsAt) + 10 * 60_000 ? "present" : "late" };
        s.attendance.push(mark);
        save(s);
      }
      return mark.status;
    },
    async eventCheckIn(eventId, email) {
      const u = current();
      const s = load();
      const e = s.events.find((x) => x.id === eventId && x.status !== "draft" && x.status !== "cancelled");
      if (!e) return;
      const t = Date.now();
      const end = e.endDatetime ? Date.parse(e.endDatetime) : Date.parse(e.startDatetime) + 3 * 3600e3;
      if (t < Date.parse(e.startDatetime) - 30 * 60_000 || t > end) return;
      for (const r of s.registrations)
        if (r.eventId === eventId && r.registrationStatus === "registered" && r.attendanceStatus !== "attended" && ((u && r.userId === u.id) || (email && r.email.toLowerCase() === email.trim().toLowerCase())))
          Object.assign(r, { attendanceStatus: "attended", attendedAt: r.attendedAt ?? now() });
      save(s);
    },

    /* ---------- the community forum ---------- */
    async getForum() {
      const u = current();
      const s = load();
      const f = forumOf(s);
      const isAdmin = u?.role === "admin";
      if (u && (f.enabled || isAdmin)) {
        const m = (f.members[u.id] ??= { accepted: null, muted: false, visits: [] });
        const today = now().slice(0, 10);
        if (!m.visits.includes(today)) m.visits.push(today);
      }
      save(s);
      const m = u ? f.members[u.id] : undefined;
      return {
        enabled: f.enabled,
        guidelines: f.guidelines,
        acceptedGuidelines: !!m?.accepted,
        muted: !!m?.muted,
        emailReplies: m?.emailReplies ?? true,
        isAdmin,
        categories:
          f.enabled || isAdmin
            ? f.categories
                .filter((c) => c.active)
                .sort((a, b) => a.position - b.position)
                .map((c) => {
                  const posts = f.posts.filter((p) => p.categoryId === c.id && !p.deletedAt);
                  return { id: c.id, name: c.name, description: c.description, icon: c.icon, adminOnly: c.adminOnly, posts: posts.length, lastActivityAt: posts.map((p) => p.lastActivityAt).sort().pop() ?? null };
                })
            : [],
      };
    },
    async listForumPosts(q) {
      const u = requireUser();
      const s = load();
      const f = forumOf(s);
      const term = q.search?.trim().toLowerCase();
      return f.posts
        .filter((p) => (q.courseId ? p.courseId === q.courseId : q.trackId ? p.trackId === q.trackId : !!p.categoryId && (!q.categoryId || p.categoryId === q.categoryId)))
        .filter((p) => forumCanSee(s, u.id, p))
        .filter((p) => !p.deletedAt || liveComments(f, p.id).length > 0)
        .filter((p) => !q.before || p.lastActivityAt < q.before)
        .filter((p) => !term || p.title.toLowerCase().includes(term) || p.body.toLowerCase().includes(term))
        .sort((a, b) => (!q.before ? Number(b.isPinned) - Number(a.isPinned) : 0) || b.lastActivityAt.localeCompare(a.lastActivityAt))
        .slice(0, 20)
        .map((p) => postJson(s, p, u.id, false));
    },
    async getForumPost(id) {
      const u = requireUser();
      const s = load();
      const f = forumOf(s);
      const p = f.posts.find((x) => x.id === id);
      if (!p || !forumCanSee(s, u.id, p)) throw new BackendError("This post isn't available.");
      return {
        ...postJson(s, p, u.id, true),
        thread: f.comments
          .filter((c) => c.postId === id)
          .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
          .map(
            (c): ForumComment => ({
              id: c.id,
              parentId: c.parentId,
              author: forumAuthor(s, c.authorId, p.courseId),
              mine: !!c.authorId && c.authorId === u.id,
              body: c.deletedAt ? "" : c.body,
              deleted: !!c.deletedAt,
              createdAt: c.createdAt,
              likes: likesOf(f, "comment", c.id).length,
              likedByMe: f.likes.includes(`comment:${c.id}:${u.id}`),
            }),
          ),
      };
    },
    async courseStats(courseId) {
      const u = current();
      const s = load();
      if (!u || !forumCanSee(s, u.id, { categoryId: null, trackId: null, batchId: null, courseId })) return null;
      const since = Date.now() - 30 * 86_400_000;
      const all = Object.values(s.enrollments).flatMap((list) => list.filter((e) => e.courseId === courseId));
      return { learning: all.filter((e) => !e.completedAt && Date.parse(e.lastActiveAt) > since).length, completed: all.filter((e) => !!e.completedAt).length };
    },
    async submitFeedback(i) {
      const s = load();
      const u = current();
      if (!i.hoped.trim() && !i.blockers.length && !i.bringBack.length && !i.comment.trim()) throw new BackendError("Answer at least one question.");
      const email = i.email?.trim().toLowerCase() || null;
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new BackendError("Check your email address.");
      (s.feedback ??= []).push({
        id: uid(),
        userId: u?.id ?? null,
        name: u?.fullName || i.name?.trim() || null,
        email: u?.email ?? email,
        hoped: i.hoped.trim() || null,
        blockers: i.blockers,
        bringBack: i.bringBack,
        comment: i.comment.trim() || null,
        source: i.source ?? null,
        createdAt: now(),
      });
      save(s);
    },
    async rateCourse(courseId, moduleId, rating, comment) {
      const u = requireUser();
      const s = load();
      if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw new BackendError("Choose from 1 to 5 stars.");
      if (!(s.enrollments[u.id] ?? []).some((e) => e.courseId === courseId)) throw new BackendError("Enrol in the course to rate it.");
      const list = (s.ratings ??= []);
      const found = list.find((r) => r.userId === u.id && r.courseId === courseId && r.moduleId === moduleId);
      if (found) Object.assign(found, { rating, comment: comment.trim() || null, createdAt: now() });
      else list.push({ id: uid(), userId: u.id, courseId, moduleId, rating, comment: comment.trim() || null, createdAt: now() });
      save(s);
    },
    async myCourseRating(courseId, moduleId) {
      const u = current();
      if (!u) return null;
      const r = (load().ratings ?? []).find((x) => x.userId === u.id && x.courseId === courseId && x.moduleId === moduleId);
      return r ? { rating: r.rating, comment: r.comment ?? "" } : null;
    },
    async setForumEmailReplies(on) {
      const u = requireUser();
      const s = load();
      const m = (forumOf(s).members[u.id] ??= { accepted: null, muted: false, visits: [] });
      m.emailReplies = on;
      save(s);
    },
    async acceptForumGuidelines() {
      const u = requireUser();
      const s = load();
      const m = (forumOf(s).members[u.id] ??= { accepted: null, muted: false, visits: [] });
      m.accepted ??= now();
      save(s);
    },
    async createForumPost(i) {
      const u = requireUser();
      const s = load();
      const f = forumOf(s);
      const place = { categoryId: i.categoryId ?? null, trackId: i.trackId ?? null, batchId: i.batchId ?? null, courseId: i.courseId ?? null };
      if ([place.categoryId, place.trackId, place.courseId].filter(Boolean).length !== 1) throw new BackendError("Choose where to post.");
      if (place.categoryId) {
        const c = f.categories.find((x) => x.id === place.categoryId && x.active);
        if (!c) throw new BackendError("That category doesn't exist.");
        if (c.adminOnly && u.role !== "admin") throw new BackendError(`Only the Academy team posts in ${c.name}.`);
      }
      forumWriter(s, u, place);
      if (i.title.trim().length < 3) throw new BackendError("Give your post a title.");
      if (i.body.trim().length < 2) throw new BackendError("Write something in your post.");
      if (i.sessionId) {
        if (u.role !== "admin") throw new BackendError("Only the Academy team can link a discussion to a class.");
        if (s.sessions.find((x) => x.id === i.sessionId)?.trackId !== place.trackId) throw new BackendError("That class isn't in this programme.");
      }
      const at = now();
      const p: DemoPost = {
        id: uid(), ...place, authorId: u.id, title: i.title.trim(), body: i.body.trim(), isPinned: false, isLocked: false,
        sessionId: i.sessionId ?? null, minComments: i.sessionId ? Math.min(Math.max(i.minComments ?? 3, 1), 20) : null,
        deletedAt: null, createdAt: at, updatedAt: at, lastActivityAt: at,
      };
      f.posts.push(p);
      save(s);
      return p.id;
    },
    async editForumPost(id, title, body) {
      const u = requireUser();
      const s = load();
      const p = forumOf(s).posts.find((x) => x.id === id && !x.deletedAt);
      if (!p) throw new BackendError("Post not found.");
      if (u.role !== "admin" && p.authorId !== u.id) throw new BackendError("You can only edit your own posts.");
      forumWriter(s, u, p);
      if (title.trim().length < 3 || body.trim().length < 2) throw new BackendError("Give your post a title and some words.");
      Object.assign(p, { title: title.trim(), body: body.trim(), updatedAt: now() });
      save(s);
    },
    async deleteForumItem(type, id) {
      const u = requireUser();
      const s = load();
      const f = forumOf(s);
      const item = type === "post" ? f.posts.find((x) => x.id === id && !x.deletedAt) : f.comments.find((x) => x.id === id && !x.deletedAt);
      if (!item) throw new BackendError("It's already gone.");
      if (u.role !== "admin" && item.authorId !== u.id) throw new BackendError("You can only delete your own messages.");
      item.deletedAt = now();
      if ("isPinned" in item) item.isPinned = false;
      save(s);
    },
    async commentOnForumPost(postId, parentId, body) {
      const u = requireUser();
      const s = load();
      const f = forumOf(s);
      const p = f.posts.find((x) => x.id === postId);
      if (!p) throw new BackendError("Post not found.");
      forumWriter(s, u, p);
      if (p.deletedAt) throw new BackendError("This post was deleted.");
      if (p.isLocked && u.role !== "admin") throw new BackendError("This discussion is closed.");
      if (!body.trim()) throw new BackendError("Write a reply first.");
      let parent: string | null = null;
      if (parentId) {
        const c = f.comments.find((x) => x.id === parentId && x.postId === postId);
        if (!c) throw new BackendError("That comment isn't on this post.");
        parent = c.parentId ?? c.id;
      }
      const c = { id: uid(), postId, parentId: parent, authorId: u.id, body: body.trim(), deletedAt: null, createdAt: now() };
      f.comments.push(c);
      p.lastActivityAt = c.createdAt;
      // Reply emails: the post's author and the comment's author, at most once an hour per discussion, never yourself.
      if (!p.deletedAt) {
        const parentAuthor = parentId ? f.comments.find((x) => x.id === parentId && !x.deletedAt)?.authorId : null;
        const course = p.courseId ? courses(s).find((x) => x.id === p.courseId) : undefined;
        const track = p.trackId ? programmeOf(s, p.trackId) : undefined;
        const site = "https://academy.cloudtechanalytics.com";
        const link = course ? `${site}/classroom/discussions/${p.id}?course=${course.slug}` : track ? `${site}/classroom/${track.slug}/discussions/${p.id}` : `${site}/community/post/${p.id}`;
        const place = course ? course.title : track ? `your ${track.programmeName ?? track.title} class` : "the CloudTech community";
        const sent = (f.replyNotices ??= {});
        for (const [to, what] of [[p.authorId, "your post"], [parentAuthor, "your comment on"]] as const) {
          if (!to || to === u.id || f.members[to]?.emailReplies === false) continue;
          if (to === p.authorId && what !== "your post") continue;
          const key = `${to}:${p.id}`;
          if (sent[key] && Date.now() - Date.parse(sent[key]) < 3_600_000) continue;
          sent[key] = now();
          queueEmail(s, to, "forum_reply", { replier: u.fullName.trim() || "Someone", what, title: p.title, place, excerpt: c.body.length > 400 ? `${c.body.slice(0, 400)}...` : c.body, link });
        }
      }
      // A class discussion that counts as attendance: enough comments mark the student present, never over another mark.
      if (p.sessionId && s.programmes.some((h) => h.userId === u.id && h.trackId === p.trackId)) {
        const mine = liveComments(f, p.id).filter((x) => x.authorId === u.id).length;
        if (mine >= (p.minComments ?? 3) && !s.attendance.some((a) => a.sessionId === p.sessionId && a.userId === u.id)) s.attendance.push({ sessionId: p.sessionId, userId: u.id, status: "present" });
      }
      save(s);
      return c.id;
    },
    async toggleForumLike(type, id) {
      const u = requireUser();
      const s = load();
      const f = forumOf(s);
      const p = type === "post" ? f.posts.find((x) => x.id === id && !x.deletedAt) : f.posts.find((x) => f.comments.some((c) => c.id === id && !c.deletedAt && c.postId === x.id));
      if (!p || !forumCanSee(s, u.id, p)) throw new BackendError("It isn't available.");
      const key = `${type}:${id}:${u.id}`;
      const liked = !f.likes.includes(key);
      f.likes = liked ? [...f.likes, key] : f.likes.filter((k) => k !== key);
      save(s);
      return liked;
    },
    async reportForumItem(type, id, reason) {
      const u = requireUser();
      const s = load();
      const f = forumOf(s);
      if (reason.trim().length < 2) throw new BackendError("Say briefly what's wrong.");
      const existing = f.reports.find((r) => r.type === type && r.targetId === id && r.reporterId === u.id);
      if (existing) Object.assign(existing, { reason: reason.trim(), status: "open", createdAt: now() });
      else f.reports.push({ id: uid(), type, targetId: id, reporterId: u.id, reason: reason.trim().slice(0, 500), status: "open", createdAt: now() });
      save(s);
    },
    async cancelMyRegistration(eventId) {
      const u = requireUser();
      const s = load();
      const r = s.registrations.find((x) => x.eventId === eventId && x.userId === u.id && x.registrationStatus === "registered");
      if (r) r.registrationStatus = "cancelled";
      save(s);
    },

    admin: {
      ...campaigns.admin,
      async getCommunitySettings() {
        requireAdmin();
        return load().community;
      },
      async saveCommunitySettings(c) {
        requireAdmin();
        const url = c.whatsappUrl?.trim() || null;
        if (url && !WHATSAPP_RE.test(url)) throw new BackendError("Use a WhatsApp invite link, such as https://chat.whatsapp.com/…");
        if (c.isActive && !url) throw new BackendError("Add the WhatsApp invite link before switching the community on.");
        const s = load();
        s.community = { ...c, name: c.name.trim(), description: c.description.trim(), welcomeMessage: c.welcomeMessage.trim(), buttonText: c.buttonText.trim() || "Join Community", whatsappUrl: url };
        save(s);
      },
      async communityStats() {
        requireAdmin();
        const s = load();
        const cutoff = Date.now() - 30 * 86_400_000;
        const live = s.events.filter((e) => ["published", "registration_open", "registration_closed"].includes(e.status) && eventEndMs(e) >= Date.now());
        const regs = s.registrations.filter((r) => r.registrationStatus === "registered");
        const bySource = new Map<string, number>();
        for (const c of s.communityClicks) if (new Date(c.at).getTime() > cutoff) bySource.set(c.source, (bySource.get(c.source) ?? 0) + 1);
        return {
          clicksTotal: s.communityClicks.length,
          clicks30d: [...bySource.values()].reduce((a, b) => a + b, 0),
          upcomingEvents: live.length,
          registrationsTotal: regs.length,
          registrationsUpcoming: regs.filter((r) => live.some((e) => e.id === r.eventId)).length,
          clickSources: [...bySource].map(([source, clicks]) => ({ source, clicks })).sort((a, b) => b.clicks - a.clicks),
        };
      },
      async recentRegistrations(limit = 8) {
        requireAdmin();
        const s = load();
        return [...s.registrations]
          .sort((a, b) => b.registeredAt.localeCompare(a.registeredAt))
          .slice(0, limit)
          .map((r) => ({ ...r, eventTitle: s.events.find((e) => e.id === r.eventId)?.title ?? "Deleted event" }));
      },
      async listAllEvents() {
        requireAdmin();
        const s = load();
        return s.events.map((e) => withCount(s, e)).sort((a, b) => a.startDatetime.localeCompare(b.startDatetime));
      },
      async getEventById(id) {
        requireAdmin();
        const s = load();
        const e = s.events.find((x) => x.id === id);
        return e ? withCount(s, e) : null;
      },
      async saveEvent(input) {
        requireAdmin();
        const s = load();
        checkEvent(s, input);
        const { id: _id, ...fields } = input;
        void _id;
        const t = now();
        if (input.id) {
          const e = s.events.find((x) => x.id === input.id);
          if (!e) throw new BackendError("Event not found.");
          Object.assign(e, fields, { updatedAt: t });
          save(s);
          return withCount(s, e);
        }
        const e = { ...fields, id: uid(), createdAt: t, updatedAt: t };
        s.events.push(e);
        save(s);
        return withCount(s, e);
      },
      async setEventStatus(id, status: EventStatus) {
        requireAdmin();
        const s = load();
        const e = s.events.find((x) => x.id === id);
        if (!e) throw new BackendError("Event not found.");
        Object.assign(e, { status, updatedAt: now() });
        save(s);
      },
      async duplicateEvent(id) {
        requireAdmin();
        const s = load();
        const src = s.events.find((x) => x.id === id);
        if (!src) throw new BackendError("Event not found.");
        let slug = `${src.slug}-copy`.slice(0, 95);
        for (let n = 2; s.events.some((e) => e.slug === slug); n++) slug = `${src.slug}-copy-${n}`.slice(0, 95);
        const t = now();
        const copy = { ...src, id: uid(), title: `${src.title} (copy)`, slug, status: "draft" as const, isFeatured: false, createdAt: t, updatedAt: t };
        s.events.push(copy);
        save(s);
        return withCount(s, copy);
      },
      async deleteEvent(id) {
        requireAdmin();
        const s = load();
        s.events = s.events.filter((e) => e.id !== id);
        s.registrations = s.registrations.filter((r) => r.eventId !== id);
        save(s);
      },
      async listRegistrations(eventId) {
        requireAdmin();
        return load()
          .registrations.filter((r) => r.eventId === eventId)
          .sort((a, b) => b.registeredAt.localeCompare(a.registeredAt));
      },
      async setAttendance(registrationId, status: AttendanceStatus) {
        requireAdmin();
        const s = load();
        const r = s.registrations.find((x) => x.id === registrationId);
        if (!r) throw new BackendError("Registration not found.");
        Object.assign(r, { attendanceStatus: status, attendedAt: status === "attended" ? now() : null });
        save(s);
      },
      async listRoster(trackId) {
        requireAdmin();
        const s = load();
        return s.programmes
          .filter((p) => p.trackId === trackId)
          .map((p) => {
            const u = s.users.find((x) => x.id === p.userId);
            return { userId: p.userId, fullName: u?.fullName ?? "", email: u?.email ?? "", batchId: p.batchId ?? null, enrolledAt: p.enrolledAt, source: p.source };
          });
      },
      async setStudentBatch(trackId, userId, batchId) {
        requireAdmin();
        const s = load();
        const h = s.programmes.find((p) => p.userId === userId && p.trackId === trackId);
        if (!h) throw new BackendError("That student isn't in this programme.");
        h.batchId = batchId;
        save(s);
      },
      async listSessions(trackId) {
        requireAdmin();
        return load().sessions.filter((x) => x.trackId === trackId).sort((a, b) => b.startsAt.localeCompare(a.startsAt));
      },
      async saveSession(input) {
        requireAdmin();
        if (input.title.trim().length < 2) throw new BackendError("Give the class a title.");
        for (const link of [input.joinUrl, input.recordingUrl]) if (link && !/^https?:\/\//i.test(link.trim())) throw new BackendError("Links must start with http:// or https://.");
        const s = load();
        const { id, ...rest } = input;
        const row = { ...rest, title: rest.title.trim(), description: rest.description?.trim() || null, joinUrl: rest.joinUrl?.trim() || null, recordingUrl: rest.recordingUrl?.trim() || null, endsAt: rest.endsAt || null };
        const have = id ? s.sessions.find((x) => x.id === id) : undefined;
        if (have) Object.assign(have, row);
        else s.sessions.push({ id: uid(), ...row });
        save(s);
      },
      async deleteSession(id) {
        requireAdmin();
        const s = load();
        s.sessions = s.sessions.filter((x) => x.id !== id);
        s.attendance = s.attendance.filter((a) => a.sessionId !== id);
        save(s);
      },
      async listAttendance(sessionId) {
        requireAdmin();
        return load().attendance.filter((a) => a.sessionId === sessionId).map(({ userId, status }) => ({ userId, status }));
      },
      async setClassAttendance(sessionId, userId, status) {
        requireAdmin();
        const s = load();
        s.attendance = s.attendance.filter((a) => !(a.sessionId === sessionId && a.userId === userId));
        if (status) s.attendance.push({ sessionId, userId, status });
        save(s);
      },
      async listAnnouncements(trackId) {
        requireAdmin();
        return load().announcements.filter((x) => x.trackId === trackId).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      },
      async postAnnouncement(a) {
        requireAdmin();
        if (a.title.trim().length < 2 || a.body.trim().length < 2) throw new BackendError("Write a title and a message.");
        const s = load();
        s.announcements.push({ id: uid(), trackId: a.trackId, batchId: a.batchId, title: a.title.trim(), body: a.body.trim(), emailed: a.email, createdAt: now() });
        let n = 0;
        if (a.email) {
          const t = programmeOf(s, a.trackId);
          for (const h of s.programmes.filter((p) => p.trackId === a.trackId && (a.batchId === null || !p.batchId || p.batchId === a.batchId))) {
            const u = s.users.find((x) => x.id === h.userId);
            if (!u) continue;
            s.emails.push({ id: uid(), toEmail: u.email, toName: u.fullName, template: "message", subject: `${t?.programmeName ?? t?.title ?? ""}: ${a.title.trim()}`, body: a.body.trim(), status: "sent", error: null, createdAt: now(), sentAt: now() });
            n++;
          }
        }
        save(s);
        return n;
      },
      async deleteAnnouncement(id) {
        requireAdmin();
        const s = load();
        s.announcements = s.announcements.filter((x) => x.id !== id);
        save(s);
      },
      async listAssignments(trackId) {
        requireAdmin();
        return load().assignments.filter((x) => x.trackId === trackId);
      },
      async saveAssignment(input) {
        requireAdmin();
        if (input.title.trim().length < 2) throw new BackendError("Give the assignment a title.");
        const s = load();
        const { id, ...rest } = input;
        const row = { ...rest, title: rest.title.trim(), dueAt: rest.dueAt || null };
        const have = id ? s.assignments.find((x) => x.id === id) : undefined;
        if (have) Object.assign(have, row);
        else s.assignments.push({ id: uid(), ...row });
        save(s);
      },
      async deleteAssignment(id) {
        requireAdmin();
        const s = load();
        s.assignments = s.assignments.filter((x) => x.id !== id);
        s.assignmentSubmissions = s.assignmentSubmissions.filter((x) => x.assignmentId !== id);
        save(s);
      },
      async listAssignmentSubmissions(assignmentId) {
        requireAdmin();
        const s = load();
        return s.assignmentSubmissions
          .filter((x) => x.assignmentId === assignmentId)
          .map((x) => {
            const u = s.users.find((y) => y.id === x.userId);
            return { ...x, fullName: u?.fullName ?? "", email: u?.email ?? "" };
          });
      },
      async gradeSubmission(id, status, score, feedback) {
        requireAdmin();
        const s = load();
        const sub = s.assignmentSubmissions.find((x) => x.id === id);
        if (!sub) throw new BackendError("Submission not found.");
        const a = s.assignments.find((x) => x.id === sub.assignmentId)!;
        if (status === "graded" && (score === null || score < 0 || score > a.maxScore)) throw new BackendError(`Enter a score from 0 to ${a.maxScore}.`);
        Object.assign(sub, { status, score, feedback: feedback.trim() || null, gradedAt: now() });
        save(s);
      },
      async listAllBatches() {
        requireAdmin();
        const s = load();
        return s.batches.map((b) => ({ ...b, seatsTaken: seatsTaken(s, b.id) }));
      },
      async saveBatch(input) {
        requireAdmin();
        const s = load();
        if (input.name.trim().length < 2) throw new BackendError("Give the batch a name.");
        const { id, ...rest } = input;
        const row = { ...rest, name: rest.name.trim(), schedule: rest.schedule?.trim() || null, location: rest.location?.trim() || null, startsOn: rest.startsOn || null, applyBy: rest.applyBy || null };
        const existing = id ? s.batches.find((b) => b.id === id) : undefined;
        if (existing) Object.assign(existing, row);
        else s.batches.push({ id: uid(), ...row });
        save(s);
      },
      async deleteBatch(id) {
        requireAdmin();
        const s = load();
        s.batches = s.batches.filter((b) => b.id !== id);
        s.applications.forEach((a) => {
          if (a.batchId === id) a.batchId = null;
        });
        save(s);
      },
      async listApplications() {
        requireAdmin();
        return load()
          .applications.map(({ payments, ...a }) => ({ ...a, agreedAmount: a.agreedAmount ?? null, amountPaid: payments.reduce((n, p) => n + p.amount, 0) }))
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      },
      async updateApplication(id, status, note) {
        requireAdmin();
        const s = load();
        const a = s.applications.find((x) => x.id === id);
        if (!a) throw new BackendError("Application not found.");
        if (status !== a.status && !["new", "contacted", "declined"].includes(status)) throw new BackendError("Paid and Enrolled are set by recording a payment.");
        if (status !== a.status && (a.status === "paid" || a.status === "enrolled")) throw new BackendError("This applicant has paid. Remove the payment on the Payments page instead.");
        Object.assign(a, { status, adminNote: note.trim() || null, updatedAt: now() });
        save(s);
      },
      async recordApplicationPayment(id, p) {
        requireAdmin();
        if (!(p.amount > 0)) throw new BackendError("Enter the amount received.");
        const s = load();
        const a = s.applications.find((x) => x.id === id);
        if (!a) throw new BackendError("Application not found.");
        if (a.status === "declined") throw new BackendError("This application was declined. Set it back to New first.");
        a.payments.push({ ...p, applied: false });
        if (a.status !== "enrolled") a.status = "paid";
        a.updatedAt = now();
        a.userId = a.userId ?? s.users.find((u) => u.email.toLowerCase() === a.email)?.id ?? null;
        syncApplication(s, a.id);
        save(s);
        return a.status;
      },
      async listApplicationPayments() {
        requireAdmin();
        return load().applications.flatMap((a) =>
          a.payments.map((p, i) => ({
            id: `${a.id}-${i}`, applicationId: a.id, applicationReference: a.reference, fullName: a.fullName, email: a.email, trackId: a.trackId,
            amount: p.amount, method: p.method || null, reference: p.reference || null, paidOn: p.paidOn || null, note: p.note || null, linked: !!p.applied,
          })),
        );
      },
      async setApplicationFee(id, amount) {
        requireAdmin();
        if (amount !== null && !(amount > 0)) throw new BackendError("The agreed fee must be above zero.");
        const s = load();
        const a = s.applications.find((x) => x.id === id);
        if (!a) throw new BackendError("Application not found.");
        a.agreedAmount = amount;
        a.updatedAt = now();
        const o = a.userId ? s.courseOrders.find((x) => x.userId === a.userId && x.trackId === a.trackId && (x.status === "pending" || x.status === "partial")) : undefined;
        if (o) {
          const t = programmeOf(s, a.trackId);
          o.amount = amount ?? (t ? (coursePrice(t)?.amount ?? o.amount) : o.amount);
          recomputeOrder(s, o.id);
          if (a.status === "paid" && s.programmes.some((h) => h.userId === a.userId && h.trackId === a.trackId)) a.status = "enrolled";
        }
        save(s);
      },
      async deleteApplication(id) {
        requireAdmin();
        const s = load();
        s.applications = s.applications.filter((a) => a.id !== id);
        save(s);
      },
      async uploadEventImage(file) {
        if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) throw new BackendError("Use a PNG, JPEG or WebP image.");
        if (file.size > 600 * 1024) throw new BackendError("In demo mode images are stored in your browser, so keep them under 600 KB.");
        return await new Promise<string>((resolve, reject) => {
          const r = new FileReader();
          r.onload = () => resolve(String(r.result));
          r.onerror = () => reject(new BackendError("Couldn't read that image."));
          r.readAsDataURL(file);
        });
      },
      async getCourseVideo(courseId) {
        requireAdmin();
        const v = readVideos()[courseId];
        return v ? toDemoAdminVideo(v) : null;
      },
      async saveCourseVideo(input) {
        requireAdmin();
        const problem = demoVideoProblem(input);
        if (problem) throw new BackendError(problem);
        const all = readVideos();
        const old = all[input.courseId];
        const saved: DemoVideo = {
          ...input,
          title: input.title.trim(),
          description: input.description.trim(),
          videoUrl: input.source === "url" ? input.videoUrl?.trim() || null : null,
          storagePath: input.source === "upload" ? input.storagePath : null,
          mimeType: input.source === "upload" ? input.mimeType : null,
          sizeBytes: input.source === "upload" ? input.sizeBytes : null,
          updatedAt: now(),
          publishedAt: input.status === "published" ? (old?.status === "published" ? (old.publishedAt ?? now()) : now()) : (old?.publishedAt ?? null),
        };
        all[input.courseId] = saved;
        writeVideos(all);
        return toDemoAdminVideo(saved);
      },
      async uploadCourseVideoFile(courseId, file, onProgress) {
        requireAdmin();
        const mb = Number(localStorage.getItem(VIDEO_LIMIT_KEY)) || DEFAULT_VIDEO_MAX_MB;
        const problem = videoFileProblem(file, mb);
        if (problem) throw new BackendError(problem);
        const path = storageKey(courseId, "video", file.type, uid());
        for (const p of [25, 60, 100]) {
          onProgress(p);
          await new Promise((r) => setTimeout(r, 120));
        }
        demoFiles.set(path, URL.createObjectURL(file));
        return { path, mimeType: file.type, sizeBytes: file.size };
      },
      async uploadCourseVideoThumbnail(courseId, file) {
        requireAdmin();
        const problem = thumbnailProblem(file);
        if (problem) throw new BackendError(problem);
        const path = storageKey(courseId, "thumb", file.type, uid());
        demoFiles.set(path, URL.createObjectURL(file));
        return path;
      },
      async deleteCourseVideoFiles(paths) {
        requireAdmin();
        for (const p of paths) {
          const u = demoFiles.get(p);
          if (u) URL.revokeObjectURL(u);
          demoFiles.delete(p);
        }
      },
      async setCourseVideoStatus(courseId, status) {
        requireAdmin();
        const all = readVideos();
        const v = all[courseId];
        if (!v) throw new BackendError("This course has no video yet.");
        const problem = demoVideoProblem({ ...v, status });
        if (problem) throw new BackendError(problem);
        all[courseId] = { ...v, status, updatedAt: now(), publishedAt: status === "published" && v.status !== "published" ? now() : v.publishedAt };
        writeVideos(all);
        return toDemoAdminVideo(all[courseId]);
      },
      async removeCourseVideo(courseId) {
        requireAdmin();
        const all = readVideos();
        const v = all[courseId];
        delete all[courseId];
        writeVideos(all);
        for (const p of [v?.storagePath, v?.thumbnailPath]) if (p) demoFiles.delete(p);
      },
      async getCourseVideoMaxMb() {
        requireAdmin();
        return Number(localStorage.getItem(VIDEO_LIMIT_KEY)) || DEFAULT_VIDEO_MAX_MB;
      },
      async saveCourseVideoMaxMb(mb) {
        requireAdmin();
        if (!Number.isInteger(mb) || mb < 1 || mb > MAX_VIDEO_MB_CEILING) throw new BackendError(`Enter a whole number of megabytes from 1 to ${MAX_VIDEO_MB_CEILING}.`);
        localStorage.setItem(VIDEO_LIMIT_KEY, String(mb));
      },
      async getLessonVideo(lessonId) {
        requireAdmin();
        const v = readLessonVideos()[lessonId];
        return v ? toDemoLessonAdmin(v) : null;
      },
      async saveLessonVideo(input) {
        requireAdmin();
        const problem = demoVideoProblem(input);
        if (problem) throw new BackendError(problem);
        const all = readLessonVideos();
        const old = all[input.lessonId];
        const saved: DemoLessonVideo = {
          ...input,
          title: input.title.trim(),
          description: input.description.trim(),
          videoUrl: input.source === "url" ? input.videoUrl?.trim() || null : null,
          storagePath: input.source === "upload" ? input.storagePath : null,
          mimeType: input.source === "upload" ? input.mimeType : null,
          sizeBytes: input.source === "upload" ? input.sizeBytes : null,
          durationSeconds: input.source === "upload" ? (input.durationSeconds ?? null) : null,
          updatedAt: now(),
          publishedAt: input.status === "published" ? (old?.status === "published" ? (old.publishedAt ?? now()) : now()) : (old?.publishedAt ?? null),
        };
        all[input.lessonId] = saved;
        writeLessonVideos(all);
        return toDemoLessonAdmin(saved);
      },
      async setLessonVideoStatus(lessonId, status) {
        requireAdmin();
        const all = readLessonVideos();
        const v = all[lessonId];
        if (!v) throw new BackendError("This lesson has no video yet.");
        const problem = demoVideoProblem({ ...v, status });
        if (problem) throw new BackendError(problem);
        all[lessonId] = { ...v, status, updatedAt: now(), publishedAt: status === "published" && v.status !== "published" ? now() : v.publishedAt };
        writeLessonVideos(all);
        return toDemoLessonAdmin(all[lessonId]);
      },
      async removeLessonVideo(lessonId) {
        requireAdmin();
        const all = readLessonVideos();
        const v = all[lessonId];
        delete all[lessonId];
        writeLessonVideos(all);
        for (const p of [v?.storagePath, v?.thumbnailPath]) if (p) demoFiles.delete(p);
      },
      async listLessonVideoStatuses(courseId) {
        requireAdmin();
        return Object.fromEntries(Object.values(readLessonVideos()).filter((v) => v.courseId === courseId).map((v) => [v.lessonId, v.status]));
      },
      async saveCourse(input) {
        requireAdmin();
        mutateCourses((list) => {
          const i = list.findIndex((c) => c.id === input.id);
          if (i >= 0) list[i] = { ...list[i], ...input };
          else list.push({ ...input, modules: [] });
        });
      },
      async listCourseStats() {
        requireAdmin();
        const s = load();
        const all = Object.entries(s.enrollments).flatMap(([userId, list]) => list.map((e) => ({ ...e, userId, source: e.source ?? "free" })));
        return courses(s).map((c): CourseStats => {
          const mine = all.filter((e) => e.courseId === c.id);
          const revenue: Record<string, number> = {};
          for (const o of s.courseOrders) if (o.courseId === c.id && o.status === "paid") revenue[o.currency] = (revenue[o.currency] ?? 0) + o.amount;
          const paidBefore = (userId: string, at: string) =>
            all.some((f) => f.userId === userId && f.source === "purchase" && f.enrolledAt > at);
          const freeBefore = (userId: string, at: string) =>
            all.some((f) => f.userId === userId && f.enrolledAt < at && !isPaid(courses(s).find((x) => x.id === f.courseId) ?? c));
          return {
            courseId: c.id,
            title: c.title,
            courseType: c.courseType ?? "free",
            accessType: isPaid(c) ? "paid" : "free",
            published: c.published,
            price: c.price ?? null,
            currency: c.currency ?? "NGN",
            enrollments: mine.length,
            freeEnrollments: mine.filter((e) => e.source === "free").length,
            paidEnrollments: mine.filter((e) => e.source === "purchase").length,
            grantedEnrollments: mine.filter((e) => e.source === "granted").length,
            completions: mine.filter((e) => courseCompleted(s, e.userId, c.id)).length,
            revenue,
            converted: isPaid(c) ? mine.filter((e) => e.source === "purchase" && freeBefore(e.userId, e.enrolledAt)).length : new Set(mine.filter((e) => paidBefore(e.userId, e.enrolledAt)).map((e) => e.userId)).size,
          };
        });
      },
      async listCourseEnrollments(courseId) {
        requireAdmin();
        const s = load();
        const out: AdminEnrollment[] = [];
        for (const [userId, list] of Object.entries(s.enrollments)) {
          const u = s.users.find((x) => x.id === userId);
          for (const e of list) {
            if (courseId && e.courseId !== courseId) continue;
            const order = s.courseOrders.find((o) => o.userId === userId && o.courseId === e.courseId && (o.status === "paid" || o.status === "granted"));
            out.push({
              userId,
              fullName: u?.fullName ?? "Unknown",
              email: u?.email ?? "",
              courseId: e.courseId,
              courseTitle: courses(s).find((c) => c.id === e.courseId)?.title ?? e.courseId,
              source: e.source ?? "free",
              enrolledAt: e.enrolledAt,
              completedAt: courseCompleted(s, userId, e.courseId) ? (e.completedAt ?? e.enrolledAt) : null,
              amount: order ? order.amount : null,
              currency: order ? order.currency : null,
              orderStatus: order ? order.status : null,
            });
          }
        }
        return out.sort((a, b) => b.enrolledAt.localeCompare(a.enrolledAt));
      },
      async saveProgramme(trackId, sales) {
        requireAdmin();
        const s = load();
        if (!TRACKS.some((t) => t.id === trackId)) throw new BackendError("Programme not found.");
        s.programmeSales = { ...(s.programmeSales ?? {}), [trackId]: sales };
        save(s);
      },
      async saveForumSettings(input) {
        requireAdmin();
        const s = load();
        Object.assign(forumOf(s), { enabled: input.enabled, guidelines: input.guidelines.trim() });
        save(s);
      },
      async listForumCategories() {
        requireAdmin();
        return [...forumOf(load()).categories].sort((a, b) => a.position - b.position);
      },
      async saveForumCategory(c) {
        requireAdmin();
        const id = c.id.trim().toLowerCase();
        if (!/^[a-z0-9-]{2,40}$/.test(id)) throw new BackendError("The category's address can use lowercase letters, numbers and dashes only.");
        if (c.name.trim().length < 2) throw new BackendError("Give the category a name.");
        const s = load();
        const f = forumOf(s);
        f.categories = [...f.categories.filter((x) => x.id !== id), { ...c, id, name: c.name.trim(), description: c.description.trim() }];
        save(s);
      },
      async moderateForumPost(id, change) {
        requireAdmin();
        const s = load();
        const p = forumOf(s).posts.find((x) => x.id === id);
        if (p) Object.assign(p, { isPinned: change.pinned ?? p.isPinned, isLocked: change.locked ?? p.isLocked });
        save(s);
      },
      async muteForumMember(userId, muted) {
        requireAdmin();
        const s = load();
        const m = (forumOf(s).members[userId] ??= { accepted: null, muted: false, visits: [] });
        m.muted = muted;
        save(s);
      },
      async listForumReports() {
        requireAdmin();
        const s = load();
        const f = forumOf(s);
        const groups = new Map<string, ForumReport>();
        for (const r of f.reports.filter((x) => x.status === "open")) {
          const key = `${r.type}:${r.targetId}`;
          const g = groups.get(key);
          if (g) {
            g.reports += 1;
            g.reasons.push(r.reason);
            if (r.createdAt > g.createdAt) g.createdAt = r.createdAt;
            continue;
          }
          const c = r.type === "comment" ? f.comments.find((x) => x.id === r.targetId) : undefined;
          const p = f.posts.find((x) => x.id === (r.type === "post" ? r.targetId : c?.postId));
          groups.set(key, {
            targetType: r.type,
            targetId: r.targetId,
            postId: p?.id ?? null,
            postTitle: p?.title ?? null,
            trackId: p?.trackId ?? null,
            courseId: p?.courseId ?? null,
            body: (r.type === "post" ? p?.body : c?.body) ?? "",
            author: forumAuthor(s, (r.type === "post" ? p?.authorId : c?.authorId) ?? null),
            alreadyDeleted: !!(r.type === "post" ? p?.deletedAt : c?.deletedAt),
            reports: 1,
            reasons: [r.reason],
            createdAt: r.createdAt,
          });
        }
        return [...groups.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      },
      async resolveForumReport(type, id, remove) {
        requireAdmin();
        const s = load();
        const f = forumOf(s);
        if (remove) {
          const item = type === "post" ? f.posts.find((x) => x.id === id) : f.comments.find((x) => x.id === id);
          if (item) {
            item.deletedAt ??= now();
            if ("isPinned" in item) item.isPinned = false;
          }
        }
        for (const r of f.reports) if (r.type === type && r.targetId === id && r.status === "open") r.status = remove ? "removed" : "dismissed";
        save(s);
      },
      async feedbackReport() {
        requireAdmin();
        const s = load();
        const ratings = s.ratings ?? [];
        const titleOf = (id: string) => courses(s).find((c) => c.id === id)?.title ?? id;
        const avg = (xs: number[]) => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 100) / 100 : null);
        return {
          responses: [...(s.feedback ?? [])].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
          courses: [...new Set(ratings.map((r) => r.courseId))]
            .map((id) => {
              const whole = ratings.filter((r) => r.courseId === id && !r.moduleId).map((r) => r.rating);
              const mods = ratings.filter((r) => r.courseId === id && r.moduleId).map((r) => r.rating);
              return { courseId: id, title: titleOf(id), ratings: whole.length, average: avg(whole), moduleRatings: mods.length, moduleAverage: avg(mods) };
            })
            .sort((a, b) => a.title.localeCompare(b.title)),
          ratings: [...ratings]
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
            .map((r) => {
              const u = s.users.find((x) => x.id === r.userId);
              return { id: r.id, courseId: r.courseId, courseTitle: titleOf(r.courseId), moduleId: r.moduleId, rating: r.rating, comment: r.comment, name: u?.fullName || "Learner", email: u?.email ?? null, createdAt: r.createdAt };
            }),
        };
      },
      async deleteFeedback(id) {
        requireAdmin();
        const s = load();
        s.feedback = (s.feedback ?? []).filter((f) => f.id !== id);
        save(s);
      },
      async forumStats() {
        requireAdmin();
        const s = load();
        const f = forumOf(s);
        const day = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);
        const visits = Object.entries(f.members).map(([id, m]) => ({ id, days: m.visits }));
        const since = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();
        const community = (postId: string) => !!f.posts.find((p) => p.id === postId)?.categoryId;
        const posts7 = f.posts.filter((p) => p.categoryId && !p.deletedAt && p.createdAt > since(7));
        const comments7 = f.comments.filter((c) => !c.deletedAt && c.createdAt > since(7) && community(c.postId));
        const score = (p: DemoPost) => liveComments(f, p.id).length * 2 + likesOf(f, "post", p.id).length;
        return {
          members: Object.values(f.members).filter((m) => m.accepted).length,
          learners: s.users.filter((u) => u.role !== "admin").length,
          active7: visits.filter((v) => v.days.some((d) => d > day(7))).length,
          active30: visits.filter((v) => v.days.some((d) => d > day(30))).length,
          returning: visits.filter((v) => v.days.some((d) => d > day(7)) && v.days.some((d) => d > day(30) && d <= day(7))).length,
          contributors7: new Set([...posts7.map((p) => p.authorId), ...comments7.map((c) => c.authorId)].filter(Boolean)).size,
          posts7: posts7.length,
          comments7: comments7.length,
          openReports: new Set(f.reports.filter((r) => r.status === "open").map((r) => `${r.type}:${r.targetId}`)).size,
          categories: f.categories
            .filter((c) => c.active)
            .sort((a, b) => a.position - b.position)
            .map((c) => ({ id: c.id, name: c.name, posts30: f.posts.filter((p) => p.categoryId === c.id && !p.deletedAt && p.createdAt > since(30)).length })),
          popular: f.posts
            .filter((p) => p.categoryId && !p.deletedAt && p.createdAt > since(30))
            .sort((a, b) => score(b) - score(a) || b.createdAt.localeCompare(a.createdAt))
            .slice(0, 5)
            .map((p) => ({ id: p.id, title: p.title, categoryId: p.categoryId, author: forumAuthor(s, p.authorId), comments: liveComments(f, p.id).length, likes: likesOf(f, "post", p.id).length })),
        };
      },
      async attendanceReport(trackId) {
        requireAdmin();
        const s = load();
        return s.programmes
          .filter((h) => h.trackId === trackId)
          .map((h): AttendanceReportRow => {
            const u = s.users.find((x) => x.id === h.userId);
            const held = heldFor(s, h.userId, trackId);
            const came = (m: { status: ClassMark | null }) => m.status === "present" || m.status === "late";
            const firstCame = held.findIndex(came);
            const app = s.applications.filter((a) => a.trackId === trackId && (a.email.toLowerCase() === u?.email.toLowerCase())).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
            return {
              userId: h.userId,
              fullName: u?.fullName ?? "",
              email: u?.email ?? "",
              whatsapp: app?.whatsapp ?? null,
              batchId: h.batchId ?? null,
              held: held.length,
              attended: held.filter(came).length,
              percent: attendancePercent(s, h.userId, trackId),
              missedInRow: firstCame === -1 ? held.length : firstCame,
              lastAttended: held.find(came)?.session.startsAt ?? null,
            };
          })
          .sort((a, b) => b.missedInRow - a.missedInRow || a.fullName.localeCompare(b.fullName));
      },
      async saveReferralSettings(r) {
        requireAdmin();
        if (r.enabled && !hasReward(r)) throw new BackendError("Set a commission (or describe the reward) before switching the programme on.");
        if (r.programmeRate < 0 || r.challengeRate < 0) throw new BackendError("Commissions can't be negative.");
        if ((r.programmeRateType === "percent" && r.programmeRate > 100) || (r.challengeRateType === "percent" && r.challengeRate > 100)) throw new BackendError("A percentage can't be more than 100.");
        const s = load();
        s.referralSettings = { ...r, reward: r.reward.trim(), terms: r.terms?.trim() || null };
        save(s);
      },
      async listReferrals() {
        requireAdmin();
        const s = load();
        return (s.referrals ?? [])
          .map((r) => {
            const by = s.users.find((x) => x.id === r.referrerId);
            const app = s.applications.find((a) => a.email === r.email);
            const track = app ? TRACKS.find((t) => t.id === app.trackId) : undefined;
            return {
              id: r.id,
              referrerId: r.referrerId,
              referrerName: by?.fullName ?? "",
              referrerEmail: by?.email ?? "",
              code: s.referralCodes?.[r.referrerId] ?? null,
              fullName: r.fullName,
              email: r.email,
              source: r.source,
              status: referralStatus(s, r),
              programme: track ? (track.programmeName ?? track.title) : null,
              challenge: (() => {
                const reg = referralRegs(s, r).find((c) => c.status !== "cancelled");
                return reg ? ((s.campaigns ?? []).find((c) => c.id === reg.campaignId)?.title ?? null) : null;
              })(),
              earnings: referralEarnings(s, r),
              paidOut: r.paidOut ?? 0,
              rewardPaid: r.rewardPaid,
              rewardNote: r.rewardNote,
              createdAt: r.createdAt,
            };
          })
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      },
      async setReferralReward(id, paid, note) {
        requireAdmin();
        const s = load();
        const r = (s.referrals ?? []).find((x) => x.id === id);
        if (!r) throw new BackendError("Referral not found.");
        r.rewardPaid = paid;
        r.paidOut = paid ? referralEarnings(s, r).earned : 0;
        r.rewardNote = note.trim() || null;
        save(s);
      },
      async listReferrers() {
        requireAdmin();
        const s = load();
        return Object.entries(s.referrers ?? {})
          .map(([userId, a]) => {
            const u = s.users.find((x) => x.id === userId);
            const theirs = (s.referrals ?? []).filter((r) => r.referrerId === userId);
            return {
              ...a,
              userId,
              fullName: u?.fullName ?? "",
              email: u?.email ?? "",
              code: s.referralCodes?.[userId] ?? null,
              referred: theirs.length,
              paying: theirs.filter((r) => ["challenge", "enrolled"].includes(referralStatus(s, r))).length,
              earned: theirs.reduce((n, r) => n + referralEarnings(s, r).earned, 0),
              paidOut: theirs.reduce((n, r) => n + (r.paidOut ?? 0), 0),
            };
          })
          .sort((a, b) => Number(b.status === "pending") - Number(a.status === "pending") || b.appliedAt.localeCompare(a.appliedAt));
      },
      async reviewReferrer(userId, status, note) {
        requireAdmin();
        if (status === "rejected" && note.trim().length < 3) throw new BackendError("Say why, so they know what to fix.");
        const s = load();
        const a = s.referrers?.[userId];
        if (!a) throw new BackendError("Referrer not found.");
        Object.assign(a, { status, adminNote: note.trim() || null, reviewedAt: now() });
        const u = s.users.find((x) => x.id === userId);
        if (status === "approved" && u) referralCode(s, u);
        save(s);
      },
      async badgeCounts() {
        const me = requireAdmin();
        const s = load();
        const since = (k: string) => s.adminSeen?.[`${me.id}:${k}`] ?? new Date(Date.now() - 7 * 86_400_000).toISOString();
        const after = (k: string, at: string | null | undefined) => !!at && at > since(k);
        return {
          students: s.users.filter((u) => u.role === "student" && after("students", u.joinedAt)).length,
          applications: s.applications.filter((a) => after("applications", a.createdAt)).length,
          referrals: (s.referrals ?? []).filter((r) => after("referrals", r.createdAt)).length + Object.values(s.referrers ?? {}).filter((r) => r.status === "pending").length,
          feedback: (s.feedback ?? []).filter((f) => after("feedback", f.createdAt)).length,
          enrollments: s.programmes.filter((p) => after("enrollments", p.enrolledAt)).length,
          challenges: (s.campaignRegs ?? []).filter((c) => after("challenges", c.createdAt) || (c.status === "payment_submitted" && after("challenges", c.submittedAt))).length,
          introductions: (s.introductions ?? []).filter((r) => r.status === "new" && after("introductions", r.updatedAt > r.createdAt ? r.updatedAt : r.createdAt)).length,
          payments: s.orderPayments.filter((p) => p.status === "submitted").length,
          submissions: s.submissions.filter((x) => x.status === "submitted").length,
        };
      },
      async markSeen(section) {
        const me = requireAdmin();
        const s = load();
        s.adminSeen = { ...s.adminSeen, [`${me.id}:${section}`]: now() };
        save(s);
      },
      async listIntroductions() {
        requireAdmin();
        return [...(load().introductions ?? [])].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      },
      async updateIntroduction(id, patch) {
        requireAdmin();
        const s = load();
        const r = (s.introductions ?? []).find((x) => x.id === id);
        if (!r) throw new BackendError("Request not found.");
        Object.assign(r, { status: patch.status, adminNote: patch.adminNote.trim() || null });
        save(s);
      },
      async deleteIntroduction(id) {
        requireAdmin();
        const s = load();
        s.introductions = (s.introductions ?? []).filter((x) => x.id !== id);
        save(s);
      },
      async saveTrackingSettings(t) {
        requireAdmin();
        const s = load();
        s.tracking = t;
        save(s);
      },
      async listEmailTemplates() {
        requireAdmin();
        return templatesOf(load());
      },
      async saveEmailTemplate(t) {
        requireAdmin();
        const s = load();
        s.emailTemplates = templatesOf(s).map((x) => (x.key === t.key ? { ...x, subject: t.subject.trim(), body: t.body, enabled: t.enabled } : x));
        save(s);
      },
      async listEmailLog() {
        requireAdmin();
        return [...load().emails].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      },
      async deleteEmails(ids) {
        requireAdmin();
        const s = load();
        s.emails = s.emails.filter((e) => !ids.includes(e.id));
        save(s);
      },
      async emailSetup() {
        requireAdmin();
        const s = load();
        return { enabled: emailsOn(s), replyTo: s.emailSettings?.replyTo ?? null, configured: false, from: null, provider: null, smtpUser: null } satisfies EmailSetup;
      },
      async saveEmailSettings(v) {
        requireAdmin();
        const s = load();
        s.emailSettings = v;
        save(s);
      },
      async saveEmailCredentials() {
        requireAdmin();
        throw new BackendError("Demo mode has no mail server, so nothing can be connected here.");
      },
      async clearEmailCredentials() {
        requireAdmin();
      },
      async sendMessage(userIds, subject, body) {
        requireAdmin();
        const s = load();
        if (subject.trim().length < 2) throw new BackendError("Write a subject.");
        if (body.trim().length < 2) throw new BackendError("Write a message.");
        if (!userIds.length) throw new BackendError("Choose who to send it to.");
        let n = 0;
        for (const id of userIds) {
          const u = s.users.find((x) => x.id === id);
          if (!u) continue;
          const v = { name: u.fullName.trim().split(/\s+/)[0] || "there" };
          s.emails.push({ id: uid(), toEmail: u.email, toName: u.fullName, template: "message", subject: fill(subject, v), body: fill(body, v), status: "sent", error: null, createdAt: now(), sentAt: now() });
          n++;
        }
        save(s);
        return n;
      },
      async retryEmails() {
        requireAdmin();
        return 0;
      },
      async sendQueuedEmails() {
        requireAdmin();
        return { configured: false, sent: 0, failed: 0 };
      },
      async deleteStudent(userId) {
        requireAdmin();
        const s = load();
        const u = s.users.find((x) => x.id === userId);
        if (!u) throw new BackendError("Student not found.");
        if (u.role === "admin") throw new BackendError("Admins cannot be removed here.");
        const held = s.certificates.filter((c) => c.userId === userId).length;
        if (held) throw new BackendError(`This student holds ${held} certificate(s), which must stay verifiable. Delete or revoke them first, then remove the student.`);
        s.users = s.users.filter((x) => x.id !== userId);
        delete s.enrollments[userId];
        for (const map of [s.lessons, s.exercises, s.attempts] as Record<string, unknown>[]) for (const k of Object.keys(map)) if (k === userId || k.startsWith(`${userId}|`)) delete map[k];
        s.submissions = s.submissions.filter((x) => (x as { userId?: string }).userId !== userId);
        s.credentials = s.credentials.filter((c) => c.userId !== userId);
        s.orders = s.orders.filter((o) => o.userId !== userId);
        const orderIds = new Set(s.courseOrders.filter((o) => o.userId === userId).map((o) => o.id));
        s.courseOrders = s.courseOrders.filter((o) => o.userId !== userId);
        s.orderPayments = s.orderPayments.filter((p) => !orderIds.has(p.orderId));
        s.programmes = s.programmes.filter((p) => p.userId !== userId);
        s.registrations = s.registrations.filter((r) => (r as { userId?: string }).userId !== userId);
        save(s);
      },
      async listPayments() {
        requireAdmin();
        const s = load();
        return s.orderPayments
          .map((p): AdminPayment => {
            const o = s.courseOrders.find((x) => x.id === p.orderId)!;
            const u = s.users.find((x) => x.id === p.userId);
            const t = TRACKS.find((x) => x.id === o.trackId);
            return {
              ...stripPayment(p),
              userId: p.userId,
              fullName: u?.fullName ?? "Unknown",
              email: u?.email ?? "",
              courseId: o.courseId,
              trackId: o.trackId,
              targetTitle: t ? (t.programmeName ?? t.title) : (courses(s).find((c) => c.id === o.courseId)?.title ?? ""),
              orderStatus: o.status,
              orderAmount: o.amount,
            };
          })
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      },
      async confirmPayment(paymentId, note) {
        requireAdmin();
        const s = load();
        const p = s.orderPayments.find((x) => x.id === paymentId);
        if (!p) throw new BackendError("Payment not found.");
        const o = s.courseOrders.find((x) => x.id === p.orderId)!;
        Object.assign(p, { status: "confirmed", confirmedAt: now(), rejectedReason: null, note: note.trim() || p.note });
        if (p.part === 1) {
          const days = (o.trackId ? programmeOf(s, o.trackId)?.secondDueDays : undefined) ?? 30;
          for (const q of s.orderPayments) if (q.orderId === p.orderId && q.part === 2 && !q.dueAt) q.dueAt = new Date(Date.now() + days * 864e5).toISOString();
        }
        recomputeOrder(s, p.orderId);
        save(s);
      },
      async rejectPayment(paymentId, reason) {
        requireAdmin();
        const s = load();
        const p = s.orderPayments.find((x) => x.id === paymentId);
        if (!p) throw new BackendError("Payment not found.");
        Object.assign(p, { status: "rejected", rejectedReason: reason.trim() || null });
        recomputeOrder(s, p.orderId);
        save(s);
      },
      async registerPayment(i) {
        requireAdmin();
        const s = load();
        recordPayment(s, i);
        save(s);
      },
      async updatePayment(paymentId, patch) {
        requireAdmin();
        const s = load();
        const p = s.orderPayments.find((x) => x.id === paymentId);
        if (!p) throw new BackendError("Payment not found.");
        Object.assign(p, { amount: patch.amount, status: patch.status, accountLabel: patch.method.trim() || null, note: patch.note.trim() || null, paidOn: patch.paidOn, confirmedAt: patch.status === "confirmed" ? (p.confirmedAt ?? now()) : null });
        recomputeOrder(s, p.orderId);
        save(s);
      },
      async deletePayment(paymentId) {
        requireAdmin();
        const s = load();
        const p = s.orderPayments.find((x) => x.id === paymentId);
        if (!p) throw new BackendError("Payment not found.");
        s.orderPayments = s.orderPayments.filter((x) => x.id !== paymentId);
        recomputeOrder(s, p.orderId);
        save(s);
      },
      async listAllPaymentAccounts() {
        requireAdmin();
        return accountsOf(load());
      },
      async savePaymentAccount(a) {
        requireAdmin();
        const s = load();
        const list = [...accountsOf(s)];
        const row = { label: a.label.trim(), bankName: a.bankName?.trim() || null, accountName: a.accountName?.trim() || null, accountNumber: a.accountNumber?.trim() || null, instructions: a.instructions?.trim() || null, currency: a.currency || "NGN", active: a.active };
        const have = a.id ? list.find((x) => x.id === a.id) : undefined;
        if (have) Object.assign(have, row);
        else list.push({ id: uid(), position: list.length + 1, ...row });
        s.paymentAccounts = list;
        save(s);
      },
      async deletePaymentAccount(id) {
        requireAdmin();
        const s = load();
        s.paymentAccounts = accountsOf(s).filter((a) => a.id !== id);
        save(s);
      },
      async savePaymentSettings(settings) {
        requireAdmin();
        const s = load();
        s.paymentSettings = settings;
        save(s);
      },
      async proofUrl() {
        return null;
      },
      async listProgrammeStats() {
        requireAdmin();
        const s = load();
        return TRACKS.map((t) => programmeOf(s, t.id)!)
          .filter((t) => isPaid(t))
          .map((t): ProgrammeStats => {
            const mine = s.programmes.filter((p) => p.trackId === t.id);
            const revenue: Record<string, number> = {};
            for (const o of s.courseOrders) {
              if (o.trackId !== t.id) continue;
              const mine = s.orderPayments.filter((p) => p.orderId === o.id);
              const got = mine.length ? mine.filter((p) => p.status === "confirmed").reduce((n, p) => n + p.amount, 0) : o.status === "paid" ? o.amount : 0;
              if (got > 0) revenue[o.currency] = (revenue[o.currency] ?? 0) + got;
            }
            return {
              trackId: t.id,
              title: t.programmeTitle ?? t.title,
              published: true,
              price: t.price ?? null,
              currency: t.currency ?? "NGN",
              enrollments: mine.length,
              paidEnrollments: mine.filter((p) => p.source === "purchase").length,
              grantedEnrollments: mine.filter((p) => p.source === "granted").length,
              completions: mine.filter((p) => s.credentials.some((c) => c.userId === p.userId && c.trackId === t.id && c.kind === "track_completion" && c.status === "valid")).length,
              revenue,
              converted: mine.filter((p) => p.source === "purchase" && Object.values(s.enrollments[p.userId] ?? []).some((e) => e.source === "free" && e.enrolledAt < p.enrolledAt)).length,
            };
          });
      },
      async listProgrammeEnrollments(trackId) {
        requireAdmin();
        const s = load();
        return s.programmes
          .filter((p) => !trackId || p.trackId === trackId)
          .map((p): AdminProgrammeEnrollment => {
            const u = s.users.find((x) => x.id === p.userId);
            const t = TRACKS.find((x) => x.id === p.trackId)!;
            const order = s.courseOrders.find((o) => o.userId === p.userId && o.trackId === p.trackId && (o.status === "paid" || o.status === "granted"));
            const done = s.credentials.find((c) => c.userId === p.userId && c.trackId === p.trackId && c.kind === "track_completion" && c.status === "valid");
            return {
              userId: p.userId,
              fullName: u?.fullName ?? "Unknown",
              email: u?.email ?? "",
              trackId: p.trackId,
              trackTitle: t.programmeTitle ?? t.title,
              source: p.source,
              enrolledAt: p.enrolledAt,
              completedAt: done?.issuedAt ?? null,
              amount: order ? order.amount : null,
              currency: order ? order.currency : null,
              orderStatus: order ? order.status : null,
            };
          })
          .sort((a, b) => b.enrolledAt.localeCompare(a.enrolledAt));
      },
      async grantProgrammeAccess(userId, trackId, note) {
        requireAdmin();
        const s = load();
        const track = programmeOf(s, trackId);
        if (!track) throw new BackendError("Programme not found.");
        if (!s.users.some((u) => u.id === userId)) throw new BackendError("Student not found.");
        let order = s.courseOrders.find((o) => o.userId === userId && o.trackId === trackId && o.status === "pending");
        if (order) Object.assign(order, { status: "granted", note: note.trim() || null, paidAt: now() });
        else {
          order = { id: uid(), userId, courseId: null, trackId, currency: track.currency ?? "NGN", listAmount: track.price ?? 0, amount: 0, status: "granted", provider: null, providerRef: null, note: note.trim() || null, createdAt: now(), paidAt: now() };
          s.courseOrders.push(order);
        }
        openProgramme(s, userId, trackId, "granted");
        save(s);
      },
      async revokeProgrammeAccess(userId, trackId, reason) {
        requireAdmin();
        const s = load();
        s.programmes = s.programmes.filter((p) => !(p.userId === userId && p.trackId === trackId));
        const keep = new Set(s.programmes.filter((p) => p.userId === userId).flatMap((p) => programmeCourseIds(programmeOf(s, p.trackId)!)));
        const closing = new Set(programmeCourseIds(programmeOf(s, trackId)!));
        s.enrollments[userId] = (s.enrollments[userId] ?? []).filter((e) => {
          const c = courses(s).find((x) => x.id === e.courseId);
          return !(closing.has(e.courseId) && c && isPaid(c) && e.source !== "free" && !keep.has(e.courseId));
        });
        for (const o of s.courseOrders) if (o.userId === userId && o.trackId === trackId && (o.status === "pending" || o.status === "granted")) Object.assign(o, { status: "cancelled", note: reason.trim() || o.note });
        save(s);
      },
      async deleteCourseOrder(orderId) {
        requireAdmin();
        const s = load();
        const o = s.courseOrders.find((x) => x.id === orderId);
        if (!o) throw new BackendError("Order not found.");
        closeForOrder(s, o);
        s.orderPayments = s.orderPayments.filter((p) => p.orderId !== orderId);
        s.courseOrders = s.courseOrders.filter((x) => x.id !== orderId);
        save(s);
      },
      async listCourseOrders() {
        requireAdmin();
        const s = load();
        return s.courseOrders
          .map((o): AdminCourseOrder => {
            const u = s.users.find((x) => x.id === o.userId);
            const t = TRACKS.find((x) => x.id === o.trackId);
            return {
              ...o,
              studentName: u?.fullName ?? "Unknown",
              studentEmail: u?.email ?? "",
              courseTitle: t ? (t.programmeTitle ?? t.title) : (courses(s).find((c) => c.id === o.courseId)?.title ?? o.courseId ?? ""),
            };
          })
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      },
      async grantCourseAccess(userId, courseId, note) {
        requireAdmin();
        const s = load();
        const course = courses(s).find((c) => c.id === courseId);
        if (!course) throw new BackendError("Course not found.");
        if (!s.users.some((u) => u.id === userId)) throw new BackendError("Student not found.");
        let order = s.courseOrders.find((o) => o.userId === userId && o.courseId === courseId && o.status === "pending");
        if (order) Object.assign(order, { status: "granted", note: note.trim() || null, paidAt: now() });
        else {
          order = { id: uid(), userId, courseId, trackId: null, currency: course.currency ?? "NGN", listAmount: course.price ?? 0, amount: 0, status: "granted", provider: null, providerRef: null, note: note.trim() || null, createdAt: now(), paidAt: now() };
          s.courseOrders.push(order);
        }
        const list = (s.enrollments[userId] ??= []);
        const have = list.find((e) => e.courseId === courseId);
        if (have) have.source = have.source === "free" && !isPaid(course) ? "free" : "granted";
        else list.push({ courseId, enrolledAt: now(), completedAt: null, lastLessonId: null, lastActiveAt: now(), source: isPaid(course) ? "granted" : "free" });
        save(s);
      },
      async revokeCourseAccess(userId, courseId, reason) {
        requireAdmin();
        const s = load();
        s.enrollments[userId] = (s.enrollments[userId] ?? []).filter((e) => e.courseId !== courseId);
        for (const o of s.courseOrders) if (o.userId === userId && o.courseId === courseId && (o.status === "pending" || o.status === "granted")) Object.assign(o, { status: "cancelled", note: reason.trim() || o.note });
        save(s);
      },
      async saveModule(input) {
        requireAdmin();
        mutateCourses((list) => {
          const c = list.find((x) => x.id === input.courseId);
          if (!c) throw new BackendError("Course not found.");
          const m = c.modules.find((x) => x.id === input.id);
          if (m) Object.assign(m, input);
          else c.modules.push({ ...input, lessons: [] });
          c.modules.sort((a, b) => a.position - b.position);
        });
      },
      async deleteModule(moduleId) {
        requireAdmin();
        mutateCourses((list) => list.forEach((c) => (c.modules = c.modules.filter((m) => m.id !== moduleId))));
      },
      async reorderModules(courseId, ids) {
        requireAdmin();
        mutateCourses((list) => {
          const c = list.find((x) => x.id === courseId)!;
          c.modules.forEach((m) => (m.position = ids.indexOf(m.id) + 1));
          c.modules.sort((a, b) => a.position - b.position);
        });
      },
      async saveLesson(input) {
        requireAdmin();
        mutateCourses((list) => {
          const c = list.find((x) => x.id === input.courseId);
          const m = c?.modules.find((x) => x.id === input.moduleId);
          if (!c || !m) throw new BackendError("Module not found.");
          c.modules.forEach((mod) => (mod.lessons = mod.lessons.filter((l) => l.id !== input.id || mod.id === m.id)));
          const lesson = { ...input, requiredExercises: requiredExerciseIds(input.body) };
          const i = m.lessons.findIndex((l) => l.id === input.id);
          if (i >= 0) m.lessons[i] = lesson;
          else m.lessons.push(lesson);
          m.lessons.sort((a, b) => a.position - b.position);
        });
      },
      async deleteLesson(lessonId) {
        requireAdmin();
        mutateCourses((list) => list.forEach((c) => c.modules.forEach((m) => (m.lessons = m.lessons.filter((l) => l.id !== lessonId)))));
      },
      async getAssessment(courseId, moduleId) {
        requireAdmin();
        return findAssessment(courseId, moduleId) ?? null;
      },
      async saveAssessment(def) {
        requireAdmin();
        const s = load();
        const list = clone(assessments(s)).filter((a) => a.id !== def.id);
        list.push(def);
        s.assessments = list;
        save(s);
      },
      async listStudents() {
        requireAdmin();
        const s = load();
        return s.users.filter((u) => u.role !== "admin").map((u) => ({
          userId: u.id,
          fullName: u.fullName,
          email: u.email,
          joinedAt: u.joinedAt,
          enrollments: (s.enrollments[u.id] ?? []).length,
          completedCourses: (s.enrollments[u.id] ?? []).filter((e) => e.completedAt).length,
          certificates: s.certificates.filter((c) => c.userId === u.id && c.status === "valid").length,
          badges: s.credentials.filter((c) => c.userId === u.id && c.status === "valid").length,
          lessonsCompleted: Object.entries(s.lessons)
            .filter(([k]) => k.startsWith(`${u.id}|`))
            .reduce((n, [, ids]) => n + ids.length, 0),
          lastActiveAt: [s.activity[u.id], ...(s.enrollments[u.id] ?? []).map((e) => e.enrolledAt)].filter(Boolean).sort().at(-1) ?? null,
        }));
      },
      async getStudent(userId) {
        const all = await backend.admin.listStudents();
        const summary = all.find((x) => x.userId === userId);
        if (!summary) return null;
        const s = load();
        return {
          summary,
          credentials: s.credentials.filter((c) => c.userId === userId),
          courses: (s.enrollments[userId] ?? []).map((e) => {
            const c = courses(s).find((x) => x.id === e.courseId);
            const total = c ? c.modules.flatMap((m) => m.lessons).filter((l) => l.published && l.required).length : 0;
            return { courseId: e.courseId, courseTitle: c?.title ?? e.courseId, enrolledAt: e.enrolledAt, completedLessons: (s.lessons[key(userId, e.courseId)] ?? []).length, totalLessons: total, completedAt: e.completedAt };
          }),
        };
      },
      async listCredentials(search) {
        requireAdmin();
        const q = (search ?? "").trim().toLowerCase();
        return load()
          .credentials.filter((c) => !q || c.credentialId.toLowerCase().includes(q) || c.recipientName.toLowerCase().includes(q) || c.badgeName.toLowerCase().includes(q))
          .sort((a, b) => b.issuedAt.localeCompare(a.issuedAt));
      },
      async deleteCredential(credentialId, _reason) {
        requireAdmin();
        const s = load();
        const c = s.credentials.find((x) => x.credentialId === credentialId.trim().toUpperCase());
        if (!c) throw new BackendError("Badge not found.");
        if (s.certificates.some((x) => x.credentialId === c.credentialId)) throw new BackendError("An official certificate was issued from this credential. Delete that certificate first.");
        if (s.orders.some((o) => o.credentialId === c.credentialId && (o.status === "paid" || o.status === "granted")))
          throw new BackendError("This credential has a paid or granted certificate order, which is kept as a payment record.");
        s.orders = s.orders.filter((o) => o.credentialId !== c.credentialId);
        s.credentials = s.credentials.filter((x) => x.id !== c.id);
        save(s);
      },
      async revokeCredential(id, reason) {
        requireAdmin();
        const s = load();
        const c = s.credentials.find((x) => x.id === id);
        if (c) Object.assign(c, { status: "revoked", revokedReason: reason });
        save(s);
      },
      async listCertificates(search) {
        requireAdmin();
        const s = load();
        return s.certificates
          .map((c) => adminCertificate(s, c))
          .filter((c) => matchesCertificate(c, search))
          .sort((a, b) => b.issuedAt.localeCompare(a.issuedAt) || b.certificateId.localeCompare(a.certificateId));
      },
      async getCertificate(certificateId) {
        requireAdmin();
        const s = load();
        const c = s.certificates.find((x) => x.certificateId === certificateId.trim().toUpperCase());
        return c ? adminCertificate(s, c) : null;
      },
      async issueCertificate(input) {
        const u = requireAdmin();
        const s = load();
        const fields = certificateFields(s, input);
        s.certificateSeq += 1;
        const cert: Certificate = { ...blankCertificate(), ...fields, certificateId: certificateNumber(s.certificateSeq), source: "manual" };
        s.certificates.push(cert);
        logEvent(s, cert.certificateId, "issued", u, { recipient: cert.recipientName, title: cert.certificateTitle, training_type: cert.trainingType });
        save(s);
        return cert;
      },
      async updateCertificate(certificateId, edit) {
        const u = requireAdmin();
        const s = load();
        const c = s.certificates.find((x) => x.certificateId === certificateId);
        if (!c) throw new BackendError("Certificate not found.");
        if (c.status === "replaced") throw new BackendError("This certificate was replaced. Edit the replacement instead.");
        const email = edit.recipientEmail.trim().toLowerCase() || null;
        if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new BackendError("That email address doesn't look right.");
        const next = {
          recipientEmail: email,
          userId: c.source === "course" ? c.userId : edit.userId || null,
          courseId: c.source === "course" ? c.courseId : edit.courseId || null,
          templateId: edit.templateId,
        };
        const changes: Record<string, unknown> = {};
        if (next.recipientEmail !== (c.recipientEmail ?? null)) changes.recipient_email = [c.recipientEmail ?? null, next.recipientEmail];
        if (next.userId !== (c.userId ?? null)) changes.linked_account = [!!c.userId, !!next.userId];
        if (next.courseId !== (c.courseId ?? null)) changes.course = [c.courseId ?? null, next.courseId];
        if (next.templateId !== c.templateId) changes.template = [c.templateId, next.templateId];
        if (Object.keys(changes).length) {
          Object.assign(c, next, { updatedAt: now() });
          logEvent(s, c.certificateId, "edited", u, changes);
          save(s);
        }
        return normalise(c);
      },
      async reissueCertificate(certificateId, input, reason) {
        const u = requireAdmin();
        if (!reason.trim()) throw new BackendError("Say why the certificate is being reissued.");
        const s = load();
        const old = s.certificates.find((x) => x.certificateId === certificateId);
        if (!old) throw new BackendError("Certificate not found.");
        if (old.status === "replaced") throw new BackendError("This certificate was already replaced.");
        const fields = certificateFields(s, input);
        s.certificateSeq += 1;
        const o = normalise(old);
        const cert: Certificate = {
          ...blankCertificate(),
          ...fields,
          certificateId: certificateNumber(s.certificateSeq),
          source: o.source,
          credentialId: o.credentialId,
          userId: o.source === "course" ? o.userId : fields.userId ?? null,
          courseId: o.source === "course" ? o.courseId : fields.courseId ?? null,
          replacedCertificateId: o.certificateId,
        };
        Object.assign(old, { status: "replaced", updatedAt: now() });
        s.certificates.push(cert);
        logEvent(s, old.certificateId, "reissued", u, { replaced_by: cert.certificateId, reason: reason.trim() });
        logEvent(s, cert.certificateId, "issued", u, { replaces: old.certificateId, reason: reason.trim() });
        save(s);
        return cert;
      },
      async deleteCertificate(certificateId, _reason) {
        requireAdmin();
        const s = load();
        const c = s.certificates.find((x) => x.certificateId === certificateId.trim().toUpperCase());
        if (!c) throw new BackendError("Certificate not found.");
        s.certificates = s.certificates.filter((x) => x.id !== c.id).map((x) => (x.replacedCertificateId === c.certificateId ? { ...x, replacedCertificateId: null } : x));
        s.certificateEvents = s.certificateEvents.filter((e) => e.certificateId !== c.certificateId);
        save(s);
      },
      async revokeCertificate(certificateId, reason) {
        const u = requireAdmin();
        const s = load();
        const c = s.certificates.find((x) => x.certificateId === certificateId && x.status === "valid");
        if (!c) throw new BackendError("Only an active certificate can be revoked.");
        Object.assign(c, { status: "revoked", revokedAt: now(), revokedReason: reason.trim() || null, updatedAt: now() });
        logEvent(s, c.certificateId, "revoked", u, { reason: reason.trim() || null });
        save(s);
      },
      async listCertificateEvents(certificateId) {
        requireAdmin();
        return load()
          .certificateEvents.filter((e) => !certificateId || e.certificateId === certificateId)
          .sort((a, b) => b.id - a.id);
      },
      async listCertificateTemplates() {
        requireAdmin();
        return DEMO_TEMPLATES;
      },
      async listOrders() {
        requireAdmin();
        const s = load();
        return s.orders
          .map((o) => {
            const u = s.users.find((x) => x.id === o.userId);
            return {
              ...o,
              learnerName: u?.fullName ?? "Unknown",
              learnerEmail: u?.email ?? "",
              courseTitle: o.trackId
                ? `Professional Programme: ${TRACKS.find((t) => t.id === o.trackId)?.programmeTitle ?? o.trackId}`
                : (courses(s).find((c) => c.id === o.courseId)?.title ?? o.courseId ?? ""),
              certificateId:
                s.certificates.find(
                  (c) => c.userId === o.userId && c.status === "valid" && c.source !== "manual" && (o.trackId ? c.trackId === o.trackId : c.courseId === o.courseId),
                )?.certificateId ?? null,
            };
          })
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      },
      async listPracticeSubmissions() {
        requireAdmin();
        const s = load();
        return [...s.practice]
          .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
          .map((p) => {
            const who = s.users.find((x) => x.id === p.userId);
            return {
              ...p,
              learnerName: who?.fullName || "Unknown",
              learnerEmail: who?.email ?? "",
              projectTitle: PRACTICE_PROJECTS.find((x) => x.id === p.projectId)?.title ?? p.projectId,
              credentialId: s.credentials.find((c) => c.userId === p.userId && c.kind === "project_badge" && c.projectId === p.projectId && c.status === "valid")?.credentialId ?? null,
            };
          });
      },
      async reviewPracticeSubmission(id, reviewed, note) {
        requireAdmin();
        const s = load();
        const p = s.practice.find((x) => x.id === id);
        if (!p) throw new BackendError("Submission not found.");
        p.reviewedAt = reviewed ? now() : null;
        p.reviewNote = note.trim() || null;
        save(s);
      },
      async grantCertificate(orderId, note) {
        requireAdmin();
        const s = load();
        const order = s.orders.find((o) => o.id === orderId);
        if (!order) throw new BackendError("Order not found.");
        Object.assign(order, { status: "granted", note: note.trim() || null, paidAt: order.paidAt ?? now() });
        const cert = issueCertificate(s, order);
        save(s);
        return cert;
      },
      async listPrices() {
        requireAdmin();
        return prices();
      },
      async savePrice(price) {
        requireAdmin();
        const s = load();
        const list = clone(prices(s)).filter((p) => !(p.kind === price.kind && p.currency === price.currency.toUpperCase()));
        list.push({ ...price, currency: price.currency.toUpperCase() });
        s.prices = list.sort((a, b) => a.kind.localeCompare(b.kind) || a.position - b.position);
        save(s);
      },
      async listSubmissions() {
        requireAdmin();
        const s = load();
        return s.submissions.map((x) => ({
          ...x,
          studentName: s.users.find((u) => u.id === x.userId)?.fullName ?? "Unknown",
          projectTitle: BUNDLED_PROJECTS.find((p) => p.id === x.projectId)?.title ?? x.projectId,
        }));
      },
      async reviewSubmission(id, status, feedback) {
        requireAdmin();
        const s = load();
        const x = s.submissions.find((y) => y.id === id);
        if (x) Object.assign(x, { status, feedback });
        save(s);
      },
    },
  };
  return backend;
}
