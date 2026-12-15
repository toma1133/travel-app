import type { ItineraryActivity, ItineraryVM } from "../models/types/ItineraryTypes";
import type { TripMemberVM } from "../models/types/TripMemberTypes";
import { compareItineraryActivities } from "./ItineraryTimeUtil";

export type MemberOption = {
    userId: string;
    name: string;
    isMe: boolean;
};

/**
 * Resolves a human-readable display name for a trip member.
 */
export function getMemberDisplayName(member: TripMemberVM): string {
    return (
        member.profiles?.username?.trim() ||
        member.profiles?.email?.split("@")[0] ||
        "旅伴"
    );
}

/**
 * Builds normalized member options and a userId -> displayName lookup map.
 */
export function buildMemberOptions(
    tripMembers: TripMemberVM[] = [],
    currentUserId?: string
): { options: MemberOption[]; nameMap: Record<string, string> } {
    const nameMap: Record<string, string> = {};
    const options: MemberOption[] = [];
    const seen = new Set<string>();

    for (const member of tripMembers) {
        if (!member.user_id || seen.has(member.user_id)) continue;
        seen.add(member.user_id);
        const name = getMemberDisplayName(member);
        nameMap[member.user_id] = name;
        options.push({
            userId: member.user_id,
            name,
            isMe: member.user_id === currentUserId,
        });
    }

    if (currentUserId && !seen.has(currentUserId)) {
        nameMap[currentUserId] = "我";
        options.unshift({
            userId: currentUserId,
            name: "我",
            isMe: true,
        });
    }

    return { options, nameMap };
}

/**
 * Checks whether an activity is visible for the given user filter.
 * Shared activities (undefined or empty participantIds) are visible to everyone by default.
 */
export function isActivityVisibleForUser(
    activity: ItineraryActivity,
    filterUserId: string | "all"
): boolean {
    if (filterUserId === "all") return true;
    if (!Array.isArray(activity.participantIds) || activity.participantIds.length === 0) {
        return true;
    }
    return activity.participantIds.includes(filterUserId);
}

/**
 * Checks whether an activity is shared by all members (no participantIds restriction).
 */
export function isSharedActivity(activity: ItineraryActivity): boolean {
    return !Array.isArray(activity.participantIds) || activity.participantIds.length === 0;
}

/**
 * Projects a single activity's outgoing transit for a specific member if an override exists.
 */
export function projectActivityForUser(
    activity: ItineraryActivity,
    filterUserId: string | "all"
): ItineraryActivity {
    if (filterUserId === "all") return activity;
    const override = activity.transitByUser?.[filterUserId];
    if (!override) return activity;
    return {
        ...activity,
        transitMode: override.transitMode ?? activity.transitMode,
        transitDuration: override.transitDuration ?? activity.transitDuration,
        transitDetails: override.transitDetails ?? activity.transitDetails,
    };
}

/**
 * Filters a day's activities for the active user/member view and projects per-user transit overrides.
 */
export function filterDayActivities(
    day: ItineraryVM,
    filterUserId: string | "all"
): ItineraryVM {
    if (filterUserId === "all" || !Array.isArray(day.activities)) {
        return day;
    }
    return {
        ...day,
        activities: day.activities
            .filter((act) => isActivityVisibleForUser(act, filterUserId))
            .map((act) => projectActivityForUser(act, filterUserId)),
    };
}

/**
 * Merges updated visible activities back into the day's full activities list,
 * preserving hidden split-up activities and isolating per-user transit overrides on shared stops.
 */
export function mergeReorderedActivities(
    fullActivities: ItineraryActivity[],
    updatedVisible: ItineraryActivity[],
    filterUserId: string | "all",
    day: { date?: string; is_utc?: boolean; time_zone?: string | null; display_time_zone?: string }
): ItineraryActivity[] {
    if (filterUserId === "all") {
        return updatedVisible.map((act, idx) => ({ ...act, activityIndex: idx }));
    }

    const origByIndex = new Map(
        fullActivities.map((act) => [act.activityIndex, act])
    );

    const reconciledVisible = updatedVisible.map((updatedAct) => {
        const origAct = origByIndex.get(updatedAct.activityIndex);
        if (!origAct || !isSharedActivity(origAct)) {
            return updatedAct;
        }

        const existingOverride = origAct.transitByUser?.[filterUserId];
        const projectedMode = existingOverride?.transitMode ?? origAct.transitMode;
        const projectedDuration = existingOverride?.transitDuration ?? origAct.transitDuration;
        const projectedDetails = existingOverride?.transitDetails ?? origAct.transitDetails;

        const transitChanged =
            updatedAct.transitMode !== projectedMode ||
            updatedAct.transitDuration !== projectedDuration ||
            updatedAct.transitDetails !== projectedDetails;

        if (!transitChanged && !existingOverride) {
            return updatedAct;
        }

        const nextTransitByUser = { ...(origAct.transitByUser || {}) };
        if (transitChanged) {
            nextTransitByUser[filterUserId] = {
                transitMode: updatedAct.transitMode,
                transitDuration: updatedAct.transitDuration,
                transitDetails: updatedAct.transitDetails,
            };
        }

        return {
            ...updatedAct,
            transitMode: origAct.transitMode,
            transitDuration: origAct.transitDuration,
            transitDetails: origAct.transitDetails,
            transitByUser: nextTransitByUser,
        };
    });

    const hidden = fullActivities.filter(
        (act) => !isActivityVisibleForUser(act, filterUserId)
    );

    return [...reconciledVisible, ...hidden]
        .sort((a, b) => compareItineraryActivities(a, b, day))
        .map((act, idx) => ({ ...act, activityIndex: idx }));
}
