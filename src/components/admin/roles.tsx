"use client"

import { createContext, useContext, type PropsWithChildren } from "react";

/**
 * Role ids of the logged-in user, loaded by the admin layout on the server.
 * Not read from useSession(): SessionProvider refetches /api/auth/session on window focus,
 * and that session has no roles, so every role-gated button would disappear.
 */
const RoleIdsContext = createContext<bigint[]>([]);

export function RoleIdsProvider({ roleIds, children }: PropsWithChildren<{ roleIds: bigint[] }>) {
    return <RoleIdsContext.Provider value={roleIds}>{children}</RoleIdsContext.Provider>;
}

/** Client-side mirror of the server-side role check; UX only, not security. */
export function useCan(required: bigint[]): boolean {
    const roleIds = useContext(RoleIdsContext);
    return required.length === 0 || required.some((r) => roleIds.includes(r));
}
