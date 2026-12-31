/**
 * Supabase backend. Tables, row-level security and the grading/certificate functions
 * are defined in supabase/migrations (certificate management in 0007_certificate_management.sql).
 */
import { createClient, type SupabaseClient, type User as SbUser } from "@supabase/supabase-js";
import type { CourseSalesFields } from "@/content/catalog";
import type { AssessmentDef, Course, Lesson, Module, ProjectDef } from "@/content/types";
import { requiredExerciseIds } from "../lesson-format";
import { certificatePayload, matchesCertificate } from "../certificates";
import { DEFAULT_VIDEO_MAX_MB, MAX_VIDEO_MB_CEILING, parseVideoUrl, storageKey, thumbnailProblem, videoFileProblem } from "../video";
import {
  BackendError,
  type AttemptResult,
  type AdminBadgeCounts,
  type IntroductionRequest,
  type ReferralEarnings,
  type ReferralSettings,
  type ReferrerAccount,
  type ReferrerStatus,
  type AdminReferrer,
  type Backend,
  type AcademyEvent,
  type Campaign,
  type CampaignInput,
  type CampaignRegistration,
  type CampaignTicket,
  type CampaignDay,
  type CampaignRoom,
  type AdminCertificate,
  type AdminCourseOrder,
  type AdminEnrollment,
  type CourseOrder,
  type CourseStats,
  type PaymentAccount,
  type OrderPayment,
  type AdminPayment,
  type EmailTemplate,
  type EmailLogEntry,
  type EmailSetup,
  type TrackingSettings,
  type ProgrammeStats,
  type AdminProgrammeEnrollment,
  type Certificate,
  type CertificateOrder,
  type CertificatePrice,
  type CommunitySettings,
  type CourseVideoAdmin,
  type CourseVideoInput,
  type CourseVideoPublic,
  type VideoStatus,
  type EventInput,
  type EventRegistration,
  type ApplicationReceipt,
  type ApplicationStatus,
  type AdminReferral,
  type AttendanceReportRow,
  type ClassAttendance,
  type ForumCategoryInput,
  type CourseDiscussionStats,
  type FeedbackReport,
  type ForumOverview,
  type ForumPost,
  type ForumReport,
  type ForumStats,
  type ForumThread,
  type MyReferrals,
  type ProgrammeApplication,
  type ProgrammeBatch,
  type Announcement,
  type Assignment,
  type AssignmentSubmission,
  type ClassSession,
  type Credential,
  type PracticeResult,
  type PracticeSubmission,
  type ProjectSubmission,
  type PublicCertificate,
  type PublicProfile,
  type Role,
  type User,
} from "./types";

type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

/** The message an Edge Function returned with its error, if any. */
async function functionError(error: unknown, fallback: string) {
  const ctx = (error as { context?: Response }).context;
  try {
    const body = ctx ? await ctx.clone().json() : null;
    if (body?.code === "currency_unsupported") return `currency_unsupported:${body.error}`;
    return body?.error ?? fallback;
  } catch {
    return fallback;
  }
}

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new BackendError(res.error.message);
  return res.data;
}

const toEvent = (r: Row, registered?: number): AcademyEvent => ({
  id: r.id,
  slug: r.slug,
  title: r.title,
  eventType: r.event_type,
  shortDescription: r.short_description ?? null,
  description: r.description ?? null,
  learnPoints: r.learn_points ?? [],
  coverImage: r.cover_image ?? null,
  startDatetime: r.start_datetime,
  endDatetime: r.end_datetime ?? null,
  timezone: r.timezone,
  venue: r.venue ?? null,
  format: r.format,
  meetingUrl: r.meeting_url ?? null,
  registrationUrl: r.registration_url ?? null,
  whatsappUrl: r.whatsapp_url ?? null,
  speakerName: r.speaker_name ?? null,
  speakerTitle: r.speaker_title ?? null,
  speakerImage: r.speaker_image ?? null,
  maxParticipants: r.max_participants ?? null,
  registrationRequired: r.registration_required,
  status: r.status,
  isFeatured: r.is_featured,
  series: r.series ?? null,
  registeredCount: Number(registered ?? r.registered_count ?? 0),
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const toRegistration = (r: Row): EventRegistration => ({
  id: r.id,
  eventId: r.event_id,
  userId: r.user_id ?? null,
  fullName: r.full_name,
  email: r.email,
  phone: r.phone ?? null,
  registrationStatus: r.registration_status,
  attendanceStatus: r.attendance_status,
  registeredAt: r.registered_at,
  attendedAt: r.attended_at ?? null,
});

const toBatch = (r: Row, seatsTaken = 0): ProgrammeBatch => ({
  id: r.id,
  trackId: r.track_id,
  name: r.name,
  startsOn: r.starts_on ?? null,
  schedule: r.schedule ?? null,
  mode: r.mode,
  location: r.location ?? null,
  applyBy: r.apply_by ?? null,
  seats: r.seats ?? null,
  seatsTaken,
  status: r.status,
});

const toSession = (r: Row): ClassSession => ({
  id: r.id,
  trackId: r.track_id,
  batchId: r.batch_id ?? null,
  title: r.title,
  description: r.description ?? null,
  startsAt: r.starts_at,
  endsAt: r.ends_at ?? null,
  joinUrl: r.join_url ?? null,
  recordingUrl: r.recording_url ?? null,
});

const toAnnouncement = (r: Row): Announcement => ({
  id: r.id,
  trackId: r.track_id,
  batchId: r.batch_id ?? null,
  title: r.title,
  body: r.body,
  emailed: !!r.emailed,
  createdAt: r.created_at,
});

const toAssignment = (r: Row): Assignment => ({
  id: r.id,
  trackId: r.track_id,
  batchId: r.batch_id ?? null,
  courseId: r.course_id ?? null,
  title: r.title,
  brief: r.brief ?? "",
  dueAt: r.due_at ?? null,
  maxScore: r.max_score,
  passScore: r.pass_score ?? null,
  required: !!r.required,
  published: !!r.published,
});

const toAssignmentSubmission = (r: Row): AssignmentSubmission => ({
  id: r.id,
  assignmentId: r.assignment_id,
  userId: r.user_id,
  content: r.content ?? "",
  url: r.url ?? null,
  status: r.status,
  score: r.score ?? null,
  feedback: r.feedback ?? null,
  submittedAt: r.submitted_at,
  gradedAt: r.graded_at ?? null,
});

const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));
const toCampaign = (r: Row): Campaign => ({
  id: r.id,
  slug: r.slug,
  title: r.title,
  headline: r.headline ?? null,
  shortDescription: r.short_description ?? null,
  description: r.description ?? null,
  category: r.category,
  coverImage: r.cover_image ?? null,
  videoUrl: r.video_url ?? null,
  tools: r.tools ?? [],
  startsOn: r.starts_on ?? null,
  endsOn: r.ends_on ?? null,
  registrationOpens: r.registration_opens ?? null,
  registrationCloses: r.registration_closes ?? null,
  sessionTime: r.session_time ?? null,
  deliveryFormat: r.delivery_format,
  location: r.location ?? null,
  capacity: r.capacity ?? null,
  audience: r.audience ?? [],
  outcomes: r.outcomes ?? [],
  benefits: r.benefits ?? [],
  activities: r.activities ?? [],
  faqs: Array.isArray(r.faqs) ? r.faqs : [],
  currency: r.currency ?? "NGN",
  price: num(r.price),
  earlyPrice: num(r.early_price),
  earlyDeadline: r.early_deadline ?? null,
  pricingNote: r.pricing_note ?? null,
  paymentInstructions: r.payment_instructions ?? null,
  whatsappUrl: r.whatsapp_url ?? null,
  showOnDashboard: !!r.show_on_dashboard,
  showBanner: !!r.show_banner,
  showOnHomepage: !!r.show_on_homepage,
  isFeatured: !!r.is_featured,
  visibility: r.visibility,
  status: r.status,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
  seatsTaken: Number(r.seats_taken ?? 0),
  currentPrice: Number(r.current_price ?? (r.early_price ?? r.price ?? 0)),
  registrationState: r.registration_state ?? "closed",
});
const fromCampaign = (c: CampaignInput): Row => ({
  slug: c.slug,
  title: c.title,
  headline: c.headline,
  short_description: c.shortDescription,
  description: c.description,
  category: c.category,
  cover_image: c.coverImage,
  video_url: c.videoUrl,
  tools: c.tools,
  starts_on: c.startsOn,
  ends_on: c.endsOn,
  registration_opens: c.registrationOpens,
  registration_closes: c.registrationCloses,
  session_time: c.sessionTime,
  delivery_format: c.deliveryFormat,
  location: c.location,
  capacity: c.capacity,
  audience: c.audience,
  outcomes: c.outcomes,
  benefits: c.benefits,
  activities: c.activities,
  faqs: c.faqs,
  currency: c.currency,
  price: c.price,
  early_price: c.earlyPrice,
  early_deadline: c.earlyDeadline,
  pricing_note: c.pricingNote,
  payment_instructions: c.paymentInstructions,
  whatsapp_url: c.whatsappUrl,
  show_on_dashboard: c.showOnDashboard,
  show_banner: c.showBanner,
  show_on_homepage: c.showOnHomepage,
  is_featured: c.isFeatured,
  visibility: c.visibility,
  status: c.status,
});
const toCampaignRegistration = (r: Row): CampaignRegistration => ({
  id: r.id,
  reference: r.reference,
  campaignId: r.campaign_id,
  userId: r.user_id ?? null,
  fullName: r.full_name,
  email: r.email,
  whatsapp: r.whatsapp,
  currentStatus: r.current_status,
  excelLevel: r.excel_level,
  powerbiLevel: r.powerbi_level,
  sqlLevel: r.sql_level,
  hasLaptop: !!r.has_laptop,
  goal: r.goal,
  heardFrom: r.heard_from ?? "",
  amountDue: Number(r.amount_due),
  currency: r.currency,
  status: r.status,
  payerReference: r.payer_reference ?? null,
  payerNote: r.payer_note ?? null,
  submittedAt: r.submitted_at ?? null,
  amountPaid: num(r.amount_paid),
  verifiedAt: r.verified_at ?? null,
  adminNote: r.admin_note ?? null,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});
const toCampaignDay = (r: Row): CampaignDay => ({
  id: r.id,
  campaignId: r.campaign_id,
  dayNumber: r.day_number,
  date: r.day_date ?? null,
  title: r.title,
  summary: r.summary ?? null,
  tasks: r.tasks ?? null,
  sessionUrl: r.session_url ?? null,
  recordingUrl: r.recording_url ?? null,
  resources: Array.isArray(r.resources) ? r.resources : [],
  unlocked: !!r.unlocked,
});
/** Postgres sends plain unique-violation text for a reused address; say it plainly. */
const campaignError = (e: unknown) =>
  e instanceof Error && /campaigns_slug_key|duplicate key/.test(e.message) ? new BackendError("Another campaign already uses that address. Change the URL slug.") : e;

const NO_REFERRALS: ReferralSettings = { enabled: false, reward: "", terms: null, programmeRateType: "percent", programmeRate: 0, challengeRateType: "percent", challengeRate: 0, currency: "NGN" };

const toReferralSettings = (r: Row): ReferralSettings => ({
  enabled: !!r.enabled,
  reward: r.reward ?? "",
  terms: r.terms ?? null,
  programmeRateType: r.programme_rate_type === "fixed" ? "fixed" : "percent",
  programmeRate: Number(r.programme_rate ?? 0),
  challengeRateType: r.challenge_rate_type === "fixed" ? "fixed" : "percent",
  challengeRate: Number(r.challenge_rate ?? 0),
  currency: r.currency ?? "NGN",
});

const toEarnings = (e: Row | null | undefined): ReferralEarnings => ({
  programmePaid: Number(e?.programmePaid ?? 0),
  programmeCount: Number(e?.programmeCount ?? 0),
  programmeEarned: Number(e?.programmeEarned ?? 0),
  challengePaid: Number(e?.challengePaid ?? 0),
  challengeCount: Number(e?.challengeCount ?? 0),
  challengeEarned: Number(e?.challengeEarned ?? 0),
  earned: Number(e?.earned ?? 0),
});

