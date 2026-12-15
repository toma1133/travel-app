import { useEffect } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { tripInvitationRepo } from "../../services/repositories/TripInvitationRepo";
import { supabaseClient } from "../../services/SupabaseClient";
import type { TripInvitationVM } from "../../models/types/TripInvitationTypes";

export const useTripInvitations = (tripId: string | undefined, enabled: boolean = true) => {
    const qc = useQueryClient();

    useEffect(() => {
        if (!enabled || !tripId) return;

        const channel = supabaseClient
            .channel(`trip_invitations_trip_${tripId}`)
            .on(
                "postgres_changes",
                {
                    event: "*",
                    schema: "public",
                    table: "trip_invitations",
                },
                () => {
                    qc.invalidateQueries({ queryKey: ["trip_invitations", tripId] });
                }
            )
            .subscribe();

        return () => {
            supabaseClient.removeChannel(channel);
        };
    }, [tripId, enabled, qc]);

    return useQuery<TripInvitationVM[]>({
        queryKey: ["trip_invitations", tripId],
        queryFn: async () => {
            return await tripInvitationRepo.getByTripId(tripId);
        },
        enabled: enabled && !!tripId,
        staleTime: 30_000,
        placeholderData: keepPreviousData,
    });
};

export const useMyInvitations = (email: string | undefined, enabled: boolean = true) => {
    const qc = useQueryClient();

    useEffect(() => {
        if (!enabled || !email) return;

        const channel = supabaseClient
            .channel(`my_trip_invitations_${email.toLowerCase()}`)
            .on(
                "postgres_changes",
                {
                    event: "*",
                    schema: "public",
                    table: "trip_invitations",
                },
                () => {
                    qc.invalidateQueries({ queryKey: ["my_trip_invitations", email] });
                }
            )
            .subscribe();

        return () => {
            supabaseClient.removeChannel(channel);
        };
    }, [email, enabled, qc]);

    return useQuery<TripInvitationVM[]>({
        queryKey: ["my_trip_invitations", email],
        queryFn: async () => {
            return await tripInvitationRepo.getByInviteeEmail(email);
        },
        enabled: enabled && !!email,
        staleTime: 30_000,
        placeholderData: keepPreviousData,
    });
};
