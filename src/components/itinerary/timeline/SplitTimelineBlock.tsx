import React, { useState } from "react";
import { GitFork, GitMerge, AlertTriangle, ChevronDown } from "lucide-react";
import type {
    ItineraryActivitiy,
    ItineraryVM,
} from "../../../models/types/ItineraryTypes";
import type { PlaceVM } from "../../../models/types/PlaceTypes";
import type { TripThemeConf } from "../../../models/types/TripTypes";
import type { TimelineSegment } from "../../../utils/ItinerarySplitTimelineUtil";
import ActivityTimelineCard from "./ActivityTimelineCard";
import TransitConnectorNode from "./TransitConnectorNode";

const BRANCH_STYLES = [
    {
        dot: "bg-blue-500",
        line: "bg-blue-500/25 dark:bg-blue-400/25",
        border: "border-blue-500/20 border-l-blue-500 dark:border-blue-400/25 dark:border-l-blue-400",
        bg: "bg-blue-500/[0.03] dark:bg-blue-500/[0.06]",
        badge: "bg-blue-500/12 text-blue-700 dark:text-blue-300 border-blue-500/25",
        pillActive: "bg-blue-600 text-white border-blue-600 shadow-2xs",
    },
    {
        dot: "bg-violet-500",
        line: "bg-violet-500/25 dark:bg-violet-400/25",
        border: "border-violet-500/20 border-l-violet-500 dark:border-violet-400/25 dark:border-l-violet-400",
        bg: "bg-violet-500/[0.03] dark:bg-violet-500/[0.06]",
        badge: "bg-violet-500/12 text-violet-700 dark:text-violet-300 border-violet-500/25",
        pillActive: "bg-violet-600 text-white border-violet-600 shadow-2xs",
    },
    {
        dot: "bg-emerald-500",
        line: "bg-emerald-500/25 dark:bg-emerald-400/25",
        border: "border-emerald-500/20 border-l-emerald-500 dark:border-emerald-400/25 dark:border-l-emerald-400",
        bg: "bg-emerald-500/[0.03] dark:bg-emerald-500/[0.06]",
        badge: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
        pillActive: "bg-emerald-600 text-white border-emerald-600 shadow-2xs",
    },
    {
        dot: "bg-amber-500",
        line: "bg-amber-500/25 dark:bg-amber-400/25",
        border: "border-amber-500/20 border-l-amber-500 dark:border-amber-400/25 dark:border-l-amber-400",
        bg: "bg-amber-500/[0.03] dark:bg-amber-500/[0.06]",
        badge: "bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25",
        pillActive: "bg-amber-600 text-white border-amber-600 shadow-2xs",
    },
];

type SplitTimelineBlockProps = {
    segment: Extract<TimelineSegment, { kind: "split" }>;
    itineraryDay: ItineraryVM;
    placeMap: Record<string, PlaceVM>;
    theme: TripThemeConf | null;
    isEditing: boolean;
    isPrinting?: boolean;
    memberNameMap?: Record<string, string>;
    getPlaceIndex: (originalIdx: number) => number | null;
    onViewClick: (linkId: string, activity?: ItineraryActivitiy) => void;
    onEditClick?: (itineraryDay: ItineraryVM, activity: ItineraryActivitiy) => void;
    onDeleteClick?: (itineraryDay: ItineraryVM, activity: ItineraryActivitiy) => void;
    onPlaceHover?: (linkId: string | null, placeIndex?: number | null) => void;
};

