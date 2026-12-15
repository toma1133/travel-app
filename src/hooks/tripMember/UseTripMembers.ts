import { useEffect } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { tripMemberRepo } from "../../services/repositories/TripMemberRepo";
import { toTripMembersVM } from "../../services/mappers/TripMemberMapper";
import { supabaseClient } from "../../services/SupabaseClient";
import type { TripMemberVM } from "../../models/types/TripMemberTypes";

const useTripMembers = (tripId: string | undefined, modalOpen: boolean) => {
    const qc = useQueryClient();

    useEffect(() => {
        if (!modalOpen || !tripId) return;

        const channel = supabaseClient
            .channel(`trip_members_trip_${tripId}`)
            .on(
                "postgres_changes",
                {
                    event: "*",
                    schema: "public",
                    table: "trip_members",
                },
                () => {
                    qc.invalidateQueries({ queryKey: ["trip_members", tripId] });
                    qc.invalidateQueries({ queryKey: ["trips_members_batch"] });
                    qc.invalidateQueries({ queryKey: ["trips"] });
                }
            )
            .subscribe();

        return () => {
            supabaseClient.removeChannel(channel);
        };
    }, [tripId, modalOpen, qc]);

    return useQuery<TripMemberVM[]>({
        queryKey: ["trip_members", tripId],
        queryFn: async () => {
            const rows = await tripMemberRepo.list(tripId);
            return toTripMembersVM(rows);
        },
        enabled: modalOpen && !!tripId,
        staleTime: 60_000,
        placeholderData: keepPreviousData,
    });
};

export default useTripMembers;
