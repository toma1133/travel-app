import { useCallback, useMemo, type CSSProperties, type ReactNode } from "react";
import {
    DndContext,
    closestCenter,
    KeyboardSensor,
    PointerSensor,
    TouchSensor,
    useSensor,
    useSensors,
    type DragEndEvent,
} from "@dnd-kit/core";
import {
    SortableContext,
    sortableKeyboardCoordinates,
    verticalListSortingStrategy,
    useSortable,
} from "@dnd-kit/sortable";
import { Plus } from "lucide-react";
import type { ItineraryActivitiy, ItineraryVM } from "../../models/types/ItineraryTypes";
import { hapticFeedback } from "../../utils/HapticUtil";
import { computeDayTimelineSchedule, getTimelineConnection } from "../../utils/ItineraryTimeUtil";
import type { MemberOption } from "../../utils/ItineraryParticipantUtil";
import { buildAllMembersTimelineSegments } from "../../utils/ItinerarySplitTimelineUtil";
import type { TripThemeConf } from "../../models/types/TripTypes";
import type { PlaceVM } from "../../models/types/PlaceTypes";
import useTripPlacesBatch from "../../hooks/place/UseTripPlacesBatch";
import ItineraryDayHeader from "./timeline/ItineraryDayHeader";
import ActivityTimelineCard from "./timeline/ActivityTimelineCard";
import TransitConnectorNode from "./timeline/TransitConnectorNode";
import SplitTimelineBlock from "./timeline/SplitTimelineBlock";

type SortableActivityRowProps = {
    id: string;
    disabled: boolean;
    children: (dragHandleProps: {
        attributes: Record<string, any>;
        listeners?: Record<string, any>;
        isDragging: boolean;
    }) => ReactNode;
};

const SortableActivityRow = ({ id, disabled, children }: SortableActivityRowProps) => {
    const {
        attributes,
        listeners,
        setNodeRef,
        transform,
        transition,
        isDragging,
    } = useSortable({ id, disabled });

    const style: CSSProperties = {
        transform: transform ? `translate3d(${transform.x}px, ${transform.y}px, 0)` : undefined,
        transition,
        zIndex: isDragging ? 40 : undefined,
        position: isDragging ? "relative" : undefined,
        opacity: isDragging ? 0.85 : undefined,
    };

    return (
        <div ref={setNodeRef} style={style} className={isDragging ? "scale-[1.01] drop-shadow-lg" : ""}>
            {children({ attributes, listeners, isDragging })}
        </div>
    );
};

type ItineraryItemProps = {
    itinerary: ItineraryVM;
    isEditing: boolean;
    isExpanded: boolean;
    isPrinting?: boolean;
    dayPlaceIndexOffset?: number;
    placeMap?: Record<string, PlaceVM>;
    memberNameMap?: Record<string, string>;
    isAllMembersView?: boolean;
    memberOptions?: MemberOption[];
    currentUserId?: string;
    onReorderActivities?: (itineraryDay: ItineraryVM, oldIndex: number, newIndex: number) => void;
    theme: TripThemeConf | null;
    onAddActivityBtnClick: (itineraryDay: ItineraryVM) => void;
    onDeleteActivityBtnClick: (itineraryDay: ItineraryVM, activity: ItineraryActivitiy) => void;
    onDeleteDayBtnClick: (itinerary: ItineraryVM) => void;
    onEditActivityBtnClick: (itineraryDay: ItineraryVM, activity: ItineraryActivitiy) => void;
    onEditDayBtnClick: (itinerary: ItineraryVM) => void;
    onExpandedBtnToggle: (itinerary: ItineraryVM) => void;
    onOptimizeRouteBtnClick?: (itineraryDay: ItineraryVM) => void;
    onOpenMapBtnClick?: (itineraryDay: ItineraryVM) => void;
    onViewBtnClick: (linkId: string, activity?: ItineraryActivitiy) => void;
    onPlaceHover?: (linkId: string | null, placeIndex?: number | null) => void;
};

