import { lazy, Suspense } from "react";
import { Navigate, Route, Routes, useParams } from "react-router";
import { Layout } from "@/components/Layout";
import { AuthProvider, PageLoading, RequireAuth } from "@/lib/auth";
import { CommunityProvider } from "@/lib/community";
import Home from "@/pages/Home";
import { ReferralCapture } from "@/lib/referral";

const Courses = lazy(() => import("@/pages/Courses"));
const CourseDetail = lazy(() => import("@/pages/CourseDetail"));
const Learn = lazy(() => import("@/pages/Learn"));
const Assessment = lazy(() => import("@/pages/Assessment"));
const Project = lazy(() => import("@/pages/Project"));
const CourseComplete = lazy(() => import("@/pages/CourseComplete"));
const CourseDownload = lazy(() => import("@/pages/CourseDownload"));
const ProgrammePurchase = lazy(() => import("@/pages/ProgrammePurchase"));
const Apply = lazy(() => import("@/pages/Apply"));
const Live = lazy(() => import("@/pages/Live"));
const Refer = lazy(() => import("@/pages/Refer"));
const AdminReferrals = lazy(() => import("@/pages/admin/AdminReferrals"));
const AdminFeedback = lazy(() => import("@/pages/admin/AdminFeedback"));
const LmsLayout = lazy(() => import("@/pages/Classroom"));
const MyClassroom = lazy(() => import("@/pages/MyClassroom"));
const MyHome = lazy(() => import("@/pages/MyClassroom").then((m) => ({ default: m.MyHome })));
const MyCourses = lazy(() => import("@/pages/MyClassroom").then((m) => ({ default: m.MyCourses })));
const MyDiscussions = lazy(() => import("@/pages/MyClassroom").then((m) => ({ default: m.MyDiscussions })));
const MyDiscussion = lazy(() => import("@/pages/MyClassroom").then((m) => ({ default: m.MyDiscussion })));
const MyBadges = lazy(() => import("@/pages/MyClassroom").then((m) => ({ default: m.MyBadges })));
const MyProjects = lazy(() => import("@/pages/MyClassroom").then((m) => ({ default: m.MyProjects })));
const DashboardRedirect = lazy(() => import("@/pages/MyClassroom").then((m) => ({ default: m.DashboardRedirect })));
const LmsHome = lazy(() => import("@/pages/Classroom").then((m) => ({ default: m.LmsHome })));
const LmsCourses = lazy(() => import("@/pages/Classroom").then((m) => ({ default: m.LmsCourses })));
const LmsSchedule = lazy(() => import("@/pages/Classroom").then((m) => ({ default: m.LmsSchedule })));
const LmsAssignments = lazy(() => import("@/pages/Classroom").then((m) => ({ default: m.LmsAssignments })));
const LmsGrades = lazy(() => import("@/pages/Classroom").then((m) => ({ default: m.LmsGrades })));
const LmsAnnouncements = lazy(() => import("@/pages/Classroom").then((m) => ({ default: m.LmsAnnouncements })));
const LmsCertificate = lazy(() => import("@/pages/Classroom").then((m) => ({ default: m.LmsCertificate })));
const LmsFreeCourses = lazy(() => import("@/pages/Classroom").then((m) => ({ default: m.LmsFreeCourses })));
const LmsDiscussions = lazy(() => import("@/pages/Classroom").then((m) => ({ default: m.LmsDiscussions })));
const LmsDiscussion = lazy(() => import("@/pages/Classroom").then((m) => ({ default: m.LmsDiscussion })));
const CoursePurchase = lazy(() => import("@/pages/CoursePurchase"));
const CertificatePurchase = lazy(() => import("@/pages/CertificatePurchase"));
const ProgrammeCertificate = lazy(() => import("@/pages/ProgrammeCertificate"));
const CredentialView = lazy(() => import("@/pages/CredentialView"));
function TrackRedirect() {
  const { slug } = useParams();
  return <Navigate to={`/programmes/${slug ?? ""}`} replace />;
}

