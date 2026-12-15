import { useMutation, useQueryClient } from "@tanstack/react-query";
import { tripMemberRepo } from "../../services/repositories/TripMemberRepo";
import {
    TripMemberRowInsert,
    TripMemberRowUpdate,
} from "../../models/types/TripMemberTypes";

const useTripMemberMutations = () => {
    const qc = useQueryClient();

    const invalidateMemberQueries = (memberId?: string) => {
        if (memberId) {
            qc.invalidateQueries({ queryKey: ["trip_member", memberId] });
        }
        qc.invalidateQueries({ queryKey: ["trip_members"] });
        qc.invalidateQueries({ queryKey: ["trips_members_batch"] });
        qc.invalidateQueries({ queryKey: ["trips"] });
    };

    const insert = useMutation({
        mutationKey: ["trip_members", "insert"],
        mutationFn: (payload: TripMemberRowInsert) =>
            tripMemberRepo.insert(payload),
        onSuccess: (data) => {
            invalidateMemberQueries(data?.id);
        },
    });
    const update = useMutation({
        mutationKey: ["trip_members", "update"],
        mutationFn: (payload: TripMemberRowUpdate) =>
            tripMemberRepo.update(payload),
        onSuccess: (data) => {
            invalidateMemberQueries(data?.id);
        },
    });
    const upsert = useMutation({
        mutationKey: ["trip_members", "upsert"],
        mutationFn: (payload: TripMemberRowInsert) =>
            tripMemberRepo.upsert(payload),
        onSuccess: (data) => {
            invalidateMemberQueries(data?.id);
        },
    });
    const remove = useMutation({
        mutationKey: ["trip_members", "remove"],
        mutationFn: (id: string) => tripMemberRepo.delete(id),
        onSuccess: (_, id) => {
            invalidateMemberQueries(id);
        },
    });
    const anyPending =
        insert.isPending ||
        update.isPending ||
        upsert.isPending ||
        remove.isPending;

    return { insert, update, upsert, remove, anyPending };
};

export default useTripMemberMutations;
