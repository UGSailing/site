import { enhance } from '@zenstackhq/runtime';
import { NextRequestHandler } from '@zenstackhq/server/next';
import { NextRequest, NextResponse } from 'next/server';
import { RestApiHandler } from "@zenstackhq/server/api";
import prisma from '@/prisma';
import { auth } from '@/lib/auth';
import { isSoftDeletable, restore, softDelete } from '@/lib/softDelete';

async function getPrisma() {
    const session = await auth();
    if (session?.user) {
        const user = await prisma.user.findUnique({
            where: { id: session.user.id },
            include: {
                roles: {
                    include: { role: true }
                }
            }
        });
        if (user) {
            return enhance(prisma, { user });
        }
    }
    // anonymous user
    return enhance(prisma);
}

const handler = NextRequestHandler({
    getPrisma, 
    useAppDir: true, 
    handler: RestApiHandler({
        endpoint: (process.env.AUTH_URL ?? 'http://localhost:3000') + '/api/model/rest',
    }),

});

type RouteContext = { params: Promise<{ path: string[] }> };

/**
 * Soft delete: `DELETE /<model>/<id>` sets `deletedAt` (cascading to children) instead of
 * removing the row. Hard deletes are denied by the schema. Anything else, including
 * models without `deletedAt` and relationship deletes, goes to ZenStack unchanged.
 */
async function DELETE(req: NextRequest, context: RouteContext) {
    const { path } = await context.params;
    if (path.length !== 2 || !isSoftDeletable(path[0])) return handler(req, context);
    const { status, body } = await softDelete(await getPrisma(), path[0], path[1]);
    return NextResponse.json(body, { status });
}

/** `POST /<model>/<id>/restore` undoes a soft delete, including the children it cascaded to. */
async function POST(req: NextRequest, context: RouteContext) {
    const { path } = await context.params;
    if (path.length !== 3 || path[2] !== 'restore' || !isSoftDeletable(path[0])) {
        return handler(req, context);
    }
    const { status, body } = await restore(await getPrisma(), path[0], path[1]);
    return NextResponse.json(body, { status });
}

export {
    DELETE,
    handler as GET,
    handler as PATCH,
    POST,
    handler as PUT
};
