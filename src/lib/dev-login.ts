import { randomUUID } from "crypto";
import { NextResponse, type NextRequest } from "next/server";
import prisma from "@/prisma";

/**
 * Dev-only login that skips Discord. It creates a database session for a fixed
 * dev user, the same way Auth.js would, so `auth()`, the middleware and the
 * ZenStack policies all behave as in production.
 *
 * Never enabled in production builds, even when DEV_LOGIN is set.
 */
export function isDevLogin(): boolean {
    return process.env.NODE_ENV !== "production" && process.env.DEV_LOGIN === "true";
}

export const DEV_USER_ID = "dev-user";

// Auth.js default session lifetime
const SESSION_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

export async function createDevSession(req: NextRequest, redirectTo: string): Promise<NextResponse> {
    if (!isDevLogin()) throw new Error("Dev login is disabled");

    await prisma.user.upsert({
        where: { id: DEV_USER_ID },
        update: {},
        create: { id: DEV_USER_ID, name: "Dev User", email: "dev@localhost" },
    });

    const sessionToken = randomUUID();
    const expires = new Date(Date.now() + SESSION_MAX_AGE_MS);
    await prisma.session.create({ data: { sessionToken, userId: DEV_USER_ID, expires } });

    // Matches Auth.js's cookie naming: the __Secure- prefix is used on https
    const secure = req.nextUrl.protocol === "https:";
    const res = NextResponse.redirect(new URL(redirectTo, req.url));
    res.cookies.set(`${secure ? "__Secure-" : ""}authjs.session-token`, sessionToken, {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        secure,
        expires,
    });
    return res;
}
