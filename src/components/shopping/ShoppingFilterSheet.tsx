import React from "react";
import { Store, Users, Gift, User, RotateCcw } from "lucide-react";
import { GlassModal } from "../ui";
import type { ShoppingItemVM } from "../../models/types/ShoppingTypes";
import { getRecipientColorStyle } from "../../models/types/ShoppingTypes";
import type { TripMemberVM } from "../../models/types/TripMemberTypes";

export interface ShoppingFilterSheetProps {
    isOpen: boolean;
    onClose: () => void;
    items: ShoppingItemVM[];
    stores: { name: string; total: number; unbought: number }[];
    tripMembers: TripMemberVM[];
    currentUserId?: string;
    selectedStore: string;
    selectedUser: string;
    selectedRecipient: string;
    resolveRecipient: (rec: string, item: ShoppingItemVM) => string;
    onSelectStore: (store: string) => void;
    onSelectUser: (user: string) => void;
    onSelectRecipient: (recipient: string) => void;
    onResetAll: () => void;
    onOpenRecipientSummary: () => void;
}

export const ShoppingFilterSheet: React.FC<ShoppingFilterSheetProps> = ({
    isOpen,
    onClose,
    items,
    stores,
    tripMembers,
    currentUserId,
    selectedStore,
    selectedUser,
    selectedRecipient,
    resolveRecipient,
    onSelectStore,
    onSelectUser,
    onSelectRecipient,
    onResetAll,
    onOpenRecipientSummary,
}) => {
    const otherMembers = tripMembers.filter((m) => m.user_id !== currentUserId);

    // Extract unique recipients with counts
    const recipientCounts = new Map<string, number>();
    items.forEach((item) => {
        const rawRecs = item.recipients?.length ? item.recipients : ["自己"];
        rawRecs.forEach((r) => {
            const name = resolveRecipient(r, item);
            recipientCounts.set(name, (recipientCounts.get(name) || 0) + 1);
        });
    });
    const uniqueRecipients = Array.from(recipientCounts.entries());

    const hasActiveFilter =
        selectedStore !== "all" ||
        selectedUser !== "all" ||
        selectedRecipient !== "all";

    return (
        <GlassModal isOpen={isOpen} onClose={onClose} maxWidth="sm" className="md:!max-w-[440px]">
            <GlassModal.Header
                title="篩選購物清單"
                subtitle="依店家、旅伴或送禮對象快速過濾"
                onClose={onClose}
                rightAction={
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-3.5 py-1.5 bg-primary text-primary-foreground font-bold text-xs rounded-full shadow-xs active:scale-95 transition-all cursor-pointer"
                    >
                        完成
                    </button>
                }
            />

            <GlassModal.Body className="p-4 sm:p-5 space-y-5 max-h-[70vh] overflow-y-auto no-scrollbar">
                {/* 1. Store Filter */}
                <div className="space-y-2">
                    <div className="text-xs font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                        <Store size={13} className="text-primary" />
                        <span>預計購買店家</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                        <button
                            type="button"
                            onClick={() => onSelectStore("all")}
                            className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                                selectedStore === "all"
                                    ? "bg-primary text-primary-foreground border-primary shadow-2xs"
                                    : "bg-card text-muted-foreground hover:text-foreground border-border/80"
                            }`}
                        >
                            全部店家 ({items.length})
                        </button>
                        {stores.map((st) => (
                            <button
                                key={st.name}
                                type="button"
                                onClick={() => onSelectStore(st.name)}
                                className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer flex items-center gap-1 ${
                                    selectedStore === st.name
                                        ? "bg-primary text-primary-foreground border-primary shadow-2xs"
                                        : "bg-card text-muted-foreground hover:text-foreground border-border/80"
                                }`}
                            >
                                <span>{st.name}</span>
                                <span className="text-[10px] font-mono opacity-75">
                                    ({st.total})
                                </span>
                            </button>
                        ))}
                    </div>
                </div>

                {/* 2. Member Filter (shown when trip has multiple members) */}
                {tripMembers.length > 1 && (
                    <div className="space-y-2 pt-3 border-t border-border/60">
                        <div className="text-xs font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                            <Users size={13} className="text-primary" />
                            <span>旅伴清單</span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                            <button
                                type="button"
                                onClick={() => onSelectUser("all")}
                                className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                                    selectedUser === "all"
                                        ? "bg-foreground text-background border-foreground shadow-2xs"
                                        : "bg-card text-muted-foreground hover:text-foreground border-border/80"
                                }`}
                            >
                                全部旅伴
                            </button>
                            <button
                                type="button"
                                onClick={() => onSelectUser("me")}
                                className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer flex items-center gap-1 ${
                                    selectedUser === "me"
                                        ? "bg-primary text-primary-foreground border-primary shadow-2xs"
                                        : "bg-card text-muted-foreground hover:text-foreground border-border/80"
                                }`}
                            >
                                <User size={11} />
                                <span>我的清單</span>
                            </button>
                            {otherMembers.map((m) => {
                                const name =
                                    m.profiles?.username ||
                                    m.profiles?.email?.split("@")[0] ||
                                    "旅伴";
                                return (
                                    <button
                                        key={m.user_id}
                                        type="button"
                                        onClick={() => onSelectUser(m.user_id)}
                                        className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                                            selectedUser === m.user_id
                                                ? "bg-primary text-primary-foreground border-primary shadow-2xs"
                                                : "bg-card text-muted-foreground hover:text-foreground border-border/80"
                                        }`}
                                    >
                                        {name}
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                )}

                {/* 3. Recipient Filter */}
                {uniqueRecipients.length > 0 && (
                    <div className="space-y-2 pt-3 border-t border-border/60">
                        <div className="flex items-center justify-between">
                            <div className="text-xs font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                                <Gift size={13} className="text-pink-500" />
                                <span>送禮 / 代購對象</span>
                            </div>
                            <button
                                type="button"
                                onClick={() => {
                                    onClose();
                                    onOpenRecipientSummary();
                                }}
                                className="text-[11px] font-bold text-purple-600 dark:text-purple-400 hover:underline cursor-pointer"
                            >
                                查看親友分送彙總 →
                            </button>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                            <button
                                type="button"
                                onClick={() => onSelectRecipient("all")}
                                className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                                    selectedRecipient === "all"
                                        ? "bg-primary text-primary-foreground border-primary shadow-2xs"
                                        : "bg-card text-muted-foreground hover:text-foreground border-border/80"
                                }`}
                            >
                                全部對象
                            </button>
                            {uniqueRecipients.map(([rec, count]) => {
                                const isSelected = selectedRecipient === rec;
                                const style = getRecipientColorStyle(rec);
                                return (
                                    <button
                                        key={rec}
                                        type="button"
                                        onClick={() => onSelectRecipient(rec)}
                                        className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer flex items-center gap-1 ${
                                            isSelected
                                                ? "bg-foreground text-background border-foreground shadow-2xs"
                                                : `${style.bg} hover:opacity-80`
                                        }`}
                                    >
                                        <span>{rec}</span>
                                        <span className="text-[10px] font-mono opacity-75">
                                            ({count})
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                )}

                {hasActiveFilter && (
                    <div className="pt-2 border-t border-border/60">
                        <button
                            type="button"
                            onClick={onResetAll}
                            className="w-full py-2 rounded-xl border border-border/80 bg-muted/40 hover:bg-muted text-xs font-bold text-muted-foreground hover:text-foreground flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        >
                            <RotateCcw size={13} />
                            <span>清除所有篩選條件</span>
                        </button>
                    </div>
                )}
            </GlassModal.Body>
        </GlassModal>
    );
};

export default ShoppingFilterSheet;
