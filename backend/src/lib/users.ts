import { db } from "../db";
import { users } from "../db/schema";
import { parseRole } from "./roles";

/**
 * Minimal shape of a Clerk user that we depend on. Keeping it structural means
 * we can pass both webhook payload users and `clerkClient.users.getUser()`
 * results without importing Clerk's full types everywhere.
 */
export type ClerkUserLike = {
  id: string;
  first_name?: string | null;
  last_name?: string | null;
  username?: string | null;
  primary_email_address_id?: string | null;
  email_addresses?:
    | Array<{ id: string; email_address: string }>
    | null;
  public_metadata?: Record<string, unknown> | null;
};

export function getPrimaryEmail(user: ClerkUserLike): string {
  return (
    user.email_addresses?.find(
      (email) => email.id === user.primary_email_address_id,
    )?.email_address ??
    user.email_addresses?.[0]?.email_address ??
    ""
  );
}

export function getDisplayName(user: ClerkUserLike): string | null {
  return (
    [user.first_name, user.last_name].filter(Boolean).join(" ") ||
    user.username ||
    null
  );
}

/**
 * Creates the user in Neon the first time Clerk reports them, and keeps the
 * local row in sync on later updates. Requires a UNIQUE constraint on
 * users.clerk_user_id (see schema.ts) for ON CONFLICT to work.
 */
export async function upsertUserFromClerk(user: ClerkUserLike) {
  const email = getPrimaryEmail(user);
  const displayName = getDisplayName(user);
  const role = parseRole(user.public_metadata?.role);

  await db
    .insert(users)
    .values({
      clerkUserId: user.id,
      email,
      displayName,
      role,
    })
    .onConflictDoUpdate({
      target: users.clerkUserId,
      set: { email, displayName, role, updatedAt: new Date() },
    });
}
