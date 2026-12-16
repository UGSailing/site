import prisma from "@/prisma/publicPrisma";
import { LogoGrid } from "./logoGrid";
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

    // Same daily rotation as the /partners page, so no partner is always first.
    // Partners without a logo stay in: LogoGrid shows their name in the tile
    // until a logo is uploaded, so a new sponsor never silently disappears.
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
                <LogoGrid
                    partners={namePartners}
                    maxCols={{ base: 1, md: 2, lg: 2 }}
                    boxClassName={cn("aspect-[2/1] p-8", TILE)}
                    className="mx-auto w-full max-w-3xl [--gap:2rem]"
                />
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
