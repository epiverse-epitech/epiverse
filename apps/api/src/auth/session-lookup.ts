import { PrismaService } from '../prisma/prisma.service';
import { isOpenAccount } from './account-state';
import { hashSessionToken } from './session-token';

export type OpenSession = {
  sessionId: number;
  userId: number;
  publicId: string;
  email: string;
  firstName: string;
  lastName: string;
  cguAccepted: boolean;
  roles: string[];
  expiresAt: Date;
};

// Finds the session of a token, or null when it is unknown, revoked, expired,
// or belongs to a closed account. Shared by SessionGuard (HTTP) and the campus
// gateway (WebSocket), so both apply exactly the same rule.
export async function findOpenSession(
  prisma: PrismaService,
  token: string,
  cguVersion: string,
): Promise<OpenSession | null> {
  // Only the hash is stored, so the lookup is done on the hash of the token.
  const session = await prisma.user_session.findUnique({
    where: { token_hash: hashSessionToken(token) },
    select: {
      id: true,
      revoked_at: true,
      expires_at: true,
      users: {
        select: {
          id: true,
          public_id: true,
          email: true,
          first_name: true,
          last_name: true,
          is_active: true,
          deleted_at: true,
          // Read in the same query: the acceptance of the current version, if any.
          user_cgu_acceptance: {
            where: { version: cguVersion },
            select: { version: true },
          },
          user_role: { select: { role: { select: { name: true } } } },
        },
      },
    },
  });
  if (
    !session ||
    session.revoked_at ||
    session.expires_at <= new Date() ||
    !isOpenAccount(session.users)
  ) {
    return null;
  }
  const user = session.users;
  return {
    sessionId: session.id,
    userId: user.id,
    publicId: user.public_id,
    email: user.email,
    firstName: user.first_name,
    lastName: user.last_name,
    cguAccepted: user.user_cgu_acceptance.length > 0,
    roles: user.user_role.map((r) => r.role.name).sort(),
    expiresAt: session.expires_at,
  };
}
