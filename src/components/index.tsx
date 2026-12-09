import { cn } from "@/lib/utils";
import Link from "next/link";
import { Button } from "./ui/button";
import { WaveLine } from "./wave";

/**
 * Headings H1 and H2 are underlined with the site's wave (see ./wave).
 * The wave is absolutely positioned in the bottom padding, so it doesn't
 * interfere with layouts passed in via className (e.g. flex headings).
 * Pass `wave={false}` to get a plain heading.
 */
type HeadingProps<T extends "h1" | "h2"> = React.ComponentProps<T> & { wave?: boolean };

const waveUnderline = "pointer-events-none absolute inset-x-0 bottom-0";

const h1Classes: string = [
    "relative",             // Anchor for the wave underline
    "w-full",               // Full width
    "pb-7 md:pb-9",         // Room for the wave underline
    "text-4xl",             // Font size
    "font-bold",            // Bold font
    "tracking-tight",       // Tight letter spacing
    "first:mt-0",           // No top margin for the first element
    "text-red-700",         // Text color
    "mb-8"                  // Margin bottom
].join(" ")

function H1({ className, children, wave = true, ...opts }: HeadingProps<"h1">) {
    return (
        <h1 className={cn(h1Classes, !wave && "pb-2", className)} {...opts}>
            {children}
            {wave && <WaveLine className={waveUnderline} />}
        </h1>
    );
}

const h2Classes: string = [
    "relative",             // Anchor for the wave underline
    "w-full",               // Full width
    "pb-6 md:pb-8",         // Room for the wave underline
    "mb-6",                 // Margin bottom
    "text-3xl",             // Font size
    "font-semibold",        // Semi-bold font
    "tracking-tight",       // Tight letter spacing
    "first:mt-0",           // No top margin for the first element
    "text-red-700",         // Text color
].join(" ")

function H2({ className, children, wave = true, ...opts }: HeadingProps<"h2">) {
    return (
        <h2 className={cn(h2Classes, !wave && "pb-0", className)} {...opts}>
            {children}
            {wave && <WaveLine className={waveUnderline} />}
        </h2>
    );
}

const h3Classes: string = [
    "mb-3",                 // Margin bottom
    "text-2xl",             // Font size
    "font-semibold",        // Semi-bold font
    "tracking-tight",       // Tight letter spacing
    "first:mt-0",           // No top margin for the first element
    "text-red-700"          // Text color
].join(" ")

function H3({ className, ...opts }: React.ComponentProps<"h3">) {
    return <h3 className={cn(h3Classes, className)} {...opts} />;
}

const h4Classes: string = [
    "mt-3",                 // Margin top
    "mb-1",                 // Margin bottom
    "text-lg",              // Font size
    "font-semibold",        // Semi-bold font
    "text-black"            // Text color
].join(" ")

function H4({ className, ...opts }: React.ComponentProps<"h4">) {
    return <h4 className={cn(h4Classes, className)} {...opts} />;
}

const aClasses: string = [
    "text-red-600",         // Text color
    "underline",            // Underline
    "hover:text-red-800"    // Hover color
].join(" ")

function A({ className, href, ...opts }: React.ComponentProps<"a">) {
    href = href ?? "#";
    const isInternal = href.startsWith("/") || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:");
    if (!isInternal) {
        opts.target = "_blank";
        opts.rel = "noopener noreferrer";
        return (
            <Link
                className={cn(aClasses, className)}
                {...opts}
                href={href}
            >
                {opts.children}
                <span className="icon-[bi--box-arrow-up-right] mx-1"></span>
            </Link>
        )
    }
    return <Link
        className={cn(aClasses, className)}
        {...opts}
        href={href}
    />;
}

const quoteClasses: string = [
    "mt-6",                 // Margin top
    "border-l-2",           // Left border
    "border-red-600",       // Border color
    "pl-6",                 // Padding left
    "italic"                // Italic text
].join(" ")

function Quote({ className, inline, ...opts }: React.ComponentProps<"blockquote"> & { inline?: boolean }) {
    return (
        inline ? (
            <blockquote className={cn(quoteClasses, className)} {...opts} />
        ) : (
            <section
                {...opts}
                className="bg-white p-8 rounded-lg shadow-md hover:shadow-lg transition-shadow border-l-4 border-red-600"
            />

        )
    )
}

const redButtonClasses: string = [
    "mt-2",
    "text-white",
    "bg-red-500",
    "hover:bg-red-600",
    "cursor-pointer",
].join(" ");

const blackButtonClasses: string = [
    "mt-2",
    "text-white",
    "bg-black",
    "hover:bg-gray-800",
    "cursor-pointer",
].join(" ");

function myButton({ disabled = false, active = true, ...props }: React.ComponentProps<"button"> & { disabled?: boolean, active?: boolean }) {
    const isDisabled = { disabled };
    return (
        <Button {...isDisabled} variant="secondary" size="sm" className={active ? redButtonClasses : blackButtonClasses} {...props} />
    )
}


export {
    H1,
    H2,
    H3,
    H4,
    A,
    Quote,
    myButton as Button
};