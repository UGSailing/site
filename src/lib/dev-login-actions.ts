"use server";

import { revalidatePath } from "next/cache";
import prisma from "@/prisma";
import { auth } from "@/lib/auth";
import { isDevLogin } from "@/lib/dev-login";

/**
 * Dev-only: replaces the current user's roles with the ones ticked in the form.
 * Server actions can be called directly, so the guard must live here and not
 * only in the UI.
 */
export async function setDevRoles(formData: FormData) {
    if (!isDevLogin()) throw new Error("Dev login is disabled");

    const session = await auth();
    const userId = session?.user?.id;
    if (!userId) throw new Error("Not signed in");

    const roleIds = formData.getAll("roleId").map((id) => BigInt(id.toString()));

    await prisma.$transaction([
        prisma.userRole.deleteMany({ where: { userId } }),
        prisma.userRole.createMany({ data: roleIds.map((roleId) => ({ userId, roleId })) }),
    ]);

    revalidatePath("/", "layout");
}
