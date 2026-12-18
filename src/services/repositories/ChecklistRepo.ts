import { supabaseClient } from "../SupabaseClient";
import { ChecklistDB } from "../storage/ChecklistDB";
import {
    DEFAULT_CHECKLIST_ITEMS,
    GROUP_META_CATEGORY,
    toChecklistItemInsert,
    type ChecklistCategory,
    type ChecklistItemRow,
    type ChecklistItemRowInsert,
    type ChecklistItemRowUpdate,
} from "../../models/types/ChecklistTypes";

const getLocalKey = (tripId: string, userId?: string) =>
    `travel_checklist_v2_${tripId}_${userId || "anon"}`;

const getSeededFlagKey = (tripId: string, userId?: string) =>
    `checklist_seeded_${tripId}_${userId || "anon"}`;

const getLocalItems = (tripId: string, userId?: string): ChecklistItemRow[] => {
    if (typeof window === "undefined") return [];
    try {
        const raw = localStorage.getItem(getLocalKey(tripId, userId));
        return raw ? (JSON.parse(raw) as ChecklistItemRow[]) : [];
    } catch {
        return [];
    }
};

const saveLocalItems = (
    tripId: string,
    items: ChecklistItemRow[],
    userId?: string
): void => {
    if (typeof window === "undefined") return;
    try {
        localStorage.setItem(getLocalKey(tripId, userId), JSON.stringify(items));
    } catch (e) {
        console.warn("Failed to cache checklist items locally:", e);
    }
};

const isSeeded = (tripId: string, userId?: string): boolean => {
    if (typeof window === "undefined") return false;
    try {
        return localStorage.getItem(getSeededFlagKey(tripId, userId)) === "1";
    } catch {
        return false;
    }
};

const markSeeded = (tripId: string, userId?: string): void => {
    if (typeof window === "undefined") return;
    try {
        localStorage.setItem(getSeededFlagKey(tripId, userId), "1");
    } catch {
        // ignore
    }
};

// In-memory lock to prevent React StrictMode double-seeding
const initLocks = new Map<string, Promise<ChecklistItemRow[]>>();

const buildRowFromInsert = (payload: ChecklistItemRowInsert): ChecklistItemRow => {
    const now = new Date().toISOString();
    return {
        id: payload.id || crypto.randomUUID(),
        trip_id: payload.trip_id,
        user_id: payload.user_id || "",
        scope: payload.scope || "personal",
        group_id: payload.group_id ?? null,
        group_name: payload.group_name ?? null,
        member_ids: Array.isArray(payload.member_ids) ? payload.member_ids : [],
        category: payload.category || "other",
        title: payload.title,
        is_completed: payload.is_completed ?? false,
        assignee: payload.assignee ?? null,
        sort_order: payload.sort_order ?? 0,
        created_at: payload.created_at ?? now,
        updated_at: payload.updated_at ?? now,
    };
};

const canViewRow = (r: ChecklistItemRow, userId?: string): boolean => {
    if (r.scope === "shared") return true;
    if (r.scope === "group") {
        if (!userId) return true;
        return Array.isArray(r.member_ids) && r.member_ids.includes(userId);
    }
    return !userId || r.user_id === userId;
};

