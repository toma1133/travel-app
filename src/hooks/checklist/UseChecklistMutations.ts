import { useMutation, useQueryClient } from "@tanstack/react-query";
import { checklistRepo } from "../../services/repositories/ChecklistRepo";
import { QUERY_KEYS } from "../../constants/QueryKeys";
import type {
    ChecklistItem,
    ChecklistItemRowInsert,
    ChecklistItemRowUpdate,
} from "../../models/types/ChecklistTypes";

export const useChecklistMutations = (tripId?: string, userId?: string) => {
    const qc = useQueryClient();
    const listKey = QUERY_KEYS.checklists.list(tripId, userId);

    const invalidate = () => {
        if (tripId) {
            qc.invalidateQueries({ queryKey: listKey });
        }
        qc.invalidateQueries({ queryKey: QUERY_KEYS.checklists.all });
    };

    const insert = useMutation({
        mutationKey: ["checklist_item", "insert"],
        mutationFn: (payload: ChecklistItemRowInsert) => checklistRepo.insert(payload),
        onSuccess: () => invalidate(),
    });

    const update = useMutation({
        mutationKey: ["checklist_item", "update"],
        mutationFn: (payload: ChecklistItemRowUpdate) =>
            checklistRepo.update(payload, tripId, userId),
        onSuccess: () => invalidate(),
    });

    const toggleComplete = useMutation({
        mutationKey: ["checklist_item", "toggle"],
        mutationFn: ({ id, isCompleted }: { id: string; isCompleted: boolean }) =>
            checklistRepo.update({ id, is_completed: isCompleted }, tripId, userId),
        onMutate: async ({ id, isCompleted }) => {
            if (!tripId) return;
            await qc.cancelQueries({ queryKey: listKey });
            const previousItems = qc.getQueryData<ChecklistItem[]>(listKey);
            if (previousItems) {
                qc.setQueryData<ChecklistItem[]>(
                    listKey,
                    previousItems.map((item) =>
                        item.id === id ? { ...item, isCompleted } : item
                    )
                );
            }
            return { previousItems };
        },
        onError: (_err, _vars, context) => {
            if (context?.previousItems) {
                qc.setQueryData(listKey, context.previousItems);
            }
        },
        onSettled: () => invalidate(),
    });

    const remove = useMutation({
        mutationKey: ["checklist_item", "remove"],
        mutationFn: (id: string) => checklistRepo.delete(id, tripId, userId),
        onMutate: async (id) => {
            if (!tripId) return;
            await qc.cancelQueries({ queryKey: listKey });
            const previousItems = qc.getQueryData<ChecklistItem[]>(listKey);
            if (previousItems) {
                qc.setQueryData<ChecklistItem[]>(
                    listKey,
                    previousItems.filter((item) => item.id !== id)
                );
            }
            return { previousItems };
        },
        onError: (_err, _vars, context) => {
            if (context?.previousItems) {
                qc.setQueryData(listKey, context.previousItems);
            }
        },
        onSettled: () => invalidate(),
    });

    const resetPersonal = useMutation({
        mutationKey: ["checklist_item", "reset_personal"],
        mutationFn: () => {
            if (!tripId || !userId) return Promise.resolve([]);
            return checklistRepo.resetPersonalToDefaults(tripId, userId);
        },
        onSuccess: () => invalidate(),
    });

    const createGroup = useMutation({
        mutationKey: ["checklist_group", "create"],
        mutationFn: (params: {
            name: string;
            memberIds: string[];
            useTemplate: boolean;
        }) => {
            if (!tripId || !userId) {
                return Promise.resolve({ groupId: "", rows: [] });
            }
            return checklistRepo.createGroup({
                tripId,
                userId,
                name: params.name,
                memberIds: params.memberIds,
                useTemplate: params.useTemplate,
            });
        },
        onSuccess: () => invalidate(),
    });

    const updateGroup = useMutation({
        mutationKey: ["checklist_group", "update"],
        mutationFn: (params: {
            groupId: string;
            name: string;
            memberIds: string[];
        }) => {
            if (!tripId) return Promise.resolve();
            return checklistRepo.updateGroup({
                tripId,
                userId,
                groupId: params.groupId,
                name: params.name,
                memberIds: params.memberIds,
            });
        },
        onSuccess: () => invalidate(),
    });

    const deleteGroup = useMutation({
        mutationKey: ["checklist_group", "delete"],
        mutationFn: (groupId: string) => {
            if (!tripId) return Promise.resolve();
            return checklistRepo.deleteGroup(tripId, groupId, userId);
        },
        onSuccess: () => invalidate(),
    });

    const resetGroup = useMutation({
        mutationKey: ["checklist_group", "reset"],
        mutationFn: (params: {
            groupId: string;
            groupName: string;
            memberIds: string[];
        }) => {
            if (!tripId || !userId) return Promise.resolve([]);
            return checklistRepo.resetGroupToDefaults({
                tripId,
                userId,
                groupId: params.groupId,
                groupName: params.groupName,
                memberIds: params.memberIds,
            });
        },
        onSuccess: () => invalidate(),
    });

    return {
        insert,
        update,
        toggleComplete,
        remove,
        resetPersonal,
        createGroup,
        updateGroup,
        deleteGroup,
        resetGroup,
        anyPending:
            insert.isPending ||
            update.isPending ||
            toggleComplete.isPending ||
            remove.isPending ||
            resetPersonal.isPending ||
            createGroup.isPending ||
            updateGroup.isPending ||
            deleteGroup.isPending ||
            resetGroup.isPending,
    };
};

export default useChecklistMutations;
