import type { ActivityType, NotificationType } from "@prisma/client";
import type { Tx } from "../lib/prisma";
import type { AuthUser } from "../middleware/auth";

export const logActivity = (tx: Tx, user: AuthUser, projectId: string, type: ActivityType, message: string) =>
  tx.activityLog.create({ data: { userId: user.id, projectId, type, message } });

/**
 * Staff actions notify the client's users and the project team; client actions notify
 * admins and the project team. The person who acted is never notified.
 */
export async function notify(
  tx: Tx,
  actor: AuthUser,
  project: { id: string; clientId: string },
  note: { type: NotificationType; title: string; message: string; link: string },
) {
  const recipients = await tx.user.findMany({
    where: {
      isActive: true,
      id: { not: actor.id },
      OR: [
        { role: "TEAM_MEMBER", memberships: { some: { projectId: project.id } } },
        actor.role === "CLIENT" ? { role: "ADMIN" } : { role: "CLIENT", clientId: project.clientId },
      ],
    },
    select: { id: true },
  });
  if (recipients.length) {
    await tx.notification.createMany({ data: recipients.map((r) => ({ userId: r.id, ...note })) });
  }
}
