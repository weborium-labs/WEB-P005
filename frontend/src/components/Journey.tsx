import { useCallback, useEffect, useRef, useState } from "react";
import { usePageSection } from "../hooks/usePageContent";
import { resolveList, resolveText } from "../lib/sectionFallback";

interface Milestone {
    year: string;
    role: string;
    institution: string;
}

interface JourneyProps {
    heading?: string;
    milestones?: Milestone[];
    className?: string;
}

const defaultMilestones: Milestone[] = [
    { year: "2014", role: "B.E., IT", institution: "(University of Jammu - 70%)" },
    { year: "2017", role: "M.Tech., CSE", institution: "(University of Jammu - 8.31 CGPA)" },
    {
        year: "2018",
        role: "Contractual Asst. Professor",
        institution: "(Yogananda College of Engineering & Technology)",
    },
    {
        year: "2018 - 2023",
        role: "Ph.D. Scholar",
        institution: "(Shri Mata Vaishno Devi University)",
    },
    {
        year: "2023-Present",
        role: "Asst. Professor",
        institution: "(Pandit Deendayal Energy University)",
    },
];

const font = "font-['Google_Sans_Flex',sans-serif]";

/**
 * Single shared timeline: every page renders this one document's `milestones`
 * section, so an entry added anywhere is appended everywhere at once.
 * Keep in sync with `TIMELINE_SLUG` in `admin/src/pages/TimelinePage.tsx`.
 */
const TIMELINE_SOURCE_SLUG = "home";

const Dot = ({ className = "" }: { className?: string }) => (
    <span
        aria-hidden="true"
        className={`absolute left-1/2 z-10 h-[14px] w-[14px] -translate-x-1/2 rounded-full bg-[var(--color-primary)] bg-[linear-gradient(225deg,#2F55F0_50%,#5A7CFB_85.36%,#88C7FF_120.71%)] ${className}`}
    />
);

/** 1px connector (52px tall) with a small cap; `cap` says which end carries it */
const Stem = ({ cap, className = "" }: { cap: "top" | "bottom"; className?: string }) => (
    <span
        aria-hidden="true"
        className={`absolute left-1/2 h-[52px] w-px -translate-x-1/2 ${className}`}
    >
        <span className="absolute inset-x-0 top-[3px] bottom-[3px] bg-[var(--color-text-faint)]" />
        <span
            className={`absolute left-1/2 h-[5.33px] w-[5.33px] -translate-x-1/2 rounded-full bg-[var(--color-text-faint)] ${cap === "top" ? "top-0" : "bottom-0"
                }`}
        />
    </span>
);

const Year = ({ children, className = "" }: { children: string; className?: string }) => (
    <p
        className={`absolute left-1/2 -translate-x-1/2 whitespace-nowrap text-center text-lg font-bold leading-tight text-[var(--color-text-secondary)] ${font} ${className}`}
    >
        {children}
    </p>
);

const Label = ({ role, institution, className = "" }: Omit<Milestone, "year"> & { className?: string }) => (
    <p
        className={`absolute left-1/2 w-[151px] max-w-full -translate-x-1/2 text-center text-base leading-tight text-[var(--color-text-primary)] ${font} ${className}`}
    >
        <span className="block font-bold">{role}</span>
        <span className="block">{institution}</span>
    </p>
);

/**
 * Round navigation arrow for the timeline track — same chevron artwork,
 * hover nudge and press feedback as the Glimpses lightbox arrows, themed with
 * page tokens instead of the modal's translucent white.
 */
const NavArrow = ({
    direction,
    disabled,
    onClick,
}: {
    direction: "left" | "right";
    disabled: boolean;
    onClick: () => void;
}) => (
    <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        aria-label={direction === "left" ? "Scroll timeline left" : "Scroll timeline right"}
        className="group flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-primary)] shadow-sm transition-all duration-200 hover:bg-[var(--color-surface-soft-hover)] active:scale-95 disabled:cursor-default disabled:opacity-40 disabled:hover:bg-[var(--color-surface)] disabled:active:scale-100 sm:h-12 sm:w-12"
    >
        <svg
            width="10"
            height="16"
            viewBox="0 0 8 14"
            fill="none"
            aria-hidden="true"
            className={`stroke-current transition-transform duration-200 ${direction === "left"
                    ? "rotate-180 group-hover:-translate-x-0.5"
                    : "group-hover:translate-x-0.5"
                }`}
        >
            <path
                d="M0.75005 0.75C0.75005 0.75 6.75 5.1689 6.75 6.75C6.75 8.3312 0.75 12.75 0.75 12.75"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
            />
        </svg>
    </button>
);

