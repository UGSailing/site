import prisma from "@/prisma";
import { isDevLogin } from "@/lib/dev-login";
import { setDevRoles } from "@/lib/dev-login-actions";

export async function DevRolePicker({ currentRoleIds }: { currentRoleIds: bigint[] }) {
    if (!isDevLogin()) return null;

    const roles = await prisma.role.findMany({ orderBy: { name: "asc" } });

    return (
        <form action={setDevRoles} className="my-4 p-4 border border-dashed rounded-md max-w-sm">
            <p className="font-semibold">Dev roles</p>
            <p className="text-sm opacity-70 mb-2">Only shown when DEV_LOGIN is on.</p>
            {roles.map((role) => (
                <label key={role.id.toString()} className="flex items-center gap-2">
                    <input
                        type="checkbox"
                        name="roleId"
                        value={role.id.toString()}
                        defaultChecked={currentRoleIds.includes(role.id)}
                    />
                    {role.name}
                </label>
            ))}
            <button className="mt-2 bg-neutral-700 text-white p-2 rounded-md">Save roles</button>
        </form>
    );
}
