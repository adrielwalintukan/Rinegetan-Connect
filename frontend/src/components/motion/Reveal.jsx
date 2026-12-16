"use client";

import { useEffect, useRef } from "react";
import { arrive } from "@/lib/motion/arrive";

// Server markup is fully visible; the entrance is a CSS animation with `backwards` fill, so content never stays hidden
// when JavaScript fails, and it replays each time the block re-enters the viewport.
/** @param {{ children: any, delay?: number, className?: string, as?: any }} props delay in seconds */
export const Reveal = ({ children, delay = 0, className, as: Tag = "div" }) => {
    const ref = useRef(null);
    useEffect(() => arrive(ref.current), []);
    return (
        <Tag
            ref={ref}
            data-reveal=""
            style={delay ? { "--delay": `${Math.round(delay * 1000)}ms` } : undefined}
            className={className ? `min-w-0 ${className}` : "min-w-0"}
        >
            {children}
        </Tag>
    );
};
