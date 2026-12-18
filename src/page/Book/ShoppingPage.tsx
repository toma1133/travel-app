import React, { useState, useMemo, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useOutletContext, useParams } from "react-router-dom";
import {
    Plus,
    Share2,
    Search,
    Store,
    List,
    Gift,
    MessageSquare,
    SlidersHorizontal,
    Calculator,
    Wrench,
    X,
} from "lucide-react";
import FloatingSpeedDial from "../../components/common/FloatingSpeedDial";
import { useQueryClient } from "@tanstack/react-query";
import useShoppingItems from "../../hooks/shopping/UseShoppingItems";
import useShoppingMutations from "../../hooks/shopping/UseShoppingMutations";
import usePlaces from "../../hooks/place/UsePlaces";
import useTripMembers from "../../hooks/tripMember/UseTripMembers";
import useAuth from "../../hooks/UseAuth";
import { shoppingRepo } from "../../services/repositories/ShoppingRepo";
import SectionHeader from "../../components/common/SectionHeader";
import DeleteModal from "../../components/common/DeleteModal";
import ShoppingCard from "../../components/shopping/ShoppingCard";
import ShoppingStoreGroup from "../../components/shopping/ShoppingStoreGroup";
import ShoppingFilterSheet from "../../components/shopping/ShoppingFilterSheet";
import SwipeableRow from "../../components/common/SwipeableRow";
import ClerkShowModal from "../../components/shopping/ClerkShowModal";
import PriceCompareModal from "../../components/shopping/PriceCompareModal";
import ShoppingItemModal from "../../components/shopping/ShoppingItemModal";
import StoreBatchBuyModal, {
    type BatchItemUpdate,
} from "../../components/shopping/StoreBatchBuyModal";
import RecipientSummaryModal from "../../components/shopping/RecipientSummaryModal";
import ShareShoppingModal from "../../components/shopping/ShareShoppingModal";
import ExportToBudgetModal from "../../components/shopping/ExportToBudgetModal";
import PreviewPlaceModal from "../../components/itinerary/PreviewPlaceModal";
import ClerkPhraseModal from "../../components/shopping/ClerkPhraseModal";
import FloatingCurrencyConverter from "../../components/shopping/FloatingCurrencyConverter";
import TaxFreeCelebration from "../../components/shopping/TaxFreeCelebration";
import { decodeShoppingListFromUrl } from "../../utils/ShoppingShareUtil";
import type BookLayoutContextType from "../../models/types/BookLayoutContextTypes";
import type LayoutContextType from "../../models/types/LayoutContextTypes";
import type { PlaceVM } from "../../models/types/PlaceTypes";
import type {
    ShoppingItemVM,
    ShoppingItemRow,
    ShoppingRecord,
} from "../../models/types/ShoppingTypes";
import type { TripVM } from "../../models/types/TripTypes";

type ShoppingPageProps = {
    isPrinting?: boolean;
    tripDataOverride?: TripVM;
    tripIdOverride?: string;
};

