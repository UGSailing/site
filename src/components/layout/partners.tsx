import prisma from "@/prisma";
import Link from "next/link";
import { LogoGrid, type PartnerWithLogo } from "./logoGrid";
import { connection } from "next/server";
import { H2 } from "..";
import { PartnerType } from "@prisma/client";
import Section from "@/components/layout/sections";
import { cn } from "@/lib/utils";

/**
 * Visual style of the partner band (temporary switch while we pick one):
 * - "red":   full red band, every logo on a white tile
 * - "white": white band with a red top stripe, logos directly on white,
 *            tiers separated by thin red lines
 * - "split": NAME + HEAD on white with room to breathe, the smaller
 *            partners on a red strip (white tiles) that flows into the footer
 * - "editorial": NAME partners as feature cards (logo + description + link),
 *            HEAD and other logos on plain white, red wave into footer
 * - "wave":  editorial, but logos on rounded padded tiles and every
 *            horizontal line (under the heading, between tiers) is a thin
 *            line following the same wave as the bottom edge
 */
const VARIANT: "red" | "white" | "split" | "editorial" | "wave" = "wave";

/** Wave curve shared by the bottom edge and the thin divider lines (viewBox 1440x60). */
const WAVE_CURVE = "M0 40 C 240 0, 480 0, 720 30 S 1200 60, 1440 20";

/** Filled wave that flows into the red footer. */
function WaveEdge() {
    return (
        <svg
            viewBox="0 0 1440 60"
            preserveAspectRatio="none"
            aria-hidden="true"
            className="block h-10 w-full fill-ugs md:h-14"
        >
            <path d={`${WAVE_CURVE} L 1440 60 L 0 60 Z`} />
        </svg>
    );
}

/** Thin divider line that follows the same wave as the bottom edge. */
function WaveLine({ className }: { className?: string }) {
    return (
        <svg
            viewBox="0 0 1440 60"
            preserveAspectRatio="none"
            aria-hidden="true"
            className={cn("block h-4 w-full md:h-6", className)}
        >
            {/* non-scaling-stroke keeps the line 1.5px thick however the svg is stretched */}
            <path
                d={WAVE_CURVE}
                fill="none"
                className="stroke-ugs/40"
                strokeWidth={1.5}
                vectorEffect="non-scaling-stroke"
            />
        </svg>
    );
}

const styles = {
    red: {
        band: "bg-ugs",
        section: "border-b border-white/30",
        heading: "text-white border-white/60",
        tiers: "gap-12",
        tile: "rounded-md bg-white shadow-sm",
    },
    white: {
        band: "bg-white border-t-[6px] border-ugs",
        section: "",
        heading: "",
        tiers: "divide-y divide-ugs/20 [&>*]:py-8 [&>*:first-child]:pt-0",
        tile: "",
    },
    split: {
        band: "bg-white",
        section: "",
        heading: "",
        tiers: "gap-12",
        tile: "",
    },
    editorial: {
        band: "bg-white",
        section: "",
        heading: "",
        tiers: "gap-12",
        tile: "",
    },
    wave: {
        band: "bg-white",
        section: "",
        heading: "",
        tiers: "gap-8",
        tile: "rounded-2xl bg-white shadow-md hover:shadow-lg transition-shadow",
    },
}[VARIANT];

/** Large card for a NAME partner: logo, name, description and a link. */
function NamePartnerCard({ partner }: { partner: PartnerWithLogo }) {
    return (
        <Link
            href={partner.url}
            target="_blank"
            rel="noopener noreferrer"
            className="group flex flex-col sm:flex-row items-stretch overflow-hidden rounded-2xl bg-white shadow-md transition-shadow hover:shadow-xl"
        >
            <div className="flex aspect-[2/1] sm:aspect-auto sm:w-2/5 shrink-0 items-center justify-center p-6">
                {partner.logo ? (
                    <img
                        src={partner.logo.filepath}
                        alt={`${partner.name} logo`}
                        className="max-h-32 w-full object-contain"
                    />
                ) : (
                    <span className="text-xl font-semibold">{partner.name}</span>
                )}
            </div>
            <div className="flex flex-1 flex-col gap-2 border-l-4 border-ugs p-6">
                <span className="text-xs font-semibold uppercase tracking-widest text-ugs">Name partner</span>
                <span className="text-xl font-semibold">{partner.name}</span>
                {partner.description && (
                    <p className="line-clamp-3 text-sm text-black/70">{partner.description}</p>
                )}
                <span className="mt-auto pt-2 text-sm font-semibold text-ugs">
                    Visit website <span className="inline-block transition-transform group-hover:translate-x-1">→</span>
                </span>
            </div>
        </Link>
    );
}

