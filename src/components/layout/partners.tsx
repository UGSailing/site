import prisma from "@/prisma";
import Link from "next/link";
import { LogoGrid, type PartnerWithLogo } from "./logoGrid";
import { connection } from "next/server";
import { H2 } from "..";
import { PartnerType } from "@prisma/client";
import Section from "@/components/layout/sections";
import { cn } from "@/lib/utils";
import { dailySeed, seededShuffle } from "@/lib/shuffle";
import { WAVE_CURVE, WaveLine } from "@/components/wave";

/** Logo tile: rounded, padded white card with a soft shadow. */
const TILE = "rounded-2xl bg-white shadow-md hover:shadow-lg transition-shadow";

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
                        loading="lazy"
                        decoding="async"
                        className="max-h-32 w-full object-contain"
                    />
                ) : (
                    <span className="text-xl font-semibold">{partner.name}</span>
                )}
            </div>
            {/* Red accent between logo and text: on top when stacked (phone), on the left side by side */}
            <div className="flex flex-1 flex-col gap-2 border-t-4 sm:border-t-0 sm:border-l-4 border-ugs p-6">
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
        // Stable base order; the daily shuffle below starts from this
        orderBy: {
            name: "asc",
        },
    });

    // Same daily rotation as the /partners page, so no partner is always first
    const seed = dailySeed();
    const namePartners = seededShuffle(partners.filter((p) => p.partnerType === PartnerType.NAME), seed);
    const headPartners = seededShuffle(partners.filter((p) => p.partnerType === PartnerType.HEAD), seed + 1);
    // Everything that isn't NAME or HEAD, so a future partner type still shows up
    const otherPartners = seededShuffle(
        partners.filter((p) => p.partnerType !== PartnerType.NAME && p.partnerType !== PartnerType.HEAD),
        seed + 2
    );

    // Only non-empty tiers, so no divider ends up next to nothing.
    // Each tier has a visually hidden heading so screen readers can tell them apart.
    const tiers = [
        namePartners.length > 0 && (
            <div key="name">
                <h3 className="sr-only">Name partners</h3>
                {/* Flex instead of grid so an odd last card is centered, like the logo grids */}
                <div className="flex flex-wrap justify-center gap-6">
                    {namePartners.map((p) => (
                        <div
                            key={p.id}
                            className={cn("w-full", namePartners.length > 1 && "lg:w-[calc(50%-0.75rem)]")}
                        >
                            <NamePartnerCard partner={p} />
                        </div>
                    ))}
                </div>
            </div>
        ),
        headPartners.length > 0 && (
            <div key="head">
                <h3 className="sr-only">Head partners</h3>
                <LogoGrid
                    partners={headPartners}
                    maxCols={{ base: 2, md: 3, lg: 4, "2xl": 5 }}
                    boxClassName={cn("aspect-[3/2] p-6", TILE)}
                    className="[--gap:1.5rem]"
                />
            </div>
        ),
        otherPartners.length > 0 && (
            <div key="other">
                <h3 className="sr-only">Partners</h3>
                <LogoGrid
                    partners={otherPartners}
                    maxCols={{ base: 4, md: 6, lg: 8, "2xl": 10 }}
                    boxClassName={cn("aspect-[3/2] p-3", TILE, "rounded-xl")}
                    className="[--gap:1rem]"
                />
            </div>
        ),
    ].filter(Boolean);

    return (
        // Sits flush on top of the footer; the wave flows into its red background
        <div className="mt-10">
            <Section className="pb-12">
                <H2 className="mb-8 pt-10">Our Partners</H2>
                <div className="flex flex-col gap-8">
                    {tiers.flatMap((tier, i) =>
                        i === 0 ? [tier] : [<WaveLine key={`line-${i}`} className="text-ugs/70" />, tier]
                    )}
                </div>
            </Section>
            <WaveEdge />
        </div>
    )
}
