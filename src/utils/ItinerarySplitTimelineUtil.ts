import type { ItineraryActivity } from "../models/types/ItineraryTypes";
import { projectActivityForUser, type MemberOption } from "./ItineraryParticipantUtil";
import {
    computeDayTimelineSchedule,
    getActivityStartMs,
    getTimelineConnection,
    type ActivityScheduleMeta,
} from "./ItineraryTimeUtil";

type TimelineContext = {
    date?: string;
    is_utc?: boolean;
    time_zone?: string | null;
    display_time_zone?: string;
};

export type TimelineConnectorMeta = {
    transit: ActivityScheduleMeta["transit"];
    transitDetails?: ItineraryActivity["transitDetails"];
    isLateConflict: boolean;
    delayMinutes: number;
    freeGapMinutes: number;
    targetLabel?: string;
    prefixLabel?: string;
};

export type RenderedActivityNode = {
    rawActivity: ItineraryActivity;
    displayActivity: ItineraryActivity;
    originalIndex: number;
    meta: ActivityScheduleMeta;
    isDelayedFromPrev: boolean;
    delayFromPrevMinutes: number;
    prevArrivalTime?: string;
    customDelayText?: string;
    outgoingConnector: TimelineConnectorMeta | null;
};

export type SplitTimelineBranch = {
    branchId: string;
    colorIndex: number;
    memberIds: string[];
    memberNames: string[];
    label: string;
    includesMe: boolean;
    isDirect: boolean;
    timeWindowLabel: string;
    incomingConnector: TimelineConnectorMeta | null;
    stops: RenderedActivityNode[];
    regroupArrivalTime?: string;
    regroupDelayMinutes: number;
};

export type TimelineSegment =
    | {
          kind: "shared";
          id: string;
          node: RenderedActivityNode;
      }
    | {
          kind: "split";
          id: string;
          timeRangeLabel: string;
          prevSharedTitle?: string;
          nextSharedTitle?: string;
          branches: SplitTimelineBranch[];
      };

type IndexedActivity = {
    activity: ItineraryActivity;
    originalIndex: number;
};

type PartitionBlock =
    | { type: "shared"; entry: IndexedActivity }
    | { type: "split"; entries: IndexedActivity[] };

type BranchCandidate = {
    memberIds: string[];
    isDirect: boolean;
    projectedPrevShared: ItineraryActivity | null;
    projectedStops: Array<{
        rawActivity: ItineraryActivity;
        displayActivity: ItineraryActivity;
        originalIndex: number;
    }>;
    firstStopStartMs: number;
    firstStopOrder: number;
};

/**
 * Partitions a day's activities into shared trunk stops and per-group split branches
 * for the "All Members" view so parallel schedules never produce false delay badges.
 */
