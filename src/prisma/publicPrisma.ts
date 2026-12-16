import { enhance } from '@zenstackhq/runtime';
import prisma from '@/prisma';

/**
 * Anonymous, policy-enforced client for public pages.
 * Always anonymous (even for logged-in admins) so soft-deleted rows never show up on the site.
 */
const publicPrisma = enhance(prisma);

export default publicPrisma;
