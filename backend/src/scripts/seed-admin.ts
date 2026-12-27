import { z } from "zod";
import { password } from "../controllers/auth";
import { prisma } from "../lib/prisma";
import { createUser } from "../services/users";

/** Creates the first admin from environment variables. No credentials are built in. */
async function main() {
  const input = z
    .object({ ADMIN_NAME: z.string().min(2).default("Administrator"), ADMIN_EMAIL: z.string().email(), ADMIN_PASSWORD: password })
    .parse(process.env);
  const email = input.ADMIN_EMAIL.toLowerCase();
  if (await prisma.user.findUnique({ where: { email } })) {
    console.log(`A user with ${email} already exists; nothing changed.`);
    return;
  }
  await createUser({ name: input.ADMIN_NAME, email, password: input.ADMIN_PASSWORD, role: "ADMIN" });
  console.log(`Admin ${email} created.`);
}

main()
  .catch((e) => {
    console.error(e.issues ?? e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
