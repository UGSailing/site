import { cn } from "@/lib/utils";

/**
 * The site's wave curve (viewBox 1440x60). Shared by the heading underlines,
 * the partner dividers and the red edge above the footer, so they all follow
 * exactly the same shape.
 */
export const WAVE_CURVE = "M0 40 C 240 0, 480 0, 720 30 S 1200 60, 1440 20";

/**
 * Thin line following the wave. Stretches to the full width of its container;
 * colour comes from `currentColor`, so it follows the text colour by default.
 */
export function WaveLine({ className }: { className?: string }) {
    return (
        <svg
            viewBox="0 0 1440 60"
            preserveAspectRatio="none"
            aria-hidden="true"
            className={cn("block h-5 w-full md:h-7", className)}
        >
            {/* non-scaling-stroke keeps the line 2px thick however the svg is stretched */}
            <path
                d={WAVE_CURVE}
                fill="none"
                stroke="currentColor"
                strokeOpacity={0.6}
                strokeWidth={2}
                vectorEffect="non-scaling-stroke"
            />
        </svg>
    );
}
