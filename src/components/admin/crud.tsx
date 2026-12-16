"use client"

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";

import Form, { type FieldInfo, type SchemaInfo } from "@/components/form";
import { Button, H2, H3 } from "@/components";
import {
    Accordion,
    AccordionContent,
    AccordionItem,
    AccordionTrigger,
} from "@/components/ui/accordion";

import { CrudConfig, Resource, CrudEndpoints, defaultAccess } from "./crud-types";

/* ---------------- Shared helpers ---------------- */

function humanize(field: string) {
    return field.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase());
}

/** Client-side mirror of the server-side role check; UX only, not security. */
function useCan(required: bigint[]): boolean {
    const { data: session } = useSession();
    const roleIds =
        (session?.user as { roles?: { id: bigint }[] } | undefined)?.roles?.map((r) => r.id) ?? [];
    return required.length === 0 || required.some((r) => roleIds.includes(r));
}


function isDeleted<A extends Record<string, unknown>>(item: Resource<A>): boolean {
    return (item.attributes as Record<string, unknown>).deletedAt != null;
}

/** Turns a failed REST response into a message an admin can act on. */
function describeError<A extends Record<string, unknown>>(
    config: CrudConfig<A>,
    action: string,
    status: number,
    error: unknown,
): string {
    const first = (error as { errors?: { prismaCode?: string; detail?: string }[] } | undefined)
        ?.errors?.[0];
    if (first?.prismaCode === "P2002") {
        const fields = first.detail?.match(/fields: \(([^)]+)\)/)?.[1]?.replace(/`/g, "");
        const what = fields ? ` (${fields})` : "";
        return `Another ${(config.singular ?? config.title).toLowerCase()} already uses this value${what}. `
            + `If it isn't in the list, it was deleted: an admin can tick "Show deleted" `
            + `in the list and then restore it or change its value.`;
    }
    if (first?.detail && !first.prismaCode) return `${action} failed: ${first.detail}`;
    return error ? JSON.stringify(error) : `${action} failed (status ${status}).`;
}

type ActionResult = { error: string } | { deletedAt: string | null };

/** Soft delete / restore for one item, shared by the list and the edit view. */
function useDeleteActions<A extends Record<string, unknown>>(
    config: CrudConfig<A>,
    endpoints: CrudEndpoints<A>,
) {
    const name = config.singular ?? config.title;

    const confirmDelete = () =>
        window.confirm(`Delete this ${name}? It will be hidden from the site, together with anything that belongs to it; an admin can restore it later.`);

    const run = async (action: "Delete" | "Restore", id: string): Promise<ActionResult> => {
        const call = action === "Delete" ? endpoints.delete : endpoints.restore;
        try {
            const { response, data, error } = await call(id);
            if (response.ok && data) return { deletedAt: data.data.attributes.deletedAt };
            return { error: describeError(config, action, response.status, error) };
        } catch {
            return { error: `${action} failed: could not reach the server.` };
        }
    };

    return {
        confirmDelete,
        remove: (id: string) => run("Delete", id),
        restore: (id: string) => run("Restore", id),
    };
}

/** Merges loadOptions() output into the matching select fields. */
function useFieldsWithOptions<A extends Record<string, unknown>>(
    config: CrudConfig<A>,
): Record<string, FieldInfo> {
    const [fields, setFields] = useState(config.fields);

    useEffect(() => {
        if (!config.loadOptions) return;
        let cancelled = false;
        config.loadOptions().then((loaded) => {
            if (cancelled) return;
            setFields((prev) => {
                const next = { ...prev };
                for (const [name, options] of Object.entries(loaded)) {
                    if (next[name]) next[name] = { ...next[name], options };
                }
                return next;
            });
        });
        return () => {
            cancelled = true;
        };
    }, [config]);

    return fields;
}

