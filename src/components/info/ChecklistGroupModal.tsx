import React, { useState, useEffect, useMemo } from "react";
import { Lock, Users, Check, Trash2, AlertTriangle } from "lucide-react";
import { GlassModal } from "../ui";
import type { TripMemberVM } from "../../models/types/TripMemberTypes";
import type { ChecklistGroup } from "../../models/types/ChecklistTypes";

export interface ChecklistGroupModalProps {
    isOpen: boolean;
    mode: "create" | "edit";
    initialGroup?: ChecklistGroup | null;
    tripMembers?: TripMemberVM[];
    currentUserId?: string;
    onClose: () => void;
    onSubmit: (params: {
        name: string;
        memberIds: string[];
        useTemplate: boolean;
    }) => Promise<void>;
    onDeleteGroup?: (groupId: string) => Promise<void>;
}

export const ChecklistGroupModal: React.FC<ChecklistGroupModalProps> = ({
    isOpen,
    mode,
    initialGroup,
    tripMembers = [],
    currentUserId,
    onClose,
    onSubmit,
    onDeleteGroup,
}) => {
    const [name, setName] = useState("");
    const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([]);
    const [useTemplate, setUseTemplate] = useState(true);
    const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const selectableMembers = useMemo(() => {
        const list: { userId: string; label: string; isMe: boolean }[] = [];
        const seen = new Set<string>();

        if (currentUserId) {
            const me = tripMembers.find((m) => m.user_id === currentUserId);
            const myLabel =
                me?.profiles?.username ||
                me?.profiles?.email?.split("@")[0] ||
                "我";
            list.push({ userId: currentUserId, label: myLabel, isMe: true });
            seen.add(currentUserId);
        }

        tripMembers.forEach((m) => {
            if (!m.user_id || seen.has(m.user_id)) return;
            seen.add(m.user_id);
            const label =
                m.profiles?.username ||
                m.profiles?.email?.split("@")[0] ||
                "旅伴";
            list.push({ userId: m.user_id, label, isMe: false });
        });

        return list;
    }, [tripMembers, currentUserId]);

    useEffect(() => {
        if (!isOpen) return;
        setIsConfirmingDelete(false);
        setIsSubmitting(false);
        if (mode === "edit" && initialGroup) {
            setName(initialGroup.name);
            setSelectedMemberIds(
                initialGroup.memberIds.length > 0
                    ? initialGroup.memberIds
                    : currentUserId
                    ? [currentUserId]
                    : []
            );
        } else {
            setName("");
            setSelectedMemberIds(currentUserId ? [currentUserId] : []);
            setUseTemplate(true);
        }
    }, [isOpen, mode, initialGroup, currentUserId]);

    if (!isOpen) return null;

    const toggleMember = (userId: string) => {
        // In create mode, keep current user selected so creator always sees the group
        if (mode === "create" && userId === currentUserId) return;
        setSelectedMemberIds((prev) => {
            if (prev.includes(userId)) {
                if (prev.length <= 1) return prev; // Keep at least 1 member
                return prev.filter((id) => id !== userId);
            }
            return [...prev, userId];
        });
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!name.trim() || selectedMemberIds.length === 0 || isSubmitting) return;
        setIsSubmitting(true);
        try {
            await onSubmit({
                name: name.trim(),
                memberIds: selectedMemberIds,
                useTemplate,
            });
            onClose();
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleDelete = async () => {
        if (!initialGroup || !onDeleteGroup || isSubmitting) return;
        setIsSubmitting(true);
        try {
            await onDeleteGroup(initialGroup.groupId);
            onClose();
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <GlassModal isOpen={isOpen} onClose={onClose} maxWidth="sm" className="md:!max-w-[440px]">
            <GlassModal.Header
                title={mode === "create" ? "🧳 新增打包分組" : "⚙️ 分組設定"}
                subtitle="建立專屬小群組共用行李箱清單"
                onClose={onClose}
                rightAction={
                    <button
                        type="submit"
                        form="checklist-group-form"
                        disabled={!name.trim() || isSubmitting}
                        className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-bold text-xs rounded-full shadow-xs active:scale-95 transition-all cursor-pointer"
                    >
                        {mode === "create" ? "建立" : "儲存"}
                    </button>
                }
            />

            <GlassModal.Body className="p-4 sm:p-5 space-y-4">
                <form id="checklist-group-form" onSubmit={handleSubmit} className="space-y-4">
                    {/* Group Name */}
                    <div className="space-y-1.5">
                        <label className="font-bold text-foreground text-xs">
                            分組名稱 <span className="text-destructive">*</span>
                        </label>
                        <input
                            type="text"
                            placeholder="例：A & B 共用行李箱、爸媽組"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            className="w-full px-3.5 py-2.5 bg-card border border-border rounded-xl text-foreground outline-none text-xs focus:border-primary focus:ring-2 focus:ring-primary/20 font-medium"
                            required
                            autoFocus
                        />
                    </div>

                    {/* Member Selection */}
                    <div className="space-y-2">
                        <div className="flex items-center justify-between">
                            <label className="font-bold text-foreground text-xs flex items-center gap-1.5">
                                <Users size={13} className="text-primary" />
                                <span>分組成員 ({selectedMemberIds.length} 人)</span>
                            </label>
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-600 dark:text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-full">
                                <Lock size={10} />
                                <span>僅勾選成員可見</span>
                            </span>
                        </div>

                        <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                            {selectableMembers.map((m) => {
                                const isChecked = selectedMemberIds.includes(m.userId);
                                const isLockedMe = mode === "create" && m.isMe;
                                return (
                                    <button
                                        key={m.userId}
                                        type="button"
                                        onClick={() => toggleMember(m.userId)}
                                        className={`w-full flex items-center justify-between p-2.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                                            isChecked
                                                ? "bg-primary/10 border-primary/40 text-foreground"
                                                : "bg-card border-border/80 text-muted-foreground hover:text-foreground"
                                        } ${isLockedMe ? "opacity-90 cursor-default" : ""}`}
                                    >
                                        <span className="flex items-center gap-2 truncate">
                                            <span>{m.label}</span>
                                            {m.isMe && (
                                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-primary/15 text-primary font-bold">
                                                    我
                                                </span>
                                            )}
                                        </span>
                                        <div
                                            className={`w-5 h-5 rounded-md flex items-center justify-center transition-all ${
                                                isChecked
                                                    ? "bg-primary text-primary-foreground"
                                                    : "border-2 border-border bg-background"
                                            }`}
                                        >
                                            {isChecked && <Check size={12} className="stroke-[3]" />}
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* Template toggle (create mode) */}
                    {mode === "create" && (
                        <label className="flex items-center gap-2.5 p-3 rounded-xl bg-muted/40 border border-border/60 cursor-pointer select-none">
                            <input
                                type="checkbox"
                                checked={useTemplate}
                                onChange={(e) => setUseTemplate(e.target.checked)}
                                className="w-4 h-4 rounded text-primary cursor-pointer"
                            />
                            <div className="text-xs">
                                <div className="font-bold text-foreground">
                                    套用預設打包清單範本 (13 項)
                                </div>
                                <div className="text-[10px] text-muted-foreground">
                                    取消勾選則從空白清單開始建立
                                </div>
                            </div>
                        </label>
                    )}
                </form>

                {/* Delete Group (edit mode) */}
                {mode === "edit" && initialGroup && onDeleteGroup && (
                    <div className="pt-3 border-t border-border/60">
                        {isConfirmingDelete ? (
                            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 space-y-2">
                                <div className="flex items-center gap-1.5 text-xs font-bold text-rose-600 dark:text-rose-400">
                                    <AlertTriangle size={14} />
                                    <span>確定要刪除「{initialGroup.name}」嗎？</span>
                                </div>
                                <p className="text-[11px] text-muted-foreground">
                                    此分組內的所有打包項目將會一併刪除且無法復原。
                                </p>
                                <div className="flex gap-2 justify-end">
                                    <button
                                        type="button"
                                        onClick={() => setIsConfirmingDelete(false)}
                                        className="px-3 py-1.5 rounded-lg bg-card border border-border text-xs font-semibold cursor-pointer"
                                    >
                                        取消
                                    </button>
                                    <button
                                        type="button"
                                        onClick={handleDelete}
                                        disabled={isSubmitting}
                                        className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
                                    >
                                        確認刪除
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <button
                                type="button"
                                onClick={() => setIsConfirmingDelete(true)}
                                className="w-full py-2 rounded-xl text-xs font-bold text-rose-600 dark:text-rose-400 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                            >
                                <Trash2 size={13} />
                                <span>刪除此打包分組</span>
                            </button>
                        )}
                    </div>
                )}
            </GlassModal.Body>
        </GlassModal>
    );
};

export default ChecklistGroupModal;