const toApplication = (r: Row): ProgrammeApplication => ({
  id: r.id,
  reference: r.reference,
  trackId: r.track_id,
  batchId: r.batch_id ?? null,
  batchLabel: r.batch_label ?? null,
  fullName: r.full_name,
  email: r.email,
  whatsapp: r.whatsapp,
  occupation: r.occupation,
  experience: r.experience,
  plan: r.payment_plan,
  heardFrom: r.heard_from ?? null,
  message: r.message ?? null,
  status: r.status,
  adminNote: r.admin_note ?? null,
  userId: r.user_id ?? null,
  agreedAmount: r.agreed_amount == null ? null : Number(r.agreed_amount),
  amountPaid: ((r.application_payments ?? []) as Row[]).reduce((n, p) => n + Number(p.amount), 0),
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const toCommunity = (r: Row): CommunitySettings => ({
  name: r.name,
  description: r.description,
  whatsappUrl: r.whatsapp_invite_url ?? null,
  welcomeMessage: r.welcome_message,
  buttonText: r.button_text,
  isActive: !!r.is_active,
});

/** An event as the database columns, with empty text turned into null. */
const eventRow = (i: EventInput) => {
  const t = (v: string | null) => (v && v.trim() ? v.trim() : null);
  return {
    title: i.title.trim(),
    slug: i.slug,
    event_type: i.eventType,
    short_description: t(i.shortDescription),
    description: t(i.description),
    learn_points: i.learnPoints.map((x) => x.trim()).filter(Boolean),
    cover_image: t(i.coverImage),
    start_datetime: i.startDatetime,
    end_datetime: i.endDatetime || null,
    timezone: i.timezone,
    venue: t(i.venue),
    format: i.format,
    meeting_url: t(i.meetingUrl),
    registration_url: t(i.registrationUrl),
    whatsapp_url: t(i.whatsappUrl),
    speaker_name: t(i.speakerName),
    speaker_title: t(i.speakerTitle),
    speaker_image: t(i.speakerImage),
    max_participants: i.maxParticipants,
    registration_required: i.registrationRequired,
    status: i.status,
    is_featured: i.isFeatured,
    series: t(i.series),
  };
};

/** A friendlier message for the one database error an admin can cause by hand. */
const eventError = (e: { code?: string; message: string }) =>
  new BackendError(e.code === "23505" ? "Another event already uses that web address. Change the address and save again." : e.message);

const toLesson = (r: Row): Lesson => ({
  id: r.id,
  courseId: r.course_id,
  moduleId: r.module_id,
  slug: r.slug,
  title: r.title,
  summary: r.summary ?? "",
  minutes: r.minutes,
  body: r.body_md ?? "",
  required: r.required,
  published: r.published,
  position: r.position,
  requiredExercises: r.required_exercises ?? [],
});

const toCourse = (r: Row): Course => ({
  id: r.id,
  format: r.format ?? "full",
  completionBadge: r.completion_badge ?? undefined,
  slug: r.slug,
  code: r.code,
  title: r.title,
  summary: r.summary,
  description: r.description,
  categoryId: r.category_id,
  difficulty: r.difficulty,
  difficultyMax: r.difficulty_max ?? undefined,
  durationWeeks: r.duration_weeks ?? undefined,
  thumbnail: r.thumbnail ?? undefined,
  faqs: r.faqs ?? [],
  archived: r.archived ?? false,
  discountLabel: r.discount_label ?? undefined,
  discountStart: r.discount_start ?? null,
  discountEnd: r.discount_end ?? null,
  level: r.level ?? 1,
  levelLabel: r.level_label,
  estimatedHours: r.estimated_hours ?? undefined,
  isFree: r.is_free,
  courseType: r.course_type ?? "free",
  access: r.access_type ?? "free",
  price: r.price === null || r.price === undefined ? null : Number(r.price),
  currency: r.currency ?? "NGN",
  discountPrice: r.discount_price === null || r.discount_price === undefined ? null : Number(r.discount_price),
  discountActive: r.discount_active ?? false,
  paymentStatus: r.payment_status ?? "active",
  deliveryType: r.delivery_type ?? "self_paced",
  enrollmentStatus: r.enrollment_status ?? "open",
  enrollmentStart: r.enrollment_start ?? null,
  enrollmentEnd: r.enrollment_end ?? null,
  communityAccess: r.community_access ?? false,
  instructorSupport: r.instructor_support ?? false,
  durationLabel: r.duration_label ?? undefined,
  publishedAt: r.published_at ?? null,
  overview: r.overview ?? undefined,
  audience: r.audience ?? [],
  outcomes: r.outcomes ?? [],
  included: r.included ?? [],
  projectPreviews: r.project_previews ?? [],
  instructor: r.instructor_name ? { name: r.instructor_name, title: r.instructor_title ?? "", bio: r.instructor_bio ?? "" } : undefined,
  professionalOutcome: r.professional_outcome ?? undefined,
  status: r.status,
  published: r.published,
  position: r.position,
  skills: r.skills ?? [],
  prerequisites: r.prerequisites ?? [],
  projectTitle: r.project_title ?? undefined,
  downloadsEnabled: r.downloads_enabled ?? false,
  certificate: {
    enabled: r.certificate_enabled,
    requireAllLessons: r.require_all_lessons,
    requireExercises: r.require_exercises,
    requireProject: r.require_project,
    requireModuleBadges: r.require_module_badges ?? false,
    passingScore: r.passing_score,
  },
  modules: ((r.course_modules ?? []) as Row[])
    .map(
      (m): Module => ({
        id: m.id,
        courseId: m.course_id,
        title: m.title,
        position: m.position,
        badge: m.badge_name ?? null,
        badgeCode: m.badge_code ?? null,
        skills: m.skills ?? [],
        topics: m.topics ?? [],
        lessons: ((m.lessons ?? []) as Row[]).map(toLesson).sort((a, b) => a.position - b.position),
      }),
    )
    .sort((a, b) => a.position - b.position),
});

const toCredential = (r: Row): Credential => ({
  id: r.id,
  credentialId: r.credential_id,
  userId: r.user_id,
  kind: r.kind,
  courseId: r.course_id ?? "",
  trackId: r.track_id ?? null,
  moduleId: r.module_id ?? null,
  projectId: r.project_id ?? null,
  badgeName: r.badge_name,
  courseTitle: r.course_title,
  moduleTitle: r.module_title ?? null,
  recipientName: r.recipient_name,
  skills: r.skills ?? [],
  issuedAt: r.issued_at,
  status: r.status,
  revokedReason: r.revoked_reason ?? null,
});

const toPracticeSubmission = (r: Row): PracticeSubmission => ({
  id: r.id,
  userId: r.user_id,
  projectId: r.project_id,
  workUrl: r.work_url,
  summary: r.summary,
  answers: r.answers ?? {},
  correct: r.correct,
  total: r.total,
  passed: r.passed,
  attempts: r.attempts,
  submittedAt: r.submitted_at,
  updatedAt: r.updated_at,
  reviewedAt: r.reviewed_at ?? null,
  reviewNote: r.review_note ?? null,
});

const toCertificate = (r: Row): Certificate => ({
  id: r.id,
  certificateId: r.certificate_id,
  source: r.source ?? "course",
  credentialId: r.credential_id ?? null,
  trackId: r.track_id ?? null,
  userId: r.user_id ?? null,
  courseId: r.course_id ?? null,
  recipientName: r.recipient_name,
  recipientEmail: r.recipient_email ?? null,
  certificateTitle: r.certificate_title ?? null,
  courseTitle: r.course_title,
  trainingType: r.training_type ?? "academy_course",
  certificateType: r.certificate_type ?? "completion",
  instructorName: r.instructor_name ?? null,
  description: r.description ?? null,
  startDate: r.start_date ?? null,
  completionDate: r.completion_date ?? null,
  issuedAt: r.issued_at,
  grade: r.grade ?? null,
  duration: r.duration ?? null,
  templateId: r.template_id ?? "classic",
  status: r.status,
  revokedAt: r.revoked_at ?? null,
  revokedReason: r.revoked_reason ?? null,
  replacedCertificateId: r.replaced_certificate_id ?? null,
  updatedAt: r.updated_at ?? r.issued_at,
});

const toAdminCertificate = (r: Row): AdminCertificate => ({ ...toCertificate(r.certificate), issuedBy: r.issued_by || null, replacedBy: r.replaced_by ?? null });

const toPublicCertificate = (r: Row): PublicCertificate => ({
  certificateId: r.certificate_id,
  credentialId: r.credential_id ?? null,
  recipientName: r.recipient_name,
  certificateTitle: r.certificate_title ?? null,
  courseTitle: r.course_title,
  trainingType: r.training_type,
  certificateType: r.certificate_type,
  instructorName: r.instructor_name ?? null,
  description: r.description ?? null,
  startDate: r.start_date ?? null,
  completionDate: r.completion_date ?? null,
  issuedAt: r.issued_at,
  grade: r.grade ?? null,
  duration: r.duration ?? null,
  templateId: r.template_id,
  status: r.status,
  revokedAt: r.revoked_at ?? null,
  replacedBy: r.replaced_by ?? null,
});

const toOrder = (r: Row): CertificateOrder => ({
  id: r.id,
  userId: r.user_id,
  courseId: r.course_id ?? null,
  trackId: r.track_id ?? null,
  credentialId: r.credential_id,
  currency: r.currency,
  amount: Number(r.amount),
  status: r.status,
  provider: r.provider ?? null,
  providerRef: r.provider_ref ?? null,
  note: r.note ?? null,
  createdAt: r.created_at,
  paidAt: r.paid_at ?? null,
});

/** The commercial fields of a track row, in the shape the course pages use. */
const toSales = (r: Row): CourseSalesFields => ({
  access: r.access_type ?? "free",
  courseType: r.access_type === "paid" ? "professional" : "free",
  price: r.price === null || r.price === undefined ? null : Number(r.price),
  currency: r.currency ?? "NGN",
  discountPrice: r.discount_price === null || r.discount_price === undefined ? null : Number(r.discount_price),
  discountActive: r.discount_active ?? false,
  discountLabel: r.discount_label ?? undefined,
  discountStart: r.discount_start ?? null,
  discountEnd: r.discount_end ?? null,
  paymentStatus: r.payment_status ?? "active",
  deliveryType: r.delivery_type ?? "self_paced",
  enrollmentStatus: r.enrollment_status ?? "open",
  enrollmentStart: r.enrollment_start ?? null,
  enrollmentEnd: r.enrollment_end ?? null,
  communityAccess: r.community_access ?? false,
  instructorSupport: r.instructor_support ?? false,
  durationLabel: r.duration_label ?? undefined,
  overview: r.overview ?? undefined,
  audience: r.audience ?? [],
  included: r.included ?? [],
  projectPreviews: r.project_previews ?? [],
  instructor: r.instructor_name ? { name: r.instructor_name, title: r.instructor_title ?? "", bio: r.instructor_bio ?? "" } : undefined,
  professionalOutcome: r.professional_outcome ?? undefined,
  allowInstalments: r.instalments_enabled ?? false,
  firstPercent: r.first_percent ?? 50,
  secondDueDays: r.second_due_days ?? 30,
  // Undefined until migration 0029 adds the column, so saving leaves it alone.
  minAttendance: r.min_attendance,
});

const toAccount = (r: Row): PaymentAccount => ({
  id: r.id,
  label: r.label,
  bankName: r.bank_name ?? null,
  accountName: r.account_name ?? null,
  accountNumber: r.account_number ?? null,
  instructions: r.instructions ?? null,
  currency: r.currency ?? "NGN",
  active: r.active ?? true,
  position: r.position ?? 0,
});

const toPayment = (r: Row): OrderPayment => ({
  id: r.id,
  orderId: r.order_id,
  part: r.part,
  amount: Number(r.amount),
  currency: r.currency,
  dueAt: r.due_at ?? null,
  status: r.status,
  accountLabel: r.account_label ?? null,
  reference: r.reference,
  payerName: r.payer_name ?? null,
  paidOn: r.paid_on ?? null,
  proofPath: r.proof_path ?? null,
  note: r.note ?? null,
  rejectedReason: r.rejected_reason ?? null,
  source: r.source ?? "student",
  confirmedAt: r.confirmed_at ?? null,
  createdAt: r.created_at,
});

const toCourseOrder = (r: Row): CourseOrder => ({
  id: r.id,
  courseId: r.course_id ?? null,
  trackId: r.track_id ?? null,
  currency: r.currency,
  listAmount: Number(r.list_amount),
  amount: Number(r.amount),
  status: r.status,
  createdAt: r.created_at,
  paidAt: r.paid_at ?? null,
});

const toPrice = (r: Row): CertificatePrice => ({ kind: r.kind ?? "course", currency: r.currency, amount: Number(r.amount), active: r.active, position: r.position });

const toAttempt = (r: Row): AttemptResult => ({
  id: r.id,
  score: r.score,
  passed: r.passed,
  correct: r.correct,
  total: r.total,
  submittedAt: r.submitted_at,
});

const toSubmission = (r: Row): ProjectSubmission => ({
  id: r.id,
  projectId: r.project_id,
  userId: r.user_id,
  content: r.content,
  url: r.url ?? "",
  status: r.status,
  submittedAt: r.submitted_at,
  feedback: r.feedback ?? null,
});

const toProject = (r: Row): ProjectDef => ({
  id: r.id,
  courseId: r.course_id,
  title: r.title,
  required: r.required,
  summary: r.summary,
  brief: r.brief_md,
  tasks: r.tasks ?? [],
  datasets: r.datasets ?? [],
  rubric: r.rubric ?? [],
});

const LESSON_LIST_COLUMNS = "id, course_id, module_id, slug, title, summary, minutes, required, published, position, required_exercises";

export function createSupabaseBackend(url: string, anonKey: string): Backend {
  const sb: SupabaseClient = createClient(url, anonKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  });

  // ---- course overview videos: private storage, read through short-lived signed links ----
  const VIDEO_BUCKET = "course-videos";
  async function signedUrl(path: string | null | undefined, seconds = 6 * 3600): Promise<string | null> {
    if (!path) return null;
    const { data, error } = await sb.storage.from(VIDEO_BUCKET).createSignedUrl(path, seconds);
    return error ? null : data.signedUrl;
  }
  async function toAdminVideo(row: Row): Promise<CourseVideoAdmin> {
    return {
      courseId: row.course_id,
      title: row.title,
      description: row.description ?? "",
      source: row.source,
      videoUrl: row.video_url ?? null,
      storagePath: row.storage_path ?? null,
      thumbnailPath: row.thumbnail_path ?? null,
      mimeType: row.mime_type ?? null,
      sizeBytes: row.size_bytes ?? null,
      durationSeconds: row.duration_seconds ?? null,
      status: row.status,
      updatedAt: row.updated_at,
      publishedAt: row.published_at ?? null,
      previewUrl: row.source === "upload" ? await signedUrl(row.storage_path, 3600) : null,
      thumbnailUrl: await signedUrl(row.thumbnail_path, 3600),
    };
  }
  /** Why a video cannot be saved or published yet, or null when it is fine. */
  function videoProblem(v: Pick<CourseVideoInput, "title" | "description" | "source" | "videoUrl" | "storagePath" | "status">): string | null {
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
  async function videoMaxMb(): Promise<number> {
    const { data } = await sb.from("site_settings").select("course_video_max_mb").eq("id", 1).maybeSingle();
    return Number((data as Row | null)?.course_video_max_mb) || DEFAULT_VIDEO_MAX_MB;
  }

  /** A published video row as something a page can play, or null when its link or file can't be used. */
  async function playable(row: Row): Promise<CourseVideoPublic | null> {
    const poster = await signedUrl(row.thumbnail_path);
    const durationSeconds = row.duration_seconds ?? null;
    if (row.source === "url") {
      const parsed = parseVideoUrl(String(row.video_url ?? ""));
      return parsed.ok ? { title: row.title, description: row.description ?? "", kind: parsed.value.kind, src: parsed.value.src, poster, durationSeconds } : null;
    }
    const src = await signedUrl(row.storage_path);
    return src ? { title: row.title, description: row.description ?? "", kind: "file", src, poster, durationSeconds } : null;
  }

  let cached: { id: string; user: User } | null = null;
  async function toUser(u: SbUser | null | undefined): Promise<User | null> {
    if (!u) return (cached = null);
    if (cached?.id === u.id) return cached.user;
    const { data } = await sb.from("profiles").select("full_name, role").eq("id", u.id).maybeSingle();
    const user: User = {
      id: u.id,
      email: u.email ?? "",
      fullName: data?.full_name || (u.user_metadata?.full_name as string) || "",
      role: (data?.role as Role) ?? "student",
    };
    cached = { id: u.id, user };
    return user;
  }
  /** Lesson text for a course, from the database function that checks the caller may read it. */
  async function loadBodies(courseId: string): Promise<Map<string, string>> {
    const { data, error } = await sb.rpc("get_course_bodies", { p_course_id: courseId });
    if (!error) return new Map(((data ?? []) as Row[]).map((r) => [r.lesson_id as string, r.body_md as string]));
    // Before the access migration has been applied, the table could still be read directly.
    if (error.code === "PGRST202" || error.code === "42883") {
      const direct = await sb.from("lessons").select("id, body_md").eq("course_id", courseId);
      if (!direct.error) return new Map(((direct.data ?? []) as Row[]).map((r) => [r.id as string, r.body_md as string]));
    }
    return new Map();
  }

  async function requireUserId() {
    const { data } = await sb.auth.getSession();
    const id = data.session?.user.id;
    if (!id) throw new BackendError("Please sign in first.");
    return id;
  }

  const backend: Backend = {
    mode: "supabase",

    async getUser() {
      const { data } = await sb.auth.getSession();
      return toUser(data.session?.user);
    },
    onAuthChange(cb) {
      const { data } = sb.auth.onAuthStateChange((_event, session) => {
        cached = null;
        // Don't call Supabase inside this callback directly (it can deadlock); defer it.
        setTimeout(() => void toUser(session?.user).then(cb), 0);
      });
      return () => data.subscription.unsubscribe();
    },
    async signUp({ fullName, email, password }) {
      const res = await sb.auth.signUp({
        email: email.trim(),
        password,
        options: { data: { full_name: fullName.trim() }, emailRedirectTo: `${window.location.origin}/dashboard` },
      });
      if (res.error) throw new BackendError(res.error.message);
      return { needsConfirmation: !res.data.session };
    },
    async signIn(email, password) {
      const res = await sb.auth.signInWithPassword({ email: email.trim(), password });
      if (res.error) throw new BackendError(res.error.message === "Invalid login credentials" ? "That email and password don't match." : res.error.message);
    },
    async signOut() {
      await sb.auth.signOut();
      cached = null;
    },
    async requestPasswordReset(email) {
      const res = await sb.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/update-password` });
      if (res.error) throw new BackendError(res.error.message);
    },
    async updatePassword(password) {
      const res = await sb.auth.updateUser({ password });
      if (res.error) throw new BackendError(res.error.message);
    },
    async updateProfile({ fullName }) {
      const id = await requireUserId();
      check(await sb.from("profiles").update({ full_name: fullName.trim() }).eq("id", id));
      cached = null;
    },

    async getPublicProfileSettings() {
      const id = await requireUserId();
      const r = check(
        await sb.from("profiles").select("public_slug, profile_public, headline").eq("id", id).maybeSingle(),
      ) as Row | null;
      return { isPublic: Boolean(r?.profile_public), slug: r?.public_slug ?? "", headline: r?.headline ?? "" };
    },
    async savePublicProfileSettings({ isPublic, slug, headline }) {
      check(await sb.rpc("set_public_profile", { p_public: isPublic, p_slug: slug, p_headline: headline }));
    },
    async getPublicProfile(slug) {
      return (check(await sb.rpc("public_profile", { p_slug: slug })) as PublicProfile | null) ?? null;
    },

    async listCourses(opts) {
      let q = sb.from("courses").select(`*, course_modules(*, lessons(${LESSON_LIST_COLUMNS}))`).order("position");
      if (!opts?.includeUnpublished) q = q.eq("published", true);
      return (check(await q) as Row[]).map(toCourse);
    },
    async getCourse(slug, opts) {
      let q = sb.from("courses").select(`*, course_modules(*, lessons(${LESSON_LIST_COLUMNS}))`).eq("slug", slug);
      if (!opts?.includeUnpublished) q = q.eq("published", true);
      const row = check(await q.maybeSingle()) as Row | null;
      if (!row) return null;
      const course = toCourse(row);
      // Lesson text comes only from get_course_bodies, which the database answers only for free courses, enrolled learners and admins.
      const bodies = await loadBodies(course.id);
      for (const m of course.modules) for (const l of m.lessons) l.body = bodies.get(l.id) ?? "";
      return course;
    },
    async getCourseVideo(courseId) {
      // A video problem must never break the course page, so any failure just means "no video".
      const { data, error } = await sb.from("course_videos").select("*").eq("course_id", courseId).eq("status", "published").maybeSingle();
      if (error || !data) return null;
      const row = data as Row;
      const poster = await signedUrl(row.thumbnail_path);
      let video: Omit<CourseVideoPublic, "poster"> | null = null;
      if (row.source === "url") {
        const parsed = parseVideoUrl(String(row.video_url ?? ""));
        if (parsed.ok) video = { title: row.title, description: row.description ?? "", kind: parsed.value.kind, src: parsed.value.src };
      } else {
        const src = await signedUrl(row.storage_path);
        if (src) video = { title: row.title, description: row.description ?? "", kind: "file", src };
      }
      return video ? { ...video, poster } : null;
    },
    async getLessonVideo(lessonId) {
      // Row-level security returns the video only while it is published and this learner may read the lesson.
      // Any failure just means "no video", so the written lesson is never held up.
      const { data, error } = await sb.from("lesson_videos").select("*").eq("lesson_id", lessonId).eq("status", "published").maybeSingle();
      if (error || !data) return null;
      return playable(data as Row);
    },
    async getAssessment(courseId, moduleId) {
      let q = sb.from("assessments").select("*, assessment_questions(id, prompt, options, position)").eq("course_id", courseId);
      q = moduleId ? q.eq("kind", "module").eq("module_id", moduleId) : q.eq("kind", "final");
      const row = check(await q.maybeSingle()) as Row | null;
      if (!row) return null;
      return {
        id: row.id,
        courseId: row.course_id,
        kind: row.kind,
        moduleId: row.module_id ?? null,
        title: row.title,
        passingScore: row.passing_score,
        questions: ((row.assessment_questions ?? []) as Row[]).sort((a, b) => a.position - b.position).map((q) => ({ id: q.id, prompt: q.prompt, options: q.options })),
      };
    },
    async getProject(courseId) {
      const row = check(await sb.from("projects").select("*").eq("course_id", courseId).limit(1).maybeSingle()) as Row | null;
      return row ? toProject(row) : null;
    },

    async listEnrollments() {
      const { data } = await sb.auth.getSession();
      if (!data.session) return [];
      // Always filter to the signed-in user: row-level security also lets admins read everyone's rows.
      return (check(await sb.from("enrollments").select("*").eq("user_id", data.session.user.id)) as Row[]).map((r) => ({
        courseId: r.course_id,
        enrolledAt: r.enrolled_at,
        completedAt: r.completed_at,
        lastLessonId: r.last_lesson_id,
        lastActiveAt: r.last_active_at ?? r.enrolled_at,
        source: r.source ?? "free",
      }));
    },
    async enroll(courseId) {
      const id = await requireUserId();
      // Paid courses can't be self-enrolled: an enrolment that already exists is left alone, and the database refuses a new one.
      const have = check(await sb.from("enrollments").select("course_id").eq("user_id", id).eq("course_id", courseId).maybeSingle()) as Row | null;
      if (have) return;
      check(await sb.from("enrollments").insert({ user_id: id, course_id: courseId }));
    },
    async setLastLesson(courseId, lessonId) {
      const { data } = await sb.auth.getSession();
      const id = data.session?.user.id;
      if (!id) return;
      await sb.from("enrollments").update({ last_lesson_id: lessonId }).eq("user_id", id).eq("course_id", courseId);
    },
    async removeCourse(courseId) {
      await requireUserId();
      check(await sb.rpc("remove_course", { p_course_id: courseId }));
    },
    async applyInactivityResets() {
      const { data } = await sb.auth.getSession();
      if (!data.session) return [];
      const rows = check(await sb.rpc("apply_inactivity_resets")) as unknown;
      return Array.isArray(rows) ? rows.map((r) => (typeof r === "string" ? r : String(Object.values(r as Row)[0]))) : [];
    },
    async getProgress(courseId) {
      const { data } = await sb.auth.getSession();
      if (!data.session) return { completedLessons: [], completedExercises: [] };
      const [lessons, exercises] = await Promise.all([
        sb.from("lesson_progress").select("lesson_id").eq("user_id", data.session.user.id).eq("course_id", courseId),
        sb.from("exercise_completions").select("exercise_id").eq("user_id", data.session.user.id).eq("course_id", courseId),
      ]);
      return {
        completedLessons: (check(lessons) as Row[]).map((r) => r.lesson_id),
        completedExercises: (check(exercises) as Row[]).map((r) => r.exercise_id),
      };
    },
    async setLessonComplete(courseId, lessonId, done) {
      const id = await requireUserId();
      await backend.enroll(courseId);
      if (done)
        check(await sb.from("lesson_progress").upsert({ user_id: id, lesson_id: lessonId, course_id: courseId }, { onConflict: "user_id,lesson_id", ignoreDuplicates: true }));
      else check(await sb.from("lesson_progress").delete().eq("user_id", id).eq("lesson_id", lessonId));
    },
    async recordExercise(courseId, lessonId, exerciseId) {
      const id = await requireUserId();
      await backend.enroll(courseId);
      check(
        await sb
          .from("exercise_completions")
          .upsert({ user_id: id, exercise_id: exerciseId, lesson_id: lessonId, course_id: courseId }, { onConflict: "user_id,exercise_id", ignoreDuplicates: true }),
      );
    },
    async submitAssessment(assessmentId, answers) {
      return toAttempt(check(await sb.rpc("submit_assessment", { p_assessment_id: assessmentId, p_answers: answers })) as Row);
    },
    async listAttempts(assessmentId) {
      const { data } = await sb.auth.getSession();
      if (!data.session) return [];
      return (check(await sb.from("assessment_attempts").select("*").eq("user_id", data.session.user.id).eq("assessment_id", assessmentId).order("submitted_at")) as Row[]).map(toAttempt);
    },
    async getSubmission(projectId) {
      const { data } = await sb.auth.getSession();
      if (!data.session) return null;
      const row = check(await sb.from("project_submissions").select("*").eq("user_id", data.session.user.id).eq("project_id", projectId).maybeSingle()) as Row | null;
      return row ? toSubmission(row) : null;
    },
    async submitProject(projectId, { content, url }) {
      return toSubmission(check(await sb.rpc("submit_project", { p_project_id: projectId, p_content: content, p_url: url })) as Row);
    },

    async claimModuleBadge(moduleId) {
      return toCredential(check(await sb.rpc("claim_module_badge", { p_module_id: moduleId })) as Row);
    },
    async issueCourseCredential(courseId) {
      return toCredential(check(await sb.rpc("issue_course_credential", { p_course_id: courseId })) as Row);
    },
    async issueTrackCredential(trackId) {
      return toCredential(check(await sb.rpc("issue_track_credential", { p_track_id: trackId })) as Row);
    },
    async listMyCredentials() {
      const { data } = await sb.auth.getSession();
      if (!data.session) return [];
      const creds = (check(await sb.from("credentials").select("*").eq("user_id", data.session.user.id).order("issued_at", { ascending: false })) as Row[]).map(
        toCredential,
      );
      // Project badges show the learner's work and whether it was reviewed.
      if (!creds.some((c) => c.kind === "project_badge")) return creds;
      const subs = await backend.listMyPracticeSubmissions();
      return creds.map((c) => {
        const s = c.kind === "project_badge" ? subs.find((x) => x.projectId === c.projectId) : undefined;
        return s ? { ...c, workUrl: s.workUrl, reviewed: !!s.reviewedAt } : c;
      });
    },
    async verifyCredential(credentialId) {
      const r = (check(await sb.rpc("verify_credential", { p_credential_id: credentialId })) as Row[])?.[0];
      return r
        ? {
            credentialId: r.credential_id,
            kind: r.kind,
            badgeName: r.badge_name,
            courseId: r.course_id ?? "",
            trackId: r.track_id ?? null,
            courseTitle: r.course_title,
            moduleTitle: r.module_title ?? null,
            recipientName: r.recipient_name,
            skills: r.skills ?? [],
            issuedAt: r.issued_at,
            status: r.status,
            projectId: r.project_id ?? null,
            workUrl: r.work_url ?? null,
            reviewed: !!r.reviewed,
          }
        : null;
    },

    async getPracticeSubmission(projectId) {
      const { data } = await sb.auth.getSession();
      if (!data.session) return null;
      const r = check(await sb.from("practice_submissions").select("*").eq("user_id", data.session.user.id).eq("project_id", projectId).maybeSingle()) as Row | null;
      return r ? toPracticeSubmission(r) : null;
    },
    async listMyPracticeSubmissions() {
      const { data } = await sb.auth.getSession();
      if (!data.session) return [];
      return (check(await sb.from("practice_submissions").select("*").eq("user_id", data.session.user.id).order("updated_at", { ascending: false })) as Row[]).map(
        toPracticeSubmission,
      );
    },
    async submitPracticeProject({ projectId, workUrl, summary, answers }) {
      const r = check(await sb.rpc("submit_practice_project", { p_project_id: projectId, p_work_url: workUrl, p_summary: summary, p_answers: answers })) as Row;
      return { passed: r.passed, correct: r.correct, total: r.total, results: r.results ?? {}, credentialId: r.credentialId ?? null } satisfies PracticeResult;
    },

    // Card payment through Paystack, via the certificate-checkout and certificate-verify Edge Functions.
    paymentsEnabled: true,
    async startCheckout(orderId, returnUrl) {
      const { data, error } = await sb.functions.invoke("certificate-checkout", { body: { orderId, returnUrl } });
      if (error) throw new BackendError(await functionError(error, "Couldn't start the payment."));
      return (data as { url: string }).url;
    },
    async confirmPayment(reference) {
      const { data, error } = await sb.functions.invoke("certificate-verify", { body: { reference } });
      if (error) throw new BackendError(await functionError(error, "Couldn't confirm the payment."));
      return toCertificate((data as { certificate: Row }).certificate);
    },
    async startCourseOrder(courseId) {
      return toCourseOrder(check(await sb.rpc("start_course_order", { p_course_id: courseId })) as Row);
    },
    async listMyCourseOrders() {
      const { data } = await sb.auth.getSession();
      if (!data.session) return [];
      return (check(await sb.from("course_orders").select("*").eq("user_id", data.session.user.id).order("created_at", { ascending: false })) as Row[]).map(toCourseOrder);
    },
    async startCourseCheckout(orderId, returnUrl) {
      const { data, error } = await sb.functions.invoke("certificate-checkout", { body: { orderId, returnUrl, kind: "course" } });
      if (error) throw new BackendError(await functionError(error, "Couldn't start the payment."));
      return (data as { url: string }).url;
    },
    async confirmCoursePayment(reference) {
      const { data, error } = await sb.functions.invoke("certificate-verify", { body: { reference } });
      if (error) throw new BackendError(await functionError(error, "Couldn't confirm the payment."));
      const d = data as { courseId?: string | null; trackId?: string | null };
      if (!d.courseId && !d.trackId) throw new BackendError("That payment isn't for a course or programme.");
      return { courseId: d.courseId ?? null, trackId: d.trackId ?? null };
    },
    async getTrackingSettings() {
      const { data, error } = await sb.from("site_settings").select("ga4_id, google_ads_id, meta_pixel_id").eq("id", 1).maybeSingle();
      if (error || !data) return { ga4Id: null, googleAdsId: null, metaPixelId: null } satisfies TrackingSettings;
      return { ga4Id: data.ga4_id ?? null, googleAdsId: data.google_ads_id ?? null, metaPixelId: data.meta_pixel_id ?? null } satisfies TrackingSettings;
    },
    async getPaymentSettings() {
      const { data, error } = await sb.from("payment_settings").select("*").eq("id", 1).maybeSingle();
      // A database without the manual-payment migration keeps taking card payments.
      if (error || !data) return { mode: "paystack", proofRequired: true, instructions: null };
      return { mode: data.mode, proofRequired: data.proof_required, instructions: data.instructions ?? null };
    },
    async listPaymentAccounts() {
      return (check(await sb.from("payment_accounts").select("*").eq("active", true).order("position").order("created_at")) as Row[]).map(toAccount);
    },
    async startManualOrder(kind, id, plan) {
      const orderId = check(await sb.rpc("start_manual_order", { p_kind: kind, p_id: id, p_plan: plan })) as string;
      const order = check(await sb.from("course_orders").select("*").eq("id", orderId).single()) as Row;
      const payments = check(await sb.from("order_payments").select("*").eq("order_id", orderId).order("part")) as Row[];
      return { order: toCourseOrder(order), payments: payments.map(toPayment) };
    },
    async listMyManualOrders() {
      const { data } = await sb.auth.getSession();
      if (!data.session) return [];
      const payments = (check(await sb.from("order_payments").select("*").eq("user_id", data.session.user.id).order("part")) as Row[]).map(toPayment);
      if (!payments.length) return [];
      const orders = check(await sb.from("course_orders").select("*").in("id", [...new Set(payments.map((p) => p.orderId))]).order("created_at", { ascending: false })) as Row[];
      return orders.map((o) => ({ order: toCourseOrder(o), payments: payments.filter((p) => p.orderId === o.id) }));
    },
    async submitPayment({ paymentId, accountId, payerName, paidOn, note, proof }) {
      const uid = await requireUserId();
      let path: string | null = null;
      if (proof) {
        if (proof.size > 5 * 1024 * 1024) throw new BackendError("The receipt must be 5 MB or smaller.");
        path = `${uid}/${paymentId}-${Date.now()}-${proof.name.replace(/[^A-Za-z0-9._-]/g, "_")}`;
        const up = await sb.storage.from("payment-proofs").upload(path, proof, { contentType: proof.type || undefined });
        if (up.error) throw new BackendError(up.error.message);
      }
      check(await sb.rpc("submit_payment", { p_payment_id: paymentId, p_account_id: accountId, p_payer_name: payerName, p_paid_on: paidOn || null, p_proof_path: path, p_note: note }));
    },
    async listProgrammeSales() {
      // Tolerates a database that hasn't had the programme migration yet: the site's built-in defaults apply.
      const { data, error } = await sb.from("tracks").select("*");
      if (error) return {};
      return Object.fromEntries((data as Row[]).filter((r) => r.access_type !== undefined).map((r) => [r.id as string, toSales(r)]));
    },
    async listMyProgrammes() {
      const { data } = await sb.auth.getSession();
      if (!data.session) return [];
      const res = await sb.from("programme_enrollments").select("*").eq("user_id", data.session.user.id);
      if (res.error) return [];
      return (res.data as Row[]).map((r) => ({ trackId: r.track_id, enrolledAt: r.enrolled_at, source: r.source, batchId: r.batch_id ?? null }));
    },
    async startProgrammePurchase(trackId) {
      return toCourseOrder(check(await sb.rpc("start_programme_purchase", { p_track_id: trackId })) as Row);
    },
    async claimProgrammeCertificate(trackId) {
      return toCertificate(check(await sb.rpc("claim_programme_certificate", { p_track_id: trackId })) as Row);
    },
    async listCertificatePrices(kind = "course") {
      return (check(await sb.from("certificate_prices").select("*").eq("kind", kind).eq("active", true).order("position")) as Row[]).map(toPrice);
    },
    async startProgrammeOrder(trackId, currency) {
      return toOrder(check(await sb.rpc("start_programme_order", { p_track_id: trackId, p_currency: currency })) as Row);
    },
    async startCertificateOrder(courseId, currency) {
      return toOrder(check(await sb.rpc("start_certificate_order", { p_course_id: courseId, p_currency: currency })) as Row);
    },
    async listMyOrders() {
      const { data } = await sb.auth.getSession();
      if (!data.session) return [];
      return (check(await sb.from("certificate_orders").select("*").eq("user_id", data.session.user.id).order("created_at", { ascending: false })) as Row[]).map(toOrder);
    },
    async listMyCertificates() {
      const { data } = await sb.auth.getSession();
      if (!data.session) return [];
      return (check(await sb.from("certificates").select("*").eq("user_id", data.session.user.id).order("issued_at", { ascending: false })) as Row[]).map(toCertificate);
    },
    async getMyCertificate(certificateId) {
      const { data } = await sb.auth.getSession();
      if (!data.session) return null;
      const row = check(await sb.from("certificates").select("*").eq("user_id", data.session.user.id).eq("certificate_id", certificateId).maybeSingle()) as Row | null;
      return row ? toCertificate(row) : null;
    },
    async verifyCertificate(certificateId) {
      const r = (check(await sb.rpc("verify_certificate", { p_certificate_id: certificateId })) as Row[])?.[0];
      return r ? toPublicCertificate(r) : null;
    },
    async recordCertificateDownload(certificateId) {
      check(await sb.rpc("record_certificate_download", { p_certificate_id: certificateId }));
    },

    /* ---------- community and events ---------- */
    async getCommunity() {
      const r = (check(await sb.rpc("get_community")) as Row[])?.[0];
      return r ? { name: r.name, description: r.description, whatsappUrl: r.whatsapp_invite_url, welcomeMessage: r.welcome_message, buttonText: r.button_text } : null;
    },
    async trackCommunityClick(source) {
      // Counting must never get in the way of the button.
      await sb.rpc("track_community_click", { p_source: source }).then(
        () => undefined,
        () => undefined,
      );
    },
    async listCampaigns() {
      return (check(await sb.rpc("list_public_campaigns")) as Row[]).map(toCampaign);
    },
    async getCampaign(slug) {
      const row = check(await sb.rpc("get_campaign", { p_slug: slug })) as Row | null;
      return row ? toCampaign(row) : null;
    },
    async registerForCampaign(slug, i) {
      return check(
        await sb.rpc("register_for_campaign", {
          p_slug: slug, p_full_name: i.fullName, p_email: i.email, p_whatsapp: i.whatsapp, p_current_status: i.currentStatus,
          p_excel: i.excelLevel, p_powerbi: i.powerbiLevel, p_sql: i.sqlLevel, p_has_laptop: i.hasLaptop, p_goal: i.goal, p_heard_from: i.heardFrom,
        }),
      ) as CampaignTicket;
    },
    async lookupCampaignRegistration(reference, email) {
      return (check(await sb.rpc("lookup_campaign_registration", { p_reference: reference, p_email: email })) as CampaignTicket | null) ?? null;
    },
    async submitCampaignPayment(reference, email, payerReference, note) {
      return check(await sb.rpc("submit_campaign_payment", { p_reference: reference, p_email: email, p_payer_reference: payerReference, p_note: note })) as CampaignTicket;
    },
    async listMyCampaignRegistrations() {
      return (check(await sb.rpc("my_campaign_registrations")) as CampaignTicket[]) ?? [];
    },
    async getCampaignOutline(slug) {
      return ((check(await sb.rpc("campaign_outline", { p_slug: slug })) as Row[]) ?? []).map((r) => ({
        dayNumber: r.day_number, date: r.day_date ?? null, title: r.title, summary: r.summary ?? null,
      }));
    },
    async getCampaignRoom(slug) {
      return check(await sb.rpc("campaign_room", { p_slug: slug })) as CampaignRoom;
    },
    async setCampaignDayDone(dayId, done) {
      check(await sb.rpc("set_campaign_day_done", { p_day: dayId, p_done: done }));
    },
    async trackCampaign(campaignId, kind) {
      try {
        await sb.rpc("track_campaign", { p_campaign: campaignId, p_kind: kind });
      } catch {
        /* counting must never get in the way */
      }
    },
    async listEvents() {
      return (check(await sb.rpc("list_public_events")) as Row[]).map((r) => toEvent(r));
    },
    async getEvent(slug) {
      return (await backend.listEvents()).find((e) => e.slug === slug) ?? null;
    },
    async registerForEvent(eventId, input) {
      return toRegistration(
        check(await sb.rpc("register_for_event", { p_event_id: eventId, p_full_name: input.fullName, p_email: input.email, p_phone: input.phone })) as Row,
      );
    },
    async revealEventLink(eventId, email) {
      return (check(await sb.rpc("reveal_event_link", { p_event_id: eventId, p_email: email ?? null })) as string | null) ?? null;
    },
    async listMyRegistrations() {
      const { data } = await sb.auth.getSession();
      if (!data.session) return [];
      return (check(await sb.from("academy_event_registrations").select("*").eq("user_id", data.session.user.id).eq("registration_status", "registered")) as Row[]).map(toRegistration);
    },
    async cancelMyRegistration(eventId) {
      check(await sb.rpc("cancel_my_registration", { p_event_id: eventId }));
    },

    async listProgrammeBatches(trackId) {
      const rows = check(await sb.from("programme_batches").select("*").eq("track_id", trackId).eq("status", "open").order("starts_on", { ascending: true, nullsFirst: false })) as Row[];
      const today = new Date().toISOString().slice(0, 10);
      const open = rows.filter((r) => !r.apply_by || r.apply_by >= today);
      const taken = await Promise.all(open.map(async (r) => Number(check(await sb.rpc("batch_seats_taken", { p_batch: r.id })) ?? 0)));
      return open.map((r, i) => toBatch(r, taken[i]));
    },
    async submitProgrammeApplication(input) {
      return check(
        await sb.rpc("submit_programme_application", {
          p_track_id: input.trackId,
          p_batch_id: input.batchId,
          p_full_name: input.fullName,
          p_email: input.email,
          p_whatsapp: input.whatsapp,
          p_occupation: input.occupation,
          p_experience: input.experience,
          p_plan: input.plan,
          p_heard_from: input.heardFrom,
          p_message: input.message,
        }),
      ) as ApplicationReceipt;
    },

    async getReferralSettings() {
      // Tolerates a database without the referral tables yet: the programme simply stays off.
      const { data, error } = await sb.from("referral_settings").select("*").eq("id", 1).maybeSingle();
      if (error || !data) return { ...NO_REFERRALS };
      return toReferralSettings(data);
    },
    async getMyReferrals() {
      const r = check(await sb.rpc("get_my_referrals")) as Row;
      const people = ((r.people ?? []) as Row[]).map((p) => ({
        firstName: p.firstName,
        status: p.status,
        earned: Number(p.earned ?? 0),
        paidOut: Number(p.paidOut ?? 0),
        rewardPaid: !!p.rewardPaid,
        joinedAt: p.joinedAt,
      }));
      const a = r.account as Row | null | undefined;
      // Before the referrer accounts exist in the database, everyone with a code counts as approved.
      const account: ReferrerAccount | null = a
        ? { status: a.status, bankName: a.bankName ?? null, accountName: a.accountName ?? null, accountNumber: a.accountNumber ?? null, phone: a.phone ?? null, adminNote: a.adminNote ?? null, appliedAt: a.appliedAt }
        : r.code && !("account" in r)
          ? { status: "approved", bankName: null, accountName: null, accountNumber: null, phone: null, adminNote: null, appliedAt: new Date().toISOString() }
          : null;
      return { code: r.code ?? null, account, people, earned: Number(r.earned ?? 0), paidOut: Number(r.paidOut ?? 0) } as MyReferrals;
    },
    async claimReferral(code) {
      await sb.rpc("claim_referral", { p_code: code });
    },
    async attachApplicationReferral(reference, email, code) {
      await sb.rpc("attach_application_referral", { p_reference: reference, p_email: email, p_code: code });
    },
    async applyAsReferrer(i) {
      return check(await sb.rpc("apply_as_referrer", { p_bank_name: i.bankName, p_account_name: i.accountName, p_account_number: i.accountNumber, p_phone: i.phone })) as ReferrerStatus;
    },
    async checkReferralCode(code) {
      const { data, error } = await sb.rpc("check_referral_code", { p_code: code });
      return error ? null : ((data as string | null) ?? null);
    },
    async attachCampaignReferral(reference, email, code) {
      await sb.rpc("attach_campaign_referral", { p_reference: reference, p_email: email, p_code: code });
    },

    async getClassroom(trackId) {
      const { data } = await sb.auth.getSession();
      const uid = data.session?.user.id;
      if (!uid) throw new BackendError("Please sign in first.");
      const mine = check(await sb.from("programme_enrollments").select("batch_id").eq("user_id", uid).eq("track_id", trackId).maybeSingle()) as Row | null;
      const batchRow = mine?.batch_id ? (check(await sb.from("programme_batches").select("*").eq("id", mine.batch_id).maybeSingle()) as Row | null) : null;
      const [sessions, announcements, assignments] = await Promise.all([
        sb.from("programme_sessions").select("*").eq("track_id", trackId).order("starts_at"),
        sb.from("programme_announcements").select("*").eq("track_id", trackId).order("created_at", { ascending: false }),
        sb.from("programme_assignments").select("*").eq("track_id", trackId).eq("published", true).order("due_at", { ascending: true, nullsFirst: false }),
      ]);
      const sessionRows = check(sessions) as Row[];
      const assignmentRows = check(assignments) as Row[];
      const [subs, marks] = await Promise.all([
        assignmentRows.length ? sb.from("assignment_submissions").select("*").eq("user_id", uid).in("assignment_id", assignmentRows.map((a) => a.id)) : Promise.resolve({ data: [], error: null }),
        sessionRows.length ? sb.from("session_attendance").select("session_id, status").eq("user_id", uid).in("session_id", sessionRows.map((x) => x.id)) : Promise.resolve({ data: [], error: null }),
      ]);
      const subRows = check(subs) as Row[];
      return {
        batch: batchRow ? toBatch(batchRow) : null,
        sessions: sessionRows.map(toSession),
        announcements: (check(announcements) as Row[]).map(toAnnouncement),
        assignments: assignmentRows.map((a) => {
          const sub = subRows.find((x) => x.assignment_id === a.id);
          return { ...toAssignment(a), submission: sub ? toAssignmentSubmission(sub) : null };
        }),
        attendance: (check(marks) as Row[]).map((m) => ({ sessionId: m.session_id, status: m.status })),
      };
    },
    async submitAssignment(assignmentId, input) {
      return toAssignmentSubmission(check(await sb.rpc("submit_assignment", { p_assignment: assignmentId, p_content: input.content, p_url: input.url })) as Row);
    },
    async checkInSession(sessionId) {
      const res = await sb.rpc("check_in_session", { p_session: sessionId });
      return res.error ? null : ((res.data as ClassAttendance | null) ?? null);
    },
    async eventCheckIn(eventId, email) {
      await sb.rpc("event_check_in", { p_event_id: eventId, p_email: email?.trim() || null }).then(
        () => undefined,
        () => undefined,
      );
    },

    /* ---------- the community forum ---------- */
    async getForum() {
      const res = await sb.rpc("forum_overview");
      // Before the forum migration runs, the forum is simply off.
      if (res.error) return { enabled: false, guidelines: "", acceptedGuidelines: false, muted: false, emailReplies: true, isAdmin: false, categories: [] };
      return { ...(res.data as ForumOverview), emailReplies: (res.data as Partial<ForumOverview>).emailReplies ?? true };
    },
    async listForumPosts(q) {
      if (q.courseId)
        return check(await sb.rpc("forum_course_feed", { p_course: q.courseId, p_search: q.search?.trim() || null, p_before: q.before ?? null, p_limit: 20 })) as ForumPost[];
      return check(
        await sb.rpc("forum_feed", { p_category: q.categoryId ?? null, p_track: q.trackId ?? null, p_search: q.search?.trim() || null, p_before: q.before ?? null, p_limit: 20 }),
      ) as ForumPost[];
    },
    async getForumPost(id) {
      return check(await sb.rpc("forum_post", { p_id: id })) as ForumThread;
    },
    async acceptForumGuidelines() {
      check(await sb.rpc("forum_accept_guidelines"));
    },
    async courseStats(courseId) {
      const res = await sb.rpc("course_discussion_stats", { p_course: courseId });
      // Before migration 0031 runs, there are no numbers.
      return res.error ? null : ((res.data as CourseDiscussionStats | null) ?? null);
    },
    async submitFeedback(i) {
      check(
        await sb.rpc("submit_feedback", {
          p_hoped: i.hoped,
          p_blockers: i.blockers,
          p_bring_back: i.bringBack,
          p_comment: i.comment,
          p_name: i.name ?? null,
          p_email: i.email ?? null,
          p_source: i.source ?? null,
        }),
      );
    },
    async rateCourse(courseId, moduleId, rating, comment) {
      check(await sb.rpc("rate_course", { p_course: courseId, p_module: moduleId, p_rating: rating, p_comment: comment }));
    },
    async myCourseRating(courseId, moduleId) {
      const res = await sb.rpc("my_course_rating", { p_course: courseId, p_module: moduleId });
      return res.error ? null : ((res.data as { rating: number; comment: string } | null) ?? null);
    },
    async setForumEmailReplies(on) {
      check(await sb.rpc("forum_set_email_replies", { p_on: on }));
    },
    async createForumPost(i) {
      if (i.courseId) return check(await sb.rpc("forum_create_course_post", { p_course: i.courseId, p_title: i.title, p_body: i.body })) as string;
      return check(
        await sb.rpc("forum_create_post", {
          p_category: i.categoryId ?? null,
          p_track: i.trackId ?? null,
          p_batch: i.batchId ?? null,
          p_title: i.title,
          p_body: i.body,
          p_session: i.sessionId ?? null,
          p_min_comments: i.sessionId ? (i.minComments ?? 3) : null,
        }),
      ) as string;
    },
    async editForumPost(id, title, body) {
      check(await sb.rpc("forum_edit_post", { p_id: id, p_title: title, p_body: body }));
    },
    async deleteForumItem(type, id) {
      check(await sb.rpc("forum_delete", { p_type: type, p_id: id }));
    },
    async commentOnForumPost(postId, parentId, body) {
      return check(await sb.rpc("forum_comment", { p_post: postId, p_parent: parentId, p_body: body })) as string;
    },
    async toggleForumLike(type, id) {
      return check(await sb.rpc("forum_toggle_like", { p_type: type, p_id: id })) as boolean;
    },
    async reportForumItem(type, id, reason) {
      check(await sb.rpc("forum_report", { p_type: type, p_id: id, p_reason: reason }));
    },
    admin: {
      async listRoster(trackId) {
        return (check(await sb.rpc("admin_classroom_roster", { p_track: trackId })) as Row[]).map((r) => ({
          userId: r.user_id,
          fullName: r.full_name ?? "",
          email: r.email ?? "",
          batchId: r.batch_id ?? null,
          enrolledAt: r.enrolled_at,
          source: r.source,
        }));
      },
      async setStudentBatch(trackId, userId, batchId) {
        check(await sb.rpc("admin_set_student_batch", { p_user: userId, p_track: trackId, p_batch: batchId }));
      },
      async listSessions(trackId) {
        return (check(await sb.from("programme_sessions").select("*").eq("track_id", trackId).order("starts_at", { ascending: false })) as Row[]).map(toSession);
      },
      async saveSession(x) {
        const row = {
          track_id: x.trackId,
          batch_id: x.batchId,
          title: x.title.trim(),
          description: x.description?.trim() || null,
          starts_at: x.startsAt,
          ends_at: x.endsAt || null,
          join_url: x.joinUrl?.trim() || null,
          recording_url: x.recordingUrl?.trim() || null,
        };
        check(x.id ? await sb.from("programme_sessions").update(row).eq("id", x.id) : await sb.from("programme_sessions").insert(row));
      },
      async deleteSession(id) {
        check(await sb.from("programme_sessions").delete().eq("id", id));
      },
      async listAttendance(sessionId) {
        return (check(await sb.from("session_attendance").select("user_id, status").eq("session_id", sessionId)) as Row[]).map((r) => ({ userId: r.user_id, status: r.status }));
      },
      async setClassAttendance(sessionId, userId, status) {
        if (status === null) check(await sb.from("session_attendance").delete().eq("session_id", sessionId).eq("user_id", userId));
        else check(await sb.from("session_attendance").upsert({ session_id: sessionId, user_id: userId, status, marked_at: new Date().toISOString() }));
      },
      async listAnnouncements(trackId) {
        return (check(await sb.from("programme_announcements").select("*").eq("track_id", trackId).order("created_at", { ascending: false })) as Row[]).map(toAnnouncement);
      },
      async postAnnouncement(a) {
        return Number(check(await sb.rpc("admin_post_announcement", { p_track: a.trackId, p_batch: a.batchId, p_title: a.title, p_body: a.body, p_email: a.email })) ?? 0);
      },
      async deleteAnnouncement(id) {
        check(await sb.from("programme_announcements").delete().eq("id", id));
      },
      async listAssignments(trackId) {
        return (check(await sb.from("programme_assignments").select("*").eq("track_id", trackId).order("due_at", { ascending: true, nullsFirst: false })) as Row[]).map(toAssignment);
      },
      async saveAssignment(x) {
        const row = {
          track_id: x.trackId,
          batch_id: x.batchId,
          course_id: x.courseId,
          title: x.title.trim(),
          brief: x.brief,
          due_at: x.dueAt || null,
          max_score: x.maxScore,
          pass_score: x.passScore,
          required: x.required,
          published: x.published,
        };
        check(x.id ? await sb.from("programme_assignments").update(row).eq("id", x.id) : await sb.from("programme_assignments").insert(row));
      },
      async deleteAssignment(id) {
        check(await sb.from("programme_assignments").delete().eq("id", id));
      },
      async listAssignmentSubmissions(assignmentId) {
        const rows = check(await sb.from("assignment_submissions").select("*").eq("assignment_id", assignmentId).order("submitted_at", { ascending: false })) as Row[];
        const ids = [...new Set(rows.map((r) => r.user_id as string))];
        const people = ids.length ? (check(await sb.from("profiles").select("id, full_name, email").in("id", ids)) as Row[]) : [];
        return rows.map((r) => {
          const p = people.find((x) => x.id === r.user_id);
          return { ...toAssignmentSubmission(r), fullName: p?.full_name ?? "", email: p?.email ?? "" };
        });
      },
      async gradeSubmission(id, status, score, feedback) {
        check(await sb.rpc("admin_grade_submission", { p_submission: id, p_status: status, p_score: score, p_feedback: feedback }));
      },
      async listAllBatches() {
        const rows = check(await sb.from("programme_batches").select("*").order("starts_on", { ascending: false, nullsFirst: true })) as Row[];
        const taken = check(await sb.from("programme_applications").select("batch_id").in("status", ["paid", "enrolled"]).not("batch_id", "is", null)) as Row[];
        return rows.map((r) => toBatch(r, taken.filter((t) => t.batch_id === r.id).length));
      },
      async saveBatch(b) {
        const row = {
          track_id: b.trackId,
          name: b.name.trim(),
          starts_on: b.startsOn || null,
          schedule: b.schedule?.trim() || null,
          mode: b.mode,
          location: b.location?.trim() || null,
          apply_by: b.applyBy || null,
          seats: b.seats ?? null,
          status: b.status,
        };
        check(b.id ? await sb.from("programme_batches").update(row).eq("id", b.id) : await sb.from("programme_batches").insert(row));
      },
      async deleteBatch(id) {
        check(await sb.from("programme_batches").delete().eq("id", id));
      },
      async listApplications() {
        return (check(await sb.from("programme_applications").select("*, application_payments(amount)").order("created_at", { ascending: false }).limit(1000)) as Row[]).map(toApplication);
      },
      async updateApplication(id, status, note) {
        check(await sb.rpc("admin_update_application", { p_app: id, p_status: status, p_note: note }));
      },
      async recordApplicationPayment(id, p) {
        return check(
          await sb.rpc("admin_record_application_payment", { p_app: id, p_amount: p.amount, p_method: p.method, p_reference: p.reference, p_paid_on: p.paidOn || null, p_note: p.note }),
        ) as ApplicationStatus;
      },
      async listApplicationPayments() {
        const rows = check(await sb.from("application_payments").select("*, programme_applications(reference, full_name, email, track_id)").order("paid_on", { ascending: false }).limit(2000)) as Row[];
        return rows.map((r) => {
          const a = (r.programme_applications ?? {}) as Row;
          return {
            id: r.id, applicationId: r.application_id, applicationReference: a.reference ?? "", fullName: a.full_name ?? "Unknown", email: a.email ?? "", trackId: a.track_id ?? "",
            amount: Number(r.amount), method: r.method ?? null, reference: r.reference ?? null, paidOn: r.paid_on ?? null, note: r.note ?? null, linked: r.order_payment_id != null,
          };
        });
      },
      async setApplicationFee(id, amount) {
        check(await sb.rpc("admin_set_application_fee", { p_app: id, p_amount: amount }));
      },
      async deleteApplication(id) {
        check(await sb.from("programme_applications").delete().eq("id", id));
      },
      async getCommunitySettings() {
        return toCommunity(check(await sb.from("academy_community_settings").select("*").eq("id", 1).single()) as Row);
      },
      async saveCommunitySettings(c) {
        const res = await sb
          .from("academy_community_settings")
          .update({ name: c.name.trim(), description: c.description.trim(), whatsapp_invite_url: c.whatsappUrl?.trim() || null, welcome_message: c.welcomeMessage.trim(), button_text: c.buttonText.trim() || "Join Community", is_active: c.isActive })
          .eq("id", 1);
        if (res.error) throw new BackendError(res.error.message.includes("community_needs_link") ? "Add the WhatsApp invite link before switching the community on." : res.error.message);
      },
      async communityStats() {
        const [stats, sources] = await Promise.all([sb.rpc("admin_community_stats"), sb.rpc("admin_community_click_sources")]);
        const r = (check(stats) as Row[])[0] ?? {};
        return {
          clicksTotal: Number(r.clicks_total ?? 0),
          clicks30d: Number(r.clicks_30d ?? 0),
          upcomingEvents: Number(r.upcoming_events ?? 0),
          registrationsTotal: Number(r.registrations_total ?? 0),
          registrationsUpcoming: Number(r.registrations_upcoming ?? 0),
          clickSources: (check(sources) as Row[]).map((x) => ({ source: x.source, clicks: Number(x.clicks) })),
        };
      },
      async recentRegistrations(limit = 8) {
        const [regs, events] = await Promise.all([
          sb.from("academy_event_registrations").select("*").order("registered_at", { ascending: false }).limit(limit),
          sb.from("academy_events").select("id, title"),
        ]);
        const titles = new Map((check(events) as Row[]).map((e) => [e.id, e.title]));
        return (check(regs) as Row[]).map((r) => ({ ...toRegistration(r), eventTitle: titles.get(r.event_id) ?? "Deleted event" }));
      },
      async listAllEvents() {
        const [events, regs] = await Promise.all([
          sb.from("academy_events").select("*").order("start_datetime", { ascending: true }),
          sb.from("academy_event_registrations").select("event_id").eq("registration_status", "registered"),
        ]);
        const counts = new Map<string, number>();
        for (const r of check(regs) as Row[]) counts.set(r.event_id, (counts.get(r.event_id) ?? 0) + 1);
        return (check(events) as Row[]).map((r) => toEvent(r, counts.get(r.id) ?? 0));
      },
      async getEventById(id) {
        return (await backend.admin.listAllEvents()).find((e) => e.id === id) ?? null;
      },
      async saveEvent(input) {
        const row = eventRow(input);
        const res = input.id ? await sb.from("academy_events").update(row).eq("id", input.id).select("*").single() : await sb.from("academy_events").insert(row).select("*").single();
        if (res.error) throw eventError(res.error);
        return toEvent(res.data as Row);
      },
      async setEventStatus(id, status) {
        check(await sb.from("academy_events").update({ status }).eq("id", id));
      },
      async duplicateEvent(id) {
        const src = await backend.admin.getEventById(id);
        if (!src) throw new BackendError("Event not found.");
        const taken = new Set((await backend.admin.listAllEvents()).map((e) => e.slug));
        let slug = `${src.slug}-copy`.slice(0, 95);
        for (let n = 2; taken.has(slug); n++) slug = `${src.slug}-copy-${n}`.slice(0, 95);
        const { id: _id, registeredCount: _rc, createdAt: _c, updatedAt: _u, ...rest } = src;
        void _id; void _rc; void _c; void _u;
        return backend.admin.saveEvent({ ...rest, title: `${src.title} (copy)`, slug, status: "draft", isFeatured: false });
      },
      async deleteEvent(id) {
        check(await sb.from("academy_events").delete().eq("id", id));
      },
      async listRegistrations(eventId) {
        return (check(await sb.from("academy_event_registrations").select("*").eq("event_id", eventId).order("registered_at", { ascending: false })) as Row[]).map(toRegistration);
      },
      async setAttendance(registrationId, status) {
        check(await sb.rpc("admin_set_attendance", { p_registration_id: registrationId, p_status: status }));
      },
      async listAllCampaigns() {
        const rows = check(await sb.from("campaigns").select("*").order("created_at", { ascending: false })) as Row[];
        const stats = await backend.admin.campaignStats();
        const now = Date.now();
        return rows.map((r) => {
          const st = stats.find((x) => x.campaignId === r.id);
          const early = r.early_price !== null && (!r.early_deadline || new Date(r.early_deadline).getTime() >= now);
          return toCampaign({ ...r, seats_taken: st?.seatsTaken ?? 0, current_price: early ? r.early_price : (r.price ?? 0), registration_state: null });
        });
      },
      async saveCampaign(input) {
        try {
          const row = fromCampaign(input);
          const saved = input.id
            ? (check(await sb.from("campaigns").update(row).eq("id", input.id).select("slug").single()) as Row)
            : (check(await sb.from("campaigns").insert(row).select("slug").single()) as Row);
          const full = await backend.getCampaign(saved.slug);
          if (!full) throw new BackendError("Saved, but couldn't load the campaign again. Refresh the page.");
          return full;
        } catch (e) {
          throw campaignError(e);
        }
      },
      async deleteCampaign(id) {
        const { count } = await sb.from("campaign_registrations").select("id", { count: "exact", head: true }).eq("campaign_id", id);
        if (count) throw new BackendError("People have registered for this campaign, so it can't be deleted. Archive it instead.");
        check(await sb.from("campaigns").delete().eq("id", id));
      },
      async campaignStats() {
        return (check(await sb.rpc("admin_campaign_stats")) as Row[]).map((r) => ({
          campaignId: r.campaign_id,
          registrations: r.registrations,
          pending: r.pending,
          submitted: r.submitted,
          verified: r.verified,
          cancelled: r.cancelled,
          revenue: Number(r.revenue),
          views: r.views,
          impressions: r.impressions,
          clicks: r.clicks,
          submissions: r.submissions,
          seatsTaken: r.seats_taken,
        }));
      },
      async listCampaignRegistrations(campaignId) {
        let q = sb.from("campaign_registrations").select("*").order("created_at", { ascending: false }).limit(5000);
        if (campaignId) q = q.eq("campaign_id", campaignId);
        return (check(await q) as Row[]).map(toCampaignRegistration);
      },
      async updateCampaignRegistration(id, status, amountPaid, note) {
        check(await sb.rpc("admin_update_campaign_registration", { p_id: id, p_status: status, p_amount_paid: amountPaid, p_note: note }));
      },
      async deleteCampaignRegistration(id) {
        check(await sb.from("campaign_registrations").delete().eq("id", id));
      },
      async listCampaignDays(campaignId) {
        return (check(await sb.from("campaign_days").select("*").eq("campaign_id", campaignId).order("day_number")) as Row[]).map(toCampaignDay);
      },
      async saveCampaignDay(d) {
        const row = {
          campaign_id: d.campaignId, day_number: d.dayNumber, day_date: d.date, title: d.title, summary: d.summary, tasks: d.tasks,
          session_url: d.sessionUrl, recording_url: d.recordingUrl, resources: d.resources, unlocked: d.unlocked,
        };
        try {
          const saved = d.id
            ? (check(await sb.from("campaign_days").update(row).eq("id", d.id).select("*").single()) as Row)
            : (check(await sb.from("campaign_days").insert(row).select("*").single()) as Row);
          return toCampaignDay(saved);
        } catch (e) {
          if (e instanceof Error && /duplicate key|campaign_days_campaign_id_day_number_key/.test(e.message)) throw new BackendError(`There's already a day ${d.dayNumber}. Choose another number.`);
          throw e;
        }
      },
      async deleteCampaignDay(id) {
        check(await sb.from("campaign_days").delete().eq("id", id));
      },
      async campaignProgress(campaignId) {
        const rows = check(await sb.rpc("admin_campaign_progress", { p_campaign: campaignId })) as Row[];
        return Object.fromEntries(rows.map((r) => [r.registration_id, r.completed]));
      },
      async uploadEventImage(file) {
        if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) throw new BackendError("Use a PNG, JPEG or WebP image.");
        if (file.size > 2 * 1024 * 1024) throw new BackendError("That image is over 2 MB. Choose a smaller one.");
        const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
        const path = `${new Date().getFullYear()}/${crypto.randomUUID()}.${ext}`;
        const up = await sb.storage.from("event-images").upload(path, file, { contentType: file.type, cacheControl: "31536000" });
        if (up.error) throw new BackendError(up.error.message);
        return sb.storage.from("event-images").getPublicUrl(path).data.publicUrl;
      },
      async getCourseVideo(courseId) {
        const row = check(await sb.from("course_videos").select("*").eq("course_id", courseId).maybeSingle()) as Row | null;
        return row ? toAdminVideo(row) : null;
      },
      async saveCourseVideo(input) {
        const problem = videoProblem(input);
        if (problem) throw new BackendError(problem);
        const { data: auth } = await sb.auth.getUser();
        const row = check(
          await sb
            .from("course_videos")
            .upsert(
              {
                course_id: input.courseId,
                title: input.title.trim(),
                description: input.description.trim(),
                source: input.source,
                video_url: input.source === "url" ? input.videoUrl?.trim() || null : null,
                storage_path: input.source === "upload" ? input.storagePath : null,
                thumbnail_path: input.thumbnailPath,
                mime_type: input.source === "upload" ? input.mimeType : null,
                size_bytes: input.source === "upload" ? input.sizeBytes : null,
                status: input.status,
                updated_by: auth.user?.id ?? null,
              },
              { onConflict: "course_id" },
            )
            .select("*")
            .single(),
        ) as Row;
        return toAdminVideo(row);
      },
      async uploadCourseVideoFile(courseId, file, onProgress) {
        const problem = videoFileProblem(file, await videoMaxMb());
        if (problem) throw new BackendError(problem);
        const { data: sess } = await sb.auth.getSession();
        if (!sess.session) throw new BackendError("Sign in again to upload.");
        const token = sess.session.access_token;
        const path = storageKey(courseId, "video", file.type, crypto.randomUUID());
        // supabase-js reports no upload progress, so the file goes to the storage endpoint with the same request it would use.
        await new Promise<void>((resolve, reject) => {
          const xhr = new XMLHttpRequest();
          xhr.open("POST", `${url}/storage/v1/object/${VIDEO_BUCKET}/${path.split("/").map(encodeURIComponent).join("/")}`);
          xhr.setRequestHeader("authorization", `Bearer ${token}`);
          xhr.setRequestHeader("apikey", anonKey);
          xhr.setRequestHeader("x-upsert", "false");
          xhr.upload.onprogress = (e) => {
            if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
          };
          xhr.onload = () => {
            if (xhr.status >= 200 && xhr.status < 300) return resolve();
            let message = "The upload failed.";
            try {
              message = (JSON.parse(xhr.responseText) as { message?: string }).message ?? message;
            } catch {
              /* keep the default message */
            }
            reject(new BackendError(xhr.status === 413 ? "That video is larger than the storage service allows. Compress it and try again." : message));
          };
          xhr.onerror = () => reject(new BackendError("The upload was interrupted. Check your connection and try again."));
          xhr.onabort = () => reject(new BackendError("The upload was cancelled."));
          const body = new FormData();
          body.append("cacheControl", "3600");
          body.append("", file);
          xhr.send(body);
        });
        onProgress(100);
        return { path, mimeType: file.type, sizeBytes: file.size };
      },
      async uploadCourseVideoThumbnail(courseId, file) {
        const problem = thumbnailProblem(file);
        if (problem) throw new BackendError(problem);
        const path = storageKey(courseId, "thumb", file.type, crypto.randomUUID());
        const up = await sb.storage.from(VIDEO_BUCKET).upload(path, file, { contentType: file.type, cacheControl: "3600" });
        if (up.error) throw new BackendError(up.error.message);
        return path;
      },
      async deleteCourseVideoFiles(paths) {
        const list = paths.filter(Boolean);
        if (!list.length) return;
        const res = await sb.storage.from(VIDEO_BUCKET).remove(list);
        if (res.error) throw new BackendError(res.error.message);
      },
      async setCourseVideoStatus(courseId, status: VideoStatus) {
        const existing = check(await sb.from("course_videos").select("*").eq("course_id", courseId).maybeSingle()) as Row | null;
        if (!existing) throw new BackendError("This course has no video yet.");
        const problem = videoProblem({ title: existing.title, description: existing.description ?? "", source: existing.source, videoUrl: existing.video_url, storagePath: existing.storage_path, status });
        if (problem) throw new BackendError(problem);
        const row = check(await sb.from("course_videos").update({ status }).eq("course_id", courseId).select("*").single()) as Row;
        return toAdminVideo(row);
      },
      async removeCourseVideo(courseId) {
        const existing = check(await sb.from("course_videos").select("storage_path, thumbnail_path").eq("course_id", courseId).maybeSingle()) as Row | null;
        check(await sb.from("course_videos").delete().eq("course_id", courseId));
        const files = [existing?.storage_path, existing?.thumbnail_path].filter(Boolean) as string[];
        if (files.length) await sb.storage.from(VIDEO_BUCKET).remove(files); // the record is gone, so a leftover file is only untidy
      },
      async getCourseVideoMaxMb() {
        return videoMaxMb();
      },
      async saveCourseVideoMaxMb(mb) {
        if (!Number.isInteger(mb) || mb < 1 || mb > MAX_VIDEO_MB_CEILING) throw new BackendError(`Enter a whole number of megabytes from 1 to ${MAX_VIDEO_MB_CEILING}.`);
        check(await sb.from("site_settings").update({ course_video_max_mb: mb, updated_at: new Date().toISOString() }).eq("id", 1));
      },
      async getLessonVideo(lessonId) {
        const row = check(await sb.from("lesson_videos").select("*").eq("lesson_id", lessonId).maybeSingle()) as Row | null;
        return row ? { ...(await toAdminVideo(row)), lessonId } : null;
      },
      async saveLessonVideo(input) {
        const problem = videoProblem(input);
        if (problem) throw new BackendError(problem);
        const { data: auth } = await sb.auth.getUser();
        const row = check(
          await sb
            .from("lesson_videos")
            .upsert(
              {
                lesson_id: input.lessonId,
                course_id: input.courseId,
                title: input.title.trim(),
                description: input.description.trim(),
                source: input.source,
                video_url: input.source === "url" ? input.videoUrl?.trim() || null : null,
                storage_path: input.source === "upload" ? input.storagePath : null,
                thumbnail_path: input.thumbnailPath,
                mime_type: input.source === "upload" ? input.mimeType : null,
                size_bytes: input.source === "upload" ? input.sizeBytes : null,
                duration_seconds: input.source === "upload" && input.durationSeconds ? Math.round(input.durationSeconds) : null,
                status: input.status,
                updated_by: auth.user?.id ?? null,
              },
              { onConflict: "lesson_id" },
            )
            .select("*")
            .single(),
        ) as Row;
        return { ...(await toAdminVideo(row)), lessonId: input.lessonId };
      },
      async setLessonVideoStatus(lessonId, status: VideoStatus) {
        const existing = check(await sb.from("lesson_videos").select("*").eq("lesson_id", lessonId).maybeSingle()) as Row | null;
        if (!existing) throw new BackendError("This lesson has no video yet.");
        const problem = videoProblem({ title: existing.title, description: existing.description ?? "", source: existing.source, videoUrl: existing.video_url, storagePath: existing.storage_path, status });
        if (problem) throw new BackendError(problem);
        const row = check(await sb.from("lesson_videos").update({ status }).eq("lesson_id", lessonId).select("*").single()) as Row;
        return { ...(await toAdminVideo(row)), lessonId };
      },
      async removeLessonVideo(lessonId) {
        const existing = check(await sb.from("lesson_videos").select("storage_path, thumbnail_path").eq("lesson_id", lessonId).maybeSingle()) as Row | null;
        check(await sb.from("lesson_videos").delete().eq("lesson_id", lessonId));
        const files = [existing?.storage_path, existing?.thumbnail_path].filter(Boolean) as string[];
        if (files.length) await sb.storage.from(VIDEO_BUCKET).remove(files); // the record is gone, so a leftover file is only untidy
      },
      async listLessonVideoStatuses(courseId) {
        const rows = check(await sb.from("lesson_videos").select("lesson_id, status").eq("course_id", courseId)) as Row[];
        return Object.fromEntries(rows.map((r) => [r.lesson_id as string, r.status as VideoStatus]));
      },
      async saveCourse(c) {
        check(
          await sb.from("courses").upsert({
            id: c.id,
            format: c.format ?? "full",
            completion_badge: c.completionBadge ?? null,
            slug: c.slug,
            code: c.code,
            title: c.title,
            summary: c.summary,
            description: c.description,
            category_id: c.categoryId,
            difficulty: c.difficulty,
            difficulty_max: c.difficultyMax ?? null,
            duration_weeks: c.durationWeeks ?? null,
            thumbnail: c.thumbnail?.trim() || null,
            faqs: (c.faqs ?? []).filter((f) => f.q.trim() && f.a.trim()),
            archived: c.archived ?? false,
            discount_label: c.discountLabel?.trim() || null,
            discount_start: c.discountStart || null,
            discount_end: c.discountEnd || null,
            level: c.level,
            level_label: c.levelLabel,
            estimated_hours: c.estimatedHours ?? null,
            course_type: c.courseType ?? "free",
            access_type: c.access ?? "free",
            price: c.price ?? null,
            currency: c.currency ?? "NGN",
            discount_price: c.discountPrice ?? null,
            discount_active: c.discountActive ?? false,
            payment_status: c.paymentStatus ?? "active",
            delivery_type: c.deliveryType ?? "self_paced",
            enrollment_status: c.enrollmentStatus ?? "open",
            enrollment_start: c.enrollmentStart || null,
            enrollment_end: c.enrollmentEnd || null,
            community_access: c.communityAccess ?? false,
            instructor_support: c.instructorSupport ?? false,
            duration_label: c.durationLabel?.trim() || null,
            overview: c.overview?.trim() || null,
            audience: c.audience ?? [],
            outcomes: c.outcomes ?? [],
            included: c.included ?? [],
            project_previews: c.projectPreviews ?? [],
            instructor_name: c.instructor?.name?.trim() || null,
            instructor_title: c.instructor?.title?.trim() || null,
            instructor_bio: c.instructor?.bio?.trim() || null,
            professional_outcome: c.professionalOutcome?.trim() || null,
            status: c.status,
            published: c.published,
            position: c.position,
            skills: c.skills,
            prerequisites: c.prerequisites,
            project_title: c.projectTitle ?? null,
            downloads_enabled: c.downloadsEnabled ?? false,
            certificate_enabled: c.certificate.enabled,
            require_all_lessons: c.certificate.requireAllLessons,
            require_exercises: c.certificate.requireExercises,
            require_project: c.certificate.requireProject,
            require_module_badges: c.certificate.requireModuleBadges,
            passing_score: c.certificate.passingScore,
          }),
        );
      },
      async saveModule(m) {
        check(
          await sb.from("course_modules").upsert({
            id: m.id,
            course_id: m.courseId,
            title: m.title,
            position: m.position,
            badge_name: m.badge || null,
            badge_code: m.badgeCode || null,
            skills: m.skills,
            topics: m.topics ?? [],
          }),
        );
      },
      async deleteModule(id) {
        check(await sb.from("course_modules").delete().eq("id", id));
      },
      async reorderModules(_courseId, ids) {
        for (const [i, id] of ids.entries()) check(await sb.from("course_modules").update({ position: i + 1 }).eq("id", id));
      },
      async saveLesson(l) {
        // An upsert needs read access to the whole table, which learners no longer have, so admins save through a function.
        check(
          await sb.rpc("admin_save_lesson", {
            p_lesson: {
              id: l.id,
              course_id: l.courseId,
              module_id: l.moduleId,
              slug: l.slug,
              title: l.title,
              summary: l.summary,
              minutes: l.minutes,
              body_md: l.body,
              required: l.required,
              published: l.published,
              position: l.position,
              required_exercises: requiredExerciseIds(l.body),
            },
          }),
        );
      },
      async listCourseStats() {
        return (check(await sb.rpc("admin_course_stats")) as Row[]).map(
          (r): CourseStats => ({
            courseId: r.course_id,
            title: r.title,
            courseType: r.course_type,
            accessType: r.access_type,
            published: r.published,
            price: r.price === null ? null : Number(r.price),
            currency: r.currency,
            enrollments: r.enrollments,
            freeEnrollments: r.free_enrollments,
            paidEnrollments: r.paid_enrollments,
            grantedEnrollments: r.granted_enrollments,
            completions: r.completions,
            revenue: Object.fromEntries(Object.entries((r.revenue ?? {}) as Record<string, number>).map(([k, v]) => [k, Number(v)])),
            converted: r.converted,
          }),
        );
      },
      async saveProgramme(trackId, c) {
        check(
          await sb
            .from("tracks")
            .update({
              access_type: c.access ?? "free",
              price: c.price ?? null,
              currency: c.currency ?? "NGN",
              discount_price: c.discountPrice ?? null,
              discount_active: c.discountActive ?? false,
              discount_label: c.discountLabel?.trim() || null,
              discount_start: c.discountStart || null,
              discount_end: c.discountEnd || null,
              payment_status: c.paymentStatus ?? "active",
              delivery_type: c.deliveryType ?? "self_paced",
              enrollment_status: c.enrollmentStatus ?? "open",
              enrollment_start: c.enrollmentStart || null,
              enrollment_end: c.enrollmentEnd || null,
              community_access: c.communityAccess ?? false,
              instructor_support: c.instructorSupport ?? false,
              duration_label: c.durationLabel?.trim() || null,
              overview: c.overview?.trim() || null,
              audience: c.audience ?? [],
              included: c.included ?? [],
              project_previews: c.projectPreviews ?? [],
              instructor_name: c.instructor?.name?.trim() || null,
              instructor_title: c.instructor?.title?.trim() || null,
              instructor_bio: c.instructor?.bio?.trim() || null,
              professional_outcome: c.professionalOutcome?.trim() || null,
              instalments_enabled: c.allowInstalments ?? false,
              ...(c.minAttendance !== undefined ? { min_attendance: c.minAttendance || null } : {}),
              first_percent: c.firstPercent ?? 50,
              second_due_days: c.secondDueDays ?? 30,
              commerce_seeded: true,
            })
            .eq("id", trackId),
        );
      },
      async saveForumSettings(f) {
        check(await sb.from("forum_settings").update({ enabled: f.enabled, guidelines: f.guidelines.trim() }).eq("id", 1));
      },
      async listForumCategories() {
        return (check(await sb.from("forum_categories").select("*").order("position").order("name")) as Row[]).map(
          (r): ForumCategoryInput => ({ id: r.id, name: r.name, description: r.description ?? "", icon: r.icon ?? "message", adminOnly: !!r.admin_only, position: r.position ?? 0, active: !!r.active }),
        );
      },
      async saveForumCategory(c) {
        const id = c.id.trim().toLowerCase();
        if (!/^[a-z0-9-]{2,40}$/.test(id)) throw new BackendError("The category's address can use lowercase letters, numbers and dashes only.");
        check(
          await sb
            .from("forum_categories")
            .upsert({ id, name: c.name.trim(), description: c.description.trim(), icon: c.icon, admin_only: c.adminOnly, position: c.position, active: c.active }),
        );
      },
      async moderateForumPost(id, change) {
        check(await sb.rpc("admin_forum_moderate", { p_post: id, p_pinned: change.pinned ?? null, p_locked: change.locked ?? null }));
      },
      async muteForumMember(userId, muted) {
        check(await sb.rpc("admin_forum_mute", { p_user: userId, p_muted: muted }));
      },
      async listForumReports() {
        return check(await sb.rpc("admin_forum_reports")) as ForumReport[];
      },
      async resolveForumReport(type, id, remove) {
        check(await sb.rpc("admin_forum_resolve", { p_type: type, p_id: id, p_remove: remove }));
      },
      async forumStats() {
        return check(await sb.rpc("admin_forum_stats")) as ForumStats;
      },
      async feedbackReport() {
        const r = check(await sb.rpc("admin_feedback")) as FeedbackReport;
        return { ...r, courses: r.courses.map((c) => ({ ...c, average: c.average === null ? null : Number(c.average), moduleAverage: c.moduleAverage === null ? null : Number(c.moduleAverage) })) };
      },
      async deleteFeedback(id) {
        check(await sb.rpc("admin_delete_feedback", { p_id: id }));
      },
      async attendanceReport(trackId) {
        return (check(await sb.rpc("admin_attendance_report", { p_track: trackId })) as Row[]).map(
          (r): AttendanceReportRow => ({
            userId: r.user_id,
            fullName: r.full_name ?? "",
            email: r.email ?? "",
            whatsapp: r.whatsapp ?? null,
            batchId: r.batch_id ?? null,
            held: r.held ?? 0,
            attended: r.attended ?? 0,
            percent: r.percent === null || r.percent === undefined ? null : Number(r.percent),
            missedInRow: r.missed_in_row ?? 0,
            lastAttended: r.last_attended ?? null,
          }),
        );
      },
      async saveReferralSettings(r) {
        check(
          await sb
            .from("referral_settings")
            .update({
              enabled: r.enabled,
              reward: r.reward.trim(),
              terms: r.terms?.trim() || null,
              programme_rate_type: r.programmeRateType,
              programme_rate: r.programmeRate,
              challenge_rate_type: r.challengeRateType,
              challenge_rate: r.challengeRate,
              updated_at: new Date().toISOString(),
            })
            .eq("id", 1),
        );
      },
      async listReferrals() {
        return (check(await sb.rpc("admin_list_referrals")) as Row[]).map(
          (r): AdminReferral => ({
            id: r.id,
            referrerId: r.referrer_id,
            referrerName: r.referrer_name ?? "",
            referrerEmail: r.referrer_email ?? "",
            code: r.code ?? null,
            fullName: r.full_name ?? null,
            email: r.email,
            source: r.source,
            status: r.status,
            programme: r.programme ?? null,
            challenge: r.challenge ?? null,
            earnings: toEarnings(r.earnings),
            paidOut: Number(r.reward_paid_amount ?? 0),
            rewardPaid: !!r.reward_paid,
            rewardNote: r.reward_note ?? null,
            createdAt: r.created_at,
          }),
        );
      },
      async setReferralReward(id, paid, note) {
        check(await sb.rpc("admin_set_referral_reward", { p_id: id, p_paid: paid, p_note: note }));
      },
      async listReferrers() {
        return (check(await sb.rpc("admin_list_referrers")) as Row[]).map(
          (r): AdminReferrer => ({
            userId: r.user_id,
            fullName: r.full_name ?? "",
            email: r.email ?? "",
            status: r.status,
            bankName: r.bank_name ?? null,
            accountName: r.account_name ?? null,
            accountNumber: r.account_number ?? null,
            phone: r.phone ?? null,
            adminNote: r.admin_note ?? null,
            appliedAt: r.applied_at,
            detailsUpdatedAt: r.details_updated_at ?? null,
            reviewedAt: r.reviewed_at ?? null,
            code: r.code ?? null,
            referred: Number(r.referred ?? 0),
            paying: Number(r.paying ?? 0),
            earned: Number(r.earned ?? 0),
            paidOut: Number(r.paid_out ?? 0),
          }),
        );
      },
      async reviewReferrer(userId, status, note) {
        check(await sb.rpc("admin_review_referrer", { p_user: userId, p_status: status, p_note: note }));
      },
      async badgeCounts() {
        // Before the counts are in the database this quietly shows no numbers.
        const { data, error } = await sb.rpc("admin_badge_counts");
        if (error || !data) return {};
        return Object.fromEntries(Object.entries(data as Record<string, unknown>).map(([k, v]) => [k, Number(v) || 0])) as AdminBadgeCounts;
      },
      async markSeen(section) {
        await sb.rpc("admin_mark_seen", { p_section: section });
      },
      async listIntroductions() {
        const { data, error } = await sb.from("introduction_requests").select("*").order("created_at", { ascending: false });
        // Before the table is in the database, show an empty list rather than an error.
        if (error) {
          if (/introduction_requests/.test(error.message) && /(does not exist|schema cache|not find)/i.test(error.message)) return [];
          throw new BackendError(error.message);
        }
        return ((data ?? []) as Row[]).map(
          (r): IntroductionRequest => ({
            id: r.id,
            name: r.name,
            email: r.email,
            organisation: r.organisation ?? null,
            country: r.country,
            interests: (r.interests ?? []) as string[],
            message: r.message ?? null,
            source: r.source ?? null,
            status: r.status,
            adminNote: r.admin_note ?? null,
            createdAt: r.created_at,
            updatedAt: r.updated_at,
          }),
        );
      },
      async updateIntroduction(id, patch) {
        check(await sb.from("introduction_requests").update({ status: patch.status, admin_note: patch.adminNote.trim() || null }).eq("id", id));
      },
      async deleteIntroduction(id) {
        check(await sb.from("introduction_requests").delete().eq("id", id));
      },
      async saveTrackingSettings(s) {
        const clean = (v: string | null) => v?.trim() || null;
        check(await sb.from("site_settings").update({ ga4_id: clean(s.ga4Id), google_ads_id: clean(s.googleAdsId), meta_pixel_id: clean(s.metaPixelId), updated_at: new Date().toISOString() }).eq("id", 1));
      },
      async listEmailTemplates() {
        return (check(await sb.from("email_templates").select("*").order("key", { ascending: false })) as Row[]).map((r): EmailTemplate => ({ key: r.key, label: r.label, subject: r.subject, body: r.body, enabled: r.enabled }));
      },
      async saveEmailTemplate(t) {
        check(await sb.from("email_templates").update({ subject: t.subject.trim(), body: t.body, enabled: t.enabled, updated_at: new Date().toISOString() }).eq("key", t.key));
      },
      async listEmailLog() {
        return (check(await sb.from("email_outbox").select("*").order("created_at", { ascending: false }).limit(200)) as Row[]).map(
          (r): EmailLogEntry => ({ id: r.id, toEmail: r.to_email, toName: r.to_name ?? null, template: r.template ?? null, subject: r.subject, body: r.body, status: r.status, error: r.error ?? null, createdAt: r.created_at, sentAt: r.sent_at ?? null }),
        );
      },
      async deleteEmails(ids) {
        if (ids.length) check(await sb.from("email_outbox").delete().in("id", ids));
      },
      async emailSetup() {
        const s = check(await sb.from("email_settings").select("enabled, reply_to").eq("id", 1).single()) as Row;
        const st = ((check(await sb.rpc("admin_email_status")) as Row[]) ?? [])[0];
        // A Gmail account saved in the dashboard counts as connected straight away; the function only adds the Resend case.
        let configured = !!(st?.smtp_user && st?.has_password);
        let provider: EmailSetup["provider"] = configured ? "gmail" : null;
        let from: string | null = configured ? (st.smtp_user as string) : null;
        try {
          const { data } = await sb.functions.invoke("process-emails", { body: { check: true } });
          const d = data as { configured?: boolean; from?: string | null; provider?: EmailSetup["provider"] } | null;
          if (d?.configured) {
            configured = true;
            from = d.from ?? from;
            provider = d.provider ?? provider;
          }
        } catch {
          // The function can't be reached: the saved Gmail details still count.
        }
        return { enabled: s.enabled, replyTo: s.reply_to ?? null, configured, from, provider, smtpUser: (st?.smtp_user as string | null) ?? null } satisfies EmailSetup;
      },
      async saveEmailSettings(s) {
        check(await sb.from("email_settings").update({ enabled: s.enabled, reply_to: s.replyTo?.trim() || null }).eq("id", 1));
      },
      async saveEmailCredentials(gmail, appPassword) {
        check(await sb.rpc("admin_save_email_credentials", { p_user: gmail, p_pass: appPassword }));
      },
      async clearEmailCredentials() {
        check(await sb.rpc("admin_clear_email_credentials"));
      },
      async sendMessage(userIds, subject, body) {
        return check(await sb.rpc("admin_send_message", { p_user_ids: userIds, p_subject: subject, p_body: body })) as number;
      },
      async retryEmails() {
        return check(await sb.rpc("admin_retry_emails")) as number;
      },
      async sendQueuedEmails() {
        const { data, error } = await sb.functions.invoke("process-emails", { body: {} });
        if (error) throw new BackendError(await functionError(error, "Couldn't send the emails."));
        const d = data as { configured: boolean; sent?: number; failed?: number };
        return { configured: d.configured, sent: d.sent ?? 0, failed: d.failed ?? 0 };
      },
      async deleteStudent(userId) {
        check(await sb.rpc("admin_delete_student", { p_user: userId }));
      },
      async listPayments() {
        return (check(await sb.rpc("admin_list_payments")) as Row[]).map(
          (r): AdminPayment => ({
            ...toPayment({ ...r, id: r.id }),
            userId: r.user_id,
            fullName: r.full_name ?? "Unknown",
            email: r.email ?? "",
            courseId: r.course_id ?? null,
            trackId: r.track_id ?? null,
            targetTitle: r.target_title ?? "",
            orderStatus: r.order_status,
            orderAmount: Number(r.order_amount),
          }),
        );
      },
      async confirmPayment(paymentId, note) {
        check(await sb.rpc("admin_confirm_payment", { p_payment_id: paymentId, p_note: note }));
      },
      async rejectPayment(paymentId, reason) {
        check(await sb.rpc("admin_reject_payment", { p_payment_id: paymentId, p_reason: reason }));
      },
      async registerPayment(i) {
        check(
          await sb.rpc("admin_register_payment", {
            p_user: i.userId, p_kind: i.kind, p_id: i.targetId, p_amount: i.amount, p_method: i.method, p_reference: i.reference, p_note: i.note, p_paid_on: i.paidOn || null,
          }),
        );
      },
      async updatePayment(paymentId, p) {
        check(await sb.rpc("admin_update_payment", { p_payment_id: paymentId, p_amount: p.amount, p_status: p.status, p_method: p.method, p_note: p.note, p_paid_on: p.paidOn }));
      },
      async deletePayment(paymentId) {
        const row = (check(await sb.from("order_payments").select("proof_path").eq("id", paymentId).maybeSingle()) as Row | null) ?? null;
        check(await sb.rpc("admin_delete_payment", { p_payment_id: paymentId }));
        // The receipt file can only be removed through the storage API.
        if (row?.proof_path) await sb.storage.from("payment-proofs").remove([row.proof_path]);
      },
      async listAllPaymentAccounts() {
        return (check(await sb.from("payment_accounts").select("*").order("position").order("created_at")) as Row[]).map(toAccount);
      },
      async savePaymentAccount(a) {
        const row = { label: a.label.trim(), bank_name: a.bankName?.trim() || null, account_name: a.accountName?.trim() || null, account_number: a.accountNumber?.trim() || null, instructions: a.instructions?.trim() || null, currency: a.currency || "NGN", active: a.active };
        if (a.id) check(await sb.from("payment_accounts").update(row).eq("id", a.id));
        else check(await sb.from("payment_accounts").insert(row));
      },
      async deletePaymentAccount(id) {
        check(await sb.from("payment_accounts").delete().eq("id", id));
      },
      async savePaymentSettings(s) {
        check(await sb.from("payment_settings").update({ mode: s.mode, proof_required: s.proofRequired, instructions: s.instructions?.trim() || null }).eq("id", 1));
      },
      async proofUrl(path) {
        const { data } = await sb.storage.from("payment-proofs").createSignedUrl(path, 300);
        return data?.signedUrl ?? null;
      },
      async listProgrammeStats() {
        return (check(await sb.rpc("admin_programme_stats")) as Row[]).map(
          (r): ProgrammeStats => ({
            trackId: r.track_id,
            title: r.title,
            published: r.published,
            price: r.price === null ? null : Number(r.price),
            currency: r.currency,
            enrollments: r.enrollments,
            paidEnrollments: r.paid_enrollments,
            grantedEnrollments: r.granted_enrollments,
            completions: r.completions,
            revenue: Object.fromEntries(Object.entries((r.revenue ?? {}) as Record<string, number>).map(([k, v]) => [k, Number(v)])),
            converted: r.converted,
          }),
        );
      },
      async listProgrammeEnrollments(trackId) {
        return (check(await sb.rpc("admin_list_programme_enrollments", { p_track_id: trackId ?? null })) as Row[]).map(
          (r): AdminProgrammeEnrollment => ({
            userId: r.user_id,
            fullName: r.full_name ?? "Unknown",
            email: r.email ?? "",
            trackId: r.track_id,
            trackTitle: r.track_title,
            source: r.source,
            enrolledAt: r.enrolled_at,
            completedAt: r.completed_at ?? null,
            amount: r.amount === null ? null : Number(r.amount),
            currency: r.currency ?? null,
            orderStatus: r.order_status ?? null,
          }),
        );
      },
      async grantProgrammeAccess(userId, trackId, note) {
        check(await sb.rpc("admin_grant_programme_access", { p_user: userId, p_track_id: trackId, p_note: note }));
      },
      async revokeProgrammeAccess(userId, trackId, reason) {
        check(await sb.rpc("admin_revoke_programme_access", { p_user: userId, p_track_id: trackId, p_reason: reason }));
      },
      async listCourseEnrollments(courseId) {
        return (check(await sb.rpc("admin_list_enrollments", { p_course_id: courseId ?? null })) as Row[]).map(
          (r): AdminEnrollment => ({
            userId: r.user_id,
            fullName: r.full_name ?? "Unknown",
            email: r.email ?? "",
            courseId: r.course_id,
            courseTitle: r.course_title,
            source: r.source,
            enrolledAt: r.enrolled_at,
            completedAt: r.completed_at ?? null,
            amount: r.amount === null ? null : Number(r.amount),
            currency: r.currency ?? null,
            orderStatus: r.order_status ?? null,
          }),
        );
      },
      async deleteCourseOrder(orderId) {
        check(await sb.rpc("admin_delete_order", { p_order_id: orderId }));
      },
      async listCourseOrders() {
        const [orders, profiles, courses, tracks] = await Promise.all([
          sb.from("course_orders").select("*").order("created_at", { ascending: false }).limit(500),
          sb.from("profiles").select("id, full_name, email"),
          sb.from("courses").select("id, title"),
          sb.from("tracks").select("id, title, programme_title"),
        ]);
        const people = new Map((check(profiles) as Row[]).map((p) => [p.id, p]));
        const titles = new Map((check(courses) as Row[]).map((c) => [c.id, c.title]));
        for (const t of check(tracks) as Row[]) titles.set(t.id, t.programme_title ?? t.title);
        return (check(orders) as Row[]).map(
          (r): AdminCourseOrder => ({
            ...toCourseOrder(r),
            userId: r.user_id,
            studentName: people.get(r.user_id)?.full_name ?? "Unknown",
            studentEmail: people.get(r.user_id)?.email ?? "",
            courseTitle: titles.get(r.course_id ?? r.track_id) ?? r.course_id ?? r.track_id,
            provider: r.provider ?? null,
            providerRef: r.provider_ref ?? null,
            note: r.note ?? null,
          }),
        );
      },
      async grantCourseAccess(userId, courseId, note) {
        check(await sb.rpc("admin_grant_course_access", { p_user: userId, p_course_id: courseId, p_note: note }));
      },
      async revokeCourseAccess(userId, courseId, reason) {
        check(await sb.rpc("admin_revoke_course_access", { p_user: userId, p_course_id: courseId, p_reason: reason }));
      },
      async deleteLesson(id) {
        check(await sb.from("lessons").delete().eq("id", id));
      },
      async getAssessment(courseId, moduleId) {
        let q = sb.from("assessments").select("*, assessment_questions(*, assessment_answer_keys(*))").eq("course_id", courseId);
        q = moduleId ? q.eq("kind", "module").eq("module_id", moduleId) : q.eq("kind", "final");
        const row = check(await q.maybeSingle()) as Row | null;
        if (!row) return null;
        const def: AssessmentDef = {
          id: row.id,
          courseId: row.course_id,
          kind: row.kind,
          moduleId: row.module_id ?? undefined,
          title: row.title,
          passingScore: row.passing_score,
          questions: ((row.assessment_questions ?? []) as Row[])
            .sort((a, b) => a.position - b.position)
            .map((q) => {
              const key = Array.isArray(q.assessment_answer_keys) ? q.assessment_answer_keys[0] : q.assessment_answer_keys;
              return { id: q.id, prompt: q.prompt, options: q.options, answer: key?.correct_index ?? 0, explanation: key?.explanation ?? undefined };
            }),
        };
        return def;
      },
      async saveAssessment(a) {
        check(
          await sb
            .from("assessments")
            .upsert({ id: a.id, course_id: a.courseId, kind: a.kind ?? "final", module_id: a.moduleId ?? null, title: a.title, passing_score: a.passingScore }),
        );
        const existing = (check(await sb.from("assessment_questions").select("id").eq("assessment_id", a.id)) as Row[]).map((r) => r.id);
        const keep = new Set(a.questions.map((q) => q.id));
        const removed = existing.filter((id) => !keep.has(id));
        if (removed.length) check(await sb.from("assessment_questions").delete().in("id", removed));
        if (a.questions.length) {
          check(await sb.from("assessment_questions").upsert(a.questions.map((q, i) => ({ id: q.id, assessment_id: a.id, position: i + 1, prompt: q.prompt, options: q.options }))));
          check(await sb.from("assessment_answer_keys").upsert(a.questions.map((q) => ({ question_id: q.id, correct_index: q.answer, explanation: q.explanation ?? null }))));
        }
      },
      async listStudents() {
        return (check(await sb.rpc("admin_list_students")) as Row[]).map((r) => ({
          userId: r.user_id,
          fullName: r.full_name,
          email: r.email,
          joinedAt: r.joined_at,
          enrollments: Number(r.enrollments),
          completedCourses: Number(r.completed_courses),
          certificates: Number(r.certificates),
          lessonsCompleted: Number(r.lessons_completed),
          badges: Number(r.badges),
          lastActiveAt: r.last_active_at ?? null,
        }));
      },
      async getStudent(userId) {
        const summary = (await backend.admin.listStudents()).find((s) => s.userId === userId);
        if (!summary) return null;
        const [enrollments, progress, courses, creds] = await Promise.all([
          sb.from("enrollments").select("*").eq("user_id", userId),
          sb.from("lesson_progress").select("course_id").eq("user_id", userId),
          backend.listCourses({ includeUnpublished: true }),
          sb.from("credentials").select("*").eq("user_id", userId).order("issued_at", { ascending: false }),
        ]);
        const done = (check(progress) as Row[]).reduce<Record<string, number>>((acc, r) => ((acc[r.course_id] = (acc[r.course_id] ?? 0) + 1), acc), {});
        return {
          summary,
          credentials: (check(creds) as Row[]).map(toCredential),
          courses: (check(enrollments) as Row[]).map((e) => {
            const c = courses.find((x) => x.id === e.course_id);
            return {
              courseId: e.course_id,
              courseTitle: c?.title ?? e.course_id,
              enrolledAt: e.enrolled_at,
              completedLessons: done[e.course_id] ?? 0,
              totalLessons: c ? c.modules.flatMap((m) => m.lessons).filter((l) => l.published && l.required).length : 0,
              completedAt: e.completed_at,
            };
          }),
        };
      },
      async listCredentials(search) {
        let q = sb.from("credentials").select("*").order("issued_at", { ascending: false }).limit(300);
        const t = search?.trim().replace(/[%,()]/g, "");
        if (t) q = q.or(`credential_id.ilike.%${t}%,recipient_name.ilike.%${t}%,badge_name.ilike.%${t}%`);
        return (check(await q) as Row[]).map(toCredential);
      },
      async deleteCredential(credentialId, reason) {
        check(await sb.rpc("admin_delete_credential", { p_credential_id: credentialId, p_reason: reason }));
      },
      async revokeCredential(id, reason) {
        check(await sb.from("credentials").update({ status: "revoked", revoked_at: new Date().toISOString(), revoked_reason: reason }).eq("id", id));
      },
      async listCertificates(search) {
        return (check(await sb.rpc("admin_list_certificates")) as Row[]).map(toAdminCertificate).filter((c) => matchesCertificate(c, search));
      },
      async getCertificate(certificateId) {
        const id = certificateId.trim().toUpperCase();
        return (await backend.admin.listCertificates()).find((c) => c.certificateId === id) ?? null;
      },
      async issueCertificate(input) {
        return toCertificate(check(await sb.rpc("admin_issue_certificate", { p: certificatePayload(input) })) as Row);
      },
      async updateCertificate(certificateId, edit) {
        const p = { recipientEmail: edit.recipientEmail, userId: edit.userId, courseId: edit.courseId, templateId: edit.templateId };
        return toCertificate(check(await sb.rpc("admin_update_certificate", { p_certificate_id: certificateId, p })) as Row);
      },
      async reissueCertificate(certificateId, input, reason) {
        return toCertificate(check(await sb.rpc("admin_reissue_certificate", { p_certificate_id: certificateId, p: certificatePayload(input), p_reason: reason })) as Row);
      },
      async deleteCertificate(certificateId, reason) {
        check(await sb.rpc("admin_delete_certificate", { p_certificate_id: certificateId, p_reason: reason }));
      },
      async revokeCertificate(certificateId, reason) {
        check(await sb.rpc("admin_revoke_certificate", { p_certificate_id: certificateId, p_reason: reason }));
      },
      async listCertificateEvents(certificateId) {
        let q = sb.from("certificate_events").select("*").order("created_at", { ascending: false }).limit(500);
        if (certificateId) q = q.eq("certificate_id", certificateId.trim().toUpperCase());
        return (check(await q) as Row[]).map((r) => ({
          id: r.id,
          certificateId: r.certificate_id,
          action: r.action,
          actorName: r.actor_name,
          details: r.details ?? {},
          createdAt: r.created_at,
        }));
      },
      async listCertificateTemplates() {
        return (check(await sb.from("certificate_templates").select("*").order("position")) as Row[]).map((r) => ({
          id: r.id,
          name: r.name,
          description: r.description,
          active: r.active,
        }));
      },
      async listOrders() {
        const [orders, profiles, courses, tracks, certs] = await Promise.all([
          sb.from("certificate_orders").select("*").order("created_at", { ascending: false }).limit(300),
          sb.from("profiles").select("id, full_name, email"),
          sb.from("courses").select("id, title"),
          sb.from("tracks").select("id, title, programme_title"),
          sb.from("certificates").select("user_id, course_id, track_id, certificate_id, status").eq("status", "valid").in("source", ["course", "programme"]),
        ]);
        const people = new Map((check(profiles) as Row[]).map((p) => [p.id, p]));
        const titles = new Map((check(courses) as Row[]).map((c) => [c.id, c.title]));
        const programmes = new Map((check(tracks) as Row[]).map((t) => [t.id, `Professional Programme: ${t.programme_title ?? t.title}`]));
        const issued = check(certs) as Row[];
        return (check(orders) as Row[]).map((r) => ({
          ...toOrder(r),
          learnerName: people.get(r.user_id)?.full_name ?? "Unknown",
          learnerEmail: people.get(r.user_id)?.email ?? "",
          courseTitle: r.track_id ? (programmes.get(r.track_id) ?? r.track_id) : (titles.get(r.course_id) ?? r.course_id),
          certificateId: issued.find((c) => c.user_id === r.user_id && (r.track_id ? c.track_id === r.track_id : c.course_id === r.course_id))?.certificate_id ?? null,
        }));
      },
      async listPracticeSubmissions() {
        const [subs, profiles, projects, creds] = await Promise.all([
          sb.from("practice_submissions").select("*").order("updated_at", { ascending: false }).limit(500),
          sb.from("profiles").select("id, full_name, email"),
          sb.from("practice_projects").select("id, title"),
          sb.from("credentials").select("user_id, project_id, credential_id").eq("kind", "project_badge").eq("status", "valid"),
        ]);
        const people = new Map((check(profiles) as Row[]).map((p) => [p.id, p]));
        const titles = new Map((check(projects) as Row[]).map((p) => [p.id, p.title]));
        const badges = check(creds) as Row[];
        return (check(subs) as Row[]).map((r) => ({
          ...toPracticeSubmission(r),
          learnerName: people.get(r.user_id)?.full_name || "Unknown",
          learnerEmail: people.get(r.user_id)?.email ?? "",
          projectTitle: titles.get(r.project_id) ?? r.project_id,
          credentialId: badges.find((b) => b.user_id === r.user_id && b.project_id === r.project_id)?.credential_id ?? null,
        }));
      },
      async reviewPracticeSubmission(id, reviewed, note) {
        check(await sb.rpc("admin_review_practice_submission", { p_id: id, p_reviewed: reviewed, p_note: note }));
      },
      async grantCertificate(orderId, note) {
        return toCertificate(check(await sb.rpc("admin_grant_certificate", { p_order_id: orderId, p_note: note })) as Row);
      },
      async listPrices() {
        return (check(await sb.from("certificate_prices").select("*").order("kind").order("position")) as Row[]).map(toPrice);
      },
      async savePrice(price) {
        check(await sb.from("certificate_prices").upsert({ kind: price.kind, currency: price.currency.toUpperCase(), amount: price.amount, active: price.active, position: price.position }, { onConflict: "kind,currency" }));
      },
      async listSubmissions() {
        const [subs, profiles, projects] = await Promise.all([
          sb.from("project_submissions").select("*").order("submitted_at", { ascending: false }),
          sb.from("profiles").select("id, full_name"),
          sb.from("projects").select("id, title"),
        ]);
        const names = new Map((check(profiles) as Row[]).map((p) => [p.id, p.full_name]));
        const titles = new Map((check(projects) as Row[]).map((p) => [p.id, p.title]));
        return (check(subs) as Row[]).map((r) => ({ ...toSubmission(r), studentName: names.get(r.user_id) ?? "Unknown", projectTitle: titles.get(r.project_id) ?? r.project_id }));
      },
      async reviewSubmission(id, status, feedback) {
        check(await sb.from("project_submissions").update({ status, feedback, reviewed_at: new Date().toISOString() }).eq("id", id));
      },
    },
  };
  return backend;
}