export const SplitTimelineBlock: React.FC<SplitTimelineBlockProps> = ({
    segment,
    itineraryDay,
    placeMap,
    theme,
    isEditing,
    isPrinting = false,
    memberNameMap,
    getPlaceIndex,
    onViewClick,
    onEditClick,
    onDeleteClick,
    onPlaceHover,
}) => {
    const [selectedBranchId, setSelectedBranchId] = useState<string>("all");
    const [isBlockCollapsed, setIsBlockCollapsed] = useState<boolean>(false);
    const [collapsedBranches, setCollapsedBranches] = useState<Record<string, boolean>>({});

    const effectiveBlockCollapsed = !isPrinting && isBlockCollapsed;
    const toggleBranchCollapsed = (branchId: string) => {
        setCollapsedBranches((prev) => ({
            ...prev,
            [branchId]: !prev[branchId],
        }));
    };

    const activeFilter =
        isPrinting ||
        (selectedBranchId !== "all" &&
            !segment.branches.some((b) => b.branchId === selectedBranchId))
            ? "all"
            : selectedBranchId;

    const visibleBranches =
        activeFilter === "all"
            ? segment.branches
            : segment.branches.filter((b) => b.branchId === activeFilter);

    const hasAnyRegroupDelay = segment.branches.some((b) => b.regroupDelayMinutes > 0);

    return (
        <div className="py-1 space-y-2">
            {/* 1. 分頭行動起點標頭與分支切換膠囊 */}
            <div className="flex items-start sm:items-center">
                <div className="w-12 sm:w-14 shrink-0 flex justify-center z-10 pt-1 sm:pt-0">
                    <div
                        className={`w-6 h-6 rounded-full flex items-center justify-center shadow-2xs ${
                            isPrinting
                                ? "bg-white border border-black text-black"
                                : "bg-indigo-500/15 dark:bg-indigo-400/20 border border-indigo-500/40 text-indigo-600 dark:text-indigo-300"
                        }`}
                        title="分頭行動區間"
                    >
                        <GitFork size={12} />
                    </div>
                </div>

                <div className="flex-1 min-w-0 pr-1 sm:pr-2">
                    <div
                        className={`rounded-2xl px-3 py-2 space-y-1.5 ${
                            isPrinting
                                ? "border-2 border-black bg-gray-100 break-inside-avoid"
                                : "border border-indigo-500/20 dark:border-indigo-400/20 bg-indigo-500/[0.04] dark:bg-indigo-500/[0.08]"
                        }`}
                    >
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                            <div className="flex items-center gap-1.5 min-w-0">
                                <span
                                    className={`text-xs font-bold ${
                                        isPrinting
                                            ? "text-black font-black tracking-wide"
                                            : "text-indigo-700 dark:text-indigo-300"
                                    }`}
                                >
                                    分頭行動
                                </span>
                                {segment.timeRangeLabel && (
                                    <span
                                        className={`font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded-md ${
                                            isPrinting
                                                ? "text-black border border-black/40 bg-white font-bold"
                                                : "text-muted-foreground bg-background/70 border border-border/60"
                                        }`}
                                    >
                                        {segment.timeRangeLabel}
                                    </span>
                                )}
                                {effectiveBlockCollapsed && hasAnyRegroupDelay && (
                                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30">
                                        <AlertTriangle size={9} className="shrink-0" />
                                        <span>含延誤</span>
                                    </span>
                                )}
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                                <span
                                    className={`text-[10px] font-bold ${
                                        isPrinting ? "text-black" : "text-muted-foreground"
                                    }`}
                                >
                                    共 {segment.branches.length} 組路線
                                </span>
                                {!isPrinting && (
                                    <button
                                        type="button"
                                        onClick={() => setIsBlockCollapsed((prev) => !prev)}
                                        className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-background/70 hover:bg-background text-muted-foreground hover:text-foreground border border-border/60 transition-colors cursor-pointer"
                                        title={effectiveBlockCollapsed ? "展開分頭行動" : "摺疊分頭行動"}
                                        aria-expanded={!effectiveBlockCollapsed}
                                    >
                                        <span>{effectiveBlockCollapsed ? "展開" : "摺疊"}</span>
                                        <ChevronDown
                                            size={12}
                                            className={`transition-transform duration-200 ${
                                                effectiveBlockCollapsed ? "-rotate-90" : "rotate-0"
                                            }`}
                                        />
                                    </button>
                                )}
                            </div>
                        </div>

                        {isPrinting && segment.branches.length > 0 && (
                            <div className="flex items-center gap-2 flex-wrap pt-1 border-t border-black/15 text-[10px] text-black">
                                {segment.branches.map((branch) => {
                                    const letter = String.fromCharCode(65 + (branch.colorIndex % 26));
                                    return (
                                        <span
                                            key={`print-idx-${branch.branchId}`}
                                            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-black/30 bg-white font-semibold"
                                        >
                                            <span className="font-black">路線 {letter}</span>
                                            <span>· {branch.label}</span>
                                            <span className="font-mono text-[9px]">
                                                ({branch.isDirect ? "直達" : `${branch.stops.length}站`})
                                            </span>
                                        </span>
                                    );
                                })}
                            </div>
                        )}

                        {effectiveBlockCollapsed && (
                            <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                                {segment.branches.map((branch) => {
                                    const style =
                                        BRANCH_STYLES[branch.colorIndex % BRANCH_STYLES.length];
                                    return (
                                        <span
                                            key={`summary-${branch.branchId}`}
                                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-background/60 text-foreground/80 border border-border/50"
                                        >
                                            <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${style.dot}`} />
                                            <span className="truncate max-w-[120px]">{branch.label}</span>
                                            <span className="opacity-70 font-mono">
                                                ({branch.isDirect ? "直達" : `${branch.stops.length}站`})
                                            </span>
                                        </span>
                                    );
                                })}
                            </div>
                        )}

                        {!isPrinting && !effectiveBlockCollapsed && segment.branches.length > 1 && (
                            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                                <button
                                    type="button"
                                    onClick={() => setSelectedBranchId("all")}
                                    className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-bold border transition-all cursor-pointer ${
                                        activeFilter === "all"
                                            ? "bg-primary text-primary-foreground border-primary shadow-2xs"
                                            : "bg-background/70 text-foreground border-border/60 hover:bg-muted"
                                    }`}
                                >
                                    全部路線
                                </button>
                                {segment.branches.map((branch) => {
                                    const style =
                                        BRANCH_STYLES[branch.colorIndex % BRANCH_STYLES.length];
                                    const isSelected = activeFilter === branch.branchId;
                                    return (
                                        <button
                                            key={branch.branchId}
                                            type="button"
                                            onClick={() =>
                                                setSelectedBranchId(
                                                    isSelected ? "all" : branch.branchId
                                                )
                                            }
                                            className={`shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border transition-all cursor-pointer ${
                                                isSelected
                                                    ? style.pillActive
                                                    : "bg-background/70 text-foreground border-border/60 hover:bg-muted"
                                            }`}
                                        >
                                            <span
                                                className={`w-2 h-2 rounded-full shrink-0 ${
                                                    isSelected ? "bg-white" : style.dot
                                                }`}
                                            />
                                            <span className="truncate max-w-[140px]">
                                                {branch.label}
                                            </span>
                                            <span className="opacity-75 font-mono text-[10px]">
                                                ({branch.isDirect ? "直達" : `${branch.stops.length}站`})
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* 2. 各分支軌道卡片群 */}
            {!effectiveBlockCollapsed && (
            <div className="space-y-2.5">
                {visibleBranches.map((branch) => {
                    const style = BRANCH_STYLES[branch.colorIndex % BRANCH_STYLES.length];
                    const letter = String.fromCharCode(65 + (branch.colorIndex % 26));
                    const isBranchCollapsed = !isPrinting && !!collapsedBranches[branch.branchId];

                    return (
                        <div
                            key={branch.branchId}
                            className={`relative rounded-2xl border border-l-[3.5px] py-2 ${
                                isPrinting
                                    ? "bg-white border-gray-400 border-l-[5px] border-l-black"
                                    : `${style.border} ${style.bg}`
                            }`}
                        >
                            {/* 分支內部垂直軌道線，與 ActivityTimelineCard 左側 w-12/w-14 對齊 */}
                            {!isBranchCollapsed && (
                                <div className="absolute top-9 bottom-2 left-0 w-12 sm:w-14 flex justify-center pointer-events-none">
                                    <div
                                        className={`w-[1.5px] h-full ${
                                            isPrinting ? "bg-gray-400" : style.line
                                        }`}
                                    />
                                </div>
                            )}

                            {/* 分支標題列 */}
                            <div
                                onClick={
                                    isPrinting
                                        ? undefined
                                        : () => toggleBranchCollapsed(branch.branchId)
                                }
                                className={`flex items-center justify-between gap-2 px-3 flex-wrap ${
                                    isBranchCollapsed
                                        ? "pb-0 mb-0"
                                        : isPrinting
                                        ? "pb-1.5 mb-2 border-b border-gray-300 break-after-avoid"
                                        : "pb-1.5 mb-1.5 border-b border-black/[0.05] dark:border-white/[0.06]"
                                } ${!isPrinting ? "cursor-pointer select-none" : ""}`}
                            >
                                <div className="flex items-center gap-1.5 min-w-0">
                                    {isPrinting ? (
                                        <span className="px-1.5 py-0.5 rounded bg-black text-white text-[10px] font-black tracking-wide shrink-0">
                                            路線 {letter}
                                        </span>
                                    ) : (
                                        <span
                                            className={`w-2 h-2 rounded-full shrink-0 ${style.dot}`}
                                        />
                                    )}
                                    <span
                                        className={`text-xs font-bold truncate ${
                                            isPrinting ? "text-black font-extrabold" : "text-foreground"
                                        }`}
                                    >
                                        {isPrinting ? branch.label : `路線 ${letter} · ${branch.label}`}
                                    </span>
                                    <span
                                        className={`text-[10px] font-bold px-1.5 py-0.2 rounded-md border shrink-0 ${
                                            isPrinting
                                                ? "text-black border-gray-500 bg-gray-100"
                                                : style.badge
                                        }`}
                                    >
                                        {branch.isDirect
                                            ? "直達會合"
                                            : `${branch.stops.length} 個行程`}
                                    </span>
                                </div>

                                <div className="flex items-center gap-1.5 shrink-0">
                                    {branch.timeWindowLabel && (
                                        <span
                                            className={`font-mono text-[10px] font-semibold ${
                                                isPrinting
                                                    ? "text-black"
                                                    : "text-muted-foreground"
                                            }`}
                                        >
                                            {branch.timeWindowLabel}
                                        </span>
                                    )}
                                    {!isPrinting && branch.regroupDelayMinutes > 0 && (
                                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30">
                                            <AlertTriangle size={9} className="shrink-0" />
                                            <span>會合延誤 {branch.regroupDelayMinutes} 分</span>
                                        </span>
                                    )}
                                    {!isPrinting && (
                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                toggleBranchCollapsed(branch.branchId);
                                            }}
                                            className="p-0.5 rounded-full text-muted-foreground hover:text-foreground hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
                                            title={isBranchCollapsed ? "展開路線" : "摺疊路線"}
                                            aria-expanded={!isBranchCollapsed}
                                        >
                                            <ChevronDown
                                                size={13}
                                                className={`transition-transform duration-200 ${
                                                    isBranchCollapsed ? "-rotate-90" : "rotate-0"
                                                }`}
                                            />
                                        </button>
                                    )}
                                </div>
                            </div>

                            {/* 分支內容：分流交通 + 各站卡片 + 站間/會合交通 */}
                            {!isBranchCollapsed && (
                            <div className="space-y-1.5">
                                {branch.incomingConnector && (
                                    <TransitConnectorNode
                                        transit={branch.incomingConnector.transit}
                                        transitDetails={branch.incomingConnector.transitDetails}
                                        isLateConflict={branch.incomingConnector.isLateConflict}
                                        delayMinutes={branch.incomingConnector.delayMinutes}
                                        freeGapMinutes={branch.incomingConnector.freeGapMinutes}
                                        prefixLabel={branch.incomingConnector.prefixLabel}
                                        targetLabel={branch.incomingConnector.targetLabel}
                                        isPrinting={isPrinting}
                                    />
                                )}

                                {branch.stops.map((stop) => {
                                    const linkedPlace = stop.rawActivity.linkId
                                        ? placeMap[stop.rawActivity.linkId]
                                        : null;
                                    return (
                                        <div
                                            key={`${branch.branchId}-stop-${stop.originalIndex}`}
                                            className="space-y-1.5"
                                        >
                                            <ActivityTimelineCard
                                                itineraryDay={itineraryDay}
                                                activity={stop.rawActivity}
                                                activityIndex={stop.originalIndex}
                                                startTime={stop.meta.startTime}
                                                hasStayDuration={stop.meta.hasStayDuration}
                                                durationFormatted={stop.meta.durationFormatted}
                                                linkedPlace={linkedPlace}
                                                theme={theme}
                                                isEditing={isEditing}
                                                isPrinting={isPrinting}
                                                isDelayedFromPrev={stop.isDelayedFromPrev}
                                                delayFromPrevMinutes={stop.delayFromPrevMinutes}
                                                prevArrivalTime={stop.prevArrivalTime}
                                                customDelayText={stop.customDelayText}
                                                currentPlaceIndex={getPlaceIndex(stop.originalIndex)}
                                                memberNameMap={memberNameMap}
                                                onViewClick={onViewClick}
                                                onEditClick={onEditClick}
                                                onDeleteClick={onDeleteClick}
                                                onPlaceHover={onPlaceHover}
                                            />
                                            {stop.outgoingConnector && (
                                                <TransitConnectorNode
                                                    transit={stop.outgoingConnector.transit}
                                                    transitDetails={
                                                        stop.outgoingConnector.transitDetails
                                                    }
                                                    isLateConflict={
                                                        stop.outgoingConnector.isLateConflict
                                                    }
                                                    delayMinutes={
                                                        stop.outgoingConnector.delayMinutes
                                                    }
                                                    freeGapMinutes={
                                                        stop.outgoingConnector.freeGapMinutes
                                                    }
                                                    prefixLabel={stop.outgoingConnector.prefixLabel}
                                                    targetLabel={stop.outgoingConnector.targetLabel}
                                                    isPrinting={isPrinting}
                                                />
                                            )}
                                        </div>
                                    );
                                })}

                                {branch.isDirect && !branch.incomingConnector && (
                                    <div className="flex items-center py-1 text-[11px] text-muted-foreground">
                                        <div className="w-12 sm:w-14 shrink-0" />
                                        <span className="rounded-full border border-border/70 bg-background/60 px-2.5 py-1">
                                            ☕ 此時段無獨立行程，自由活動後於下一站會合
                                        </span>
                                    </div>
                                )}
                            </div>
                            )}
                        </div>
                    );
                })}
            </div>
            )}

            {/* 3. 全體會合收束節點 */}
            {segment.nextSharedTitle && (
                <div className={`flex items-center ${isPrinting ? "break-inside-avoid pt-0.5" : ""}`}>
                    <div className="w-12 sm:w-14 shrink-0 flex justify-center z-10">
                        <div
                            className={`w-5 h-5 rounded-full flex items-center justify-center shadow-2xs ${
                                isPrinting
                                    ? "bg-black border border-black text-white"
                                    : "bg-emerald-500/15 dark:bg-emerald-400/20 border border-emerald-500/40 text-emerald-600 dark:text-emerald-300"
                            }`}
                            title="全體會合"
                        >
                            <GitMerge size={11} />
                        </div>
                    </div>
                    <div className="flex-1 min-w-0 pr-1 sm:pr-2 flex items-center gap-2">
                        <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                                isPrinting
                                    ? "bg-gray-100 border-black text-black font-black"
                                    : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25"
                            }`}
                        >
                            <span>全體會合 ➔ {segment.nextSharedTitle}</span>
                        </span>
                        <div
                            className={`flex-1 h-[1px] min-w-[16px] border-b border-dashed ${
                                isPrinting
                                    ? "border-black/50"
                                    : "border-emerald-500/30"
                            }`}
                        />
                    </div>
                </div>
            )}
        </div>
    );
};

export default SplitTimelineBlock;
