"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, Trash2, X } from "lucide-react";

import { H2, H3, H4 } from "@/components";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Combobox, type ComboboxOption } from "@/components/ui/combobox";
import { boardEndpoints } from "@/components/admin/board";
import { memberEndpoints } from "@/components/admin/boardMember";
import { memberYearEndpoints } from "@/components/admin/boardMemberYear";
import { memberPositionEndpoints } from "@/components/admin/boardMemberPosition";
import { positionEndpoints } from "@/components/admin/position";

export interface PositionRef {
    id: number;
    position: { id: number; name: string; index: number };
}

export interface MemberCard {
    id: number;
    index: number;
    imageUrl: string | null;
    boardMember: { id: number; name: string };
    positions: PositionRef[];
}

export interface BoardRow {
    id: number;
    name: string;
    year: number;
    members: MemberCard[];
}

export interface MemberOption {
    id: number;
    name: string;
}

export interface PositionOption {
    id: number;
    name: string;
    index: number;
}

interface DraftState {
    memberId: number | null;
    positionId: number | null;
}

const EMPTY_DRAFT: DraftState = { memberId: null, positionId: null };

export default function BoardAdminClient({
    initialBoards,
    initialMembers,
    initialPositions,
}: {
    initialBoards: BoardRow[];
    initialMembers: MemberOption[];
    initialPositions: PositionOption[];
}) {
    const router = useRouter();

    const [error, setError] = React.useState<string | null>(null);
    const [busy, setBusy] = React.useState(false);
    const [newBoardOpen, setNewBoardOpen] = React.useState(false);
    const [newBoard, setNewBoard] = React.useState({ name: "", year: new Date().getFullYear() });
    const [addMemberFor, setAddMemberFor] = React.useState<number | null>(null);
    const [draft, setDraft] = React.useState<DraftState>(EMPTY_DRAFT);
    const [addPositionFor, setAddPositionFor] = React.useState<number | null>(null);
    const [addPositionValue, setAddPositionValue] = React.useState<number | null>(null);

    const memberOptions: ComboboxOption[] = initialMembers.map((m) => ({ label: m.name, value: m.id }));
    const positionOptions: ComboboxOption[] = initialPositions.map((p) => ({ label: p.name, value: p.id }));

    const run = async <T,>(fn: () => Promise<T>) => {
        setError(null);
        setBusy(true);
        try {
            return await fn();
        } catch (e) {
            setError(e instanceof Error ? e.message : "Something went wrong");
            throw e;
        } finally {
            setBusy(false);
        }
    };

    const createBoard = async () => {
        if (!newBoard.name.trim() || !Number.isFinite(newBoard.year)) return;
        await run(async () => {
            const res = await boardEndpoints.create({ name: newBoard.name.trim(), year: newBoard.year });
            if (res.error) throw new Error(describeError(res.error));
        });
        setNewBoard({ name: "", year: new Date().getFullYear() });
        setNewBoardOpen(false);
        router.refresh();
    };

    const createMember = async (name: string): Promise<ComboboxOption | void> => {
        const trimmed = name.trim();
        if (!trimmed) return;
        const res = await run(() => memberEndpoints.create({ name: trimmed }));
        if (res.error) {
            setError(describeError(res.error));
            return;
        }
        const id = res.data?.data?.id;
        if (typeof id !== "number") return;
        router.refresh();
        return { label: trimmed, value: id };
    };

    const createPosition = async (name: string): Promise<ComboboxOption | void> => {
        const trimmed = name.trim();
        if (!trimmed) return;
        const nextIndex = (initialPositions.reduce((max, p) => Math.max(max, p.index), 0) ?? 0) + 1;
        const res = await run(() => positionEndpoints.create({ name: trimmed, index: nextIndex }));
        if (res.error) {
            setError(describeError(res.error));
            return;
        }
        const id = res.data?.data?.id;
        if (typeof id !== "number") return;
        router.refresh();
        return { label: trimmed, value: id };
    };

    const addMember = async (board: BoardRow) => {
        if (draft.memberId == null) return;
        const nextIndex = (board.members.reduce((max, m) => Math.max(max, m.index), 0) ?? 0) + 1;
        await run(async () => {
            const yearRes = await memberYearEndpoints.create({
                boardId: board.id,
                boardMemberId: draft.memberId!,
                index: nextIndex,
            });
            if (yearRes.error) throw new Error(describeError(yearRes.error));
            const yearId = yearRes.data?.data?.id;
            if (draft.positionId == null || typeof yearId !== "number") return;
            const posRes = await memberPositionEndpoints.create({
                boardMemberYearId: yearId,
                positionId: draft.positionId,
            });
            if (posRes.error) {
                // Position write failed after the membership was created. Roll back
                // the membership so the user doesn't end up with a positionless row
                // they didn't ask for.
                await memberYearEndpoints.delete(String(yearId));
                throw new Error(describeError(posRes.error));
            }
        });
        setDraft(EMPTY_DRAFT);
        setAddMemberFor(null);
        router.refresh();
    };

    const removeMember = async (memberYearId: number) => {
        if (!confirm("Remove this member from the board?")) return;
        await run(async () => {
            const res = await memberYearEndpoints.delete(String(memberYearId));
            if (res.error) throw new Error(describeError(res.error));
        });
        router.refresh();
    };

    const addPositionToMember = async (memberYearId: number) => {
        if (addPositionValue == null) return;
        await run(async () => {
            const res = await memberPositionEndpoints.create({
                boardMemberYearId: memberYearId,
                positionId: addPositionValue,
            });
            if (res.error) throw new Error(describeError(res.error));
        });
        setAddPositionFor(null);
        setAddPositionValue(null);
        router.refresh();
    };

    const removePosition = async (memberPositionId: number) => {
        await run(async () => {
            const res = await memberPositionEndpoints.delete(String(memberPositionId));
            if (res.error) throw new Error(describeError(res.error));
        });
        router.refresh();
    };

    return (
        <div className="px-6 pt-5">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
                <H2>Boards</H2>
                <Button onClick={() => setNewBoardOpen((v) => !v)} disabled={busy}>
                    <Plus /> Add board
                </Button>
            </div>

            {newBoardOpen && (
                <div className="mb-8 rounded-lg border border-red-500 bg-white p-6">
                    <H4 className="mb-4">New board</H4>
                    <div className="grid gap-3 sm:grid-cols-[2fr_1fr_auto] items-end">
                        <label className="text-sm">
                            <span className="block mb-1">Name</span>
                            <Input
                                value={newBoard.name}
                                onChange={(e) => setNewBoard((b) => ({ ...b, name: e.target.value }))}
                                placeholder="e.g. Board 2026"
                            />
                        </label>
                        <label className="text-sm">
                            <span className="block mb-1">Year</span>
                            <Input
                                type="number"
                                value={newBoard.year}
                                onChange={(e) =>
                                    setNewBoard((b) => ({ ...b, year: e.target.valueAsNumber }))
                                }
                            />
                        </label>
                        <div className="flex gap-2">
                            <Button type="button" variant="outline" onClick={() => setNewBoardOpen(false)}>
                                Cancel
                            </Button>
                            <Button type="button" onClick={createBoard} disabled={busy}>
                                Create
                            </Button>
                        </div>
                    </div>
                </div>
            )}

            {error && (
                <div className="mb-4 rounded border border-destructive/50 bg-destructive/10 px-4 py-2 text-sm text-destructive">
                    {error}
                </div>
            )}

            <p className="mb-6 text-sm text-muted-foreground">
                Image uploads and member reordering stay on the{" "}
                <Link href="/admin/model/memberyear" className="underline">
                    per-member admin
                </Link>
                . This page handles bulk roster edits.
            </p>

            {initialBoards.map((board) => (
                <section key={board.id} className="mb-10">
                    <div className="flex items-baseline justify-between mb-4">
                        <H3 className="text-2xl font-bold" id={String(board.year)}>
                            {board.name}
                        </H3>
                        <Link
                            href={`/admin/model/board/${board.id}`}
                            className="text-sm underline text-muted-foreground"
                        >
                            edit board
                        </Link>
                    </div>
                    <div className="grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3 gap-6">
                        {board.members.map((member) => (
                            <article
                                key={member.id}
                                className="bg-white rounded-lg border border-red-500 p-6 flex items-start gap-6 hover:bg-red-50"
                            >
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                    src={member.imageUrl || "/img/logos/cropped_logo.png"}
                                    alt={`image of ${member.boardMember.name}`}
                                    className="h-28 aspect-square object-cover rounded-full"
                                />
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center justify-between gap-2">
                                        <H4 className="text-xl font-semibold truncate">
                                            {member.boardMember.name}
                                        </H4>
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="icon-sm"
                                            onClick={() => removeMember(member.id)}
                                            disabled={busy}
                                            aria-label="Remove from board"
                                        >
                                            <Trash2 />
                                        </Button>
                                    </div>
                                    <ul className="mt-2 flex flex-wrap gap-1.5">
                                        {member.positions.map((p) => (
                                            <li
                                                key={p.id}
                                                className="inline-flex items-center gap-1 rounded-full border border-red-300 bg-red-50 px-2 py-0.5 text-xs"
                                            >
                                                <span>{p.position.name}</span>
                                                <button
                                                    type="button"
                                                    onClick={() => removePosition(p.id)}
                                                    disabled={busy}
                                                    aria-label={`Remove ${p.position.name}`}
                                                    className="opacity-60 hover:opacity-100"
                                                >
                                                    <X className="size-3" />
                                                </button>
                                            </li>
                                        ))}
                                        {member.positions.length === 0 && (
                                            <li className="text-xs text-muted-foreground italic">
                                                No positions yet
                                            </li>
                                        )}
                                    </ul>
                                    <div className="mt-3">
                                        {addPositionFor === member.id ? (
                                            <div className="flex items-center gap-2">
                                                <div className="flex-1">
                                                    <Combobox
                                                        value={addPositionValue}
                                                        onChange={(v) =>
                                                            setAddPositionValue(
                                                                typeof v === "number" ? v : null,
                                                            )
                                                        }
                                                        options={positionOptions}
                                                        onCreate={createPosition}
                                                        placeholder="Position..."
                                                    />
                                                </div>
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    onClick={() => addPositionToMember(member.id)}
                                                    disabled={busy || addPositionValue == null}
                                                >
                                                    Add
                                                </Button>
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="ghost"
                                                    onClick={() => {
                                                        setAddPositionFor(null);
                                                        setAddPositionValue(null);
                                                    }}
                                                >
                                                    Cancel
                                                </Button>
                                            </div>
                                        ) : (
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="outline"
                                                onClick={() => {
                                                    setAddPositionFor(member.id);
                                                    setAddPositionValue(null);
                                                }}
                                                disabled={busy}
                                            >
                                                <Plus /> Add position
                                            </Button>
                                        )}
                                    </div>
                                </div>
                            </article>
                        ))}

                        <AddMemberCard
                            isOpen={addMemberFor === board.id}
                            busy={busy}
                            draft={draft}
                            memberOptions={memberOptions}
                            positionOptions={positionOptions}
                            onOpen={() => {
                                setAddMemberFor(board.id);
                                setDraft(EMPTY_DRAFT);
                            }}
                            onCancel={() => {
                                setAddMemberFor(null);
                                setDraft(EMPTY_DRAFT);
                            }}
                            onChangeMember={(v) =>
                                setDraft((d) => ({ ...d, memberId: typeof v === "number" ? v : null }))
                            }
                            onChangePosition={(v) =>
                                setDraft((d) => ({ ...d, positionId: typeof v === "number" ? v : null }))
                            }
                            onCreateMember={createMember}
                            onCreatePosition={createPosition}
                            onSubmit={() => addMember(board)}
                        />
                    </div>
                </section>
            ))}
        </div>
    );
}

