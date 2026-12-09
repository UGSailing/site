import prisma from "@/prisma";
import Link from "next/link";
import { LogoGrid, type PartnerWithLogo } from "./logoGrid";
import { connection } from "next/server";
import { H2 } from "..";
import { PartnerType } from "@prisma/client";
import Section from "@/components/layout/sections";
import { cn } from "@/lib/utils";

/** Logo tile: rounded, padded white card with a soft shadow. */
const TILE = "rounded-2xl bg-white shadow-md hover:shadow-lg transition-shadow";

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
                boxClassName={cn("aspect-[3/2] p-6", TILE)}
                className="[--gap:1.5rem]"
            />
        ),
        otherPartners.length > 0 && (
            <LogoGrid
                key="other"
                partners={otherPartners}
                maxCols={{ base: 4, md: 6, lg: 8, "2xl": 10 }}
                boxClassName={cn("aspect-[3/2] p-3", TILE, "rounded-xl")}
                className="[--gap:1rem]"
            />
        ),
    ].filter(Boolean);

    return (
        // Sits flush on top of the footer; the wave flows into its red background
        <div className="mt-10">
            <Section className="pb-12">
                <H2 className="mb-0 border-b-0 pt-10">Our Partners</H2>
                <WaveLine className="mb-8" />
                <div className="flex flex-col gap-8">
                    {tiers.flatMap((tier, i) =>
                        i === 0 ? [tier] : [<WaveLine key={`line-${i}`} />, tier]
                    )}
                </div>
            </Section>
            <WaveEdge />
        </div>
    )
}