export function buildAllMembersTimelineSegments(
    activities: ItineraryActivity[] | null | undefined,
    day: TimelineContext = {},
    options: {
        memberOptions?: MemberOption[];
        memberNameMap?: Record<string, string>;
        currentUserId?: string;
    } = {}
): { hasSplit: boolean; segments: TimelineSegment[] } {
    if (!Array.isArray(activities) || activities.length === 0) {
        return { hasSplit: false, segments: [] };
    }

    const memberOptions = options.memberOptions || [];
    const memberNameMap = options.memberNameMap || {};
    const meUserId = options.currentUserId || memberOptions.find((m) => m.isMe)?.userId;

    const explicitMemberIds = memberOptions.map((m) => m.userId).filter(Boolean);
    const orderedMemberIds = [...explicitMemberIds];
    const seenMembers = new Set<string>(explicitMemberIds);

    for (const act of activities) {
        if (Array.isArray(act.participantIds)) {
            for (const uid of act.participantIds) {
                if (uid && !seenMembers.has(uid)) {
                    seenMembers.add(uid);
                    orderedMemberIds.push(uid);
                }
            }
        }
        if (act.transitByUser) {
            for (const uid of Object.keys(act.transitByUser)) {
                if (uid && !seenMembers.has(uid)) {
                    seenMembers.add(uid);
                    orderedMemberIds.push(uid);
                }
            }
        }
    }

    const isEffectivelyShared = (act: ItineraryActivity): boolean => {
        if (!Array.isArray(act.participantIds) || act.participantIds.length === 0) {
            return true;
        }
        return (
            explicitMemberIds.length > 1 &&
            explicitMemberIds.every((uid) => act.participantIds!.includes(uid))
        );
    };

    if (activities.every(isEffectivelyShared)) {
        return { hasSplit: false, segments: [] };
    }

    const blocks: PartitionBlock[] = [];
    const sharedEntries: IndexedActivity[] = [];

    activities.forEach((activity, originalIndex) => {
        const entry: IndexedActivity = { activity, originalIndex };
        if (isEffectivelyShared(activity)) {
            blocks.push({ type: "shared", entry });
            sharedEntries.push(entry);
        } else {
            const lastBlock = blocks[blocks.length - 1];
            if (lastBlock && lastBlock.type === "split") {
                lastBlock.entries.push(entry);
            } else {
                blocks.push({ type: "split", entries: [entry] });
            }
        }
    });

    const sharedScheduleList = computeDayTimelineSchedule(
        sharedEntries.map((e) => e.activity),
        day
    );
    const sharedMetaByIndex = new Map<number, ActivityScheduleMeta>();
    sharedEntries.forEach((entry, idx) => {
        const meta = sharedScheduleList[idx];
        if (meta) {
            sharedMetaByIndex.set(entry.originalIndex, meta);
        }
    });

    const resolveMemberName = (uid: string): string => {
        if (memberNameMap[uid]) return memberNameMap[uid];
        const opt = memberOptions.find((m) => m.userId === uid);
        if (opt?.name) return opt.name;
        return uid === meUserId ? "我" : "成員";
    };

    const splitSegmentByBlockIdx = new Map<
        number,
        Extract<TimelineSegment, { kind: "split" }>
    >();

    // Pass 1: Build all split blocks so adjacent shared regroup nodes can read branch delays.
    blocks.forEach((block, blockIdx) => {
        if (block.type !== "split") return;

        const prevBlock = blockIdx > 0 ? blocks[blockIdx - 1] : undefined;
        const nextBlock = blockIdx + 1 < blocks.length ? blocks[blockIdx + 1] : undefined;
        const prevSharedEntry = prevBlock?.type === "shared" ? prevBlock.entry : null;
        const nextSharedEntry = nextBlock?.type === "shared" ? nextBlock.entry : null;

        const uniqueParticipantIdsInBlock = Array.from(
            new Set(
                block.entries.flatMap((e) =>
                    Array.isArray(e.activity.participantIds) ? e.activity.participantIds : []
                )
            )
        );
        const candidateMemberIds =
            orderedMemberIds.length > 0 ? orderedMemberIds : uniqueParticipantIdsInBlock;

        const groupMap = new Map<string, BranchCandidate>();

        for (const uid of candidateMemberIds) {
            const userEntries = block.entries.filter((e) =>
                e.activity.participantIds?.includes(uid)
            );
            const isDirect = userEntries.length === 0;

            if (isDirect) {
                const isExplicitMember = explicitMemberIds.includes(uid);
                if (!isExplicitMember || (!prevSharedEntry && !nextSharedEntry)) {
                    continue;
                }
            }

            const projectedPrevShared = prevSharedEntry
                ? projectActivityForUser(prevSharedEntry.activity, uid)
                : null;
            const projectedStops = userEntries.map((e) => ({
                rawActivity: e.activity,
                displayActivity: projectActivityForUser(e.activity, uid),
                originalIndex: e.originalIndex,
            }));

            const stopsSig = projectedStops.map((s) => s.originalIndex).join(",");
            const trackSignature = isDirect ? "DIRECT" : `ACTIVE::${stopsSig}`;

            const existing = groupMap.get(trackSignature);
            if (existing) {
                existing.memberIds.push(uid);
            } else {
                const firstStop = projectedStops[0];
                const firstStartMs = firstStop
                    ? getActivityStartMs(firstStop.displayActivity, day)
                    : Infinity;
                groupMap.set(trackSignature, {
                    memberIds: [uid],
                    isDirect,
                    projectedPrevShared,
                    projectedStops,
                    firstStopStartMs: Number.isFinite(firstStartMs) ? firstStartMs : Infinity,
                    firstStopOrder: firstStop ? firstStop.originalIndex : Infinity,
                });
            }
        }

        const sortedCandidates = Array.from(groupMap.values()).sort((a, b) => {
            if (a.isDirect !== b.isDirect) return a.isDirect ? 1 : -1;
            const aIncludesMe = !!meUserId && a.memberIds.includes(meUserId);
            const bIncludesMe = !!meUserId && b.memberIds.includes(meUserId);
            if (aIncludesMe !== bIncludesMe) return aIncludesMe ? -1 : 1;
            if (a.firstStopStartMs !== b.firstStopStartMs) {
                return a.firstStopStartMs - b.firstStopStartMs;
            }
            return a.firstStopOrder - b.firstStopOrder;
        });

        const nextSharedTitle = nextSharedEntry
            ? nextSharedEntry.activity.title || "下一站"
            : undefined;

        const branches: SplitTimelineBranch[] = sortedCandidates.map((cand, bIdx) => {
            const chain: ItineraryActivity[] = [
                ...(cand.projectedPrevShared ? [cand.projectedPrevShared] : []),
                ...cand.projectedStops.map((s) => s.displayActivity),
                ...(nextSharedEntry ? [nextSharedEntry.activity] : []),
            ];
            const chainMeta = computeDayTimelineSchedule(chain, day);
            const stopsOffset = cand.projectedPrevShared ? 1 : 0;

            let incomingConnector: TimelineConnectorMeta | null = null;
            if (cand.projectedPrevShared && chainMeta.length > 0) {
                const prevMeta = chainMeta[0];
                const firstTargetMeta = chainMeta[1];
                const inConn = getTimelineConnection(prevMeta, firstTargetMeta);
                if (
                    prevMeta.transit.hasTransit ||
                    inConn.delayMinutes > 0 ||
                    inConn.gapMinutes >= 15
                ) {
                    incomingConnector = {
                        transit: prevMeta.transit,
                        transitDetails: cand.projectedPrevShared.transitDetails,
                        isLateConflict: inConn.delayMinutes > 0,
                        delayMinutes: inConn.delayMinutes,
                        freeGapMinutes: inConn.gapMinutes,
                        prefixLabel: cand.isDirect ? "直達會合" : undefined,
                        targetLabel:
                            cand.isDirect && nextSharedTitle
                                ? `會合：${nextSharedTitle}`
                                : undefined,
                    };
                }
            }

            const stops: RenderedActivityNode[] = cand.projectedStops.map((stop, k) => {
                const cIdx = stopsOffset + k;
                const currMeta = chainMeta[cIdx];
                const prevMeta = cIdx > 0 ? chainMeta[cIdx - 1] : undefined;
                const nextMeta =
                    cIdx + 1 < chainMeta.length ? chainMeta[cIdx + 1] : undefined;

                const inConn = prevMeta
                    ? getTimelineConnection(prevMeta, currMeta)
                    : { gapMinutes: 0, delayMinutes: 0 };
                const outConn = getTimelineConnection(currMeta, nextMeta);
                const isLastStop = k === cand.projectedStops.length - 1;

                const outgoingConnector: TimelineConnectorMeta | null =
                    nextMeta || currMeta.transit.hasTransit
                        ? {
                              transit: currMeta.transit,
                              transitDetails: stop.displayActivity.transitDetails,
                              isLateConflict: outConn.delayMinutes > 0,
                              delayMinutes: outConn.delayMinutes,
                              freeGapMinutes: outConn.gapMinutes,
                              targetLabel:
                                  isLastStop && nextSharedTitle
                                      ? `會合：${nextSharedTitle}`
                                      : undefined,
                          }
                        : null;

                return {
                    rawActivity: stop.rawActivity,
                    displayActivity: stop.displayActivity,
                    originalIndex: stop.originalIndex,
                    meta: currMeta,
                    isDelayedFromPrev: inConn.delayMinutes > 0,
                    delayFromPrevMinutes: inConn.delayMinutes,
                    prevArrivalTime: prevMeta?.transit.arrivalTime,
                    outgoingConnector,
                };
            });

            let regroupDelayMinutes = 0;
            let regroupArrivalTime: string | undefined;
            if (nextSharedEntry && chainMeta.length >= 2) {
                const lastBeforeNext = chainMeta[chainMeta.length - 2];
                const nextMeta = chainMeta[chainMeta.length - 1];
                const regroupConn = getTimelineConnection(lastBeforeNext, nextMeta);
                regroupDelayMinutes = regroupConn.delayMinutes;
                regroupArrivalTime = lastBeforeNext.transit.arrivalTime;
            }

            let timeWindowLabel = "";
            if (!cand.isDirect && stops.length > 0) {
                const firstMeta = stops[0].meta;
                const lastMeta = stops[stops.length - 1].meta;
                const endLabel = lastMeta.transit.hasTransit
                    ? lastMeta.transit.arrivalTime
                    : lastMeta.endTime;
                timeWindowLabel =
                    firstMeta.startTime && endLabel
                        ? `${firstMeta.startTime} – ${endLabel}`
                        : firstMeta.startTime || "";
            } else if (
                cand.isDirect &&
                incomingConnector?.transit.departureTime &&
                incomingConnector?.transit.arrivalTime
            ) {
                timeWindowLabel = `${incomingConnector.transit.departureTime} – ${incomingConnector.transit.arrivalTime}`;
            }

            const memberNames = cand.memberIds.map(resolveMemberName);
            const label = memberNames.join("、") || "部分成員";

            return {
                branchId: `split-${blockIdx}-branch-${bIdx}`,
                colorIndex: bIdx,
                memberIds: cand.memberIds,
                memberNames,
                label,
                includesMe: !!meUserId && cand.memberIds.includes(meUserId),
                isDirect: cand.isDirect,
                timeWindowLabel,
                incomingConnector,
                stops,
                regroupArrivalTime,
                regroupDelayMinutes,
            };
        });

        const activeBranches = branches.filter((b) => !b.isDirect && b.stops.length > 0);
        let earliestStop: ActivityScheduleMeta | undefined;
        let latestEndMeta: ActivityScheduleMeta | undefined;

        for (const br of activeBranches) {
            const first = br.stops[0]?.meta;
            const last = br.stops[br.stops.length - 1]?.meta;
            if (first && (!earliestStop || first.startAtMs < earliestStop.startAtMs)) {
                earliestStop = first;
            }
            if (last) {
                const lastEnd = last.transit.hasTransit
                    ? last.transit.arrivalAtMs
                    : last.endAtMs;
                const curEnd = latestEndMeta
                    ? latestEndMeta.transit.hasTransit
                        ? latestEndMeta.transit.arrivalAtMs
                        : latestEndMeta.endAtMs
                    : -Infinity;
                if (lastEnd > curEnd) {
                    latestEndMeta = last;
                }
            }
        }

        const nextSharedMeta = nextSharedEntry
            ? sharedMetaByIndex.get(nextSharedEntry.originalIndex)
            : undefined;
        const rangeStart = earliestStop?.startTime || "";
        const rangeEnd =
            nextSharedMeta?.startTime ||
            (latestEndMeta
                ? latestEndMeta.transit.hasTransit
                    ? latestEndMeta.transit.arrivalTime
                    : latestEndMeta.endTime
                : "");
        const timeRangeLabel =
            rangeStart && rangeEnd ? `${rangeStart} – ${rangeEnd}` : rangeStart || rangeEnd;

        splitSegmentByBlockIdx.set(blockIdx, {
            kind: "split",
            id: `split-${blockIdx}`,
            timeRangeLabel,
            prevSharedTitle: prevSharedEntry
                ? prevSharedEntry.activity.title || "上一站"
                : undefined,
            nextSharedTitle,
            branches,
        });
    });

    // Pass 2: Assemble final ordered segments
    const segments: TimelineSegment[] = blocks.map((block, blockIdx) => {
        if (block.type === "split") {
            return splitSegmentByBlockIdx.get(blockIdx)!;
        }

        const { activity, originalIndex } = block.entry;
        const currMeta = sharedMetaByIndex.get(originalIndex)!;
        const prevBlock = blockIdx > 0 ? blocks[blockIdx - 1] : undefined;
        const nextBlock = blockIdx + 1 < blocks.length ? blocks[blockIdx + 1] : undefined;

        let isDelayedFromPrev = false;
        let delayFromPrevMinutes = 0;
        let prevArrivalTime: string | undefined;
        let customDelayText: string | undefined;

        if (prevBlock?.type === "shared") {
            const prevMeta = sharedMetaByIndex.get(prevBlock.entry.originalIndex);
            if (prevMeta) {
                const conn = getTimelineConnection(prevMeta, currMeta);
                if (conn.delayMinutes > 0) {
                    isDelayedFromPrev = true;
                    delayFromPrevMinutes = conn.delayMinutes;
                    prevArrivalTime = prevMeta.transit.arrivalTime;
                }
            }
        } else if (prevBlock?.type === "split") {
            const prevSplit = splitSegmentByBlockIdx.get(blockIdx - 1);
            const lateBranches =
                prevSplit?.branches.filter((b) => b.regroupDelayMinutes > 0) || [];
            if (lateBranches.length > 0) {
                isDelayedFromPrev = true;
                delayFromPrevMinutes = Math.max(
                    ...lateBranches.map((b) => b.regroupDelayMinutes)
                );
                prevArrivalTime = lateBranches[0].regroupArrivalTime;
                customDelayText =
                    lateBranches.length === 1
                        ? `「${lateBranches[0].label}」路線預計 ${lateBranches[0].regroupArrivalTime} 抵達（延誤約 ${lateBranches[0].regroupDelayMinutes} 分）`
                        : lateBranches
                              .map(
                                  (b) =>
                                      `「${b.label}」預計 ${b.regroupArrivalTime}（延誤 ${b.regroupDelayMinutes} 分）`
                              )
                              .join("；");
            }
        }

        let outgoingConnector: TimelineConnectorMeta | null = null;
        if (nextBlock?.type === "split") {
            // Handoff to per-branch incoming connectors inside the split block
            outgoingConnector = null;
        } else if (nextBlock?.type === "shared") {
            const nextMeta = sharedMetaByIndex.get(nextBlock.entry.originalIndex);
            const conn = getTimelineConnection(currMeta, nextMeta);
            outgoingConnector = {
                transit: currMeta.transit,
                transitDetails: activity.transitDetails,
                isLateConflict: conn.delayMinutes > 0,
                delayMinutes: conn.delayMinutes,
                freeGapMinutes: conn.gapMinutes,
            };
        } else if (currMeta.transit.hasTransit) {
            outgoingConnector = {
                transit: currMeta.transit,
                transitDetails: activity.transitDetails,
                isLateConflict: false,
                delayMinutes: 0,
                freeGapMinutes: 0,
            };
        }

        return {
            kind: "shared",
            id: `shared-${originalIndex}`,
            node: {
                rawActivity: activity,
                displayActivity: activity,
                originalIndex,
                meta: currMeta,
                isDelayedFromPrev,
                delayFromPrevMinutes,
                prevArrivalTime,
                customDelayText,
                outgoingConnector,
            },
        };
    });

    return { hasSplit: true, segments };
}
