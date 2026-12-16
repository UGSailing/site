import { isPrismaClientKnownRequestError, PrismaErrorCode } from '@zenstackhq/runtime';
import type { getPrisma } from '@/lib/auth';

/*
 * Soft delete replaces the schema's onDelete cascades: deleting a parent stamps the same
 * `deletedAt` on its not-yet-deleted descendants, and restoring the parent clears exactly
 * the rows carrying that stamp (rows deleted separately stay deleted).
 *
 * All writes go through the policy-enhanced client, so the `deletedAt` field rule
 * (Captain/Web only) decides who may delete or restore.
 */

type Db = Awaited<ReturnType<typeof getPrisma>>;
type Where = Record<string, unknown>;

interface SoftDeletable {
    idType: 'int' | 'string';
    /** descendants to stamp along with the parent, keyed by REST model name */
    children: { model: string; where: (id: number | string) => Where }[];
    /**
     * parents whose soft delete also hides this row (the schema's parent-deleted read rules);
     * restoring is refused while one of them is still deleted
     */
    parents?: { label: string; where: Where }[];
}

const deleted = { deletedAt: { not: null } };

/** Every model extending TimestampBase, keyed by its REST type (lower-camel model name). */
export const SOFT_DELETABLE: Record<string, SoftDeletable> = {
    board: {
        idType: 'int',
        children: [
            { model: 'boardMemberYear', where: (id) => ({ boardId: id }) },
            { model: 'boardMemberPosition', where: (id) => ({ boardmember: { boardId: id } }) },
        ],
    },
    boardMember: {
        idType: 'int',
        children: [
            { model: 'boardMemberYear', where: (id) => ({ boardMemberId: id }) },
            { model: 'boardMemberPosition', where: (id) => ({ boardmember: { boardMemberId: id } }) },
        ],
    },
    boardMemberYear: {
        idType: 'int',
        children: [{ model: 'boardMemberPosition', where: (id) => ({ boardMemberYearId: id }) }],
        parents: [
            { label: 'board', where: { board: deleted } },
            { label: 'board member', where: { boardmember: deleted } },
        ],
    },
    position: {
        idType: 'int',
        children: [{ model: 'boardMemberPosition', where: (id) => ({ positionId: id }) }],
    },
    // User.partner_id is kept on purpose so a restore brings the link back.
    partner: {
        idType: 'int',
        children: [{ model: 'vacancy', where: (id) => ({ partnerId: id }) }],
    },
    boardMemberPosition: {
        idType: 'int',
        children: [],
        parents: [
            { label: 'position', where: { position: deleted } },
            { label: 'board member year', where: { boardmember: deleted } },
            { label: 'board', where: { boardmember: { board: deleted } } },
            { label: 'board member', where: { boardmember: { boardmember: deleted } } },
        ],
    },
    vacancy: { idType: 'int', children: [], parents: [{ label: 'partner', where: { partner: deleted } }] },
    event: { idType: 'int', children: [] },
    news: { idType: 'int', children: [] },
    media: { idType: 'string', children: [] },
};

/** Own-key check: `in` would also accept inherited keys like `constructor` or `__proto__`. */
export function isSoftDeletable(model: string): boolean {
    return Object.hasOwn(SOFT_DELETABLE, model);
}

type Delegate = {
    findUnique(args: unknown): Promise<{ deletedAt: Date | null } | null>;
    findFirst(args: unknown): Promise<unknown>;
    update(args: unknown): Promise<{ deletedAt: Date | null }>;
    updateMany(args: unknown): Promise<{ count: number }>;
};

export type SoftDeleteResult =
    | { status: 200; body: { data: { type: string; id: string; attributes: { deletedAt: string | null } } } }
    | { status: number; body: { errors: { status: number; title: string; detail?: string }[] } };

function fail(status: number, title: string, detail?: string): SoftDeleteResult {
    return { status, body: { errors: [{ status, title, ...(detail ? { detail } : {}) }] } };
}

async function run(
    db: Db,
    model: string,
    rawId: string,
    action: 'delete' | 'restore',
): Promise<SoftDeleteResult> {
    if (!isSoftDeletable(model)) return fail(404, 'Unsupported model', `${model} cannot be soft-deleted`);
    const meta = SOFT_DELETABLE[model];

    const id = meta.idType === 'int' ? Number(rawId) : rawId;
    if (meta.idType === 'int' && !Number.isInteger(id)) return fail(400, 'Invalid id');

    try {
        const outcome = await db.$transaction(async (tx: unknown): Promise<
            { deletedAt: Date | null } | { notFound: true } | { deletedParent: string }
        > => {
            const client = tx as unknown as Record<string, Delegate>;
            const current = await client[model].findUnique({ where: { id }, select: { deletedAt: true } });
            if (!current) return { notFound: true };

            if (action === 'delete') {
                if (current.deletedAt) return { deletedAt: current.deletedAt }; // already deleted: no-op
                const stamp = new Date();
                for (const child of meta.children) {
                    await client[child.model].updateMany({
                        where: { ...child.where(id), deletedAt: null },
                        data: { deletedAt: stamp },
                    });
                }
                return await client[model].update({ where: { id }, data: { deletedAt: stamp } });
            }

            if (!current.deletedAt) return { deletedAt: null }; // not deleted: no-op
            for (const parent of meta.parents ?? []) {
                if (await client[model].findFirst({ where: { id, ...parent.where }, select: { id: true } })) {
                    return { deletedParent: parent.label };
                }
            }
            for (const child of meta.children) {
                await client[child.model].updateMany({
                    where: { ...child.where(id), deletedAt: current.deletedAt },
                    data: { deletedAt: null },
                });
            }
            return await client[model].update({ where: { id }, data: { deletedAt: null } });
        });

        if ('notFound' in outcome) return fail(404, 'Resource not found');
        if ('deletedParent' in outcome) {
            return fail(
                409,
                'Parent is deleted',
                `Its ${outcome.deletedParent} is still deleted, so it would stay hidden on the site. Restore the ${outcome.deletedParent} first.`,
            );
        }
        const { deletedAt } = outcome;
        return {
            status: 200,
            body: { data: { type: model, id: rawId, attributes: { deletedAt: deletedAt?.toISOString() ?? null } } },
        };
    } catch (err) {
        if (isPrismaClientKnownRequestError(err)) {
            if (err.code === PrismaErrorCode.CONSTRAINT_FAILED) return fail(403, 'Operation is forbidden');
            if (err.code === PrismaErrorCode.DEPEND_ON_RECORD_NOT_FOUND) return fail(404, 'Resource not found');
        }
        throw err;
    }
}

export const softDelete = (db: Db, model: string, id: string) => run(db, model, id, 'delete');
export const restore = (db: Db, model: string, id: string) => run(db, model, id, 'restore');