const TracksList = lazy(() => import("@/pages/Tracks").then((m) => ({ default: m.TracksList })));
const TrackDetail = lazy(() => import("@/pages/Tracks").then((m) => ({ default: m.TrackDetail })));
const Students = lazy(() => import("@/pages/Students"));
const LearnerProfile = lazy(() => import("@/pages/LearnerProfile"));
const Projects = lazy(() => import("@/pages/Projects"));
const ProjectDetail = lazy(() => import("@/pages/ProjectDetail"));
const Certificates = lazy(() => import("@/pages/Certificates"));
const Events = lazy(() => import("@/pages/Events"));
const ChallengesList = lazy(() => import("@/pages/Challenges"));
const ChallengeDetail = lazy(() => import("@/pages/Challenges").then((m) => ({ default: m.ChallengeDetail })));
const ChallengeStatus = lazy(() => import("@/pages/Challenges").then((m) => ({ default: m.ChallengeStatus })));
const AdminCampaigns = lazy(() => import("@/pages/admin/AdminCampaigns"));
const AdminIntroductions = lazy(() => import("@/pages/admin/AdminIntroductions"));
const AdminCampaignOutline = lazy(() => import("@/pages/admin/AdminCampaignOutline"));
const ChallengeRoom = lazy(() => import("@/pages/ChallengeRoom"));
const AdminCampaignForm = lazy(() => import("@/pages/admin/AdminCampaignForm"));
const AdminCampaignRegistrations = lazy(() => import("@/pages/admin/AdminCampaignRegistrations"));
const EventDetail = lazy(() => import("@/pages/EventDetail"));
const Community = lazy(() => import("@/pages/Community"));
const CommunityPost = lazy(() => import("@/pages/Community").then((m) => ({ default: m.CommunityPost })));
const Welcome = lazy(() => import("@/pages/Welcome"));
const Verify = lazy(() => import("@/pages/Verify"));
const VerifySearch = lazy(() => import("@/pages/Verify").then((m) => ({ default: m.VerifySearch })));
const About = lazy(() => import("@/pages/About"));
const Feedback = lazy(() => import("@/pages/Feedback"));
const SignIn = lazy(() => import("@/pages/auth/SignIn"));
const SignUp = lazy(() => import("@/pages/auth/SignUp"));
const ResetPassword = lazy(() => import("@/pages/auth/ResetPassword"));
const UpdatePassword = lazy(() => import("@/pages/auth/UpdatePassword"));
const CertificateView = lazy(() => import("@/pages/CertificateView"));
const Profile = lazy(() => import("@/pages/Profile"));
const NotFound = lazy(() => import("@/pages/NotFound"));

const AdminLayout = lazy(() => import("@/pages/admin/AdminLayout"));
const AdminOverview = lazy(() => import("@/pages/admin/AdminOverview"));
const AdminCourses = lazy(() => import("@/pages/admin/AdminCourses"));
const AdminCourseEditor = lazy(() => import("@/pages/admin/AdminCourseEditor"));
const AdminLessonEditor = lazy(() => import("@/pages/admin/AdminLessonEditor"));
const AdminAssessment = lazy(() => import("@/pages/admin/AdminAssessment"));
const AdminStudents = lazy(() => import("@/pages/admin/AdminStudents").then((m) => ({ default: m.AdminStudents })));
const AdminStudent = lazy(() => import("@/pages/admin/AdminStudents").then((m) => ({ default: m.AdminStudent })));
const AdminEvents = lazy(() => import("@/pages/admin/AdminEvents"));
const AdminEventForm = lazy(() => import("@/pages/admin/AdminEventForm"));
const AdminEventRegistrations = lazy(() => import("@/pages/admin/AdminEventRegistrations"));
const AdminCommunity = lazy(() => import("@/pages/admin/AdminCommunity"));
const AdminTracking = lazy(() => import("@/pages/admin/AdminTracking"));
const AdminSettings = lazy(() => import("@/pages/admin/AdminSettings"));
const AdminCertificates = lazy(() => import("@/pages/admin/AdminCertificates"));
const AdminCertificatePayments = lazy(() => import("@/pages/admin/AdminCertificates").then((m) => ({ default: m.AdminCertificatePayments })));
const AdminCertificateIssue = lazy(() => import("@/pages/admin/AdminCertificateForm").then((m) => ({ default: m.AdminCertificateIssue })));
const AdminCertificateEdit = lazy(() => import("@/pages/admin/AdminCertificateForm").then((m) => ({ default: m.AdminCertificateEdit })));
const AdminCertificateDetail = lazy(() => import("@/pages/admin/AdminCertificateDetail"));
const AdminCredentials = lazy(() => import("@/pages/admin/AdminCredentials"));
const AdminEnrollments = lazy(() => import("@/pages/admin/AdminProgrammes").then((m) => ({ default: m.AdminEnrollments })));
const AdminPayments = lazy(() => import("@/pages/admin/AdminPayments"));
const AdminProgrammes = lazy(() => import("@/pages/admin/AdminProgrammeEditor").then((m) => ({ default: m.AdminProgrammes })));
const AdminApplications = lazy(() => import("@/pages/admin/AdminApplications"));
const AdminClassroom = lazy(() => import("@/pages/admin/AdminClassroom"));
const AdminForum = lazy(() => import("@/pages/admin/AdminForum"));
const AdminProgrammeEditor = lazy(() => import("@/pages/admin/AdminProgrammeEditor").then((m) => ({ default: m.AdminProgrammeEditor })));
const AdminEmails = lazy(() => import("@/pages/admin/AdminEmails"));
const AdminSubmissions = lazy(() => import("@/pages/admin/AdminSubmissions"));
const AdminPracticeProjects = lazy(() => import("@/pages/admin/AdminPracticeProjects"));