function AddMemberCard({
    isOpen,
    busy,
    draft,
    memberOptions,
    positionOptions,
    onOpen,
    onCancel,
    onChangeMember,
    onChangePosition,
    onCreateMember,
    onCreatePosition,
    onSubmit,
}: {
    isOpen: boolean;
    busy: boolean;
    draft: DraftState;
    memberOptions: ComboboxOption[];
    positionOptions: ComboboxOption[];
    onOpen: () => void;
    onCancel: () => void;
    onChangeMember: (v: string | number | null) => void;
    onChangePosition: (v: string | number | null) => void;
    onCreateMember: (label: string) => Promise<ComboboxOption | void>;
    onCreatePosition: (label: string) => Promise<ComboboxOption | void>;
    onSubmit: () => void;
}) {
    if (!isOpen) {
        return (
            <button
                type="button"
                onClick={onOpen}
                disabled={busy}
                className="min-h-[136px] rounded-lg border-2 border-dashed border-red-300 text-red-500 hover:bg-red-50 flex items-center justify-center gap-2 text-sm font-medium disabled:opacity-50"
            >
                <Plus /> Add member
            </button>
        );
    }
    return (
        <div className="rounded-lg border border-red-500 bg-white p-6 space-y-3">
            <H4 className="text-lg font-semibold">New member</H4>
            <div>
                <label className="text-sm block mb-1">Person</label>
                <Combobox
                    value={draft.memberId}
                    onChange={onChangeMember}
                    options={memberOptions}
                    onCreate={onCreateMember}
                    placeholder="Search or create..."
                />
            </div>
            <div>
                <label className="text-sm block mb-1">Position (optional)</label>
                <Combobox
                    value={draft.positionId}
                    onChange={onChangePosition}
                    options={positionOptions}
                    onCreate={onCreatePosition}
                    placeholder="Search or create..."
                />
            </div>
            <div className="flex justify-end gap-2 pt-1">
                <Button type="button" variant="ghost" onClick={onCancel}>
                    Cancel
                </Button>
                <Button type="button" onClick={onSubmit} disabled={busy || draft.memberId == null}>
                    Add
                </Button>
            </div>
        </div>
    );
}

function describeError(err: unknown): string {
    if (err && typeof err === "object") {
        const e = err as { errors?: Array<{ detail?: string; title?: string }>; message?: string };
        if (Array.isArray(e.errors) && e.errors.length > 0) {
            return e.errors.map((x) => x.detail || x.title || "").filter(Boolean).join("; ") || "Request failed";
        }
        if (typeof e.message === "string") return e.message;
    }
    return "Request failed";
}
