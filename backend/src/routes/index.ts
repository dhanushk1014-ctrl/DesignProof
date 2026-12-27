import { Router } from "express";
import rateLimit from "express-rate-limit";
import { env } from "../config/env";
import * as admin from "../controllers/admin";
import * as auth from "../controllers/auth";
import * as designs from "../controllers/designs";
import * as feedback from "../controllers/feedback";
import * as insights from "../controllers/insights";
import * as projects from "../controllers/projects";
import { authenticate, requireRole } from "../middleware/auth";
import { upload } from "../middleware/upload";

export const router = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  skip: () => env.NODE_ENV === "test",
  message: { error: "Too many failed attempts. Try again in 15 minutes." },
});
router.post("/auth/login", loginLimiter, auth.login);

router.use(authenticate);
const adminOnly = requireRole("ADMIN");
const staff = requireRole("ADMIN", "TEAM_MEMBER");

router.post("/auth/logout", auth.logout);
router.get("/auth/me", auth.me);
router.patch("/auth/me", auth.updateProfile);
router.post("/auth/change-password", auth.changePassword);

router.get("/users", adminOnly, admin.listUsers);
router.post("/users", adminOnly, admin.addUser);
router.patch("/users/:id", adminOnly, admin.editUser);
router.get("/clients", adminOnly, admin.listClients);
router.post("/clients", adminOnly, admin.addClient);
router.get("/clients/:id", adminOnly, admin.getClient);
router.patch("/clients/:id", adminOnly, admin.editClient);

router.get("/projects", projects.list);
router.post("/projects", adminOnly, projects.create);
router.get("/projects/:id", projects.detail);
router.patch("/projects/:id", adminOnly, projects.update);
router.put("/projects/:id/members", adminOnly, projects.members);
router.get("/projects/:id/activity", projects.activity);

// Role checks run before multer, so unauthorised uploads are rejected without being read.
router.post("/projects/:id/submissions", staff, upload, designs.create);
router.get("/submissions", designs.list);
router.get("/submissions/:id", designs.detail);
router.patch("/submissions/:id", staff, designs.update);
router.post("/submissions/:id/versions", staff, upload, designs.addVersion);
router.get("/versions/:id/file", designs.file);

router.post("/submissions/:id/comments", feedback.comment);
router.post("/comments/:id/revision", feedback.fromComment);
router.get("/revisions", feedback.listRevisions);
router.get("/revisions/:id", feedback.revision);
router.post("/revisions/:id/responses", feedback.respond);
router.post("/versions/:id/decision", requireRole("CLIENT"), feedback.decide);
router.get("/approvals", feedback.approvals);

router.get("/dashboard", insights.summary);
router.get("/reports/:type", insights.report);
router.get("/notifications", insights.notifications);
router.post("/notifications/read-all", insights.readAll);
router.patch("/notifications/:id/read", insights.readOne);