/** Route tree shared by the browser (BrowserRouter) and the prerenderer (StaticRouter). */
export function AppRoutes() {
  return (
    <AuthProvider>
      <CommunityProvider>
      <ReferralCapture />
      <Routes>
        {/* The free live class landing page has no site navigation: ads send people here to sign up. */}
        {["live", "live/:slug"].map((path) => (
          <Route
            key={path}
            path={path}
            element={
              <Suspense fallback={<PageLoading />}>
                <Live />
              </Suspense>
            }
          />
        ))}
        {/* The admin area is an app of its own too. */}
        <Route
          path="admin"
          element={
            <Suspense fallback={<PageLoading />}>
              <AdminLayout />
            </Suspense>
          }
        >
          <Route path="programmes" element={<AdminProgrammes />} />
          <Route path="programmes/:slug" element={<AdminProgrammeEditor />} />
          <Route path="emails" element={<AdminEmails />} />
          <Route path="enrollments" element={<AdminEnrollments />} />
          <Route path="applications" element={<AdminApplications />} />
          <Route path="referrals" element={<AdminReferrals />} />
          <Route path="feedback" element={<AdminFeedback />} />
          <Route path="classroom" element={<AdminClassroom />} />
          <Route path="payments" element={<AdminPayments />} />
          <Route path="analytics" element={<Navigate to="/admin" replace />} />
          <Route index element={<AdminOverview />} />
          <Route path="courses" element={<AdminCourses />} />
          <Route path="courses/:slug" element={<AdminCourseEditor />} />
          <Route path="courses/:slug/lessons/:lessonId" element={<AdminLessonEditor />} />
          <Route path="courses/:slug/assessment" element={<AdminAssessment />} />
          <Route path="courses/:slug/modules/:moduleId/assessment" element={<AdminAssessment />} />
          <Route path="students" element={<AdminStudents />} />
          <Route path="students/:userId" element={<AdminStudent />} />
          <Route path="submissions" element={<AdminSubmissions />} />
          <Route path="practice" element={<AdminPracticeProjects />} />
          <Route path="credentials" element={<AdminCredentials />} />
          <Route path="events" element={<AdminEvents />} />
          <Route path="events/new" element={<AdminEventForm />} />
          <Route path="events/:eventId" element={<AdminEventForm />} />
          <Route path="events/:eventId/registrations" element={<AdminEventRegistrations />} />
          <Route path="challenges" element={<AdminCampaigns />} />
          <Route path="introductions" element={<AdminIntroductions />} />
          <Route path="challenges/new" element={<AdminCampaignForm />} />
          <Route path="challenges/registrations" element={<AdminCampaignRegistrations />} />
          <Route path="challenges/:campaignId" element={<AdminCampaignForm />} />
          <Route path="challenges/:campaignId/registrations" element={<AdminCampaignRegistrations />} />
          <Route path="challenges/:campaignId/outline" element={<AdminCampaignOutline />} />
          <Route path="community" element={<AdminCommunity />} />
          <Route path="forum" element={<AdminForum />} />
          <Route path="settings" element={<Navigate to="/admin/settings/community" replace />} />
          <Route path="settings/community" element={<AdminSettings />} />
          <Route path="settings/tracking" element={<AdminTracking />} />
          <Route path="certificates" element={<AdminCertificates />} />
          <Route path="certificates/payments" element={<AdminCertificatePayments />} />
          <Route path="certificates/new" element={<AdminCertificateIssue mode="new" />} />
          <Route path="certificates/:certificateId" element={<AdminCertificateDetail />} />
          <Route path="certificates/:certificateId/edit" element={<AdminCertificateEdit />} />
          <Route path="certificates/:certificateId/reissue" element={<AdminCertificateIssue mode="reissue" />} />
        </Route>
        {/* The programme LMS is an app of its own, with no marketing header or footer. */}
        {/* Every learner's own classroom: their free courses, badges and projects. */}
        <Route
          path="classroom"
          element={
            <Suspense fallback={<PageLoading />}>
              <MyClassroom />
            </Suspense>
          }
        >
          <Route index element={<MyHome />} />
          <Route path="my-courses" element={<MyCourses />} />
          <Route path="discussions" element={<MyDiscussions />} />
          <Route path="discussions/:postId" element={<MyDiscussion />} />
          <Route path="badges" element={<MyBadges />} />
          <Route path="projects" element={<MyProjects />} />
        </Route>
        <Route
          path="classroom/:slug"
          element={
            <Suspense fallback={<PageLoading />}>
              <LmsLayout />
            </Suspense>
          }
        >
          <Route index element={<LmsHome />} />
          <Route path="courses" element={<LmsCourses />} />
          <Route path="schedule" element={<LmsSchedule />} />
          <Route path="assignments" element={<LmsAssignments />} />
          <Route path="grades" element={<LmsGrades />} />
          <Route path="announcements" element={<LmsAnnouncements />} />
          <Route path="discussions" element={<LmsDiscussions />} />
          <Route path="discussions/:postId" element={<LmsDiscussion />} />
          <Route path="certificate" element={<LmsCertificate />} />
          <Route path="free-courses" element={<LmsFreeCourses />} />
          <Route path=":course/:lesson" element={<Learn />} />
        </Route>
        {/* The printable course has no site navigation, so it sits outside the Layout. */}
        <Route
          path="courses/:slug/download"
          element={
            <Suspense fallback={<PageLoading />}>
              <CourseDownload />
            </Suspense>
          }
        />
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="courses" element={<Courses />} />
          <Route path="courses/:slug" element={<CourseDetail />} />
          <Route path="courses/:slug/assessment" element={<Assessment />} />
          <Route path="courses/:slug/project" element={<Project />} />
          <Route path="courses/:slug/modules/:moduleId/check" element={<Assessment />} />
          <Route path="courses/:slug/complete" element={<CourseComplete />} />
          <Route path="courses/:slug/enroll" element={<CoursePurchase />} />
          <Route path="courses/:slug/certificate" element={<CertificatePurchase />} />
          <Route path="credentials/:credentialId" element={<CredentialView />} />
          <Route path="learn/:course/:lesson" element={<Learn />} />
          <Route path="programmes" element={<TracksList />} />
          <Route path="programmes/:slug" element={<TrackDetail />} />
          <Route path="programmes/:slug/enroll" element={<ProgrammePurchase />} />
          <Route path="apply" element={<Apply />} />
          <Route path="apply/:slug" element={<Apply />} />
          <Route path="programmes/:slug/certificate" element={<ProgrammeCertificate />} />
          <Route path="tracks" element={<Navigate to="/programmes" replace />} />
          <Route path="tracks/:slug" element={<TrackRedirect />} />
          <Route path="paths" element={<Navigate to="/programmes/data-analyst" replace />} />
          <Route path="students" element={<Students />} />
          <Route path="learners/:slug" element={<LearnerProfile />} />
          <Route path="projects" element={<Projects />} />
          <Route path="projects/:slug" element={<ProjectDetail />} />
          <Route path="events" element={<Events />} />
          <Route path="events/:slug" element={<EventDetail />} />
          <Route path="challenges" element={<ChallengesList />} />
          <Route path="challenges/:slug" element={<ChallengeDetail />} />
          <Route path="challenges/:slug/status" element={<ChallengeStatus />} />
          <Route path="challenges/:slug/room" element={<ChallengeRoom />} />
          <Route path="community" element={<Community />} />
          <Route
            path="community/post/:id"
            element={
              <RequireAuth>
                <CommunityPost />
              </RequireAuth>
            }
          />
          <Route path="welcome" element={<Welcome />} />
          <Route path="certificates" element={<Certificates />} />
          <Route path="verify" element={<VerifySearch />} />
          <Route path="verify/:credentialId" element={<Verify />} />
          <Route path="about" element={<About />} />
          <Route path="feedback" element={<Feedback />} />
          <Route path="sign-in" element={<SignIn />} />
          <Route path="sign-up" element={<SignUp />} />
          <Route path="reset-password" element={<ResetPassword />} />
          <Route path="update-password" element={<UpdatePassword />} />
          <Route path="dashboard" element={<DashboardRedirect />} />
          <Route path="dashboard/certificates/:certificateId" element={<CertificateView />} />
          <Route path="profile" element={<Profile />} />
          <Route path="refer" element={<Refer />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
      </CommunityProvider>
    </AuthProvider>
  );
}

