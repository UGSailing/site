import type { CSSProperties } from "react";
import type { Media, Partner } from "@prisma/client";
import { cn } from "@/lib/utils";

export type PartnerWithLogo = Partner & { logo: Media | null };

/**
 * Maximum number of columns per breakpoint (base = phone, md = tablet,
 * lg = desktop, 2xl = wide screen). 2xl falls back to lg when omitted.
 */
export type MaxCols = { base: number; md: number; lg: number; "2xl"?: number };

/**
 * Pick a column count that uses as few rows as possible and spreads the
 * logos evenly over them, e.g. max 4: 5 -> 3+2, 6 -> 3+3, 11 -> 4+4+3.
 */
export function balancedCols(n: number, max: number): number {
    if (n <= 0) return 1;
    const rows = Math.ceil(n / max);
    return Math.ceil(n / rows);
}

type LogoGridProps = {
    partners: PartnerWithLogo[];
    maxCols: MaxCols;
    /** Aspect ratio + padding of every logo box, e.g. "aspect-[3/2] p-4". */
    boxClassName?: string;
    className?: string;
};

/**
 * Centered flex-wrap grid of same-sized logo boxes. Column counts are computed
 * on the server for each breakpoint and passed to CSS as variables, so the
 * layout switches with media queries and needs no client JS.
 */
export function LogoGrid({ partners, maxCols, boxClassName, className }: LogoGridProps) {
    if (partners.length === 0) return null;

    const n = partners.length;
    const style = {
        "--cols": balancedCols(n, maxCols.base),
        "--cols-md": balancedCols(n, maxCols.md),
        "--cols-lg": balancedCols(n, maxCols.lg),
        "--cols-2xl": balancedCols(n, maxCols["2xl"] ?? maxCols.lg),
    } as CSSProperties;

    return (
        <ul
            style={style}
            className={cn(
                // --c is the active column count, --gap the horizontal gap
                "flex flex-wrap justify-center gap-y-(--gap) gap-x-(--gap) [--gap:1rem]",
                "[--c:var(--cols)] md:[--c:var(--cols-md)] lg:[--c:var(--cols-lg)] 2xl:[--c:var(--cols-2xl)]",
                className
            )}
        >
            {partners.map((partner) => (
                <li
                    key={partner.id}
                    className="basis-[calc((100%-(var(--c)-1)*var(--gap))/var(--c))]"
                >
                    <a
                        href={partner.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={partner.name}
                        className={cn(
                            // min-h-0 + overflow-hidden: a tall logo can't stretch the tile past its aspect ratio
                            "flex h-full min-h-0 w-full items-center justify-center overflow-hidden transition-transform hover:scale-[1.03]",
                            boxClassName
                        )}
                    >
                        {partner.logo ? (
                            <img
                                src={partner.logo.filepath}
                                alt={`${partner.name} logo`}
                                // Partner logos sit below the fold on every page
                                loading="lazy"
                                decoding="async"
                                className="h-full w-full object-contain"
                            />
                        ) : (
                            <span className="text-center font-semibold">{partner.name}</span>
                        )}
                    </a>
                </li>
            ))}
        </ul>
    );
}
