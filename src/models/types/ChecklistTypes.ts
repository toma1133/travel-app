import type { Tables, TablesInsert, TablesUpdate } from "./DatabaseTypes";

export type ChecklistCategory = "documents" | "electronics" | "clothing" | "medicine" | "other";
export type ChecklistScope = "personal" | "group" | "shared";
export const GROUP_META_CATEGORY = "_group_meta" as const;

export type ChecklistItemRow = Tables<"checklist_items">;
export type ChecklistItemRowInsert = TablesInsert<"checklist_items">;
export type ChecklistItemRowUpdate = TablesUpdate<"checklist_items"> & { id: string };

export type ChecklistItem = {
    id: string;
    tripId?: string;
    userId?: string;
    scope: ChecklistScope;
    groupId?: string;
    groupName?: string;
    memberIds?: string[];
    isGroupMeta?: boolean;
    category: ChecklistCategory;
    title: string;
    isCompleted: boolean;
    assignee?: string;
    sortOrder?: number;
};

export type ChecklistGroup = {
    groupId: string;
    name: string;
    memberIds: string[];
    items: ChecklistItem[];
    completedCount: number;
};

export const CHECKLIST_CATEGORIES: { id: ChecklistCategory; label: string; icon: string }[] = [
    { id: "documents", label: "重要證件與卡片", icon: "🪪" },
    { id: "electronics", label: "3C 與充電設備", icon: "🔌" },
    { id: "clothing", label: "衣物與個人用品", icon: "👕" },
    { id: "medicine", label: "常備藥品與防疫", icon: "💊" },
    { id: "other", label: "其他雜項", icon: "🧳" },
];

export const DEFAULT_CHECKLIST_ITEMS: Omit<ChecklistItem, "id" | "scope">[] = [
    { category: "documents", title: "護照 (效期6個月以上)", isCompleted: false },
    { category: "documents", title: "身分證 / 駕照 / 國際駕照", isCompleted: false },
    { category: "documents", title: "外幣現金 / 信用卡", isCompleted: false },
    { category: "documents", title: "機票 / 飯店預訂憑證影本", isCompleted: false },

    { category: "electronics", title: "手機與充電線", isCompleted: false },
    { category: "electronics", title: "行動電源 (需隨身攜帶)", isCompleted: false },
    { category: "electronics", title: "萬國轉接頭 / 變壓器", isCompleted: false },
    { category: "electronics", title: "網卡 / Wi-Fi 分享器", isCompleted: false },

    { category: "clothing", title: "換洗衣物與內著", isCompleted: false },
    { category: "clothing", title: "舒適走路鞋 / 拖鞋", isCompleted: false },
    { category: "clothing", title: "雨傘 / 折疊雨具", isCompleted: false },

    { category: "medicine", title: "個人常用藥 / 腸胃藥 / 止痛藥", isCompleted: false },
    { category: "medicine", title: "口罩 / 綠油精 / 貼布", isCompleted: false },
];

export const SHARED_CHECKLIST_SUGGESTIONS: { category: ChecklistCategory; title: string }[] = [
    { category: "electronics", title: "Wi-Fi 分享器 / 漫遊裝置" },
    { category: "electronics", title: "多孔延長線 / 轉接頭" },
    { category: "medicine", title: "公用常備急救包" },
    { category: "other", title: "相機腳架 / 自拍棒" },
];

const VALID_CATEGORIES = new Set<string>(["documents", "electronics", "clothing", "medicine", "other"]);

export function toChecklistItemVM(row: ChecklistItemRow): ChecklistItem {
    const category: ChecklistCategory = VALID_CATEGORIES.has(row.category)
        ? (row.category as ChecklistCategory)
        : "other";
    const scope: ChecklistScope =
        row.scope === "shared"
            ? "shared"
            : row.scope === "group"
            ? "group"
            : "personal";
    return {
        id: row.id,
        tripId: row.trip_id,
        userId: row.user_id,
        scope,
        groupId: row.group_id ?? undefined,
        groupName: row.group_name ?? undefined,
        memberIds: Array.isArray(row.member_ids) ? row.member_ids : undefined,
        isGroupMeta: row.category === GROUP_META_CATEGORY,
        category,
        title: row.title,
        isCompleted: Boolean(row.is_completed),
        assignee: row.assignee ?? undefined,
        sortOrder: row.sort_order ?? 0,
    };
}

export function toChecklistItemInsert(params: {
    id?: string;
    tripId: string;
    userId: string;
    scope: ChecklistScope;
    groupId?: string | null;
    groupName?: string | null;
    memberIds?: string[];
    category: ChecklistCategory | typeof GROUP_META_CATEGORY;
    title: string;
    isCompleted?: boolean;
    assignee?: string | null;
    sortOrder?: number;
}): ChecklistItemRowInsert {
    return {
        id: params.id || crypto.randomUUID(),
        trip_id: params.tripId,
        user_id: params.userId,
        scope: params.scope,
        group_id: params.groupId ?? null,
        group_name: params.groupName ?? null,
        member_ids: params.memberIds ?? [],
        category: params.category,
        title: params.title,
        is_completed: params.isCompleted ?? false,
        assignee: params.assignee ?? null,
        sort_order: params.sortOrder ?? 0,
    };
}
