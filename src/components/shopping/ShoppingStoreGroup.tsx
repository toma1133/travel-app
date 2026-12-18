import React, { useState } from "react";
import {
    ChevronDown,
    ChevronRight,
    Store,
    Plus,
    ShoppingCart,
    Sparkles,
    MapPin,
    Settings2,
} from "lucide-react";
import { getCurrencySymbol } from "../../utils/CurrencyUtil";
import type { ShoppingItemVM } from "../../models/types/ShoppingTypes";

export interface ShoppingStoreGroupProps {
    storeName: string;
    items: ShoppingItemVM[];
    totalAmount: number;
    threshold: number;
    currency: string;
    linkedPlaceId?: string | null;
    onUpdateThreshold: (storeName: string, newThreshold: number) => void;
    onOpenStoreBatchBuy: (storeName: string) => void;
    onQuickAddInStore: (storeName: string) => void;
    onViewPlace?: (placeId: string) => void;
    children: React.ReactNode;
}

export const ShoppingStoreGroup: React.FC<ShoppingStoreGroupProps> = ({
    storeName,
    items,
    totalAmount,
    threshold,
    currency,
    linkedPlaceId,
    onUpdateThreshold,
    onOpenStoreBatchBuy,
    onQuickAddInStore,
    onViewPlace,
    children,
}) => {
    const [isCollapsed, setIsCollapsed] = useState(false);
    const [isEditingThreshold, setIsEditingThreshold] = useState(false);
    const [thresholdInput, setThresholdInput] = useState(threshold.toString());

    const isUnspecified = storeName === "未指定店家";
    const boughtCount = items.filter((i) => i.is_completed).length;
    const unboughtCount = items.length - boughtCount;
    const symbol = getCurrencySymbol(currency);

    const isQualified = threshold > 0 && totalAmount >= threshold;
    const diff = Math.max(0, threshold - totalAmount);
    const percent = threshold > 0 ? Math.min(100, Math.round((totalAmount / threshold) * 100)) : 0;

    const handleSaveThreshold = (e: React.FormEvent) => {
        e.preventDefault();
        const num = parseFloat(thresholdInput);
        if (!isNaN(num) && num > 0) {
            onUpdateThreshold(storeName, num);
        }
        setIsEditingThreshold(false);
    };

    return (
        <section className="space-y-2.5">
            {/* Compact Store Header */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-card/90 dark:bg-neutral-900/80 border border-border/80 shadow-2xs backdrop-blur-md">
                {/* Left: Collapse + Store Name + Count */}
                <div className="flex items-center gap-2 min-w-0">
                    <button
                        type="button"
                        onClick={() => setIsCollapsed(!isCollapsed)}
                        className="flex items-center gap-1.5 text-left min-w-0 cursor-pointer group"
                    >
                        <span className="text-muted-foreground group-hover:text-foreground transition-colors">
                            {isCollapsed ? <ChevronRight size={15} /> : <ChevronDown size={15} />}
                        </span>
                        <Store
                            size={14}
                            className={isUnspecified ? "text-muted-foreground shrink-0" : "text-primary shrink-0"}
                        />
                        <h3 className="text-xs sm:text-sm font-black text-foreground truncate max-w-[160px] sm:max-w-[260px]">
                            {storeName}
                        </h3>
                        <span className="text-[11px] font-mono font-bold px-1.5 py-0.5 rounded-full bg-muted text-muted-foreground shrink-0">
                            {boughtCount}/{items.length}
                        </span>
                    </button>

                    {linkedPlaceId && onViewPlace && (
                        <button
                            type="button"
                            onClick={() => onViewPlace(linkedPlaceId)}
                            className="p-1 rounded-lg text-primary hover:bg-primary/10 transition-colors cursor-pointer shrink-0"
                            title="查看關聯行程地標"
                        >
                            <MapPin size={13} />
                        </button>
                    )}
                </div>

                {/* Right: Inline Tax-Free Progress + Quick Store Actions */}
                <div className="flex items-center gap-2 flex-wrap justify-end ml-auto">
                    {!isUnspecified && (
                        isEditingThreshold ? (
                            <form
                                onSubmit={handleSaveThreshold}
                                className="flex items-center gap-1"
                            >
                                <span className="text-[10px] text-muted-foreground">門檻</span>
                                <input
                                    type="number"
                                    value={thresholdInput}
                                    onChange={(e) => setThresholdInput(e.target.value)}
                                    className="w-16 px-1.5 py-0.5 rounded-lg border border-border text-[11px] font-mono bg-background text-foreground outline-none"
                                    autoFocus
                                />
                                <button
                                    type="submit"
                                    className="px-2 py-0.5 rounded-lg bg-primary text-primary-foreground text-[10px] font-bold cursor-pointer"
                                >
                                    儲存
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setIsEditingThreshold(false)}
                                    className="px-1 text-[10px] text-muted-foreground hover:text-foreground cursor-pointer"
                                >
                                    ✕
                                </button>
                            </form>
                        ) : (
                            <button
                                type="button"
                                onClick={() => {
                                    setThresholdInput(threshold.toString());
                                    setIsEditingThreshold(true);
                                }}
                                className={`flex items-center gap-1.5 px-2 py-1 rounded-xl text-[11px] font-bold border transition-colors cursor-pointer ${
                                    isQualified
                                        ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/25"
                                        : "bg-muted/50 text-muted-foreground hover:text-foreground border-border/60"
                                }`}
                                title="點擊修改此店免稅門檻"
                            >
                                {isQualified ? (
                                    <>
                                        <Sparkles size={11} className="text-amber-500 shrink-0" />
                                        <span>
                                            已達免稅 ({symbol}{totalAmount.toLocaleString()})
                                        </span>
                                    </>
                                ) : totalAmount > 0 ? (
                                    <>
                                        <span className="font-mono">
                                            {symbol}{totalAmount.toLocaleString()} · 差 {symbol}{diff.toLocaleString()} 免稅
                                        </span>
                                        <span className="hidden sm:inline-block w-12 h-1.5 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                                            <span
                                                className="block h-full bg-primary rounded-full transition-all duration-300"
                                                style={{ width: `${percent}%` }}
                                            />
                                        </span>
                                    </>
                                ) : (
                                    <>
                                        <Settings2 size={11} />
                                        <span className="font-mono">
                                            免稅門檻 {symbol}{threshold.toLocaleString()}
                                        </span>
                                    </>
                                )}
                            </button>
                        )
                    )}

                    {/* Add item to this store */}
                    {!isUnspecified && (
                        <button
                            type="button"
                            onClick={() => onQuickAddInStore(storeName)}
                            className="p-1.5 rounded-xl bg-muted/60 hover:bg-muted text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                            title={`在「${storeName}」新增商品`}
                        >
                            <Plus size={14} />
                        </button>
                    )}

                    {/* Store Batch Checkout */}
                    {unboughtCount > 0 && (
                        <button
                            type="button"
                            onClick={() => onOpenStoreBatchBuy(storeName)}
                            className="px-2.5 py-1 rounded-xl bg-primary/10 hover:bg-primary/20 text-primary border border-primary/20 font-bold text-[11px] flex items-center gap-1 cursor-pointer transition-all active:scale-95"
                            title="一次填寫此店未購商品的價格與數量"
                        >
                            <ShoppingCart size={12} />
                            <span>批次結帳</span>
                        </button>
                    )}
                </div>
            </div>

            {/* Items List */}
            {!isCollapsed && (
                <div className="grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3 gap-2.5 sm:gap-3">
                    {children}
                </div>
            )}
        </section>
    );
};

export default ShoppingStoreGroup;
