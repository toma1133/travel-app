export type FloatingDropdownCalcInput = {
    triggerRect: { top: number; bottom: number; left: number; width: number };
    viewportWidth: number;
    viewportHeight: number;
    viewportOffsetTop?: number;
    viewportOffsetLeft?: number;
    layoutViewportHeight?: number;
    preferredHeight?: number;
    minWidth?: number;
    margin?: number;
    gap?: number;
};

export type FloatingDropdownPosition = {
    top?: number;
    bottom?: number;
    left: number;
    width: number;
    maxHeight: number;
    openAbove: boolean;
};

/**
 * Compute viewport-clamped `position: fixed` coordinates for a portal dropdown
 * using only trigger and viewport geometry (never measuring the animated menu itself).
 * Uses CSS `bottom` when opening above so filtering items never detaches the menu from the trigger.
 */
export function computeFloatingDropdownPosition(
    input: FloatingDropdownCalcInput
): FloatingDropdownPosition {
    const {
        triggerRect,
        viewportWidth,
        viewportHeight,
        viewportOffsetTop = 0,
        viewportOffsetLeft = 0,
        layoutViewportHeight = viewportHeight,
        preferredHeight = 280,
        minWidth = 260,
        margin = 8,
        gap = 4,
    } = input;

    const below = viewportOffsetTop + viewportHeight - triggerRect.bottom - gap - margin;
    const above = triggerRect.top - viewportOffsetTop - gap - margin;
    const openAbove = below < Math.min(200, preferredHeight) && above > below;

    const rawAvailable = openAbove ? above : below;
    const maxHeight = Math.max(120, Math.min(preferredHeight, rawAvailable));

    const targetWidth = Math.min(
        Math.max(triggerRect.width, minWidth),
        Math.max(0, viewportWidth - margin * 2)
    );

    const maxAllowedLeft = Math.max(
        viewportOffsetLeft + margin,
        viewportOffsetLeft + viewportWidth - targetWidth - margin
    );
    const left = Math.round(
        Math.max(viewportOffsetLeft + margin, Math.min(triggerRect.left, maxAllowedLeft))
    );

    if (openAbove) {
        const bottom = Math.max(margin, Math.round(layoutViewportHeight - triggerRect.top + gap));
        return {
            top: undefined,
            bottom,
            left,
            width: Math.round(targetWidth),
            maxHeight: Math.round(maxHeight),
            openAbove: true,
        };
    }

    const top = Math.round(Math.max(viewportOffsetTop + margin, triggerRect.bottom + gap));
    return {
        top,
        bottom: undefined,
        left,
        width: Math.round(targetWidth),
        maxHeight: Math.round(maxHeight),
        openAbove: false,
    };
}