function DefaultListItem<A extends Record<string, unknown>>({
    item,
    config,
}: {
    item: Resource<A>;
    config: CrudConfig<A>;
}) {
    const skip = new Set<string>([config.displayField, "deletedAt", ...(config.readonlyFields ?? [])]);
    const extras = (Object.entries(item.attributes) as [string, unknown][])
        .filter(
            ([key, value]) =>
                !skip.has(key) && !key.endsWith("Id") &&
                typeof value === "string" && value.length > 0,
        )
        .slice(0, 3);
    return (
        <>
            {extras.map(([key, value]) => (
                <p key={key}>{String(value)}</p>
            ))}
        </>
    );
}

/* ---------------- List ---------------- */

export function CrudList<A extends Record<string, unknown>>({
    config,
    endpoints,
}: {
    config: CrudConfig<A>;
    endpoints: CrudEndpoints<A>;
}) {
    const [items, setItems] = useState<Resource<A>[] | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [showDeleted, setShowDeleted] = useState(false);
    const [busyId, setBusyId] = useState<string | null>(null);
    const [itemErrors, setItemErrors] = useState<Record<string, string>>({});
    const canCreate = useCan(config.access?.create ?? defaultAccess.create);
    const canDelete = useCan(config.access?.delete ?? defaultAccess.delete);
    const { confirmDelete, remove, restore } = useDeleteActions(config, endpoints);
    const basePath = config.basePath ?? `/admin/model/${config.key}`;

    const fetchItems = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const { response, data } = await endpoints.list();
            if (response.ok && data) {
                setItems(data.data);
                setError(null);
            } else {
                setItems([]);
                setError(`Could not load ${config.title.toLowerCase()} (status ${response.status}).`);
            }
        } catch {
            setItems([]);
            setError(`Could not reach the server while loading ${config.title.toLowerCase()}.`);
        } finally {
            setLoading(false);
        }
    }, [endpoints, config.title]);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- The set function happen after an await
        fetchItems();
    }, [fetchItems]);

    /** Runs delete/restore for one row; the click must not also toggle the accordion. */
    const runItemAction = async (e: React.MouseEvent, id: string, action: "delete" | "restore") => {
        e.stopPropagation();
        e.preventDefault();
        if (action === "delete" && !confirmDelete()) return;
        setBusyId(id);
        const result = await (action === "delete" ? remove(id) : restore(id));
        setBusyId(null);
        setItemErrors((prev) => {
            const next = { ...prev };
            if ("error" in result) next[id] = result.error;
            else delete next[id];
            return next;
        });
        if ("error" in result) return;
        setItems((prev) =>
            prev?.map((i) =>
                String(i.id) === id ? { ...i, attributes: { ...i.attributes, deletedAt: result.deletedAt } } : i,
            ) ?? null,
        );
    };

    // Only roles that can delete receive deleted rows from the API at all.
    const visible = items?.filter((item) => showDeleted || !isDeleted(item)) ?? [];

    return (
        <div className="mx-4 mt-4">
            <H2 className="flex justify-between items-center">
                {config.title}
                <div className="flex items-center gap-2">
                    {canDelete && (
                        <label className="flex items-center gap-1 text-sm font-normal">
                            <input
                                type="checkbox"
                                checked={showDeleted}
                                onChange={(e) => setShowDeleted(e.target.checked)}
                            />
                            Show deleted
                        </label>
                    )}
                    {canCreate && (
                        <Link href={`${basePath}/create`}>
                            <Button>Create</Button>
                        </Link>
                    )}
                    <Button onClick={() => { setLoading(true); setError(null); fetchItems(); }}>Refresh</Button>
                </div>
            </H2>
            <div className="px-4">
                {loading ? (
                    <p>Loading...</p>
                ) : error ? (
                    <p className="text-red-500">{error}</p>
                ) : visible.length > 0 ? (
                    <Accordion type="single" collapsible className="w-full space-y-4">
                        {visible.map((item) => {
                            const id = String(item.id);
                            const deleted = isDeleted(item);
                            return (
                                <AccordionItem
                                    key={item.id}
                                    value={id}
                                    className={`border border-1 border-b rounded-lg border-red w-full ${deleted ? "opacity-60" : ""}`}
                                >
                                    <AccordionTrigger
                                        arrow_size="size-10"
                                        className="border border-red px-6 text-red-500"
                                    >
                                        <div className="flex justify-between items-center w-full gap-2">
                                            <H3>
                                                {config.displayItem ? config.displayItem(item) : String(item.attributes[config.displayField] ?? item.id)}
                                                {deleted && <span className="ml-2 text-sm font-normal">(deleted)</span>}
                                            </H3>
                                            <div className="flex gap-2">
                                                <Link href={`${basePath}/${id}`} onClick={(e) => e.stopPropagation()}>
                                                    <Button>Manage</Button>
                                                </Link>
                                                {canDelete && (
                                                    deleted ? (
                                                        <Button
                                                            active={false}
                                                            disabled={busyId === id}
                                                            onClick={(e) => runItemAction(e, id, "restore")}
                                                        >
                                                            {busyId === id ? "Restoring..." : "Restore"}
                                                        </Button>
                                                    ) : (
                                                        <Button
                                                            disabled={busyId === id}
                                                            onClick={(e) => runItemAction(e, id, "delete")}
                                                        >
                                                            {busyId === id ? "Deleting..." : "Delete"}
                                                        </Button>
                                                    )
                                                )}
                                            </div>
                                        </div>
                                    </AccordionTrigger>
                                    {itemErrors[id] && (
                                        <p className="px-6 py-2 text-red-600 text-sm">{itemErrors[id]}</p>
                                    )}
                                    <AccordionContent className="border-red gap-4 p-4 text-balance">
                                        {config.renderListItem ? (
                                            config.renderListItem(item)
                                        ) : (
                                            <DefaultListItem item={item} config={config} />
                                        )}
                                    </AccordionContent>
                                </AccordionItem>
                            );
                        })}
                    </Accordion>
                ) : (
                    <p>No {config.title.toLowerCase()} found.</p>
                )}
            </div>
        </div>
    );
}

