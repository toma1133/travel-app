import { useCallback, useMemo } from "react";
import useAuth from "../UseAuth";
import { useChecklists } from "./UseChecklists";
import { useChecklistMutations } from "./UseChecklistMutations";
import {
    toChecklistItemInsert,
    type ChecklistCategory,
    type ChecklistGroup,
    type ChecklistItem,
    type ChecklistScope,
} from "../../models/types/ChecklistTypes";

export function useChecklist(tripId: string) {
    const { session } = useAuth();
    const userId = session?.user?.id;

    const { data: rawItems = [], isLoading, isFetching } = useChecklists(tripId, userId);
    const {
        insert,
        update,
        toggleComplete,
        remove,
        resetPersonal,
        createGroup: createGroupMut,
        updateGroup: updateGroupMut,
        deleteGroup: deleteGroupMut,
        resetGroup: resetGroupMut,
        anyPending,
    } = useChecklistMutations(tripId, userId);

    const items = useMemo(
        () => rawItems.filter((item) => !item.isGroupMeta),
        [rawItems]
    );

    const personalItems = useMemo(
        () => items.filter((item) => item.scope === "personal"),
        [items]
    );

    const sharedItems = useMemo(
        () => items.filter((item) => item.scope === "shared"),
        [items]
    );

    const groups = useMemo<ChecklistGroup[]>(() => {
        const map = new Map<
            string,
            { name: string; memberIds: string[]; items: ChecklistItem[] }
        >();

        rawItems.forEach((item) => {
            if (item.scope !== "group" || !item.groupId) return;
            const existing = map.get(item.groupId);
            const name = item.groupName || (item.isGroupMeta ? item.title : "打包分組");
            const memberIds = item.memberIds || [];

            if (!existing) {
                map.set(item.groupId, {
                    name,
                    memberIds,
                    items: item.isGroupMeta ? [] : [item],
                });
            } else {
                if (item.isGroupMeta || !existing.name) {
                    existing.name = name;
                }
                if (memberIds.length > 0) {
                    existing.memberIds = memberIds;
                }
                if (!item.isGroupMeta) {
                    existing.items.push(item);
                }
            }
        });

        return Array.from(map.entries()).map(([groupId, g]) => ({
            groupId,
            name: g.name,
            memberIds: g.memberIds,
            items: g.items,
            completedCount: g.items.filter((i) => i.isCompleted).length,
        }));
    }, [rawItems]);

    const toggleItem = useCallback(
        (id: string) => {
            const target = items.find((i) => i.id === id);
            if (!target) return;
            toggleComplete.mutate({ id, isCompleted: !target.isCompleted });
        },
        [items, toggleComplete]
    );

    const addItem = useCallback(
        (
            title: string,
            category: ChecklistCategory,
            scope: ChecklistScope = "personal",
            assignee?: string,
            groupInfo?: { groupId: string; groupName: string; memberIds: string[] }
        ) => {
            const trimmed = title.trim();
            if (!trimmed || !tripId) return;
            const payload = toChecklistItemInsert({
                tripId,
                userId: userId || "",
                scope,
                groupId: scope === "group" ? groupInfo?.groupId : null,
                groupName: scope === "group" ? groupInfo?.groupName : null,
                memberIds: scope === "group" ? groupInfo?.memberIds : [],
                category,
                title: trimmed,
                isCompleted: false,
                assignee: assignee?.trim() || null,
                sortOrder: items.length,
            });
            insert.mutate(payload);
        },
        [tripId, userId, items.length, insert]
    );

    const updateAssignee = useCallback(
        (id: string, assignee: string | null) => {
            update.mutate({ id, assignee: assignee?.trim() || null });
        },
        [update]
    );

    const deleteItem = useCallback(
        (id: string) => {
            remove.mutate(id);
        },
        [remove]
    );

    const resetToDefault = useCallback(() => {
        resetPersonal.mutate();
    }, [resetPersonal]);

    const createGroup = useCallback(
        async (params: { name: string; memberIds: string[]; useTemplate: boolean }) => {
            return createGroupMut.mutateAsync(params);
        },
        [createGroupMut]
    );

    const updateGroup = useCallback(
        async (params: { groupId: string; name: string; memberIds: string[] }) => {
            return updateGroupMut.mutateAsync(params);
        },
        [updateGroupMut]
    );

    const deleteGroup = useCallback(
        async (groupId: string) => {
            return deleteGroupMut.mutateAsync(groupId);
        },
        [deleteGroupMut]
    );

    const resetGroupToDefault = useCallback(
        (group: ChecklistGroup) => {
            resetGroupMut.mutate({
                groupId: group.groupId,
                groupName: group.name,
                memberIds: group.memberIds,
            });
        },
        [resetGroupMut]
    );

    return {
        items,
        personalItems,
        sharedItems,
        groups,
        currentUserId: userId,
        isLoading,
        isSyncing: isFetching || anyPending,
        toggleItem,
        addItem,
        updateAssignee,
        deleteItem,
        resetToDefault,
        createGroup,
        updateGroup,
        deleteGroup,
        resetGroupToDefault,
    };
}
