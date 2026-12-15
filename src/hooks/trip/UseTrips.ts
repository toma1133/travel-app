import { useEffect } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { tripRepo } from "../../services/repositories/TripRepo";
import { toTripsVM } from "../../services/mappers/TripMapper";
import { supabaseClient } from "../../services/SupabaseClient";
import type { TripVM } from "../../models/types/TripTypes";

const useTrips = (userId: string | undefined) => {
    const qc = useQueryClient();

    useEffect(() => {
        if (!userId) return;

        const channel = supabaseClient
            .channel(`trips_realtime_${userId}`)
            .on(
                "postgres_changes",
                {
                    event: "*",
                    schema: "public",
                    table: "trip_members",
                },
                () => {
                    qc.invalidateQueries({ queryKey: ["trips", userId] });
                    qc.invalidateQueries({ queryKey: ["trips_members_batch"] });
                    qc.invalidateQueries({ queryKey: ["trip_members"] });
                }
            )
            .on(
                "postgres_changes",
                {
                    event: "*",
                    schema: "public",
                    table: "trips",
                },
                () => {
                    qc.invalidateQueries({ queryKey: ["trips", userId] });
                }
            )
            .subscribe();

        return () => {
            supabaseClient.removeChannel(channel);
        };
    }, [userId, qc]);

    return useQuery<TripVM[]>({
        queryKey: ["trips", userId],
        queryFn: async () => {
            const rows = await tripRepo.list();
            return toTripsVM(rows);
        },
        enabled: !!userId,
        staleTime: 60_000,
        placeholderData: keepPreviousData,
    });
};

export default useTrips;
