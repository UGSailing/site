"use client"

import * as React from "react"
import { Check, ChevronsUpDown, Plus } from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "./button"
import { Input } from "./input"
import { Popover, PopoverContent, PopoverTrigger } from "./popover"

export interface ComboboxOption {
    label: string
    value: string | number
}

export interface ComboboxProps {
    value: string | number | null | undefined
    onChange: (value: string | number | null) => void
    options: ComboboxOption[]
    /** When set, a "Create \"<query>\"" row appears if the query has no exact match.
     *  Return the newly created option (or `void` if creation failed). */
    onCreate?: (label: string) => Promise<ComboboxOption | void> | ComboboxOption | void
    placeholder?: string
    emptyMessage?: React.ReactNode
    disabled?: boolean
    className?: string
    id?: string
    "aria-invalid"?: boolean
}

export function Combobox({
    value,
    onChange,
    options,
    onCreate,
    placeholder = "Select an option",
    emptyMessage = "No results",
    disabled,
    className,
    id,
    "aria-invalid": ariaInvalid,
}: ComboboxProps) {
    const [open, setOpen] = React.useState(false)
    const [query, setQuery] = React.useState("")
    const [created, setCreated] = React.useState<ComboboxOption[]>([])
    const [creating, setCreating] = React.useState(false)
    const [highlight, setHighlight] = React.useState(0)
    const inputRef = React.useRef<HTMLInputElement>(null)
    const listRef = React.useRef<HTMLDivElement>(null)

    const allOptions = React.useMemo(() => {
        const seen = new Set(options.map((o) => String(o.value)))
        const extras = created.filter((o) => !seen.has(String(o.value)))
        return [...options, ...extras]
    }, [options, created])

    const selected = allOptions.find((o) => String(o.value) === String(value)) ?? null

    const filtered = React.useMemo(() => {
        const q = query.trim().toLowerCase()
        if (!q) return allOptions
        return allOptions.filter((o) => o.label.toLowerCase().includes(q))
    }, [allOptions, query])

    const exactMatch = React.useMemo(
        () => filtered.some((o) => o.label.toLowerCase() === query.trim().toLowerCase()),
        [filtered, query]
    )
    const showCreateRow = !!onCreate && query.trim().length > 0 && !exactMatch
    const totalRows = filtered.length + (showCreateRow ? 1 : 0)

    React.useEffect(() => {
        if (!open) {
            setQuery("")
            setHighlight(0)
            setCreating(false)
        }
    }, [open])

    React.useEffect(() => {
        if (highlight >= totalRows) setHighlight(Math.max(0, totalRows - 1))
    }, [highlight, totalRows])

    const commit = async (index: number) => {
        if (creating) return
        if (index < 0 || index >= totalRows) return
        if (index < filtered.length) {
            onChange(filtered[index].value)
            setOpen(false)
            return
        }
        if (!onCreate) return
        const label = query.trim()
        if (!label) return
        setCreating(true)
        try {
            const result = await onCreate(label)
            if (result) {
                setCreated((prev) => [...prev, result])
                onChange(result.value)
                setOpen(false)
            }
        } finally {
            setCreating(false)
        }
    }

    const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
        if (event.key === "ArrowDown") {
            event.preventDefault()
            setHighlight((h) => (totalRows === 0 ? 0 : Math.min(h + 1, totalRows - 1)))
        } else if (event.key === "ArrowUp") {
            event.preventDefault()
            setHighlight((h) => Math.max(h - 1, 0))
        } else if (event.key === "Enter") {
            event.preventDefault()
            void commit(highlight)
        } else if (event.key === "Escape") {
            event.preventDefault()
            setOpen(false)
        }
    }

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
                <Button
                    type="button"
                    variant="outline"
                    role="combobox"
                    id={id}
                    aria-expanded={open}
                    aria-invalid={ariaInvalid}
                    disabled={disabled}
                    className={cn("w-full justify-between font-normal", !selected && "text-muted-foreground", className)}
                >
                    <span className="truncate">{selected ? selected.label : placeholder}</span>
                    <ChevronsUpDown className="opacity-50" />
                </Button>
            </PopoverTrigger>
            <PopoverContent
                align="start"
                className="w-(--radix-popover-trigger-width) p-0"
                onOpenAutoFocus={(event) => {
                    event.preventDefault()
                    inputRef.current?.focus()
                }}
            >
                <div className="border-b p-2">
                    <Input
                        ref={inputRef}
                        value={query}
                        onChange={(e) => {
                            setQuery(e.target.value)
                            setHighlight(0)
                        }}
                        onKeyDown={onKeyDown}
                        placeholder="Search..."
                        autoComplete="off"
                    />
                </div>
                <div ref={listRef} className="max-h-60 overflow-y-auto p-1" role="listbox">
                    {filtered.length === 0 && !showCreateRow && (
                        <div className="px-2 py-1.5 text-sm text-muted-foreground">{emptyMessage}</div>
                    )}
                    {filtered.map((option, index) => {
                        const isSelected = String(option.value) === String(value)
                        const isHighlighted = index === highlight
                        return (
                            <button
                                key={option.value}
                                type="button"
                                role="option"
                                aria-selected={isSelected}
                                onMouseEnter={() => setHighlight(index)}
                                onClick={() => void commit(index)}
                                className={cn(
                                    "flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-sm outline-none",
                                    isHighlighted && "bg-accent text-accent-foreground"
                                )}
                            >
                                <Check className={cn("size-4", isSelected ? "opacity-100" : "opacity-0")} />
                                <span className="truncate">{option.label}</span>
                            </button>
                        )
                    })}
                    {showCreateRow && (
                        <button
                            type="button"
                            role="option"
                            aria-selected={false}
                            onMouseEnter={() => setHighlight(filtered.length)}
                            onClick={() => void commit(filtered.length)}
                            disabled={creating}
                            className={cn(
                                "flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-sm outline-none disabled:opacity-50",
                                highlight === filtered.length && "bg-accent text-accent-foreground"
                            )}
                        >
                            <Plus className="size-4" />
                            <span className="truncate">
                                {creating ? "Creating..." : `Create "${query.trim()}"`}
                            </span>
                        </button>
                    )}
                </div>
            </PopoverContent>
        </Popover>
    )
}
