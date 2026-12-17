import { Prisma } from '../generated/prisma/client';
import { RecruiterStatusDto } from './dto/recruiter.dto';

// Role of an approved recruiter. Given only when an admin approves the request
// (#163); until then the account keeps no recruiter right.
export const RECRUITER_ROLE = 'company_rep';

// A request is the company attached to the account (users.company_id):
// pending without the role, approved with it.
export const RECRUITER_STATE = {
  company: {
    select: { organisation: { select: { public_id: true, name: true } } },
  },
  user_role: { select: { role: { select: { name: true } } } },
} satisfies Prisma.usersSelect;

type StateRow = Prisma.usersGetPayload<{ select: typeof RECRUITER_STATE }>;

export const recruiterStatus = (row: StateRow): RecruiterStatusDto => {
  const company = row.company?.organisation;
  if (!company) return { status: 'none', company: null };
  const approved = row.user_role.some((r) => r.role.name === RECRUITER_ROLE);
  return {
    status: approved ? 'approved' : 'pending',
    company: { id: company.public_id, name: company.name },
  };
};
