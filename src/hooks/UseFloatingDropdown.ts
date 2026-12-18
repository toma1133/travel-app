import { RefObject, useLayoutEffect, useState } from "react";
import {
    computeFloatingDropdownPosition,
    type FloatingDropdownPosition,
} from "../utils/FloatingDropdownUtil";

export type UseFloatingDropdownOptions = {
    isOpen: boolean;
    triggerRef: RefObject<HTMLElement | null>;
    preferredHeight?: number;
    minWidth?: number;
    margin?: number;
    gap?: number;
};

/**
 * Keep a portal-rendered floating dropdown anchored to its trigger across
 * mobile keyboard `visualViewport` changes and scroll events.
 */
export function useFloatingDropdown({
    isOpen,
    triggerRef,
    preferredHeight = 280,
    minWidth = 260,
    margin = 8,
    gap = 4,
}: UseFloatingDropdownOptions): FloatingDropdownPosition {
    const [position, setPosition] = useState<FloatingDropdownPosition>({
        top: 0,
        left: 0,
        width: minWidth,
        maxHeight: preferredHeight,
        openAbove: false,
    });

    useLayoutEffect(() => {
        if (!isOpen) return;

        const updatePosition = () => {
            const trigger = triggerRef.current;
            if (!trigger) return;

            const triggerRect = trigger.getBoundingClientRect();
            const viewport = window.visualViewport;
            const viewportOffsetTop = viewport?.offsetTop ?? 0;
            const viewportOffsetLeft = viewport?.offsetLeft ?? 0;
            const viewportHeight = viewport?.height ?? window.innerHeight;
            const viewportWidth = viewport?.width ?? window.innerWidth;
            const layoutViewportHeight = document.documentElement.clientHeight || window.innerHeight;

            const next = computeFloatingDropdownPosition({
                triggerRect,
                viewportWidth,
                viewportHeight,
                viewportOffsetTop,
                viewportOffsetLeft,
                layoutViewportHeight,
                preferredHeight,
                minWidth,
                margin,
                gap,
            });

            setPosition((prev) => {
                if (
                    prev.top === next.top &&
                    prev.bottom === next.bottom &&
                    prev.left === next.left &&
                    prev.width === next.width &&
                    prev.maxHeight === next.maxHeight &&
                    prev.openAbove === next.openAbove
                ) {
                    return prev;
                }
                return next;
            });
        };

        updatePosition();
        window.addEventListener("resize", updatePosition);
        window.addEventListener("scroll", updatePosition, true);
        window.visualViewport?.addEventListener("resize", updatePosition);
        window.visualViewport?.addEventListener("scroll", updatePosition);

        const observer = new ResizeObserver(updatePosition);
        if (triggerRef.current) observer.observe(triggerRef.current);

        return () => {
            window.removeEventListener("resize", updatePosition);
            window.removeEventListener("scroll", updatePosition, true);
            window.visualViewport?.removeEventListener("resize", updatePosition);
            window.visualViewport?.removeEventListener("scroll", updatePosition);
            observer.disconnect();
        };
    }, [isOpen, triggerRef, preferredHeight, minWidth, margin, gap]);

    return position;
}
