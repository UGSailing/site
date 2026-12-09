import type { Media, Partner, Vacancy } from "@prisma/client";
import { cn } from "@/lib/utils";

export type PartnerWithDetails = Partner & { logo: Media | null; vacancies: Vacancy[] };

const external = { target: "_blank", rel: "noopener noreferrer" } as const;

function PartnerLogo({ partner, className }: { partner: PartnerWithDetails; className?: string }) {
    return (
        <a
            href={partner.url}
            {...external}
            // The name link below already announces the partner; skip this one for keyboard/screen readers
            tabIndex={-1}
            aria-hidden="true"
            // min-h-0 + overflow-hidden: a tall logo can't stretch the tile past its aspect ratio
            className={cn("flex min-h-0 items-center justify-center overflow-hidden", className)}
        >
            {partner.logo ? (
                <img
                    src={partner.logo.filepath}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-contain"
                />
            ) : (
                <span className="text-center text-xl font-semibold">{partner.name}</span>
            )}
        </a>
    );
}

function Vacancies({ vacancies }: { vacancies: Vacancy[] }) {
    if (vacancies.length === 0) return null;
    return (
        <div className="mt-2 flex flex-col gap-1">
            <span className="text-xs font-semibold uppercase tracking-widest text-ugs">
                Open position{vacancies.length > 1 && "s"}
            </span>
            <ul className="flex flex-col gap-1">
                {vacancies.map((vacancy) => (
                    <li key={vacancy.id}>
                        <a
                            href={vacancy.url}
                            {...external}
                            title={vacancy.description ?? undefined}
                            className="text-sm font-medium underline decoration-ugs/40 underline-offset-2 hover:decoration-ugs"
                        >
                            {vacancy.title}
                        </a>
                    </li>
                ))}
            </ul>
        </div>
    );
}

/**
 * Full-width row: logo tile on one side, text on the other.
 * `reverse` puts the logo on the right, so consecutive rows can alternate.
 * Stacks (logo on top) on phones.
 */
export function PartnerRow({
    partner,
    reverse = false,
    size,
}: {
    partner: PartnerWithDetails;
    reverse?: boolean;
    size: "feature" | "large";
}) {
    const feature = size === "feature";
    return (
        <article className={cn("flex flex-col items-center gap-6 md:gap-10", reverse ? "md:flex-row-reverse" : "md:flex-row")}>
            <PartnerLogo
                partner={partner}
                className={cn(
                    "aspect-[3/2] w-full shrink-0 rounded-2xl bg-white shadow-md transition-shadow hover:shadow-xl",
                    feature ? "p-10 md:w-1/2" : "p-8 md:w-2/5"
                )}
            />
            <div className={cn("flex w-full flex-1 flex-col gap-3", reverse && "md:items-end md:text-right")}>
                {feature && (
                    <span className="text-xs font-semibold uppercase tracking-widest text-ugs">Name partner</span>
                )}
                <a
                    href={partner.url}
                    {...external}
                    className={cn("font-semibold hover:text-ugs", feature ? "text-3xl" : "text-2xl")}
                >
                    {partner.name}
                </a>
                {partner.description && <p className="text-black/70">{partner.description}</p>}
                <Vacancies vacancies={partner.vacancies} />
                <a href={partner.url} {...external} className="group pt-1 text-sm font-semibold text-ugs">
                    Visit website{" "}
                    <span className="inline-block transition-transform group-hover:translate-x-1">→</span>
                </a>
            </div>
        </article>
    );
}

/**
 * Column item: logo tile on top, text below at the same
 * reading size as the rows. Used several per row, so rank shows through
 * logo size and columns, not through smaller text.
 */
export function PartnerColumn({ partner }: { partner: PartnerWithDetails }) {
    return (
        <article className="flex h-full flex-col gap-4">
            <PartnerLogo
                partner={partner}
                className="aspect-[2/1] w-full rounded-2xl bg-white p-6 shadow-md transition-shadow hover:shadow-xl"
            />
            <div className="flex flex-1 flex-col gap-2">
                <a href={partner.url} {...external} className="text-xl font-semibold hover:text-ugs">
                    {partner.name}
                </a>
                {partner.description && (
                    <p className="text-black/70">{partner.description}</p>
                )}
                <Vacancies vacancies={partner.vacancies} />
                <a href={partner.url} {...external} className="group mt-auto pt-1 text-sm font-semibold text-ugs">
                    Visit website{" "}
                    <span className="inline-block transition-transform group-hover:translate-x-1">→</span>
                </a>
            </div>
        </article>
    );
}