export const checklistRepo = {
    async list(tripId: string | undefined, userId?: string): Promise<ChecklistItemRow[]> {
        if (!tripId) return [];

        let rows: ChecklistItemRow[] = [];
        let remoteOk = false;

        try {
            const { data, error } = await supabaseClient
                .from("checklist_items")
                .select("*")
                .eq("trip_id", tripId)
                .order("sort_order", { ascending: true })
                .order("created_at", { ascending: true });

            if (error) throw error;
            if (data) {
                rows = (data as ChecklistItemRow[]).filter((r) => canViewRow(r, userId));
                remoteOk = true;
                saveLocalItems(tripId, rows, userId);
            }
        } catch (err) {
            console.warn("Supabase checklist fetch failed, using local fallback:", err);
            rows = getLocalItems(tripId, userId).filter((r) => canViewRow(r, userId));
        }

        const hasPersonalItems = rows.some(
            (r) => r.scope === "personal" && (!userId || r.user_id === userId)
        );

        if (hasPersonalItems) {
            markSeeded(tripId, userId);
            return rows;
        }

        if (!isSeeded(tripId, userId) && (userId || !remoteOk)) {
            const seededRows = await this.ensureInitialized(tripId, userId || "anon", rows);
            return seededRows;
        }

        return rows;
    },

    async ensureInitialized(
        tripId: string,
        userId: string,
        existingRows: ChecklistItemRow[]
    ): Promise<ChecklistItemRow[]> {
        const lockKey = `${tripId}_${userId}`;
        const existingLock = initLocks.get(lockKey);
        if (existingLock) return existingLock;

        const task = (async (): Promise<ChecklistItemRow[]> => {
            try {
                let legacyItems = null;
                try {
                    legacyItems = await ChecklistDB.getChecklist(tripId);
                } catch {
                    legacyItems = null;
                }

                const sourceItems =
                    legacyItems && legacyItems.length > 0
                        ? legacyItems.map((item, idx) => ({
                              category: (item.category || "other") as ChecklistCategory,
                              title: item.title,
                              isCompleted: Boolean(item.isCompleted),
                              assignee: item.assignee ?? null,
                              sortOrder: idx,
                          }))
                        : DEFAULT_CHECKLIST_ITEMS.map((item, idx) => ({
                              category: item.category,
                              title: item.title,
                              isCompleted: false,
                              assignee: null,
                              sortOrder: idx,
                          }));

                const payloads: ChecklistItemRowInsert[] = sourceItems.map((item) =>
                    toChecklistItemInsert({
                        tripId,
                        userId,
                        scope: "personal",
                        category: item.category,
                        title: item.title,
                        isCompleted: item.isCompleted,
                        assignee: item.assignee,
                        sortOrder: item.sortOrder,
                    })
                );

                const inserted = await this.insertBatch(payloads, tripId, userId);
                markSeeded(tripId, userId);

                if (legacyItems && legacyItems.length > 0) {
                    ChecklistDB.deleteChecklist(tripId).catch(() => {});
                }

                const merged = [...existingRows, ...inserted];
                saveLocalItems(tripId, merged, userId);
                return merged;
            } finally {
                initLocks.delete(lockKey);
            }
        })();

        initLocks.set(lockKey, task);
        return task;
    },

    async insert(payload: ChecklistItemRowInsert): Promise<ChecklistItemRow> {
        const localRow = buildRowFromInsert(payload);
        const current = getLocalItems(payload.trip_id, payload.user_id);
        saveLocalItems(payload.trip_id, [...current, localRow], payload.user_id);

        try {
            const { data, error } = await supabaseClient
                .from("checklist_items")
                .insert(localRow)
                .select("*")
                .single();
            if (error) throw error;
            return (data as ChecklistItemRow) ?? localRow;
        } catch (err) {
            console.warn("Supabase checklist insert failed, saved locally:", err);
            return localRow;
        }
    },

    async insertBatch(
        payloads: ChecklistItemRowInsert[],
        tripId: string,
        userId?: string
    ): Promise<ChecklistItemRow[]> {
        if (payloads.length === 0) return [];
        const localRows = payloads.map(buildRowFromInsert);
        const current = getLocalItems(tripId, userId);
        saveLocalItems(tripId, [...current, ...localRows], userId);

        try {
            const { data, error } = await supabaseClient
                .from("checklist_items")
                .insert(localRows)
                .select("*");
            if (error) throw error;
            return (data as ChecklistItemRow[]) ?? localRows;
        } catch (err) {
            console.warn("Supabase checklist batch insert failed, saved locally:", err);
            return localRows;
        }
    },

    async update(
        patch: ChecklistItemRowUpdate,
        tripId?: string,
        userId?: string
    ): Promise<ChecklistItemRow | null> {
        const now = new Date().toISOString();
        let updatedLocal: ChecklistItemRow | null = null;

        if (tripId) {
            const current = getLocalItems(tripId, userId);
            const next = current.map((row) => {
                if (row.id === patch.id) {
                    updatedLocal = { ...row, ...patch, updated_at: now };
                    return updatedLocal;
                }
                return row;
            });
            if (updatedLocal) {
                saveLocalItems(tripId, next, userId);
            }
        }

        try {
            const { data, error } = await supabaseClient
                .from("checklist_items")
                .update({ ...patch, updated_at: now })
                .eq("id", patch.id)
                .select("*")
                .single();
            if (error) throw error;
            return (data as ChecklistItemRow) ?? updatedLocal;
        } catch (err) {
            console.warn("Supabase checklist update failed, updated locally:", err);
            return updatedLocal;
        }
    },

    async delete(id: string, tripId?: string, userId?: string): Promise<void> {
        if (tripId) {
            const current = getLocalItems(tripId, userId);
            saveLocalItems(
                tripId,
                current.filter((r) => r.id !== id),
                userId
            );
        }

        try {
            const { error } = await supabaseClient
                .from("checklist_items")
                .delete()
                .eq("id", id);
            if (error) throw error;
        } catch (err) {
            console.warn("Supabase checklist delete failed, deleted locally:", err);
        }
    },

    async createGroup(params: {
        tripId: string;
        userId: string;
        name: string;
        memberIds: string[];
        useTemplate: boolean;
    }): Promise<{ groupId: string; rows: ChecklistItemRow[] }> {
        const groupId = crypto.randomUUID();
        const uniqueMembers = Array.from(
            new Set([params.userId, ...params.memberIds].filter(Boolean))
        );

        const payloads: ChecklistItemRowInsert[] = [
            toChecklistItemInsert({
                id: groupId,
                tripId: params.tripId,
                userId: params.userId,
                scope: "group",
                groupId,
                groupName: params.name.trim(),
                memberIds: uniqueMembers,
                category: GROUP_META_CATEGORY,
                title: params.name.trim(),
                isCompleted: false,
                sortOrder: -1,
            }),
        ];

        if (params.useTemplate) {
            DEFAULT_CHECKLIST_ITEMS.forEach((item, idx) => {
                payloads.push(
                    toChecklistItemInsert({
                        tripId: params.tripId,
                        userId: params.userId,
                        scope: "group",
                        groupId,
                        groupName: params.name.trim(),
                        memberIds: uniqueMembers,
                        category: item.category,
                        title: item.title,
                        isCompleted: false,
                        sortOrder: idx,
                    })
                );
            });
        }

        const rows = await this.insertBatch(payloads, params.tripId, params.userId);
        return { groupId, rows };
    },

    async updateGroup(params: {
        tripId: string;
        userId?: string;
        groupId: string;
        name: string;
        memberIds: string[];
    }): Promise<void> {
        const now = new Date().toISOString();
        const trimmedName = params.name.trim();
        const uniqueMembers = Array.from(new Set(params.memberIds.filter(Boolean)));

        // Update local cache
        const current = getLocalItems(params.tripId, params.userId);
        const stillMember = !params.userId || uniqueMembers.includes(params.userId);
        const next = stillMember
            ? current.map((r) =>
                  r.group_id === params.groupId
                      ? {
                            ...r,
                            group_name: trimmedName,
                            member_ids: uniqueMembers,
                            title: r.category === GROUP_META_CATEGORY ? trimmedName : r.title,
                            updated_at: now,
                        }
                      : r
              )
            : current.filter((r) => r.group_id !== params.groupId);
        saveLocalItems(params.tripId, next, params.userId);

        try {
            const { error } = await supabaseClient
                .from("checklist_items")
                .update({
                    group_name: trimmedName,
                    member_ids: uniqueMembers,
                    updated_at: now,
                })
                .eq("trip_id", params.tripId)
                .eq("group_id", params.groupId);
            if (error) throw error;
        } catch (err) {
            console.warn("Supabase checklist updateGroup failed, updated locally:", err);
        }
    },

    async deleteGroup(tripId: string, groupId: string, userId?: string): Promise<void> {
        const current = getLocalItems(tripId, userId);
        saveLocalItems(
            tripId,
            current.filter((r) => r.group_id !== groupId),
            userId
        );

        try {
            const { error } = await supabaseClient
                .from("checklist_items")
                .delete()
                .eq("trip_id", tripId)
                .eq("group_id", groupId);
            if (error) throw error;
        } catch (err) {
            console.warn("Supabase checklist deleteGroup failed:", err);
        }
    },

    async resetGroupToDefaults(params: {
        tripId: string;
        userId: string;
        groupId: string;
        groupName: string;
        memberIds: string[];
    }): Promise<ChecklistItemRow[]> {
        const current = getLocalItems(params.tripId, params.userId);
        const preserved = current.filter(
            (r) => r.group_id !== params.groupId || r.category === GROUP_META_CATEGORY
        );
        saveLocalItems(params.tripId, preserved, params.userId);

        try {
            const { error } = await supabaseClient
                .from("checklist_items")
                .delete()
                .eq("trip_id", params.tripId)
                .eq("group_id", params.groupId)
                .neq("category", GROUP_META_CATEGORY);
            if (error) throw error;
        } catch (err) {
            console.warn("Supabase checklist resetGroup delete failed:", err);
        }

        const payloads = DEFAULT_CHECKLIST_ITEMS.map((item, idx) =>
            toChecklistItemInsert({
                tripId: params.tripId,
                userId: params.userId,
                scope: "group",
                groupId: params.groupId,
                groupName: params.groupName,
                memberIds: params.memberIds,
                category: item.category,
                title: item.title,
                isCompleted: false,
                sortOrder: idx,
            })
        );

        const inserted = await this.insertBatch(payloads, params.tripId, params.userId);
        return [...preserved, ...inserted];
    },

    async resetPersonalToDefaults(
        tripId: string,
        userId: string
    ): Promise<ChecklistItemRow[]> {
        const current = getLocalItems(tripId, userId);
        const nonPersonal = current.filter((r) => r.scope !== "personal");
        saveLocalItems(tripId, nonPersonal, userId);

        try {
            const { error } = await supabaseClient
                .from("checklist_items")
                .delete()
                .eq("trip_id", tripId)
                .eq("user_id", userId)
                .eq("scope", "personal");
            if (error) throw error;
        } catch (err) {
            console.warn("Supabase checklist reset delete failed:", err);
        }

        const payloads = DEFAULT_CHECKLIST_ITEMS.map((item, idx) =>
            toChecklistItemInsert({
                tripId,
                userId,
                scope: "personal",
                category: item.category,
                title: item.title,
                isCompleted: false,
                sortOrder: idx,
            })
        );

        const inserted = await this.insertBatch(payloads, tripId, userId);
        markSeeded(tripId, userId);
        return [...nonPersonal, ...inserted];
    },
};
