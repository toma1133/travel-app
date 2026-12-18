import { useState, useMemo } from "react";
import { Plus, Trash2, RotateCcw, Check, User, Users, Lock } from "lucide-react";
import {
    ChecklistItem,
    CHECKLIST_CATEGORIES,
} from "../../models/types/ChecklistTypes";
import { useChecklist } from "../../hooks/checklist/useChecklist";

type ChecklistModalProps = {
    tripId: string;
    onClose: () => void;
};

type ModalTab = "personal" | "shared" | `group:${string}`;

const ChecklistModal = ({ tripId, onClose }: ChecklistModalProps) => {
    const {
        personalItems,
        sharedItems,
        groups,
        toggleItem,
        addItem: addNewItem,
        deleteItem,
        resetToDefault: performReset,
    } = useChecklist(tripId);

    const [activeTab, setActiveTab] = useState<ModalTab>("personal");
    const [newItemTitle, setNewItemTitle] = useState("");
    const [selectedCategory, setSelectedCategory] =
        useState<ChecklistItem["category"]>("documents");

    const activeGroup = useMemo(() => {
        if (!activeTab.startsWith("group:")) return null;
        const gid = activeTab.slice("group:".length);
        return groups.find((g) => g.groupId === gid) || null;
    }, [activeTab, groups]);

    const resolvedTab: ModalTab =
        activeTab.startsWith("group:") && !activeGroup ? "personal" : activeTab;

    const activeItems =
        resolvedTab === "personal"
            ? personalItems
            : resolvedTab === "shared"
            ? sharedItems
            : activeGroup?.items || [];

    const addItem = (e: React.FormEvent) => {
        e.preventDefault();
        if (!newItemTitle.trim()) return;
        if (resolvedTab === "personal") {
            addNewItem(newItemTitle.trim(), selectedCategory, "personal");
        } else if (resolvedTab === "shared") {
            addNewItem(newItemTitle.trim(), selectedCategory, "shared");
        } else if (activeGroup) {
            addNewItem(newItemTitle.trim(), selectedCategory, "group", undefined, {
                groupId: activeGroup.groupId,
                groupName: activeGroup.name,
                memberIds: activeGroup.memberIds,
            });
        }
        setNewItemTitle("");
    };

    const resetToDefault = () => {
        if (window.confirm("確定要將個人行李清單重置回預設狀態嗎？")) {
            performReset();
        }
    };

    const completedCount = activeItems.filter((i) => i.isCompleted).length;
    const progressPercent =
        activeItems.length > 0
            ? Math.round((completedCount / activeItems.length) * 100)
            : 0;

    return (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-200">
            <div
                className="bg-card text-card-foreground border border-border/80 rounded-t-3xl sm:rounded-3xl w-full max-w-2xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden font-sans animate-in slide-in-from-bottom-6 sm:zoom-in-95 duration-200"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="w-10 h-1 rounded-full bg-muted-foreground/30 mx-auto mt-2.5 sm:hidden shrink-0" />

                {/* Header */}
                <div className="px-4 py-3 border-b border-border/70 bg-card/90 backdrop-blur-md flex items-center justify-between shrink-0">
                    {resolvedTab === "personal" ? (
                        <button
                            type="button"
                            onClick={resetToDefault}
                            className="text-xs font-semibold text-muted-foreground hover:text-foreground flex items-center gap-1 transition-colors cursor-pointer px-2 py-1"
                            title="重置個人清單"
                        >
                            <RotateCcw size={13} />
                            <span className="hidden sm:inline">重置</span>
                        </button>
                    ) : (
                        <div className="w-10" />
                    )}

                    <div className="text-center min-w-0">
                        <h2 className="font-black text-sm text-foreground tracking-tight">
                            🧳 行前行李打包清單
                        </h2>
                        <p className="text-[10px] text-muted-foreground font-mono">
                            已完成 {completedCount} / {activeItems.length} 項 ({progressPercent}%)
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        className="text-xs font-bold bg-blue-500 hover:bg-blue-600 text-white px-3.5 py-1.5 rounded-full transition-all shadow-xs cursor-pointer active:scale-95 shrink-0"
                    >
                        完成
                    </button>
                </div>

                {/* Scope Tabs */}
                <div className="px-3 pt-2.5 pb-1.5 bg-muted/10 shrink-0 overflow-x-auto no-scrollbar">
                    <div className="flex items-center gap-1.5">
                        <button
                            type="button"
                            onClick={() => setActiveTab("personal")}
                            className={`flex items-center gap-1.5 py-1.5 px-3 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
                                resolvedTab === "personal"
                                    ? "bg-card text-foreground shadow-xs border border-border/80"
                                    : "text-muted-foreground hover:text-foreground"
                            }`}
                        >
                            <User size={12} />
                            <span>個人行李 ({personalItems.length})</span>
                        </button>
                        {groups.map((grp) => (
                            <button
                                key={grp.groupId}
                                type="button"
                                onClick={() => setActiveTab(`group:${grp.groupId}`)}
                                className={`flex items-center gap-1 py-1.5 px-3 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
                                    resolvedTab === `group:${grp.groupId}`
                                        ? "bg-primary text-primary-foreground shadow-xs"
                                        : "bg-primary/10 text-primary hover:bg-primary/15"
                                }`}
                            >
                                <Lock size={11} />
                                <span>{grp.name} ({grp.items.length})</span>
                            </button>
                        ))}
                        <button
                            type="button"
                            onClick={() => setActiveTab("shared")}
                            className={`flex items-center gap-1.5 py-1.5 px-3 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
                                resolvedTab === "shared"
                                    ? "bg-card text-foreground shadow-xs border border-border/80"
                                    : "text-muted-foreground hover:text-foreground"
                            }`}
                        >
                            <Users size={12} />
                            <span>全團公用 ({sharedItems.length})</span>
                        </button>
                    </div>
                </div>

                {/* Progress */}
                <div className="w-full bg-muted/60 h-1.5 shrink-0">
                    <div
                        className="bg-emerald-500 h-1.5 transition-all duration-300 rounded-r-full"
                        style={{ width: `${progressPercent}%` }}
                    />
                </div>

                {/* Add Form */}
                <form
                    onSubmit={addItem}
                    className="p-3 border-b border-border/60 bg-muted/20 flex gap-2 flex-wrap sm:flex-nowrap shrink-0"
                >
                    <select
                        value={selectedCategory}
                        onChange={(e) =>
                            setSelectedCategory(e.target.value as ChecklistItem["category"])
                        }
                        className="bg-card border border-border/80 rounded-xl px-2.5 py-1.5 text-xs text-foreground outline-none shrink-0 cursor-pointer font-medium"
                    >
                        {CHECKLIST_CATEGORIES.map((cat) => (
                            <option
                                key={cat.id}
                                value={cat.id}
                                className="bg-background text-foreground"
                            >
                                {cat.icon} {cat.label}
                            </option>
                        ))}
                    </select>
                    <input
                        type="text"
                        placeholder={
                            resolvedTab === "personal"
                                ? "新增個人打包項目 (例: 隱形眼鏡 / 腳架)"
                                : resolvedTab === "shared"
                                ? "新增全團公用項目 (例: 延長線 / 網卡)"
                                : `新增「${activeGroup?.name || "分組"}」項目`
                        }
                        value={newItemTitle}
                        onChange={(e) => setNewItemTitle(e.target.value)}
                        className="flex-1 bg-card border border-border/80 rounded-xl px-3 py-1.5 text-xs text-foreground outline-none placeholder:text-muted-foreground/40"
                    />
                    <button
                        type="submit"
                        className="px-3.5 py-1.5 rounded-xl bg-blue-500 hover:bg-blue-600 text-white font-bold text-xs flex items-center gap-1 shrink-0 transition-all shadow-xs cursor-pointer active:scale-95"
                    >
                        <Plus size={13} />
                        <span>新增</span>
                    </button>
                </form>

                {/* Category List */}
                <div className="flex-1 overflow-y-auto p-3.5 sm:p-5 space-y-4 no-scrollbar">
                    {CHECKLIST_CATEGORIES.map((cat) => {
                        const catItems = activeItems.filter((i) => i.category === cat.id);
                        if (catItems.length === 0) return null;

                        return (
                            <div key={cat.id} className="space-y-1.5">
                                <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider px-1 flex items-center gap-1.5">
                                    <span>{cat.icon}</span>
                                    <span>{cat.label}</span>
                                    <span className="text-[10px] font-normal text-muted-foreground/70">
                                        ({catItems.filter((i) => i.isCompleted).length}/
                                        {catItems.length})
                                    </span>
                                </span>

                                <div className="bg-card border border-border/80 rounded-2xl overflow-hidden divide-y divide-border/60 shadow-2xs">
                                    {catItems.map((item) => (
                                        <div
                                            key={item.id}
                                            onClick={() => toggleItem(item.id)}
                                            className={`flex items-center justify-between p-3 transition-colors cursor-pointer select-none ${
                                                item.isCompleted
                                                    ? "bg-muted/10 text-muted-foreground"
                                                    : "bg-card text-foreground hover:bg-muted/20"
                                            }`}
                                        >
                                            <div className="flex items-center gap-2.5 min-w-0 pr-2">
                                                <div
                                                    className={`w-5 h-5 rounded-md flex items-center justify-center transition-all ${
                                                        item.isCompleted
                                                            ? "bg-emerald-500 text-white"
                                                            : "border-2 border-border/80 bg-background"
                                                    }`}
                                                >
                                                    {item.isCompleted && (
                                                        <Check size={13} className="stroke-[3]" />
                                                    )}
                                                </div>
                                                <span
                                                    className={`text-xs font-medium truncate ${
                                                        item.isCompleted
                                                            ? "line-through opacity-60"
                                                            : ""
                                                    }`}
                                                >
                                                    {item.title}
                                                </span>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    deleteItem(item.id);
                                                }}
                                                className="text-muted-foreground/40 hover:text-rose-500 p-1 rounded-lg hover:bg-muted transition-colors cursor-pointer"
                                                title="刪除"
                                            >
                                                <Trash2 size={13} />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
};

export default ChecklistModal;
