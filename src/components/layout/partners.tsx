import prisma from "@/prisma";
import { LogoGrid } from "./logoGrid";
import { connection } from "next/server";
import { H2 } from "..";
import { PartnerType } from "@prisma/client";
import Section from "@/components/layout/sections";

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

    return (
        // Full-bleed brand band that sits flush on top of the footer
        <div className="mt-10 bg-ugs">
            <Section className="pb-10 border-b border-white/30">
                <H2 className="mb-8 pt-10 text-white border-white/60">Our Partners</H2>
                <div className="flex flex-col gap-12">
                    <LogoGrid
                        partners={namePartners}
                        maxCols={{ base: 1, md: 2, lg: 2, "2xl": 3 }}
                        boxClassName="aspect-[2/1] p-4"
                        className="mx-auto w-full max-w-3xl [--gap:2.5rem]"
                    />
                    <LogoGrid
                        partners={headPartners}
                        maxCols={{ base: 2, md: 3, lg: 4, "2xl": 5 }}
                        boxClassName="aspect-[3/2] p-3"
                        className="[--gap:2rem]"
                    />
                    <LogoGrid
                        partners={otherPartners}
                        maxCols={{ base: 4, md: 6, lg: 8, "2xl": 10 }}
                        boxClassName="aspect-[3/2] p-2"
                        className="[--gap:1rem]"
                    />
                </div>
            </Section>
        </div>
    )
}
