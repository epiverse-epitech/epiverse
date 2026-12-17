import { Prisma } from '../generated/prisma/client';

// A student belongs to the school whose domain is the domain of their e-mail
// (school.domain, e.g. epitech.eu). The whole domain must match: a.epitech.eu
// does not match epitech.eu. Returns the school id, or null.
export async function findSchoolByEmail(
  tx: Prisma.TransactionClient,
  email: string,
): Promise<number | null> {
  const domain = email.slice(email.lastIndexOf('@') + 1);
  if (!domain) return null;
  const school = await tx.school.findFirst({
    where: { domain: { equals: domain, mode: 'insensitive' } },
    select: { id: true },
    orderBy: { id: 'asc' },
  });
  return school?.id ?? null;
}