export async function Partners() {
    // Render at incoming request
    await connection()

    const partners = await prisma.partner.findMany({
        include: {
            logo: true,
        },
        where: {
            active: true,
        },
        orderBy: {
            name: "asc",
        },
    });

    const namePartners = partners.filter((p) => p.partnerType === PartnerType.NAME);
    const headPartners = partners.filter((p) => p.partnerType === PartnerType.HEAD);
    const otherPartners = partners.filter(
        (p) => p.partnerType === PartnerType.STRATEGIC || p.partnerType === PartnerType.COLLABORATIVE
    );

    const nameGrid = (
        <LogoGrid
            partners={namePartners}
            maxCols={{ base: 1, md: 2, lg: 2, "2xl": 3 }}
            boxClassName={cn("aspect-[2/1] p-4", styles.tile)}
            className="mx-auto w-full max-w-3xl [--gap:2.5rem]"
        />
    );
    const headGrid = (
        <LogoGrid
            partners={headPartners}
            maxCols={{ base: 2, md: 3, lg: 4, "2xl": 5 }}
            boxClassName={cn("aspect-[3/2] p-3", styles.tile)}
            className="[--gap:2rem]"
        />
    );
    const otherGrid = (tile: string) => (
        <LogoGrid
            partners={otherPartners}
            maxCols={{ base: 4, md: 6, lg: 8, "2xl": 10 }}
            boxClassName={cn("aspect-[3/2] p-2", tile)}
            className="[--gap:1rem]"
        />
    );

    if (VARIANT === "wave") {
        // Only non-empty tiers, so no divider ends up next to nothing
        const tiers = [
            namePartners.length > 0 && (
                <div key="name" className={cn("grid gap-6", namePartners.length > 1 && "lg:grid-cols-2")}>
                    {namePartners.map((p) => <NamePartnerCard key={p.id} partner={p} />)}
                </div>
            ),
            headPartners.length > 0 && (
                <LogoGrid
                    key="head"
                    partners={headPartners}
                    maxCols={{ base: 2, md: 3, lg: 4, "2xl": 5 }}
                    boxClassName={cn("aspect-[3/2] p-6", styles.tile)}
                    className="[--gap:1.5rem]"
                />
            ),
            otherPartners.length > 0 && (
                <LogoGrid
                    key="other"
                    partners={otherPartners}
                    maxCols={{ base: 4, md: 6, lg: 8, "2xl": 10 }}
                    boxClassName={cn("aspect-[3/2] p-3 rounded-xl", styles.tile)}
                    className="[--gap:1rem]"
                />
            ),
        ].filter(Boolean);

        return (
            <div className="mt-10">
                <Section className="pb-12">
                    <H2 className="mb-0 border-b-0 pt-10">Our Partners</H2>
                    <WaveLine className="mb-8" />
                    <div className={cn("flex flex-col", styles.tiers)}>
                        {tiers.flatMap((tier, i) =>
                            i === 0 ? [tier] : [<WaveLine key={`line-${i}`} />, tier]
                        )}
                    </div>
                </Section>
                <WaveEdge />
            </div>
        );
    }

    if (VARIANT === "editorial") {
        return (
            <div className="mt-10">
                <Section className="pb-12">
                    <H2 className="mb-8 pt-10">Our Partners</H2>
                    <div className="flex flex-col gap-12">
                        {namePartners.length > 0 && (
                            <div className={cn("grid gap-6", namePartners.length > 1 && "lg:grid-cols-2")}>
                                {namePartners.map((p) => <NamePartnerCard key={p.id} partner={p} />)}
                            </div>
                        )}
                        <LogoGrid
                            partners={headPartners}
                            maxCols={{ base: 2, md: 3, lg: 4, "2xl": 5 }}
                            boxClassName={cn("aspect-[3/2] p-3", styles.tile)}
                            className="[--gap:2rem]"
                        />
                        <LogoGrid
                            partners={otherPartners}
                            maxCols={{ base: 4, md: 6, lg: 8, "2xl": 10 }}
                            boxClassName={cn("aspect-[3/2] p-2", styles.tile)}
                            className="[--gap:1rem]"
                        />
                    </div>
                </Section>
                <WaveEdge />
            </div>
        );
    }

    if (VARIANT === "split") {
        return (
            <div className="mt-10">
                <Section className="pb-12">
                    <H2 className="mb-8 pt-10">Our Partners</H2>
                    <div className="flex flex-col gap-12">
                        {nameGrid}
                        {headGrid}
                    </div>
                </Section>
                {otherPartners.length > 0 && (
                    // Red strip that flows straight into the (red) footer
                    <div className="bg-ugs">
                        <Section className="py-8 border-b border-white/30">
                            {otherGrid("rounded-md bg-white shadow-sm")}
                        </Section>
                    </div>
                )}
            </div>
        );
    }

    return (
        // Full-bleed band that sits flush on top of the footer
        <div className={cn("mt-10", styles.band)}>
            <Section className={cn("pb-10", styles.section)}>
                <H2 className={cn("mb-8 pt-10", styles.heading)}>Our Partners</H2>
                <div className={cn("flex flex-col", styles.tiers)}>
                    {nameGrid}
                    {headGrid}
                    {otherGrid(styles.tile)}
                </div>
            </Section>
        </div>
    )
}
