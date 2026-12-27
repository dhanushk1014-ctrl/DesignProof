import { z } from "zod";
import { password } from "../controllers/auth";
import { env } from "../config/env";
import { prisma } from "../lib/prisma";
import type { AuthUser } from "../middleware/auth";
import { addVersion, createSubmission } from "../services/designs";
import { addComment, decide, respondToRevision } from "../services/feedback";
import { createProject } from "../services/projects";
import { createUser } from "../services/users";
import { brochurePdf, mockupPng } from "./demo-files";

/** Sample data for local development only. Built through the real services, so history is genuine. */
async function main() {
  if (env.NODE_ENV === "production") throw new Error("Demo data must not be loaded in production");
  const demoPassword = password.parse(z.string({ error: "Set DEMO_PASSWORD" }).parse(process.env.DEMO_PASSWORD));
  if (await prisma.user.findUnique({ where: { email: "admin@demo.test" } })) {
    console.log("Demo data already present; nothing changed.");
    return;
  }
  const make = async (name: string, email: string, role: AuthUser["role"], clientId: string | null = null) => {
    const u = await createUser({ name, email, role, clientId, password: demoPassword });
    return { id: u.id, name, email, role, clientId } as AuthUser;
  };
  const acme = await prisma.client.create({ data: { companyName: "Acme Retail", contactName: "Priya Raman", contactEmail: "priya@demo.test" } });
  const nova = await prisma.client.create({ data: { companyName: "Nova Health", contactName: "Arjun Mehta", contactEmail: "arjun@demo.test" } });
  const admin = await make("Asha Admin", "admin@demo.test", "ADMIN");
  const team = await make("Karthik Designer", "team@demo.test", "TEAM_MEMBER");
  const priya = await make("Priya Raman", "priya@demo.test", "CLIENT", acme.id);
  await make("Arjun Mehta", "arjun@demo.test", "CLIENT", nova.id);

  const shop = await createProject(admin, { name: "Storefront redesign", description: "New e-commerce home and checkout.", clientId: acme.id, memberIds: [team.id] });
  const portal = await createProject(admin, { name: "Patient portal", description: "Appointment booking UI.", clientId: nova.id, memberIds: [team.id] });

  const home = await createSubmission(team, shop.id, { title: "Home page", description: "First concept" }, mockupPng("home-v1.png", [99, 102, 241]));
  await addComment(priya, home.id, { body: "Please use our teal brand colour and make the headline shorter.", isRevision: true });
  const revision = await prisma.revisionRequest.findFirstOrThrow({ where: { submissionId: home.id } });
  await respondToRevision(team, revision.id, { message: "Updated colours, new version on the way.", status: "IN_PROGRESS" });
  await addVersion(team, home.id, { description: "Teal accent applied" }, mockupPng("home-v2.png", [13, 148, 136]));
  await respondToRevision(team, revision.id, { message: "Done in version 2.", status: "RESOLVED" });

  const guide = await createSubmission(team, shop.id, { title: "Brand guidelines", allowDownload: false }, await brochurePdf("brand-guidelines.pdf"));
  const v1 = await prisma.designVersion.findFirstOrThrow({ where: { submissionId: guide.id } });
  await decide(priya, v1.id, { decision: "APPROVED", explanation: "Looks great." });

  await createSubmission(team, portal.id, { title: "Booking screen" }, mockupPng("booking.png", [37, 99, 235]));
  console.log("Demo data created. Sign in as admin@demo.test, team@demo.test, priya@demo.test or arjun@demo.test.");
}

main()
  .catch((e) => {
    console.error(e.issues ?? e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