const ItineraryItem = ({
    itinerary,
    isEditing,
    isExpanded,
    isPrinting = false,
    dayPlaceIndexOffset = 0,
    placeMap: externalPlaceMap,
    memberNameMap,
    isAllMembersView = false,
    memberOptions,
    currentUserId,
    onReorderActivities,
    theme,
    onAddActivityBtnClick,
    onDeleteActivityBtnClick,
    onDeleteDayBtnClick,
    onEditActivityBtnClick,
    onEditDayBtnClick,
    onExpandedBtnToggle,
    onOptimizeRouteBtnClick,
    onOpenMapBtnClick,
    onViewBtnClick,
    onPlaceHover,
}: ItineraryItemProps) => {
    const activityLinkIds = useMemo(() => {
        return (itinerary.activities || []).map((a) => a.linkId).filter(Boolean) as string[];
    }, [itinerary.activities]);

    const hasExternalMap = externalPlaceMap !== undefined;
    const { placeMap: fallbackPlaceMap } = useTripPlacesBatch(itinerary.trip_id, hasExternalMap || (!isExpanded && !isPrinting) ? [] : activityLinkIds);
    const placeMap = hasExternalMap ? externalPlaceMap! : fallbackPlaceMap;

    const weatherCoordinates = useMemo(() => {
        let lat = 0, lng = 0;
        let hasCoordinates = false;
        if (Array.isArray(itinerary.activities)) {
            for (const act of itinerary.activities) {
                if (act.linkId && placeMap[act.linkId]) {
                    const p = placeMap[act.linkId];
                    if (typeof p.lat === "number" && typeof p.lng === "number" && !isNaN(p.lat) && !isNaN(p.lng)) {
                        lat = p.lat; lng = p.lng; hasCoordinates = true; break;
                    }
                }
            }
        }
        return { lat, lng, hasCoordinates };
    }, [itinerary.activities, placeMap]);

    const scheduleList = useMemo(() => {
        return (isExpanded || isPrinting) && Array.isArray(itinerary.activities) ? computeDayTimelineSchedule(itinerary.activities, itinerary) : [];
    }, [itinerary, isExpanded, isPrinting]);

    const splitTimeline = useMemo(() => {
        if (!isAllMembersView || (!isExpanded && !isPrinting) || !Array.isArray(itinerary.activities)) {
            return null;
        }
        return buildAllMembersTimelineSegments(itinerary.activities, itinerary, {
            memberOptions,
            memberNameMap,
            currentUserId,
        });
    }, [isAllMembersView, isExpanded, isPrinting, itinerary, memberOptions, memberNameMap, currentUserId]);

    const placeIndexByActivityIdx = useMemo(() => {
        const indices: Array<number | null> = [];
        let gpsCounter = 0;
        (itinerary.activities || []).forEach((a) => {
            const p = a.linkId ? placeMap[a.linkId] : null;
            const hasGps = !!(p && typeof p.lat === "number" && typeof p.lng === "number" && !isNaN(p.lat) && !isNaN(p.lng));
            if (hasGps) {
                indices.push(dayPlaceIndexOffset + gpsCounter);
                gpsCounter += 1;
            } else {
                indices.push(null);
            }
        });
        return indices;
    }, [itinerary.activities, placeMap, dayPlaceIndexOffset]);

    const getPlaceIndex = useCallback(
        (originalIdx: number) => placeIndexByActivityIdx[originalIdx] ?? null,
        [placeIndexByActivityIdx]
    );

    const canDrag = isEditing && !isPrinting && scheduleList.length >= 2 && !!onReorderActivities;
    const sortableIds = useMemo(
        () => scheduleList.map((_, i) => `${itinerary.id}-act-${i}`),
        [scheduleList, itinerary.id]
    );

    const sensors = useSensors(
        useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
        useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 5 } }),
        useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
    );

    const handleDragEnd = (event: DragEndEvent) => {
        const { active, over } = event;
        if (!over || active.id === over.id) return;
        const oldIndex = sortableIds.indexOf(String(active.id));
        const newIndex = sortableIds.indexOf(String(over.id));
        if (oldIndex === -1 || newIndex === -1) return;
        hapticFeedback.light();
        onReorderActivities?.(itinerary, oldIndex, newIndex);
    };

    return (
        <div className={`group relative transition-all duration-300 ${!isPrinting ? "glass-panel rounded-3xl mb-4 lg:mb-5 overflow-hidden" : "bg-white border-b-2 border-black pb-4 mb-6 overflow-visible block"}`}>
            <ItineraryDayHeader
                itinerary={itinerary} theme={theme} isEditing={isEditing} isExpanded={isExpanded} isPrinting={isPrinting} weatherCoordinates={weatherCoordinates}
                onToggleExpand={() => onExpandedBtnToggle(itinerary)} onOptimizeRoute={onOptimizeRouteBtnClick} onOpenMap={onOpenMapBtnClick}
                onEditDay={onEditDayBtnClick} onDeleteDay={onDeleteDayBtnClick} onAddActivity={onAddActivityBtnClick}
            />

            {(isExpanded || isPrinting) && (
                <div className={`relative px-2 sm:px-4 ${isPrinting ? "pt-2 pb-2 overflow-visible block" : "py-4 overflow-hidden"}`}>
                    <div className="absolute top-0 bottom-4 left-2 sm:left-4 w-12 sm:w-14 flex justify-center pointer-events-none">
                        <div className={`w-[1.5px] h-full ${!isPrinting ? "bg-black/[0.08] dark:bg-white/[0.12]" : "bg-gray-400"}`} />
                    </div>

                    <div className={isPrinting ? "space-y-2" : "space-y-1.5"}>
                        {splitTimeline?.hasSplit ? (
                            splitTimeline.segments.map((segment) => {
                                if (segment.kind === "split") {
                                    return (
                                        <SplitTimelineBlock
                                            key={segment.id}
                                            segment={segment}
                                            itineraryDay={itinerary}
                                            placeMap={placeMap}
                                            theme={theme}
                                            isEditing={isEditing}
                                            isPrinting={isPrinting}
                                            memberNameMap={memberNameMap}
                                            getPlaceIndex={getPlaceIndex}
                                            onViewClick={onViewBtnClick}
                                            onEditClick={onEditActivityBtnClick}
                                            onDeleteClick={onDeleteActivityBtnClick}
                                            onPlaceHover={onPlaceHover}
                                        />
                                    );
                                }
                                const { node } = segment;
                                const linkedPlace = node.rawActivity.linkId ? placeMap[node.rawActivity.linkId] : null;
                                return (
                                    <div key={segment.id} className="space-y-1.5">
                                        <ActivityTimelineCard
                                            itineraryDay={itinerary}
                                            activity={node.rawActivity}
                                            activityIndex={node.originalIndex}
                                            startTime={node.meta.startTime}
                                            hasStayDuration={node.meta.hasStayDuration}
                                            durationFormatted={node.meta.durationFormatted}
                                            linkedPlace={linkedPlace}
                                            theme={theme}
                                            isEditing={isEditing}
                                            isPrinting={isPrinting}
                                            isDelayedFromPrev={node.isDelayedFromPrev}
                                            delayFromPrevMinutes={node.delayFromPrevMinutes}
                                            prevArrivalTime={node.prevArrivalTime}
                                            customDelayText={node.customDelayText}
                                            currentPlaceIndex={getPlaceIndex(node.originalIndex)}
                                            memberNameMap={memberNameMap}
                                            onViewClick={onViewBtnClick}
                                            onEditClick={onEditActivityBtnClick}
                                            onDeleteClick={onDeleteActivityBtnClick}
                                            onPlaceHover={onPlaceHover}
                                        />
                                        {node.outgoingConnector && (
                                            <TransitConnectorNode
                                                transit={node.outgoingConnector.transit}
                                                transitDetails={node.outgoingConnector.transitDetails}
                                                isLateConflict={node.outgoingConnector.isLateConflict}
                                                delayMinutes={node.outgoingConnector.delayMinutes}
                                                freeGapMinutes={node.outgoingConnector.freeGapMinutes}
                                                prefixLabel={node.outgoingConnector.prefixLabel}
                                                targetLabel={node.outgoingConnector.targetLabel}
                                                isPrinting={isPrinting}
                                            />
                                        )}
                                    </div>
                                );
                            })
                        ) : scheduleList.length > 0 ? (
                            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                                <SortableContext items={sortableIds} strategy={verticalListSortingStrategy}>
                                    {scheduleList.map((item, scheduleIdx) => {
                                        const { activity, index: idx, startTime, hasStayDuration, durationFormatted, transit } = item;
                                        const linkedPlace = activity.linkId ? placeMap[activity.linkId] : null;

                                        const nextItem = scheduleList[scheduleIdx + 1];
                                        const connection = getTimelineConnection(item, nextItem);
                                        const delayMinutes = connection.delayMinutes;
                                        const isLateConflict = delayMinutes > 0;

                                        const prevItem = scheduleIdx > 0 ? scheduleList[scheduleIdx - 1] : null;
                                        const delayFromPrevMinutes = prevItem ? getTimelineConnection(prevItem, item).delayMinutes : 0;
                                        const isDelayedFromPrev = delayFromPrevMinutes > 0;
                                        const freeGapMinutes = connection.gapMinutes;

                                        const hasGps = !!(linkedPlace && typeof linkedPlace.lat === "number" && typeof linkedPlace.lng === "number" && !isNaN(linkedPlace.lat) && !isNaN(linkedPlace.lng));
                                        const placeIndexInDay = hasGps
                                            ? (itinerary.activities?.slice(0, idx).filter((a) => {
                                                  const p = a.linkId ? placeMap[a.linkId] : null;
                                                  return p && typeof p.lat === "number" && typeof p.lng === "number" && !isNaN(p.lat) && !isNaN(p.lng);
                                              }).length ?? 0)
                                            : null;
                                        const currentPlaceIndex = placeIndexInDay !== null ? dayPlaceIndexOffset + placeIndexInDay : null;

                                        return (
                                            <SortableActivityRow key={sortableIds[scheduleIdx]} id={sortableIds[scheduleIdx]} disabled={!canDrag}>
                                                {(dragHandleProps) => (
                                                    <div className="space-y-1.5">
                                                        <ActivityTimelineCard
                                                            itineraryDay={itinerary} activity={activity} activityIndex={idx} startTime={startTime}
                                                            hasStayDuration={hasStayDuration} durationFormatted={durationFormatted} linkedPlace={linkedPlace}
                                                            theme={theme} isEditing={isEditing} isPrinting={isPrinting} isDelayedFromPrev={isDelayedFromPrev}
                                                            delayFromPrevMinutes={delayFromPrevMinutes} prevArrivalTime={prevItem?.transit?.arrivalTime}
                                                            currentPlaceIndex={currentPlaceIndex} memberNameMap={memberNameMap}
                                                            dragHandleProps={canDrag ? dragHandleProps : undefined}
                                                            onViewClick={onViewBtnClick} onEditClick={onEditActivityBtnClick}
                                                            onDeleteClick={onDeleteActivityBtnClick} onPlaceHover={onPlaceHover}
                                                        />
                                                        <TransitConnectorNode
                                                            transit={transit} transitDetails={activity.transitDetails} isLateConflict={isLateConflict}
                                                            delayMinutes={delayMinutes} freeGapMinutes={freeGapMinutes} isPrinting={isPrinting}
                                                        />
                                                    </div>
                                                )}
                                            </SortableActivityRow>
                                        );
                                    })}
                                </SortableContext>
                            </DndContext>
                        ) : (
                            <div className="flex py-3">
                                <div className="w-12 sm:w-14 shrink-0" />
                                <p className="text-xs text-muted-foreground italic">尚無活動，點擊「新增活動」加入景點</p>
                            </div>
                        )}

                        {!isPrinting && (
                            <div className="flex pt-1 pb-1">
                                <div className="w-12 sm:w-14 shrink-0" />
                                <button
                                    type="button"
                                    onClick={() => onAddActivityBtnClick(itinerary)}
                                    className="flex-1 mr-1 sm:mr-2 py-2 rounded-2xl border border-dashed border-primary/30 hover:border-primary bg-primary/5 hover:bg-primary/10 text-primary text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-2xs active:scale-[0.99]"
                                >
                                    <Plus size={13} />
                                    <span>加入新行程活動</span>
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export default ItineraryItem;