const ShoppingPage = ({
    isPrinting,
    tripDataOverride,
    tripIdOverride,
}: ShoppingPageProps) => {
    const { session } = useAuth();
    const { id: paramsId } = useParams<{ id: string }>();
    const tripId = tripIdOverride || paramsId;
    const contextData = useOutletContext<BookLayoutContextType | null>();
    const tripData = tripDataOverride || contextData?.tripData;
    const { setIsPageLoading } = useOutletContext<LayoutContextType>();
    const queryClient = useQueryClient();

    // React Query & Mutations
    const { data: rawItems = [], isLoading } = useShoppingItems(tripId);
    const { insert, update, remove } = useShoppingMutations();
    const { data: places = [] } = usePlaces(tripId);
    const { data: tripMembers = [] } = useTripMembers(tripId, true);

    // Local UI states
    const [quickAddName, setQuickAddName] = useState("");
    const [searchQuery, setSearchQuery] = useState("");
    const [viewMode, setViewMode] = useState<"store" | "list">("store");
    const [selectedStore, setSelectedStore] = useState("all");
    const [selectedRecipient, setSelectedRecipient] = useState("all");
    const [selectedUser, setSelectedUser] = useState<string>("all");
    const [statusFilter, setStatusFilter] = useState<"all" | "unbought" | "bought">("all");
    const [isFilterSheetOpen, setIsFilterSheetOpen] = useState(false);

    // Tools dropdown menu
    const [isToolsOpen, setIsToolsOpen] = useState(false);
    const [toolsPos, setToolsPos] = useState({ top: 0, left: 0 });
    const toolsBtnRef = useRef<HTMLButtonElement>(null);
    const toolsMenuRef = useRef<HTMLDivElement>(null);

    const [isCurrencyConverterOpen, setIsCurrencyConverterOpen] = useState(false);
    const [isStoreBatchBuyOpen, setIsStoreBatchBuyOpen] = useState(false);
    const [batchBuyStore, setBatchBuyStore] = useState<string>("");
    const [storeThresholds, setStoreThresholds] = useState<Record<string, number>>(() => {
        try {
            if (tripId) {
                const saved = localStorage.getItem(`tax_free_thresholds_${tripId}`);
                if (saved) return JSON.parse(saved);
            }
        } catch {}
        return {};
    });

    // Close tools menu on outside click
    useEffect(() => {
        if (!isToolsOpen) return;
        const handleClose = (e: Event) => {
            if (
                toolsMenuRef.current?.contains(e.target as Node) ||
                toolsBtnRef.current?.contains(e.target as Node)
            ) {
                return;
            }
            setIsToolsOpen(false);
        };
        document.addEventListener("mousedown", handleClose);
        window.addEventListener("scroll", handleClose, true);
        return () => {
            document.removeEventListener("mousedown", handleClose);
            window.removeEventListener("scroll", handleClose, true);
        };
    }, [isToolsOpen]);

    const handleToggleTools = () => {
        if (isToolsOpen) {
            setIsToolsOpen(false);
            return;
        }
        const rect = toolsBtnRef.current?.getBoundingClientRect();
        if (rect) {
            const width = 188;
            setToolsPos({
                top: Math.min(window.innerHeight - 200, rect.bottom + 6),
                left: Math.min(window.innerWidth - width - 12, Math.max(12, rect.right - width)),
            });
        }
        setIsToolsOpen(true);
    };

    // Sync store thresholds from rawItems and localStorage
    useEffect(() => {
        if (!tripId) return;
        setStoreThresholds((prev) => {
            let changed = false;
            const updated = { ...prev };

            try {
                const saved = localStorage.getItem(`tax_free_thresholds_${tripId}`);
                if (saved) {
                    const parsed = JSON.parse(saved);
                    Object.entries(parsed).forEach(([k, v]) => {
                        if (typeof v === "number" && updated[k] === undefined) {
                            updated[k] = v;
                            changed = true;
                        }
                    });
                }
            } catch {}

            rawItems.forEach((item) => {
                const storeName = item.store || "未指定店家";
                if (
                    item.tax_free_threshold !== null &&
                    item.tax_free_threshold !== undefined &&
                    item.tax_free_threshold > 0 &&
                    updated[storeName] === undefined
                ) {
                    updated[storeName] = item.tax_free_threshold;
                    changed = true;
                }
            });
            return changed ? updated : prev;
        });
    }, [tripId, rawItems]);

    const handleUpdateThreshold = async (storeName: string, newThreshold: number) => {
        setStoreThresholds((prev) => ({
            ...prev,
            [storeName]: newThreshold,
        }));
        if (tripId) {
            await shoppingRepo.updateStoreThreshold(tripId, storeName, newThreshold);
            queryClient.invalidateQueries({ queryKey: ["shopping_items", tripId] });
        }
    };

    // Modals
    const [isItemModalOpen, setIsItemModalOpen] = useState(false);
    const [itemModalMode, setItemModalMode] = useState<"create" | "edit">("create");
    const [editingItem, setEditingItem] = useState<ShoppingItemVM | null>(null);

    const [clerkItem, setClerkItem] = useState<ShoppingItemVM | null>(null);
    const [priceCompareItem, setPriceCompareItem] = useState<ShoppingItemVM | null>(null);
    const [isRecipientSummaryOpen, setIsRecipientSummaryOpen] = useState(false);
    const [isShareModalOpen, setIsShareModalOpen] = useState(false);
    const [budgetExportItem, setBudgetExportItem] = useState<ShoppingItemVM | null>(null);
    const [previewPlace, setPreviewPlace] = useState<PlaceVM | null>(null);
    const [isClerkPhraseModalOpen, setIsClerkPhraseModalOpen] = useState(false);

    const [itemToDelete, setItemToDelete] = useState<ShoppingItemVM | null>(null);
    const [budgetSuccessNotice, setBudgetSuccessNotice] = useState("");

    // Page loading sync
    useEffect(() => {
        setIsPageLoading(isLoading);
        return () => setIsPageLoading(false);
    }, [isLoading, setIsPageLoading]);

    // Check for incoming share hash on page load
    useEffect(() => {
        if (window.location.hash.startsWith("#share=")) {
            const hashData = window.location.hash.replace("#share=", "");
            const sharedItems = decodeShoppingListFromUrl(hashData);
            if (sharedItems.length > 0 && tripId) {
                const confirmed = window.confirm(
                    `收到包含 ${sharedItems.length} 項商品的分享清單，是否要將這些商品匯入目前行程中？`
                );
                if (confirmed) {
                    sharedItems.forEach((it) => {
                        insert.mutate({
                            ...it,
                            trip_id: tripId,
                            user_id: session?.user.id || "",
                        });
                    });
                    window.location.hash = "";
                }
            }
        }
    }, [tripId, session, insert]);

    // Group stores with unbought / total counts
    const storeStats = useMemo(() => {
        const map = new Map<string, { total: number; unbought: number; amount: number }>();
        rawItems.forEach((item) => {
            const storeName = item.store || "未指定店家";
            const current = map.get(storeName) || { total: 0, unbought: 0, amount: 0 };
            current.total += 1;
            if (!item.is_completed) current.unbought += 1;

            if (item.records && item.records.length > 0) {
                const itemTotal = item.records.reduce(
                    (s, r) => s + (r.price || 0) * (r.quantity || 0),
                    0
                );
                current.amount += itemTotal;
            }
            map.set(storeName, current);
        });
        return Array.from(map.entries());
    }, [rawItems]);

    const resolveRecipientName = (rec: string, itemUserId?: string | null) => {
        if (rec === "自己") {
            if (session?.user?.id && itemUserId === session.user.id) {
                const myMember = tripMembers.find((m) => m.user_id === session.user.id);
                return myMember?.profiles?.username || myMember?.profiles?.email?.split("@")[0] || "我";
            }
            const creator = tripMembers.find((m) => m.user_id === itemUserId);
            return creator?.profiles?.username || creator?.profiles?.email?.split("@")[0] || "旅伴";
        }
        return rec;
    };

    // Filtered items
    const filteredItems = useMemo(() => {
        return rawItems.filter((item) => {
            if (searchQuery.trim()) {
                const q = searchQuery.toLowerCase();
                const matchName = item.name.toLowerCase().includes(q);
                const matchLocal = item.local_name?.toLowerCase().includes(q) || false;
                const matchStore = item.store?.toLowerCase().includes(q) || false;
                const matchSpecs = item.target_specs?.toLowerCase().includes(q) || false;
                if (!matchName && !matchLocal && !matchStore && !matchSpecs) return false;
            }

            if (selectedStore !== "all") {
                const itemStore = item.store || "未指定店家";
                if (itemStore !== selectedStore) return false;
            }

            if (selectedRecipient !== "all") {
                const rawRecs = item.recipients?.length ? item.recipients : ["自己"];
                const recs = rawRecs.map((r) => resolveRecipientName(r, item.user_id));
                if (!recs.includes(selectedRecipient)) return false;
            }

            if (selectedUser === "me") {
                if (session?.user?.id && item.user_id !== session.user.id) return false;
            } else if (selectedUser !== "all") {
                if (item.user_id !== selectedUser) return false;
            }

            if (statusFilter === "unbought" && item.is_completed) return false;
            if (statusFilter === "bought" && !item.is_completed) return false;

            return true;
        });
    }, [
        rawItems,
        searchQuery,
        selectedStore,
        selectedRecipient,
        selectedUser,
        statusFilter,
        session?.user?.id,
        tripMembers,
    ]);

    const completedCount = rawItems.filter((i) => i.is_completed).length;

    const allStores = useMemo(() => {
        return storeStats.map(([name, stat]) => ({
            name,
            amount: stat.amount,
            total: stat.total,
            unbought: stat.unbought,
            threshold: storeThresholds[name] || 5000,
        }));
    }, [storeStats, storeThresholds]);

    // Grouped items for "store" viewMode
    const groupedByStore = useMemo(() => {
        const groups = new Map<string, ShoppingItemVM[]>();
        filteredItems.forEach((item) => {
            const key = item.store || "未指定店家";
            const list = groups.get(key) || [];
            list.push(item);
            groups.set(key, list);
        });

        return Array.from(groups.entries())
            .map(([storeName, items]) => {
                const unboughtCount = items.filter((i) => !i.is_completed).length;
                const totalAmount = items.reduce((sum, item) => {
                    if (!item.records || item.records.length === 0) return sum;
                    return (
                        sum +
                        item.records.reduce(
                            (s, r) => s + (r.price || 0) * (r.quantity || 0),
                            0
                        )
                    );
                }, 0);
                const linkedPlaceId = items.find((i) => i.place_id)?.place_id || null;
                return {
                    storeName,
                    items,
                    unboughtCount,
                    totalAmount,
                    threshold: storeThresholds[storeName] || 5000,
                    linkedPlaceId,
                };
            })
            .sort((a, b) => {
                // Active stores first, "未指定店家" after named active stores, completed stores at bottom
                const aActive = a.unboughtCount > 0;
                const bActive = b.unboughtCount > 0;
                if (aActive !== bActive) return aActive ? -1 : 1;
                if (a.storeName === "未指定店家") return 1;
                if (b.storeName === "未指定店家") return -1;
                return a.storeName.localeCompare(b.storeName, "zh-Hant");
            });
    }, [filteredItems, storeThresholds]);

    const activeFilterCount =
        (selectedStore !== "all" ? 1 : 0) +
        (selectedRecipient !== "all" ? 1 : 0) +
        (selectedUser !== "all" ? 1 : 0);

    const handleViewPlace = (placeId: string) => {
        const found = places.find((p) => p.id === placeId);
        if (found) setPreviewPlace(found);
    };

    const handleQuickAdd = (e: React.FormEvent) => {
        e.preventDefault();
        const trimmed = quickAddName.trim();
        if (!trimmed || !tripId) return;
        const targetStore =
            selectedStore !== "all" && selectedStore !== "未指定店家"
                ? selectedStore
                : null;
        insert.mutate({
            name: trimmed,
            trip_id: tripId,
            user_id: session?.user.id || "",
            store: targetStore,
            currency: tripData?.settings_config?.localCurrency || "JPY",
            is_completed: false,
            target_quantity: 1,
        });
        setQuickAddName("");
    };

    const handleOpenCreateModal = (prefillData?: Partial<ShoppingItemVM>) => {
        setItemModalMode("create");
        if (prefillData) {
            setEditingItem(prefillData as ShoppingItemVM);
        } else if (selectedStore !== "all" && selectedStore !== "未指定店家") {
            setEditingItem({ store: selectedStore } as ShoppingItemVM);
        } else {
            setEditingItem(null);
        }
        setIsItemModalOpen(true);
    };

    const handleOpenEditModal = (item: ShoppingItemVM) => {
        setItemModalMode("edit");
        setEditingItem(item);
        setIsItemModalOpen(true);
    };

    const handleSubmitItemModal = (payload: Partial<ShoppingItemRow>) => {
        const targetQty = payload.target_quantity ?? 1;
        const currentRecords = payload.records ?? [];
        const totalBought = currentRecords.reduce((s, r) => s + (r.quantity || 0), 0);
        const isCompletedNow = targetQty > 0 ? totalBought >= targetQty : false;

        if (itemModalMode === "create") {
            insert.mutate({
                ...payload,
                name: payload.name || "未命名商品",
                trip_id: tripId || "",
                user_id: session?.user.id || "",
                is_completed: false,
            });
        } else if (payload.id) {
            update.mutate({
                ...payload,
                is_completed: isCompletedNow,
            } as any);
        }
    };

    const handleSaveRecords = (item: ShoppingItemVM, records: ShoppingRecord[]) => {
        const totalBought = records.reduce((s, r) => s + (r.quantity || 0), 0);
        const targetQty = item.target_quantity || 1;
        const isCompletedNow = targetQty > 0 ? totalBought >= targetQty : false;
        update.mutate({
            id: item.id,
            records: records as any,
            is_completed: isCompletedNow,
        });
    };

    const handleUpdateBoughtQty = (item: ShoppingItemVM, newQty: number) => {
        const safeQty = Math.max(0, newQty);
        const targetQty = item.target_quantity || 1;
        const records = item.records || [];

        let nextRecords: ShoppingRecord[] = [];
        if (records.length === 0) {
            if (safeQty > 0) {
                nextRecords = [
                    {
                        id: crypto.randomUUID(),
                        store: item.store || "門市",
                        price: 0,
                        quantity: safeQty,
                        date: new Date().toISOString().split("T")[0],
                    },
                ];
            }
        } else if (records.length === 1) {
            nextRecords = [{ ...records[0], quantity: safeQty }];
        } else {
            const otherTotal = records.slice(1).reduce((s, r) => s + (r.quantity || 0), 0);
            const primaryQty = Math.max(0, safeQty - otherTotal);
            nextRecords = [{ ...records[0], quantity: primaryQty }, ...records.slice(1)];
        }

        const isCompletedNow = targetQty > 0 ? safeQty >= targetQty : false;
        update.mutate({
            id: item.id,
            records: nextRecords as any,
            is_completed: isCompletedNow,
        });
    };

    const handleToggleComplete = (item: ShoppingItemVM, targetCompleted: boolean) => {
        const targetQty = item.target_quantity || 1;
        const records = item.records || [];

        if (!targetCompleted) {
            const nextRecords = records.map((r) => ({ ...r, quantity: 0 }));
            update.mutate({
                id: item.id,
                records: nextRecords as any,
                is_completed: false,
            });
        } else {
            let nextRecords = [...records];
            if (nextRecords.length === 0) {
                nextRecords = [
                    {
                        id: crypto.randomUUID(),
                        store: item.store || "門市",
                        price: 0,
                        quantity: targetQty,
                        date: new Date().toISOString().split("T")[0],
                    },
                ];
            } else {
                nextRecords[0] = { ...nextRecords[0], quantity: targetQty };
            }
            update.mutate({
                id: item.id,
                records: nextRecords as any,
                is_completed: true,
            });
        }
    };

    const getCreatorLabel = (userId?: string | null) => {
        if (!userId) return null;
        if (session?.user?.id && userId === session.user.id) return null;
        const member = tripMembers.find((m) => m.user_id === userId);
        if (member) {
            return member.profiles?.username || member.profiles?.email?.split("@")[0] || "旅伴";
        }
        return "旅伴";
    };

    const handleOpenStoreBatchBuy = (storeName?: string) => {
        const targetStore =
            storeName ||
            (selectedStore !== "all" ? selectedStore : allStores[0]?.name || "未指定店家");
        setBatchBuyStore(targetStore);
        setIsStoreBatchBuyOpen(true);
    };

    const handleSaveStoreBatchBuy = async (updates: BatchItemUpdate[]) => {
        try {
            await Promise.all(
                updates.map((up) => {
                    const original = rawItems.find((it) => it.id === up.id);
                    const records = original?.records || [];
                    let nextRecords: ShoppingRecord[] = [];
                    if (records.length <= 1) {
                        nextRecords = [
                            {
                                id: records[0]?.id || crypto.randomUUID(),
                                store: original?.store || batchBuyStore || "門市",
                                price: up.unit_price,
                                quantity: up.bought_quantity,
                                date: records[0]?.date || new Date().toISOString().split("T")[0],
                            },
                        ];
                    } else {
                        const otherTotal = records.slice(1).reduce((s, r) => s + (r.quantity || 0), 0);
                        const primaryQty = Math.max(0, up.bought_quantity - otherTotal);
                        nextRecords = [
                            {
                                ...records[0],
                                price: up.unit_price,
                                quantity: primaryQty,
                            },
                            ...records.slice(1),
                        ];
                    }

                    return update.mutateAsync({
                        id: up.id,
                        records: nextRecords as any,
                        is_completed: up.is_completed,
                    });
                })
            );
            setBudgetSuccessNotice(`已成功批量儲存 ${updates.length} 項商品的採買數量！`);
            setTimeout(() => setBudgetSuccessNotice(""), 3500);
        } catch (err) {
            console.error("Batch update error:", err);
        }
    };

    const handleExportToBudget = (item: ShoppingItemVM) => {
        setBudgetExportItem(item);
    };

    const handleImportFromShare = (imported: ShoppingItemVM[]) => {
        if (!tripId) return;
        imported.forEach((it) => {
            insert.mutate({
                ...it,
                trip_id: tripId,
                user_id: session?.user.id || "",
            });
        });
    };

    const renderCard = (item: ShoppingItemVM, hideStoreBadge: boolean) => (
        <SwipeableRow
            key={item.id}
            onSwipeRight={() => handleToggleComplete(item, !item.is_completed)}
            rightLabel={item.is_completed ? "設為未購" : "標記已購"}
            onSwipeLeft={() => setItemToDelete(item)}
            leftLabel="刪除商品"
        >
            <ShoppingCard
                item={item}
                tripData={tripData}
                creatorLabel={getCreatorLabel(item.user_id)}
                isSelfItem={!session?.user?.id || item.user_id === session.user.id}
                hideStoreBadge={hideStoreBadge}
                resolveRecipient={(rec) => resolveRecipientName(rec, item.user_id)}
                onToggleComplete={handleToggleComplete}
                onUpdateBoughtQty={handleUpdateBoughtQty}
                onShowToClerk={setClerkItem}
                onOpenPriceCompare={setPriceCompareItem}
                onEdit={handleOpenEditModal}
                onDelete={setItemToDelete}
                onExportToBudget={handleExportToBudget}
                onViewPlace={handleViewPlace}
            />
        </SwipeableRow>
    );

    return (
        <div
            className={`font-[Noto_Sans_TC] h-full text-foreground ${
                tripData?.theme_config?.bg || "bg-background"
            } dark:bg-background overflow-hidden flex flex-col w-full`}
        >
            {/* Pinned Top */}
            <div className="shrink-0 w-full flex flex-col">
                {!isPrinting && (
                    <SectionHeader
                        title="購物清單"
                        subtitle="Shopping & Wishlist"
                        theme={tripData?.theme_config!}
                        hasBackBtn={true}
                    />
                )}

                {budgetSuccessNotice && (
                    <div className="mx-4 sm:mx-6 md:mx-8 mt-2 p-3 rounded-2xl bg-emerald-500 text-white font-bold text-xs shadow-md animate-in fade-in flex items-center justify-between">
                        <span>{budgetSuccessNotice}</span>
                        <button
                            type="button"
                            onClick={() => setBudgetSuccessNotice("")}
                            className="text-white/80 hover:text-white cursor-pointer"
                        >
                            ✕
                        </button>
                    </div>
                )}

                {/* Streamlined 2-Row Top Bar */}
                <div className="px-4 sm:px-6 md:px-8 pt-2.5 pb-2.5 space-y-2 w-full border-b border-border/40 bg-background/60 backdrop-blur-xs">
                    {/* Row 1: Quick Add Bar */}
                    <form onSubmit={handleQuickAdd} className="flex items-center gap-2">
                        <div className="relative flex-1">
                            <Plus
                                size={15}
                                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-primary"
                            />
                            <input
                                type="text"
                                placeholder={
                                    selectedStore !== "all" && selectedStore !== "未指定店家"
                                        ? `在「${selectedStore}」快速新增商品 (按 Enter)...`
                                        : "快速新增商品名稱 (按 Enter 立即加入)..."
                                }
                                value={quickAddName}
                                onChange={(e) => setQuickAddName(e.target.value)}
                                className="w-full pl-9 pr-3 py-2 bg-card border border-border/80 rounded-2xl text-xs text-foreground outline-none shadow-2xs placeholder:text-muted-foreground/50 focus:border-primary/60 focus:ring-2 focus:ring-primary/15 transition-all"
                            />
                        </div>

                        {quickAddName.trim() && (
                            <button
                                type="submit"
                                className="px-3.5 py-2 rounded-2xl bg-primary text-primary-foreground text-xs font-bold hover:opacity-90 active:scale-95 transition-all cursor-pointer shadow-xs shrink-0"
                            >
                                新增
                            </button>
                        )}

                        <button
                            type="button"
                            onClick={() =>
                                handleOpenCreateModal(
                                    quickAddName.trim() ? { name: quickAddName.trim() } : undefined
                                )
                            }
                            className="px-3 py-2 rounded-2xl bg-card border border-border/80 hover:bg-muted text-foreground text-xs font-bold flex items-center gap-1 shrink-0 transition-all cursor-pointer shadow-2xs"
                            title="開啟完整商品編輯表單"
                        >
                            <Plus size={14} className="text-primary" />
                            <span className="hidden sm:inline">完整新增</span>
                        </button>
                    </form>

                    {/* Row 2: Status Tabs + Search + View Toggle + Filter + Tools */}
                    <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
                        {/* Status Filter */}
                        <div className="flex items-center gap-0.5 bg-card border border-border/80 p-0.5 rounded-xl shrink-0 shadow-2xs">
                            <button
                                type="button"
                                onClick={() => setStatusFilter("all")}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                                    statusFilter === "all"
                                        ? "bg-primary text-primary-foreground shadow-2xs"
                                        : "text-muted-foreground hover:text-foreground"
                                }`}
                            >
                                全部 ({rawItems.length})
                            </button>
                            <button
                                type="button"
                                onClick={() => setStatusFilter("unbought")}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                                    statusFilter === "unbought"
                                        ? "bg-rose-500 text-white shadow-2xs"
                                        : "text-muted-foreground hover:text-foreground"
                                }`}
                            >
                                未買 ({rawItems.length - completedCount})
                            </button>
                            <button
                                type="button"
                                onClick={() => setStatusFilter("bought")}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                                    statusFilter === "bought"
                                        ? "bg-emerald-500 text-white shadow-2xs"
                                        : "text-muted-foreground hover:text-foreground"
                                }`}
                            >
                                已買 ({completedCount})
                            </button>
                        </div>

                        {/* Search */}
                        <div className="relative flex-1 min-w-[120px]">
                            <Search
                                size={13}
                                className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                            />
                            <input
                                type="text"
                                placeholder="搜尋品名或店家..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="w-full pl-8 pr-6 py-1.5 bg-card border border-border/80 rounded-xl text-xs text-foreground outline-none placeholder:text-muted-foreground/50"
                            />
                            {searchQuery && (
                                <button
                                    type="button"
                                    onClick={() => setSearchQuery("")}
                                    className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground text-[11px] cursor-pointer"
                                >
                                    ✕
                                </button>
                            )}
                        </div>

                        {/* View Mode Toggle: Store Group (default) vs Flat List */}
                        <div className="flex items-center bg-card border border-border/80 p-0.5 rounded-xl shrink-0">
                            <button
                                type="button"
                                onClick={() => setViewMode("store")}
                                className={`px-2 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-all cursor-pointer ${
                                    viewMode === "store"
                                        ? "bg-foreground text-background shadow-2xs"
                                        : "text-muted-foreground hover:text-foreground"
                                }`}
                                title="依店家分組顯示"
                            >
                                <Store size={12} />
                                <span className="hidden md:inline">店家分組</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setViewMode("list")}
                                className={`px-2 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-all cursor-pointer ${
                                    viewMode === "list"
                                        ? "bg-foreground text-background shadow-2xs"
                                        : "text-muted-foreground hover:text-foreground"
                                }`}
                                title="單純清單檢視"
                            >
                                <List size={12} />
                                <span className="hidden md:inline">清單</span>
                            </button>
                        </div>

                        {/* Filter Sheet Trigger */}
                        <button
                            type="button"
                            onClick={() => setIsFilterSheetOpen(true)}
                            className={`flex items-center gap-1 text-[11px] font-bold px-2.5 py-1.5 rounded-xl border transition-all cursor-pointer shrink-0 ${
                                activeFilterCount > 0
                                    ? "bg-primary/10 text-primary border-primary/30"
                                    : "bg-card text-muted-foreground hover:text-foreground border-border/80"
                            }`}
                            title="篩選店家、旅伴與對象"
                        >
                            <SlidersHorizontal size={13} />
                            <span className="hidden sm:inline">篩選</span>
                            {activeFilterCount > 0 && (
                                <span className="px-1.5 py-0.2 rounded-full bg-primary text-primary-foreground text-[10px] font-mono">
                                    {activeFilterCount}
                                </span>
                            )}
                        </button>

                        {/* Tools Menu Trigger */}
                        <button
                            ref={toolsBtnRef}
                            type="button"
                            onClick={handleToggleTools}
                            className={`flex items-center gap-1 text-[11px] font-bold px-2.5 py-1.5 rounded-xl border transition-all cursor-pointer shrink-0 ${
                                isToolsOpen
                                    ? "bg-primary text-primary-foreground border-primary"
                                    : "bg-card text-muted-foreground hover:text-foreground border-border/80"
                            }`}
                            title="結帳小卡、分送彙總、匯率與分享"
                        >
                            <Wrench size={13} />
                            <span className="hidden sm:inline">工具</span>
                        </button>
                    </div>

                    {/* Conditional Active Filter Chips */}
                    {activeFilterCount > 0 && (
                        <div className="flex items-center gap-1.5 flex-wrap pt-0.5 text-[11px]">
                            {selectedStore !== "all" && (
                                <button
                                    type="button"
                                    onClick={() => setSelectedStore("all")}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 font-bold cursor-pointer"
                                >
                                    <span>🏪 {selectedStore}</span>
                                    <X size={11} />
                                </button>
                            )}
                            {selectedUser !== "all" && (
                                <button
                                    type="button"
                                    onClick={() => setSelectedUser("all")}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-primary/15 text-primary font-bold cursor-pointer"
                                >
                                    <span>
                                        👤{" "}
                                        {selectedUser === "me"
                                            ? "我的清單"
                                            : tripMembers.find((m) => m.user_id === selectedUser)
                                                  ?.profiles?.username || "旅伴"}
                                    </span>
                                    <X size={11} />
                                </button>
                            )}
                            {selectedRecipient !== "all" && (
                                <button
                                    type="button"
                                    onClick={() => setSelectedRecipient("all")}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-pink-500/15 text-pink-600 dark:text-pink-400 font-bold cursor-pointer"
                                >
                                    <span>🎁 {selectedRecipient}</span>
                                    <X size={11} />
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={() => {
                                    setSelectedStore("all");
                                    setSelectedUser("all");
                                    setSelectedRecipient("all");
                                }}
                                className="text-muted-foreground hover:text-foreground font-semibold underline px-1 cursor-pointer"
                            >
                                清除全部
                            </button>
                        </div>
                    )}
                </div>
            </div>

            {/* Scrollable Shopping Content */}
            <div
                data-scroll-container="true"
                className="flex-1 min-h-0 overflow-y-auto no-scrollbar px-4 sm:px-6 md:px-8 py-3.5 pb-28 md:pb-12 w-full"
            >
                {filteredItems.length === 0 ? (
                    <div className="py-16 text-center space-y-3 bg-card/60 rounded-3xl border border-dashed border-border/80">
                        <div className="w-16 h-16 rounded-2xl bg-muted flex items-center justify-center mx-auto text-3xl">
                            🛍️
                        </div>
                        <div className="text-sm font-bold text-foreground">
                            {rawItems.length === 0
                                ? "願望清單目前空空如也"
                                : "沒有符合篩選條件的商品"}
                        </div>
                        <p className="text-xs text-muted-foreground max-w-sm mx-auto">
                            {rawItems.length === 0
                                ? "直接在上方輸入框打字按 Enter，或點擊「完整新增」建立購物清單！"
                                : "嘗試調整搜尋關鍵字、店家或受贈對象篩選條件。"}
                        </p>
                        {rawItems.length === 0 && (
                            <button
                                type="button"
                                onClick={() => handleOpenCreateModal()}
                                className="mt-2 px-4 py-2 rounded-2xl bg-primary text-primary-foreground font-bold text-xs hover:opacity-90 transition-opacity cursor-pointer shadow-xs inline-flex items-center gap-1.5"
                            >
                                <Plus size={15} />
                                <span>新增第一筆商品</span>
                            </button>
                        )}
                    </div>
                ) : viewMode === "store" ? (
                    <div className="space-y-5">
                        {groupedByStore.map((group) => (
                            <ShoppingStoreGroup
                                key={group.storeName}
                                storeName={group.storeName}
                                items={group.items}
                                totalAmount={group.totalAmount}
                                threshold={group.threshold}
                                currency={tripData?.settings_config?.localCurrency || "JPY"}
                                linkedPlaceId={group.linkedPlaceId}
                                onUpdateThreshold={handleUpdateThreshold}
                                onOpenStoreBatchBuy={handleOpenStoreBatchBuy}
                                onQuickAddInStore={(st) =>
                                    handleOpenCreateModal({ store: st })
                                }
                                onViewPlace={handleViewPlace}
                            >
                                {group.items.map((item) => renderCard(item, true))}
                            </ShoppingStoreGroup>
                        ))}
                    </div>
                ) : (
                    <div className="grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3 gap-2.5 sm:gap-3">
                        {filteredItems.map((item) => renderCard(item, false))}
                    </div>
                )}
            </div>

            {/* Tools Portal Menu */}
            {isToolsOpen &&
                createPortal(
                    <div
                        ref={toolsMenuRef}
                        style={{ top: toolsPos.top, left: toolsPos.left }}
                        className="fixed z-[100] w-[188px] rounded-2xl bg-card/98 dark:bg-neutral-900/98 backdrop-blur-xl border border-border shadow-2xl p-1.5 space-y-0.5 text-xs animate-in fade-in zoom-in-95 duration-150"
                    >
                        <button
                            type="button"
                            onClick={() => {
                                setIsToolsOpen(false);
                                setIsClerkPhraseModalOpen(true);
                            }}
                            className="w-full px-2.5 py-2 rounded-xl hover:bg-muted flex items-center gap-2 text-amber-600 dark:text-amber-400 font-semibold cursor-pointer text-left"
                        >
                            <MessageSquare size={14} />
                            <span>結帳會話小卡</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                setIsToolsOpen(false);
                                setIsRecipientSummaryOpen(true);
                            }}
                            className="w-full px-2.5 py-2 rounded-xl hover:bg-muted flex items-center gap-2 text-purple-600 dark:text-purple-400 font-semibold cursor-pointer text-left"
                        >
                            <Gift size={14} />
                            <span>親友分送彙總</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                setIsToolsOpen(false);
                                setIsCurrencyConverterOpen(true);
                            }}
                            className="w-full px-2.5 py-2 rounded-xl hover:bg-muted flex items-center gap-2 text-blue-600 dark:text-blue-400 font-semibold cursor-pointer text-left"
                        >
                            <Calculator size={14} />
                            <span>即時匯率換算</span>
                        </button>
                        <div className="my-1 border-t border-border/60" />
                        <button
                            type="button"
                            onClick={() => {
                                setIsToolsOpen(false);
                                setIsShareModalOpen(true);
                            }}
                            className="w-full px-2.5 py-2 rounded-xl hover:bg-muted flex items-center gap-2 text-foreground font-semibold cursor-pointer text-left"
                        >
                            <Share2 size={14} />
                            <span>分享 / 匯入清單</span>
                        </button>
                    </div>,
                    document.body
                )}

            {/* Filter Sheet Modal */}
            <ShoppingFilterSheet
                isOpen={isFilterSheetOpen}
                onClose={() => setIsFilterSheetOpen(false)}
                items={rawItems}
                stores={allStores}
                tripMembers={tripMembers}
                currentUserId={session?.user?.id}
                selectedStore={selectedStore}
                selectedUser={selectedUser}
                selectedRecipient={selectedRecipient}
                resolveRecipient={(rec, item) => resolveRecipientName(rec, item.user_id)}
                onSelectStore={setSelectedStore}
                onSelectUser={setSelectedUser}
                onSelectRecipient={setSelectedRecipient}
                onResetAll={() => {
                    setSelectedStore("all");
                    setSelectedUser("all");
                    setSelectedRecipient("all");
                }}
                onOpenRecipientSummary={() => setIsRecipientSummaryOpen(true)}
            />

            {/* Modals */}
            <ShoppingItemModal
                key={isItemModalOpen ? editingItem?.id || "create" : "closed"}
                isOpen={isItemModalOpen}
                mode={itemModalMode}
                initialData={editingItem}
                places={places}
                tripMembers={tripMembers}
                currentUserId={session?.user?.id}
                tripData={tripData}
                onClose={() => {
                    setIsItemModalOpen(false);
                    setEditingItem(null);
                }}
                onSubmit={handleSubmitItemModal}
            />

            {clerkItem && (
                <ClerkShowModal
                    item={clerkItem}
                    tripData={tripData}
                    onClose={() => setClerkItem(null)}
                />
            )}

            {priceCompareItem && (
                <PriceCompareModal
                    item={priceCompareItem}
                    tripData={tripData}
                    places={places}
                    onSaveRecords={(records) =>
                        handleSaveRecords(priceCompareItem, records)
                    }
                    onClose={() => setPriceCompareItem(null)}
                />
            )}

            {isRecipientSummaryOpen && (
                <RecipientSummaryModal
                    items={rawItems}
                    tripData={tripData}
                    resolveRecipient={(rec, item) => resolveRecipientName(rec, item.user_id)}
                    onClose={() => setIsRecipientSummaryOpen(false)}
                />
            )}

            {isShareModalOpen && (
                <ShareShoppingModal
                    items={rawItems}
                    tripTitle={tripData?.title}
                    onImportItems={handleImportFromShare}
                    onClose={() => setIsShareModalOpen(false)}
                />
            )}

            {budgetExportItem && (
                <ExportToBudgetModal
                    item={budgetExportItem}
                    tripId={tripId || ""}
                    userId={session?.user.id || ""}
                    tripData={tripData}
                    onClose={() => setBudgetExportItem(null)}
                    onSuccess={() => {
                        setBudgetSuccessNotice(
                            `已成功將「${budgetExportItem.name}」轉入帳本支出紀錄！`
                        );
                        setTimeout(() => setBudgetSuccessNotice(""), 3500);
                    }}
                />
            )}

            {itemToDelete && (
                <DeleteModal
                    title="刪除商品"
                    description={`確定要將「${itemToDelete.name}」從願望清單中移除嗎？此動作無法復原。`}
                    confirmText="確認刪除"
                    onCloseClick={() => setItemToDelete(null)}
                    onConfirmClick={() => {
                        remove.mutate(itemToDelete.id);
                        setItemToDelete(null);
                    }}
                />
            )}

            {isStoreBatchBuyOpen && (
                <StoreBatchBuyModal
                    isOpen={isStoreBatchBuyOpen}
                    storeName={batchBuyStore}
                    allItems={rawItems}
                    storeThresholds={storeThresholds}
                    tripData={tripData}
                    resolveRecipient={(rec, item) => resolveRecipientName(rec, item.user_id)}
                    onClose={() => setIsStoreBatchBuyOpen(false)}
                    onSaveBatch={handleSaveStoreBatchBuy}
                />
            )}

            {previewPlace && (
                <PreviewPlaceModal
                    place={previewPlace}
                    theme={tripData?.theme_config!}
                    onCloseBtnClick={() => setPreviewPlace(null)}
                />
            )}

            <TaxFreeCelebration
                allStores={allStores}
                currency={tripData?.settings_config?.localCurrency || "JPY"}
                onOpenClerkPhrases={() => setIsClerkPhraseModalOpen(true)}
            />

            <FloatingCurrencyConverter
                tripData={tripData}
                isOpen={isCurrencyConverterOpen}
                onOpenChange={setIsCurrencyConverterOpen}
                hideTriggerButtonOnMobile={true}
                onAddToList={(amount, currency) => {
                    const targetStore =
                        selectedStore !== "all" && selectedStore !== "未指定店家"
                            ? selectedStore
                            : "";
                    handleOpenCreateModal({
                        currency,
                        store: targetStore,
                        records: [
                            {
                                id: crypto.randomUUID(),
                                store: targetStore || "門市",
                                price: amount,
                                quantity: 1,
                                date: new Date().toISOString().split("T")[0],
                            },
                        ],
                    });
                }}
            />

            <ClerkPhraseModal
                isOpen={isClerkPhraseModalOpen}
                tripData={tripData}
                onClose={() => setIsClerkPhraseModalOpen(false)}
            />

            <FloatingSpeedDial
                className="md:hidden"
                mainLabel="購物快捷功能"
                themeAccent={
                    typeof tripData?.theme_config?.accent === "string"
                        ? tripData.theme_config.accent
                        : undefined
                }
                actions={[
                    {
                        id: "create-item",
                        label: "完整新增商品",
                        icon: <Plus size={20} />,
                        colorClass: "bg-primary text-primary-foreground",
                        onClick: () => handleOpenCreateModal(),
                    },
                    {
                        id: "currency-calc",
                        label: "即時匯率換算",
                        icon: <Calculator size={18} />,
                        colorClass: "bg-blue-600 text-white",
                        onClick: () => setIsCurrencyConverterOpen(true),
                    },
                ]}
            />
        </div>
    );
};

export default ShoppingPage;