/* ---------------- Update (+ delete) ---------------- */

export function CrudUpdate<A extends Record<string, unknown>>({
    config,
    endpoints,
    id,
}: {
    config: CrudConfig<A>;
    endpoints: CrudEndpoints<A>;
    id: string;
}) {
    // undefined = loading, null = not found
    const [item, setItem] = useState<Resource<A> | null | undefined>(undefined);
    const [deleteError, setDeleteError] = useState<string | null>(null);
    const [deleting, setDeleting] = useState(false);
    const baseFields = useFieldsWithOptions(config);
    const canDelete = useCan(config.access?.delete ?? defaultAccess.delete);
    const { confirmDelete, remove, restore } = useDeleteActions(config, endpoints);
    const { push } = useRouter();
    const basePath = config.basePath ?? `/admin/model/${config.key}`;

    useEffect(() => {
        let cancelled = false;
        (async () => {
            try {
                const { response, data } = await endpoints.get(id, config.include?.query);
                if (cancelled) return;
                if (response.status !== 200 || !data) {
                    setItem(null);
                    return;
                }
                const resource = data.data;
                const include = config.include;           // capture to drop the `!` below
                if (include) {
                    const included = (data as { included?: Resource<A>[] }).included?.find(
                        (i) => i.type === include.type,
                    );
                    (resource.attributes as Record<string, unknown>)[include.query] =
                        included ?? null;
                }
                setItem(resource);
            } catch {
                if (!cancelled) setItem(null);
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [endpoints, config, id]);

    if (item === undefined) return <p>Loading...</p>;
    if (item === null) return <p>{config.singular ?? config.title} not found.</p>;

    const fields: Record<string, FieldInfo> = { ...baseFields };
    for (const readonlyField of config.readonlyFields ?? []) {
        fields[readonlyField] = {
            label: humanize(readonlyField),
            type: "text",
            fieldProps: { disabled: true },
        };
    }
    for (const [fieldName, includeKey] of Object.entries(config.imageFields ?? {})) {
        const media = (item.attributes as Record<string, unknown>)[includeKey] as
            | { attributes?: { filepath?: string } }
            | null
            | undefined;
        if (fields[fieldName] && media?.attributes?.filepath) {
            fields[fieldName] = { ...fields[fieldName], preview: media.attributes.filepath };
        }
    }

    const onSubmit: SchemaInfo["onSubmit"] = async (data, setErrors) => {
        const attributes = config.transform
            ? config.transform({ ...(data as Partial<A>) })
            : { ...(data as Partial<A>) };
        for (const readonlyField of config.readonlyFields ?? []) {
            delete attributes[readonlyField];
        }
        // Only delete/restore may touch deletedAt (and only admins are allowed to)
        delete (attributes as Record<string, unknown>).deletedAt;
        const { response, error } = await endpoints.update(id, attributes);
        if (response.ok) {
            push(`${basePath}/${id}`);
        } else {
            setErrors(describeError(config, "Update", response.status, error));
        }
    };

    const deleted = isDeleted(item);

    const onDeleteOrRestore = async () => {
        if (!deleted && !confirmDelete()) return;
        setDeleting(true);
        setDeleteError(null);
        const result = deleted ? await restore(id) : await remove(id);
        setDeleting(false);
        if ("error" in result) {
            setDeleteError(result.error);
        } else if (deleted) {
            setItem({ ...item, attributes: { ...item.attributes, deletedAt: result.deletedAt } });
        } else {
            push(basePath);
        }
    };

    return (
        <div>
            {deleted && (
                <p className="mx-4 mt-4 text-red-600">
                    This {(config.singular ?? config.title).toLowerCase()} is deleted and hidden from the site.
                    Restore it below, or edit it (for example to free up a value that must be unique).
                </p>
            )}
            <Form
                schemaInfo={{
                    schema: config.schema,
                    name: `${config.route}-update-form`,
                    formProps: { defaultValues: item.attributes },
                    formTitle: `${config.singular ?? config.title} Info`,
                    formDescription: `Here you can update ${(
                        config.singular ?? config.title
                    ).toLowerCase()} info.`,
                    fields,
                    onSubmit,
                }}
            />
            {canDelete && (
                <div className="mx-4 flex flex-col items-end gap-2">
                    <Button active={!deleted} disabled={deleting} onClick={onDeleteOrRestore}>
                        {deleted
                            ? deleting ? "Restoring..." : `Restore ${config.singular ?? config.title}`
                            : deleting ? "Deleting..." : `Delete ${config.singular ?? config.title}`}
                    </Button>
                    {deleteError && <p className="text-red-600 text-sm">{deleteError}</p>}
                </div>
            )}
        </div>
    );
}

/* ---------------- Create ---------------- */

export function CrudCreate<A extends Record<string, unknown>>({
    config,
    endpoints,
}: {
    config: CrudConfig<A>;
    endpoints: CrudEndpoints<A>;
}) {
    const fields = useFieldsWithOptions(config);
    const { push } = useRouter();
    const basePath = config.basePath ?? `/admin/model/${config.key}`;

    const onSubmit: SchemaInfo["onSubmit"] = async (data, setErrors) => {
        const attributes = config.transform
            ? config.transform(data as Partial<A>)
            : { ...(data as Partial<A>) };
        delete (attributes as Record<string, unknown>).deletedAt;
        const { response, data: created, error } = await endpoints.create(attributes);
        if (response.ok && created) {
            push(`${basePath}/${created.data.id}`);
        } else {
            setErrors(describeError(config, "Create", response.status, error));
        }
    };

    return (
        <Form
            schemaInfo={{
                schema: config.schema,
                name: `${config.route}-create-form`,
                formTitle: `Create new ${config.singular ?? config.title}`,
                formDescription: `Here you can create a new ${(
                    config.singular ?? config.title
                ).toLowerCase()}.`,
                fields,
                onSubmit,
            }}
        />
    );
}