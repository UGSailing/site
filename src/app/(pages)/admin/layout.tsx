import { auth } from "@/lib/auth"
import { PropsWithChildren } from "react"
import { SessionProvider } from "next-auth/react";
import { redirect, RedirectType } from "next/navigation";
import prisma from "@/prisma"
import { SidebarProvider } from "@/components/ui/sidebar";
import { requireRole } from "@/lib/auth-helpers";
import { ALL_ROLES } from "@/lib/auth-types";

import AdminSidebar from "@/components/admin/adminSidebar";
import { RoleIdsProvider } from "@/components/admin/roles";
import { Http403 } from "@/components/http";

export default async function AdminLayout({ children }: PropsWithChildren) {
    const session = await auth()
    if (session?.user) {
        session.user = {
            ...session.user,
            roles: await prisma.role.findMany({
                where: {
                    users: {
                        some: {
                            userId: session.user.id
                        }
                    }
                }
            })
        }
    } else {
        return redirect("/login", RedirectType.replace);
    }

    const res = await requireRole(ALL_ROLES);
    if (res.status == 403) {
        return <Http403/>
    }

    return (
        <SessionProvider session={session}>
            <RoleIdsProvider roleIds={session.user.roles?.map((r) => r.id) ?? []}>
                <SidebarProvider>
                    <AdminSidebar className="w-full md:w-[300px]" user={session.user} />
                    <main className="flex-1 m-4 overflow-auto md:w-full md:block hidden">
                        {children}
                    </main>
                </SidebarProvider>
                <div className="md:hidden block">
                    {children}
                </div>
            </RoleIdsProvider>
        </SessionProvider>
    )
}
