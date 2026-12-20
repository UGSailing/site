import { signIn } from "@/lib/auth";
import { createDevSession, isDevLogin } from "@/lib/dev-login";
import type { NextRequest } from "next/server";

function safeTarget(url: string | null): string {
    return url && url.startsWith("/") && !url.startsWith("//") ? url : "/";
}

export async function GET(req: NextRequest) {
    const redirectTo = safeTarget(req.nextUrl.searchParams.get("callbackUrl"));

    if (isDevLogin()) return createDevSession(req, redirectTo);

    // Throws a redirect to Discord — cookies are writable here.
    await signIn("discord", { redirectTo });
}