export const Journey = ({
    heading = "Journey",
    milestones = defaultMilestones,
    className = "",
}: JourneyProps) => {
    const resolved = usePageSection(TIMELINE_SOURCE_SLUG, "milestones");

    const section = resolved.outcome === "section" ? resolved.section : null;
    const title = section ? resolveText(section.heading, heading) : heading;

    // CMS rows use label / title / subtitle for year / role / institution.
    const rows = resolveList(
        section?.items?.filter((item) => Boolean(item.title?.trim() || item.label?.trim())),
        (list) =>
            list.map((item) => ({
                year: resolveText(item.label, ""),
                role: resolveText(item.title, ""),
                institution: resolveText(item.subtitle, ""),
            })),
        milestones,
    );

    // --- Arrow navigation over the desktop track (scrollbar stays hidden) ---
    const trackRef = useRef<HTMLDivElement>(null);
    const [atStart, setAtStart] = useState(true);
    const [atEnd, setAtEnd] = useState(false);

    const syncArrows = useCallback(() => {
        const track = trackRef.current;
        if (!track) return;
        setAtStart(track.scrollLeft <= 1);
        setAtEnd(track.scrollLeft >= track.scrollWidth - track.clientWidth - 1);
    }, []);

    useEffect(() => {
        const track = trackRef.current;
        if (!track) return;
        syncArrows();
        track.addEventListener("scroll", syncArrows, { passive: true });
        // The track's own width drives whether there is anything to scroll to.
        const observer = new ResizeObserver(syncArrows);
        observer.observe(track);
        return () => {
            track.removeEventListener("scroll", syncArrows);
            observer.disconnect();
        };
    }, [syncArrows, rows.length]);

    const navigate = (direction: -1 | 1) => {
        const track = trackRef.current;
        if (!track) return;
        const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        track.scrollBy({
            left: direction * Math.round(track.clientWidth * 0.8),
            behavior: reduceMotion ? "auto" : "smooth",
        });
    };

    if (resolved.outcome === "hidden") return null;

    // An empty timeline renders nothing rather than an orphaned heading + rule.
    if (rows.length === 0) return null;

    return (
        <section className={`w-full px-3 py-12 sm:px-6 lg:px-12 ${className}`}>
            <div className="mx-auto flex max-w-[1296px] flex-col items-center gap-10 lg:gap-16">
                <div data-reveal className="flex flex-col items-center justify-center gap-4 text-center">
                    {/* <TrophyIcon /> */}
                    <h2 className={`text-[28px] font-medium leading-tight text-[var(--color-text-primary)] sm:text-[32px] ${font}`}>
                        {title}
                    </h2>
                </div>

                {/* Desktop: horizontal alternating timeline. Entries append to the
                    right; the scrollbar stays hidden and the arrows navigate. */}
                <div className="hidden w-full lg:block">
                    <div className="flex items-center gap-3 xl:gap-5">
                        <NavArrow direction="left" disabled={atStart} onClick={() => navigate(-1)} />
                        <div
                            ref={trackRef}
                            className="relative min-w-0 flex-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                            role="region"
                            aria-label={`${title} timeline`}
                            tabIndex={0}
                        >
                            <div className="relative h-[294px] w-full" style={{ minWidth: `${rows.length * 200}px` }}>
                                <div
                                    aria-hidden="true"
                                    className="absolute left-0 right-0 top-[127px] h-[2px] bg-[var(--color-text-primary)]"
                                />
                                <ol
                                    className="relative mx-auto grid h-full w-[96.8%]"
                                    style={{ gridTemplateColumns: `repeat(${rows.length}, minmax(0, 1fr))` }}
                                >
                                    {rows.map((m, i) => {
                                        const textBelow = i % 2 === 0;
                                        return (
                                            <li key={`${i}-${m.year}-${m.role}`} data-reveal className="relative h-full">
                                                {textBelow ? (
                                                    <>
                                                        <Year className="top-[85px]">{m.year}</Year>
                                                        <Dot className="top-[120px]" />
                                                        <Stem cap="bottom" className="top-[133px]" />
                                                        <Label role={m.role} institution={m.institution} className="top-[194px]" />
                                                    </>
                                                ) : (
                                                    <>
                                                        <Label role={m.role} institution={m.institution} className="top-0" />
                                                        <Stem cap="top" className="top-[72px]" />
                                                        <Dot className="top-[120px]" />
                                                        <Year className="top-[146px]">{m.year}</Year>
                                                    </>
                                                )}
                                            </li>
                                        );
                                    })}
                                </ol>
                            </div>
                        </div>
                        <NavArrow direction="right" disabled={atEnd} onClick={() => navigate(1)} />
                    </div>
                </div>

                {/* Mobile / tablet: vertical timeline */}
                <ol className="relative w-full max-w-md lg:hidden">
                    <span
                        aria-hidden="true"
                        className="absolute bottom-2 left-[6px] top-2 w-[2px] bg-[var(--color-text-primary)]"
                    />
                    {rows.map((m, i) => (
                        <li key={`${i}-${m.year}-${m.role}`} data-reveal className="relative pb-8 pl-9 last:pb-0">
                            <span
                                aria-hidden="true"
                                className="absolute left-0 top-1 h-[14px] w-[14px] rounded-full bg-[var(--color-primary)] bg-[linear-gradient(225deg,#2F55F0_50%,#5A7CFB_85.36%,#88C7FF_120.71%)]"
                            />
                            <p className={`text-lg font-bold leading-tight text-[var(--color-text-secondary)] ${font}`}>{m.year}</p>
                            <p className={`mt-1 text-base leading-tight text-[var(--color-text-primary)] ${font}`}>
                                <span className="block font-bold">{m.role}</span>
                                <span className="block">{m.institution}</span>
                            </p>
                        </li>
                    ))}
                </ol>
            </div>
        </section>
    );
};

export default Journey;