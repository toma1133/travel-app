import { useEffect } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { checklistRepo } from "../../services/repositories/ChecklistRepo";
import { supabaseClient } from "../../services/SupabaseClient";
import { QUERY_KEYS } from "../../constants/QueryKeys";
import {
    toChecklistItemVM,
    type ChecklistItem,
} from "../../models/types/ChecklistTypes";

export const useChecklists = (tripId: string | undefined, userId?: string) => {
    const qc = useQueryClient();

    useEffect(() => {
        if (!tripId) return;

        const channel = supabaseClient
            .channel(`checklist_items_trip_${tripId}`)
            .on(
                "postgres_changes",
                {
                    event: "*",
                    schema: "public",
                    table: "checklist_items",
                    filter: `trip_id=eq.${tripId}`,
                },
                () => {
                    qc.invalidateQueries({
                        queryKey: QUERY_KEYS.checklists.list(tripId, userId),
                    });
                }
            )
            .subscribe();

        return () => {
            supabaseClient.removeChannel(channel);
        };
    }, [tripId, userId, qc]);

    return useQuery<ChecklistItem[]>({
        queryKey: QUERY_KEYS.checklists.list(tripId, userId),
        queryFn: async () => {
            const rows = await checklistRepo.list(tripId, userId);
            return rows.map(toChecklistItemVM);
        },
        enabled: !!tripId,
        staleTime: 30_000,
        placeholderData: keepPreviousData,
    });
};

export default useChecklists;
