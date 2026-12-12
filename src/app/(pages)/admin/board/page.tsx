import { enhance } from "@zenstackhq/runtime";

import prisma from "@/prisma";
import { requireRole } from "@/lib/auth-helpers";
import { ROLES } from "@/lib/auth-types";
import { Http403 } from "@/components/http";

import BoardAdminClient, {
    type BoardRow,
    type MemberOption,
    type PositionOption,
} from "./boardAdminClient";

export const metadata = {
    title: "Admin · Boards",
};

export default async function AdminBoardPage() {
    const role = await requireRole(ROLES.TEAM);
    if (role.status === 403) return <Http403 />;

    const enhanced = enhance(prisma);
    const [boards, members, positions] = await Promise.all([
        enhanced.board.findMany({
            include: {
                members: {
                    orderBy: { index: "asc" },
                    include: {
                        boardmember: true,
                        image: true,
                        positions: {
                            orderBy: { position: { index: "asc" } },
                            include: { position: true },
                        },
                    },
                },
            },
            orderBy: { year: "desc" },
        }),
        enhanced.boardMember.findMany({ orderBy: { name: "asc" } }),
        enhanced.position.findMany({ orderBy: [{ index: "asc" }, { name: "asc" }] }),
    ]);

    const boardRows: BoardRow[] = boards.map((b) => ({
        id: b.id,
        name: b.name,
        year: b.year,
        members: b.members.map((m) => ({
            id: m.id,
            index: m.index,
            imageUrl: m.image?.filepath ?? null,
            boardMember: { id: m.boardmember.id, name: m.boardmember.name },
            positions: m.positions.map((p) => ({
                id: p.id,
                position: {
                    id: p.position.id,
                    name: p.position.name,
                    index: p.position.index,
                },
            })),
        })),
    }));

    const memberOptions: MemberOption[] = members.map((m) => ({ id: m.id, name: m.name }));
    const positionOptions: PositionOption[] = positions.map((p) => ({
        id: p.id,
        name: p.name,
        index: p.index,
    }));

    return (
        <BoardAdminClient
            initialBoards={boardRows}
            initialMembers={memberOptions}
            initialPositions={positionOptions}
        />
    );
}
