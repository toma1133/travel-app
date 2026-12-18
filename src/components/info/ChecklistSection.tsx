import { useState, useMemo } from "react";
import {
    CheckSquare,
    Square,
    Plus,
    Trash2,
    RotateCcw,
    Luggage,
    ChevronUp,
    ChevronDown,
    User,
    Users,
    Cloud,
    Lock,
    Settings,
    FolderPlus,
} from "lucide-react";
import {
    ChecklistItem,
    ChecklistGroup,
    CHECKLIST_CATEGORIES,
    SHARED_CHECKLIST_SUGGESTIONS,
} from "../../models/types/ChecklistTypes";
import type { TripMemberVM } from "../../models/types/TripMemberTypes";
import DeleteModal from "../common/DeleteModal";
import ChecklistGroupModal from "./ChecklistGroupModal";
import { useChecklist } from "../../hooks/checklist/useChecklist";

type ChecklistSectionProps = {
    tripId: string;
    companionNames?: string[];
    tripMembers?: TripMemberVM[];
    isEditing?: boolean;
    isPrinting?: boolean;
};

type ActiveTab = "personal" | "shared" | `group:${string}`;

const ChecklistSection = ({
    tripId,
    companionNames = [],
    tripMembers = [],
    isPrinting,
}: ChecklistSectionProps) => {
    const {
        personalItems,
        sharedItems,
        groups,
        currentUserId,
        isLoading,
        isSyncing,
        toggleItem,
        addItem: addNewItem,
        updateAssignee,
        deleteItem,
        resetToDefault,
        createGroup,
        updateGroup,
        deleteGroup,
        resetGroupToDefault,
    } = useChecklist(tripId);

    const [activeTab, setActiveTab] = useState<ActiveTab>("personal");
    const [newItemTitle, setNewItemTitle] = useState("");
    const [selectedCategory, setSelectedCategory] =
        useState<ChecklistItem["category"]>("documents");
    const [selectedAssignee, setSelectedAssignee] = useState<string>("");
    const [isResetModalOpen, setIsResetModalOpen] = useState(false);
    const [isOpen, setIsOpen] = useState(true);

    // Group Modal state
    const [isGroupModalOpen, setIsGroupModalOpen] = useState(false);
    const [groupModalMode, setGroupModalMode] = useState<"create" | "edit">("create");
    const [editingGroup, setEditingGroup] = useState<ChecklistGroup | null>(null);

    // Resolve active group if activeTab is `group:<id>`, fallback safely to personal if deleted/left
    const activeGroup = useMemo(() => {
        if (!activeTab.startsWith("group:")) return null;
        const gid = activeTab.slice("group:".length);
        return groups.find((g) => g.groupId === gid) || null;
    }, [activeTab, groups]);

    const resolvedTab: ActiveTab =
        activeTab.startsWith("group:") && !activeGroup ? "personal" : activeTab;

    const activeItems = useMemo(() => {
        if (resolvedTab === "personal") return personalItems;
        if (resolvedTab === "shared") return sharedItems;
        return activeGroup ? activeGroup.items : [];
    }, [resolvedTab, personalItems, sharedItems, activeGroup]);

    const personalCompleted = personalItems.filter((i) => i.isCompleted).length;
    const sharedCompleted = sharedItems.filter((i) => i.isCompleted).length;
    const completedCount = activeItems.filter((i) => i.isCompleted).length;
    const progressPercent =
        activeItems.length > 0
            ? Math.round((completedCount / activeItems.length) * 100)
            : 0;

    // Member names for the current context (all companions for shared, group members for group)
    const activeContextNames = useMemo(() => {
        if (resolvedTab === "shared") return companionNames;
        if (!activeGroup) return [];
        const names = activeGroup.memberIds
            .map((uid) => {
                const m = tripMembers.find((tm) => tm.user_id === uid);
                if (m) {
                    return m.profiles?.username || m.profiles?.email?.split("@")[0] || "旅伴";
                }
                return uid === currentUserId ? "我" : "";
            })
            .filter(Boolean);
        return Array.from(new Set(names));
    }, [resolvedTab, companionNames, activeGroup, tripMembers, currentUserId]);

    const addItem = (e: React.FormEvent) => {
        e.preventDefault();
        if (!newItemTitle.trim()) return;
        if (resolvedTab === "personal") {
            addNewItem(newItemTitle.trim(), selectedCategory, "personal");
        } else if (resolvedTab === "shared") {
            addNewItem(
                newItemTitle.trim(),
                selectedCategory,
                "shared",
                selectedAssignee || undefined
            );
        } else if (activeGroup) {
            addNewItem(
                newItemTitle.trim(),
                selectedCategory,
                "group",
                selectedAssignee || undefined,
                {
                    groupId: activeGroup.groupId,
                    groupName: activeGroup.name,
                    memberIds: activeGroup.memberIds,
                }
            );
        }
        setNewItemTitle("");
    };

    const handleConfirmReset = () => {
        if (resolvedTab === "personal") {
            resetToDefault();
        } else if (activeGroup) {
            resetGroupToDefault(activeGroup);
        }
        setIsResetModalOpen(false);
    };

    const handleCycleAssignee = (e: React.MouseEvent, item: ChecklistItem) => {
        e.stopPropagation();
        if (activeContextNames.length === 0) return;
        const options = ["", ...activeContextNames];
        const currentIdx = options.indexOf(item.assignee || "");
        const nextAssignee = options[(currentIdx + 1) % options.length];
        updateAssignee(item.id, nextAssignee || null);
    };

    const handleOpenCreateGroup = () => {
        setGroupModalMode("create");
        setEditingGroup(null);
        setIsGroupModalOpen(true);
    };

    const handleOpenEditGroup = (group: ChecklistGroup) => {
        setGroupModalMode("edit");
        setEditingGroup(group);
        setIsGroupModalOpen(true);
    };

    const handleGroupSubmit = async (params: {
        name: string;
        memberIds: string[];
        useTemplate: boolean;
    }) => {
        if (groupModalMode === "create") {
            const res = await createGroup(params);
            if (res?.groupId) {
                setActiveTab(`group:${res.groupId}`);
            }
        } else if (editingGroup) {
            await updateGroup({
                groupId: editingGroup.groupId,
                name: params.name,
                memberIds: params.memberIds,
            });
        }
    };

    const handleGroupDelete = async (groupId: string) => {
        await deleteGroup(groupId);
        setActiveTab("personal");
    };

    const showAssigneeControls = resolvedTab !== "personal" && !isPrinting;

    return (
        <div
            className={
                isPrinting
                    ? "bg-transparent mb-8 font-[Noto_Sans_TC]"
                    : "bg-white/95 dark:bg-neutral-900/90 liquid-glass-elevated rounded-3xl p-5 md:p-6 border border-slate-200/90 dark:border-white/10 shadow-lg relative transition-all font-[Noto_Sans_TC]"
            }
        >
            {/* Header */}
            <div
                className={`flex items-center justify-between select-none ${
                    isPrinting
                        ? "mb-6 border-b border-black pb-2"
                        : `${isOpen ? "mb-4" : "mb-0"} cursor-pointer group`
                }`}
                onClick={() => !isPrinting && setIsOpen(!isOpen)}
            >
                <div className="flex items-center gap-2.5">
                    {isPrinting ? (
                        <span className="text-3xl font-black text-gray-400 leading-none mr-2">
                            04
                        </span>
                    ) : (
                        <div className="w-8 h-8 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 flex items-center justify-center shrink-0 shadow-xs group-hover:scale-105 transition-transform">
                            <Luggage size={17} />
                        </div>
                    )}
                    <div>
                        <h3
                            className={`font-bold tracking-wider uppercase ${
                                isPrinting
                                    ? "text-xl text-black"
                                    : "text-sm text-foreground flex items-center gap-2"
                            }`}
                        >
                            <span>行李打包清單</span>
                            <span className="text-[10px] text-muted-foreground font-mono font-normal">
                                CHECKLIST
                            </span>
                            {!isPrinting && (
                                <span
                                    className="inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 normal-case"
                                    title="已連線雲端同步"
                                >
                                    <Cloud size={10} className={isSyncing ? "animate-pulse" : ""} />
                                    <span className="hidden sm:inline">
                                        {isSyncing ? "同步中" : "雲端同步"}
                                    </span>
                                </span>
                            )}
                        </h3>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    {!isPrinting && (resolvedTab === "personal" || Boolean(activeGroup)) && (
                        <button
                            type="button"
                            onClick={(e) => {
                                e.stopPropagation();
                                setIsResetModalOpen(true);
                            }}
                            className="flex items-center gap-1 px-3 py-1.5 rounded-full liquid-glass-pill text-xs font-semibold text-muted-foreground hover:text-foreground hover:bg-black/5 dark:hover:bg-white/5 transition-all active:scale-95 cursor-pointer shadow-xs"
                            title="重置為預設項目"
                        >
                            <RotateCcw size={13} />
                            <span className="hidden sm:inline">重置預設</span>
                        </button>
                    )}
                    {!isPrinting && (
                        <button
                            type="button"
                            className="text-muted-foreground hover:text-foreground p-1.5 rounded-full hover:bg-black/5 dark:hover:bg-white/5 transition-transform duration-200"
                        >
                            {isOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                        </button>
                    )}
                </div>
            </div>

            {/* Collapsible Content */}
            {(isOpen || isPrinting) && (
                <div className="space-y-4 pt-1">
                    {/* Horizontal Scrollable Scope Tabs: Personal + Custom Groups + Shared + Add Group */}
                    {!isPrinting && (
                        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                            <button
                                type="button"
                                onClick={() => {
                                    setActiveTab("personal");
                                    setSelectedAssignee("");
                                }}
                                className={`flex items-center gap-1.5 py-1.5 px-3 rounded-xl text-xs font-bold border transition-all shrink-0 cursor-pointer ${
                                    resolvedTab === "personal"
                                        ? "bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-transparent shadow-xs"
                                        : "bg-card text-muted-foreground hover:text-foreground border-border/80"
                                }`}
                            >
                                <User size={12} />
                                <span>個人行李</span>
                                <span className="text-[10px] font-mono opacity-75">
                                    ({personalCompleted}/{personalItems.length})
                                </span>
                            </button>

                            {groups.map((grp) => {
                                const isActive = resolvedTab === `group:${grp.groupId}`;
                                return (
                                    <button
                                        key={grp.groupId}
                                        type="button"
                                        onClick={() => {
                                            setActiveTab(`group:${grp.groupId}`);
                                            setSelectedAssignee("");
                                        }}
                                        className={`flex items-center gap-1.5 py-1.5 px-3 rounded-xl text-xs font-bold border transition-all shrink-0 cursor-pointer ${
                                            isActive
                                                ? "bg-primary text-primary-foreground border-primary shadow-xs"
                                                : "bg-primary/10 text-primary border-primary/20 hover:bg-primary/15"
                                        }`}
                                    >
                                        <Lock size={11} className="opacity-80" />
                                        <span className="max-w-[120px] truncate">{grp.name}</span>
                                        <span className="text-[10px] font-mono opacity-80">
                                            ({grp.completedCount}/{grp.items.length})
                                        </span>
                                    </button>
                                );
                            })}

                            <button
                                type="button"
                                onClick={() => {
                                    setActiveTab("shared");
                                    setSelectedAssignee("");
                                }}
                                className={`flex items-center gap-1.5 py-1.5 px-3 rounded-xl text-xs font-bold border transition-all shrink-0 cursor-pointer ${
                                    resolvedTab === "shared"
                                        ? "bg-blue-600 text-white border-blue-600 shadow-xs"
                                        : "bg-card text-muted-foreground hover:text-foreground border-border/80"
                                }`}
                            >
                                <Users size={12} />
                                <span>全團公用</span>
                                <span className="text-[10px] font-mono opacity-75">
                                    ({sharedCompleted}/{sharedItems.length})
                                </span>
                            </button>

                            <button
                                type="button"
                                onClick={handleOpenCreateGroup}
                                className="flex items-center gap-1 py-1.5 px-2.5 rounded-xl text-xs font-bold border border-dashed border-primary/40 text-primary hover:bg-primary/10 transition-colors shrink-0 cursor-pointer"
                                title="建立僅限指定旅伴可見的共用打包分組"
                            >
                                <FolderPlus size={12} />
                                <span>新增分組</span>
                            </button>
                        </div>
                    )}

                    {/* Group Context Banner */}
                    {!isPrinting && activeGroup && (
                        <div className="flex items-center justify-between gap-2 px-3.5 py-2 rounded-2xl bg-primary/10 border border-primary/20 text-xs">
                            <div className="flex items-center gap-1.5 min-w-0 text-primary font-semibold">
                                <Lock size={12} className="shrink-0" />
                                <span className="truncate">
                                    僅組員可見：{activeContextNames.join("、") || "僅自己"}
                                </span>
                            </div>
                            <button
                                type="button"
                                onClick={() => handleOpenEditGroup(activeGroup)}
                                className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white/80 dark:bg-neutral-900/80 text-foreground border border-border/80 text-[11px] font-bold hover:bg-white dark:hover:bg-neutral-800 transition-colors shrink-0 cursor-pointer"
                            >
                                <Settings size={11} />
                                <span>分組設定</span>
                            </button>
                        </div>
                    )}

                    {/* Progress bar */}
                    <div className="space-y-2 p-3.5 rounded-2xl bg-white dark:bg-neutral-800 border border-slate-200/90 dark:border-neutral-700/80 shadow-xs backdrop-blur-md">
                        <div className="flex justify-between items-center text-xs">
                            <span className="font-bold text-slate-900 dark:text-white">
                                {resolvedTab === "personal"
                                    ? "個人行李進度"
                                    : resolvedTab === "shared"
                                    ? "全團公用進度"
                                    : `${activeGroup?.name || "分組"} 進度`}
                            </span>
                            <span className="font-mono text-xs font-black text-emerald-600 dark:text-emerald-400">
                                {completedCount} / {activeItems.length} ({progressPercent}%)
                            </span>
                        </div>
                        <div className="w-full bg-slate-200/80 dark:bg-neutral-900 rounded-full h-3 overflow-hidden p-0.5 border border-slate-300/60 dark:border-neutral-700">
                            <div
                                className="bg-gradient-to-r from-emerald-500 to-teal-400 h-full transition-all duration-300 rounded-full shadow-xs"
                                style={{ width: `${progressPercent}%` }}
                            />
                        </div>
                    </div>

                    {/* Add Form */}
                    {!isPrinting && (
                        <form onSubmit={addItem} className="flex gap-2 flex-wrap sm:flex-nowrap pt-1">
                            <select
                                value={selectedCategory}
                                onChange={(e) =>
                                    setSelectedCategory(e.target.value as ChecklistItem["category"])
                                }
                                className="bg-white dark:bg-neutral-800 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white outline-none shrink-0 border border-slate-300 dark:border-neutral-700 font-semibold shadow-xs focus:border-blue-500 cursor-pointer"
                            >
                                {CHECKLIST_CATEGORIES.map((cat) => (
                                    <option
                                        key={cat.id}
                                        value={cat.id}
                                        className="bg-white dark:bg-neutral-900 text-slate-900 dark:text-white"
                                    >
                                        {cat.icon} {cat.label}
                                    </option>
                                ))}
                            </select>
                            <input
                                type="text"
                                placeholder={
                                    resolvedTab === "personal"
                                        ? "新增個人打包項目 (如: 隱形眼鏡、充電線)..."
                                        : resolvedTab === "shared"
                                        ? "新增全團公用裝備 (如: Wi-Fi 分享器、延長線)..."
                                        : `新增「${activeGroup?.name || "分組"}」打包項目...`
                                }
                                value={newItemTitle}
                                onChange={(e) => setNewItemTitle(e.target.value)}
                                className="flex-1 min-w-[160px] bg-white dark:bg-neutral-800 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white outline-none border border-slate-300 dark:border-neutral-700 placeholder:text-slate-400 dark:placeholder:text-neutral-500 shadow-xs focus:border-blue-500"
                            />
                            {showAssigneeControls && activeContextNames.length > 0 && (
                                <select
                                    value={selectedAssignee}
                                    onChange={(e) => setSelectedAssignee(e.target.value)}
                                    className="bg-white dark:bg-neutral-800 rounded-xl px-2.5 py-2 text-xs text-slate-900 dark:text-white outline-none shrink-0 border border-slate-300 dark:border-neutral-700 font-semibold shadow-xs focus:border-blue-500 cursor-pointer"
                                    title="指派負責人"
                                >
                                    <option value="">未指定負責人</option>
                                    {activeContextNames.map((name) => (
                                        <option key={name} value={name}>
                                            👤 {name}
                                        </option>
                                    ))}
                                </select>
                            )}
                            <button
                                type="submit"
                                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 active:bg-blue-700 text-white font-bold text-xs flex items-center gap-1.5 shrink-0 transition-all shadow-sm cursor-pointer"
                            >
                                <Plus size={14} /> 新增
                            </button>
                        </form>
                    )}

                    {/* Loading / Empty State */}
                    {isLoading && activeItems.length === 0 ? (
                        <div className="py-8 text-center text-xs text-muted-foreground">
                            正在載入行李清單...
                        </div>
                    ) : resolvedTab === "shared" && sharedItems.length === 0 && !isPrinting ? (
                        <div className="p-4 rounded-2xl border border-dashed border-slate-300 dark:border-neutral-700 bg-slate-50/70 dark:bg-neutral-800/40 text-center space-y-2.5">
                            <p className="text-xs text-slate-600 dark:text-neutral-300 font-medium">
                                尚未建立全團公用裝備！同行程旅伴皆可共同勾選或認領負責項目。
                            </p>
                            <div className="flex flex-wrap justify-center gap-1.5">
                                {SHARED_CHECKLIST_SUGGESTIONS.map((sug) => (
                                    <button
                                        key={sug.title}
                                        type="button"
                                        onClick={() =>
                                            addNewItem(sug.title, sug.category, "shared")
                                        }
                                        className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-white dark:bg-neutral-800 border border-slate-200 dark:border-neutral-700 hover:border-blue-400 text-slate-700 dark:text-neutral-200 transition-colors cursor-pointer flex items-center gap-1"
                                    >
                                        <Plus size={11} className="text-blue-500" />
                                        <span>{sug.title}</span>
                                    </button>
                                ))}
                            </div>
                        </div>
                    ) : activeGroup && activeGroup.items.length === 0 && !isPrinting ? (
                        <div className="p-4 rounded-2xl border border-dashed border-primary/30 bg-primary/5 text-center space-y-2">
                            <p className="text-xs text-muted-foreground font-medium">
                                「{activeGroup.name}」目前尚無項目，直接在上方輸入新增或一鍵套用預設清單！
                            </p>
                            <button
                                type="button"
                                onClick={() => resetGroupToDefault(activeGroup)}
                                className="px-3 py-1.5 rounded-xl bg-primary text-primary-foreground text-xs font-bold cursor-pointer"
                            >
                                套用預設打包清單 (13 項)
                            </button>
                        </div>
                    ) : (
                        /* Category Groups */
                        <div className="space-y-4 pt-1">
                            {CHECKLIST_CATEGORIES.map((cat) => {
                                const catItems = activeItems.filter((i) => i.category === cat.id);
                                if (catItems.length === 0) return null;

                                return (
                                    <div key={cat.id} className="space-y-2">
                                        <h4 className="text-xs font-black text-slate-800 dark:text-neutral-200 uppercase flex items-center gap-1.5 border-b border-slate-200 dark:border-neutral-800 pb-1.5">
                                            <span>{cat.icon}</span>
                                            <span>{cat.label}</span>
                                            <span className="text-[10px] text-slate-500 dark:text-neutral-400 font-mono font-medium">
                                                ({catItems.filter((i) => i.isCompleted).length}/
                                                {catItems.length})
                                            </span>
                                        </h4>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                                            {catItems.map((item) => (
                                                <div
                                                    key={item.id}
                                                    onClick={() => toggleItem(item.id)}
                                                    className={`flex items-center justify-between p-2.5 rounded-xl border transition-all cursor-pointer select-none ${
                                                        item.isCompleted
                                                            ? "bg-emerald-500/[0.08] dark:bg-emerald-500/10 border-emerald-500/25 text-slate-500 dark:text-neutral-400"
                                                            : "bg-white dark:bg-neutral-800 border border-slate-200/90 dark:border-neutral-700 text-slate-900 dark:text-neutral-100 hover:border-blue-400 hover:shadow-xs shadow-xs"
                                                    }`}
                                                >
                                                    <div className="flex items-center gap-2 min-w-0 pr-2 flex-1">
                                                        {item.isCompleted ? (
                                                            <CheckSquare
                                                                size={16}
                                                                className="text-emerald-600 dark:text-emerald-400 shrink-0"
                                                            />
                                                        ) : (
                                                            <Square
                                                                size={16}
                                                                className="text-slate-400 dark:text-neutral-500 shrink-0"
                                                            />
                                                        )}
                                                        <span
                                                            className={`text-xs truncate ${
                                                                item.isCompleted
                                                                    ? "line-through text-slate-400 dark:text-neutral-500"
                                                                    : "font-semibold text-slate-900 dark:text-neutral-100"
                                                            }`}
                                                        >
                                                            {item.title}
                                                        </span>
                                                    </div>

                                                    <div className="flex items-center gap-1 shrink-0">
                                                        {showAssigneeControls &&
                                                            (item.assignee ||
                                                                activeContextNames.length > 0) && (
                                                                <button
                                                                    type="button"
                                                                    onClick={(e) =>
                                                                        handleCycleAssignee(e, item)
                                                                    }
                                                                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md border transition-colors cursor-pointer ${
                                                                        item.assignee
                                                                            ? "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/25"
                                                                            : "bg-slate-100 dark:bg-neutral-700/60 text-slate-400 dark:text-neutral-400 border-transparent hover:border-slate-300"
                                                                    }`}
                                                                    title="點擊切換負責人"
                                                                >
                                                                    {item.assignee || "認領"}
                                                                </button>
                                                            )}
                                                        {!isPrinting && (
                                                            <button
                                                                type="button"
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    deleteItem(item.id);
                                                                }}
                                                                className="text-slate-400 hover:text-rose-600 p-1 rounded transition-colors"
                                                            >
                                                                <Trash2 size={12} />
                                                            </button>
                                                        )}
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            )}

            {isResetModalOpen && (
                <DeleteModal
                    title={
                        activeGroup
                            ? `重置「${activeGroup.name}」清單`
                            : "重置個人行李清單"
                    }
                    description={
                        activeGroup
                            ? `確定要將「${activeGroup.name}」重置為系統預設項目嗎？目前自訂項目將會被移除。`
                            : "確定要將「個人行李」重置為系統預設項目嗎？自訂新增的個人項目將會被移除（不影響其他分組或全團公用清單）。"
                    }
                    confirmText="確認重置"
                    onCloseClick={() => setIsResetModalOpen(false)}
                    onConfirmClick={handleConfirmReset}
                />
            )}

            <ChecklistGroupModal
                isOpen={isGroupModalOpen}
                mode={groupModalMode}
                initialGroup={editingGroup}
                tripMembers={tripMembers}
                currentUserId={currentUserId}
                onClose={() => setIsGroupModalOpen(false)}
                onSubmit={handleGroupSubmit}
                onDeleteGroup={handleGroupDelete}
            />
        </div>
    );
};

export default ChecklistSection;
