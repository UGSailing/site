import { PartnerColumn, PartnerRow, type PartnerWithDetails } from "@/components/partnerCard";
import { WaveLine } from "@/components/wave";
import { Fragment } from "react";
import { Metadata } from "next";
import Link from "next/link";
import prisma from "@/prisma/publicPrisma";
import { PartnerType } from "@prisma/client";
import { H2 } from "@/components";
import { dailySeed, seededShuffle } from "@/lib/shuffle";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
    title: "Partners",
    description: "Partners - UGent Sailing",
}

/**
 * Layout: NAME and HEAD as rows (logo and text swapping sides); STRATEGIC
 * 2 per row and COLLABORATIVE 3 per row, logo on top. Text is the same size
 * everywhere; rank shows through logo size and columns. Descriptions are
 * always shown in full.
 */

type TierKey = "name" | "head" | "strategic" | "collaborative";

type Tier = {
    key: TierKey;
    title: string;
    partners: PartnerWithDetails[];
};

/** One partner per row, alternating sides. Only NAME rows get a wave between them. */
function Rows({ tier, size }: { tier: Tier; size: "feature" | "large" }) {
    return (
        <div className={cn("flex flex-col", size === "feature" ? "gap-10" : "gap-16")}>
            {tier.partners.map((partner, i) => (
                <Fragment key={partner.id}>
                    {i > 0 && size === "feature" && <WaveLine className="text-ugs/40" />}
                    <PartnerRow partner={partner} size={size} reverse={i % 2 === 1} />
                </Fragment>
            ))}
        </div>
    );
}

/** Several partners per row, logo on top; rows are centered so an odd last one sits in the middle. */
function Columns({ tier, perRow }: { tier: Tier; perRow: 2 | 3 }) {
    const width =
        perRow === 2
            ? "w-full md:w-[calc(50%-1.25rem)]"
            : "w-full sm:w-[calc(50%-1.25rem)] lg:w-[calc((100%-5rem)/3)]";
    return (
        <div className="flex flex-wrap justify-center gap-x-10 gap-y-14">
            {tier.partners.map((partner) => (
                <div key={partner.id} className={width}>
                    <PartnerColumn partner={partner} />
                </div>
            ))}
        </div>
    );
}

function TierContent({ tier }: { tier: Tier }) {
    switch (tier.key) {
    case "name":
        return <Rows tier={tier} size="feature" />;
    case "head":
        return <Rows tier={tier} size="large" />;
    case "strategic":
        return <Columns tier={tier} perRow={2} />;
    case "collaborative":
        return <Columns tier={tier} perRow={3} />;
    }
}

const Partners = async () => {
    const partners = await prisma.partner.findMany({
        include: {
            logo: true,
            vacancies: true,
        },
        where: {
            active: true,
        },
        // Stable base order; the daily shuffle below starts from this
        orderBy: {
            name: "asc",
        },
    });

    // Rotate the order daily, consistent across reloads. NAME and HEAD use the
    // same seeds as the footer, so their order matches there.
    const seed = dailySeed();
    const byType = (type: PartnerType) => partners.filter((p) => p.partnerType === type);
    const known: PartnerType[] = [PartnerType.NAME, PartnerType.HEAD, PartnerType.STRATEGIC];

    const tiers: Tier[] = [
        { key: "name", title: "Name Partners", partners: seededShuffle(byType(PartnerType.NAME), seed) },
        { key: "head", title: "Head Partners", partners: seededShuffle(byType(PartnerType.HEAD), seed + 1) },
        { key: "strategic", title: "Strategic Partners", partners: seededShuffle(byType(PartnerType.STRATEGIC), seed + 2) },
        {
            key: "collaborative",
            title: "Collaborative Partners",
            // Also catches any future partner type, so nobody silently disappears
            partners: seededShuffle(partners.filter((p) => !known.includes(p.partnerType)), seed + 3),
        },
    ];

    return (
        <>
            {/* Hero Section */}
            <div className="relative w-full bg-red-700 py-10 text-white">
                <div className="max-w-6xl mx-auto px-6">
                    <h1 className="text-4xl md:text-5xl font-bold mb-2">Our Partners</h1>
                    <p className="text-lg md:text-xl font-light opacity-90">Join forces with UGent Sailing</p>
                </div>
            </div>

            <main className="max-w-6xl mx-auto px-6 py-10">
                {/* Call to action */}
                <Link
                    href="/contact"
                    className="group mb-14 flex items-center gap-4 rounded-2xl border-l-4 border-ugs bg-white p-6 shadow-md transition-shadow hover:shadow-xl"
                >
                    <div className="flex flex-1 flex-col gap-1">
                        <span className="text-lg font-semibold text-red-700">
                            Do you want to be a new wind in our sails?
                        </span>
                        <span className="text-black/70">
                            Join us as a partner and help us steer the ship towards Monaco!
                        </span>
                    </div>
                    <span className="text-2xl text-ugs transition-transform group-hover:translate-x-1">→</span>
                </Link>

                {tiers.map((tier) =>
                    tier.partners.length === 0 ? null : (
                        <section key={tier.key} className="mt-16 first-of-type:mt-0">
                            <H2 className="mb-10">{tier.title}</H2>
                            <TierContent tier={tier} />
                        </section>
                    )
                )}
            </main>
        </>
    );
};

export default Partners;
