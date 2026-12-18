import { useState, useRef, useEffect, useMemo, useId } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, Check, Globe, Search, X } from "lucide-react";
import {
    AIRPORT_TIMEZONE_MAP,
    TIMEZONE_ALIASES,
    getBrowserTimeZone,
    getTimeZones,
} from "../../utils/DateTimeUtil";
import { useFloatingDropdown } from "../../hooks/UseFloatingDropdown";

const staticZones = getTimeZones();

export { AIRPORT_TIMEZONE_MAP, TIMEZONE_ALIASES };

export type TimeZoneSelectProps = {
    value?: string | null;
    onChange: (value: string) => void;
    label?: string;
    disabled?: boolean;
    className?: string;
    localTimeZone?: string | null;
    homeTimeZone?: string | null;
};

export default function TimeZoneSelect({
    value,
    onChange,
    label = "時區",
    disabled = false,
    className = "",
    localTimeZone,
    homeTimeZone,
}: TimeZoneSelectProps) {
    const [isOpen, setIsOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");

    const containerRef = useRef<HTMLDivElement>(null);
    const triggerRef = useRef<HTMLButtonElement>(null);
    const menuRef = useRef<HTMLDivElement>(null);
    const searchInputRef = useRef<HTMLInputElement>(null);
    const menuId = useId();

    const browserTimeZone = useMemo(() => getBrowserTimeZone(), []);
    const current = value || localTimeZone || browserTimeZone;

    // 所有時區列表（包含當前選中、當地、本國時區）
    const allZones = useMemo(() => {
        return [...new Set([current, localTimeZone, homeTimeZone, ...staticZones].filter(Boolean) as string[])];
    }, [current, localTimeZone, homeTimeZone]);

    // 依搜尋條件過濾時區
    const filteredZones = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) {
            // 無搜尋字串時，優先將 當地時區 -> 本國時區 -> 瀏覽器時區 置頂
            const topZones = [
                localTimeZone,
                homeTimeZone !== localTimeZone ? homeTimeZone : null,
                browserTimeZone !== localTimeZone && browserTimeZone !== homeTimeZone ? browserTimeZone : null,
            ].filter((z): z is string => Boolean(z));

            const topSet = new Set(topZones);
            const others = allZones.filter((z) => !topSet.has(z));
            return [...topZones, ...others];
        }

        return allZones.filter((zone) => {
            const lower = zone.toLowerCase();
            const withSpaces = lower.replace(/[/_]/g, " ");
            const isBrowserMatch =
                zone === browserTimeZone &&
                ("瀏覽器時區".includes(q) || "browser".includes(q) || "本機".includes(q));
            const isLocalMatch =
                zone === localTimeZone &&
                ("當地".includes(q) || "當地時區".includes(q) || "local".includes(q));
            const isHomeMatch =
                zone === homeTimeZone &&
                ("本國".includes(q) || "本國時區".includes(q) || "home".includes(q));
            const airportMatch = AIRPORT_TIMEZONE_MAP[q.toUpperCase()] === zone;
            const aliasMatch =
                TIMEZONE_ALIASES[q] === zone ||
                Object.entries(TIMEZONE_ALIASES).some(
                    ([k, v]) => v === zone && k.toLowerCase().includes(q)
                );
            return (
                lower.includes(q) ||
                withSpaces.includes(q) ||
                isBrowserMatch ||
                isLocalMatch ||
                isHomeMatch ||
                airportMatch ||
                aliasMatch
            );
        });
    }, [allZones, searchQuery, browserTimeZone, localTimeZone, homeTimeZone]);

    const menuPosition = useFloatingDropdown({
        isOpen,
        triggerRef,
        preferredHeight: 300,
        minWidth: 260,
    });

    // 點擊外部自動關閉
    useEffect(() => {
        if (!isOpen) return;

        const handleClickOutside = (e: PointerEvent | MouseEvent) => {
            if (
                containerRef.current &&
                !containerRef.current.contains(e.target as Node) &&
                menuRef.current &&
                !menuRef.current.contains(e.target as Node)
            ) {
                setIsOpen(false);
                setSearchQuery("");
            }
        };

        document.addEventListener("pointerdown", handleClickOutside);
        return () => document.removeEventListener("pointerdown", handleClickOutside);
    }, [isOpen]);

    // 按下 Escape 關閉
    useEffect(() => {
        if (!isOpen) return;

        const handleEscape = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                e.preventDefault();
                setIsOpen(false);
                setSearchQuery("");
                triggerRef.current?.focus();
            }
        };

        window.addEventListener("keydown", handleEscape, true);
        return () => window.removeEventListener("keydown", handleEscape, true);
    }, [isOpen]);

    // 僅在桌面精確指標裝置自動 focus 搜尋框，避免行動裝置開啟選單即彈出虛擬鍵盤造成視窗跳動
    useEffect(() => {
        if (isOpen) {
            const isCoarsePointer = window.matchMedia?.("(pointer: coarse)").matches;
            if (!isCoarsePointer) {
                const timer = window.setTimeout(() => {
                    searchInputRef.current?.focus();
                }, 50);
                return () => window.clearTimeout(timer);
            }
        } else {
            setSearchQuery("");
        }
    }, [isOpen]);

    const handleSelect = (zone: string) => {
        onChange(zone);
        setIsOpen(false);
        setSearchQuery("");
        triggerRef.current?.focus();
    };

    return (
        <div
            ref={containerRef}
            className={`inline-flex flex-wrap items-center gap-2 text-xs text-muted-foreground ${className}`}
        >
            {label && <span className="font-bold shrink-0">{label}</span>}

            {/* 下拉觸發按鈕 */}
            <button
                type="button"
                ref={triggerRef}
                disabled={disabled}
                aria-haspopup="listbox"
                aria-expanded={isOpen}
                aria-controls={isOpen ? menuId : undefined}
                aria-label={label}
                onClick={() => {
                    if (!disabled) setIsOpen((prev) => !prev);
                }}
                className={`inline-flex items-center justify-between gap-2 rounded-xl border border-border bg-card px-2.5 py-1.5 text-xs text-foreground transition-all cursor-pointer hover:bg-muted/70 active:scale-98 ${
                    disabled ? "opacity-50 cursor-not-allowed pointer-events-none" : ""
                }`}
            >
                <div className="flex items-center gap-1.5 truncate max-w-[200px] sm:max-w-[260px]">
                    <Globe size={13} className="text-primary shrink-0" />
                    <span className="truncate font-medium">{current}</span>
                    {current === localTimeZone ? (
                        <span className="text-[10px] text-emerald-700 dark:text-emerald-300 bg-emerald-500/15 px-1.5 py-0.2 rounded-sm shrink-0 font-bold">
                            當地
                        </span>
                    ) : current === homeTimeZone ? (
                        <span className="text-[10px] text-sky-700 dark:text-sky-300 bg-sky-500/15 px-1.5 py-0.2 rounded-sm shrink-0 font-bold">
                            本國
                        </span>
                    ) : current === browserTimeZone ? (
                        <span className="text-[10px] text-muted-foreground bg-muted px-1 py-0.2 rounded-sm shrink-0">
                            本機
                        </span>
                    ) : null}
                </div>
                <ChevronDown
                    size={13}
                    className={`text-muted-foreground transition-transform duration-200 shrink-0 ${
                        isOpen ? "rotate-180" : ""
                    }`}
                />
            </button>

            {/* 搜尋下拉選單 Popover (透過 Portal 渲染至 body，避免被 modal overflow 截斷) */}
            {isOpen &&
                createPortal(
                    <div
                        ref={menuRef}
                        id={menuId}
                        role="listbox"
                        aria-label={label}
                        style={{
                            position: "fixed",
                            top: menuPosition.top,
                            bottom: menuPosition.bottom,
                            left: menuPosition.left,
                            width: menuPosition.width,
                            maxHeight: menuPosition.maxHeight,
                        }}
                        className="z-[9999] bg-card text-card-foreground border border-border rounded-2xl shadow-xl flex flex-col p-2.5 animate-in fade-in duration-150 font-[Noto_Sans_TC]"
                    >
                        {/* 選單標題與計數 */}
                        <div className="flex items-center justify-between pb-2 border-b border-border/50 mb-2 shrink-0">
                            <span className="text-[11px] font-bold text-foreground flex items-center gap-1.5">
                                <Globe size={12} className="text-primary" />
                                選擇時區
                            </span>
                            <span className="text-[10px] text-muted-foreground font-mono">
                                {filteredZones.length} 個時區
                            </span>
                        </div>

                        {/* 搜尋框 */}
                        <div className="relative mb-2 shrink-0">
                            <Search
                                size={13}
                                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground"
                            />
                            <input
                                ref={searchInputRef}
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                onFocus={() => {
                                    triggerRef.current?.scrollIntoView({ block: "nearest" });
                                }}
                                placeholder="搜尋時區 (如 Taipei, Tokyo)..."
                                className="w-full pl-8 pr-7 py-1.5 text-xs bg-muted/60 border border-border/70 rounded-xl focus:outline-hidden focus:ring-1 focus:ring-primary text-foreground placeholder:text-muted-foreground/60"
                            />
                            {searchQuery && (
                                <button
                                    type="button"
                                    onClick={() => setSearchQuery("")}
                                    className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                                    title="清除搜尋"
                                >
                                    <X size={12} />
                                </button>
                            )}
                        </div>

                        {/* 時區選項清單 */}
                        <div className="space-y-0.5 overflow-y-auto no-scrollbar flex-1 min-h-0 pt-0.5">
                            {filteredZones.length > 0 ? (
                                filteredZones.map((zone) => {
                                    const isSelected = zone === current;
                                    const isLocal = zone === localTimeZone;
                                    const isHome = zone === homeTimeZone && !isLocal;
                                    const isBrowser = zone === browserTimeZone && !isLocal && !isHome;
                                    return (
                                        <button
                                            key={zone}
                                            type="button"
                                            role="option"
                                            aria-selected={isSelected}
                                            onClick={() => handleSelect(zone)}
                                            className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs transition-colors cursor-pointer text-left ${
                                                isSelected
                                                    ? "bg-primary/15 text-primary font-bold"
                                                    : "text-foreground hover:bg-muted"
                                            }`}
                                        >
                                            <div className="flex items-center gap-2 truncate">
                                                <span className="truncate">{zone}</span>
                                                {isLocal && (
                                                    <span className="text-[10px] px-1.5 py-0.2 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold shrink-0">
                                                        當地時區
                                                    </span>
                                                )}
                                                {isHome && (
                                                    <span className="text-[10px] px-1.5 py-0.2 rounded-md bg-sky-500/15 text-sky-700 dark:text-sky-300 font-bold shrink-0">
                                                        本國時區
                                                    </span>
                                                )}
                                                {isBrowser && (
                                                    <span className="text-[10px] px-1.5 py-0.2 rounded-md bg-muted text-muted-foreground font-medium shrink-0">
                                                        瀏覽器時區
                                                    </span>
                                                )}
                                            </div>
                                            {isSelected && (
                                                <Check
                                                    size={14}
                                                    className="text-primary shrink-0 ml-1.5"
                                                />
                                            )}
                                        </button>
                                    );
                                })
                            ) : (
                                <div className="text-center py-4 text-xs text-muted-foreground">
                                    無符合時區
                                </div>
                            )}
                        </div>
                    </div>,
                    document.body
                )}
        </div>
    );
}
