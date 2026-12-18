import React, { useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import {
    Check,
    Store,
    Sparkles,
    Calculator,
    Edit3,
    Trash2,
    Tag,
    Plus,
    Minus,
    Wallet,
    Volume2,
    MoreHorizontal,
} from "lucide-react";
import type { ShoppingItemVM } from "../../models/types/ShoppingTypes";
import type { TripVM } from "../../models/types/TripTypes";
import {
    getCategoryEmoji,
    getRecipientColorStyle,
} from "../../models/types/ShoppingTypes";
import { detectAutoLanguage } from "./ClerkShowModal";
import { getCurrencySymbol } from "../../utils/CurrencyUtil";
import { GlassCard } from "../ui";
import { hapticFeedback } from "../../utils/HapticUtil";

export type ShoppingCardProps = {
    item: ShoppingItemVM;
    tripData?: TripVM | null;
    creatorLabel?: string | null;
    isSelfItem?: boolean;
    hideStoreBadge?: boolean;
    resolveRecipient?: (rec: string) => string;
    onToggleComplete: (item: ShoppingItemVM, isCompleted: boolean) => void;
    onUpdateBoughtQty?: (item: ShoppingItemVM, newQty: number) => void;
    onShowToClerk: (item: ShoppingItemVM) => void;
    onOpenPriceCompare: (item: ShoppingItemVM) => void;
    onEdit: (item: ShoppingItemVM) => void;
    onDelete: (item: ShoppingItemVM) => void;
    onExportToBudget?: (item: ShoppingItemVM) => void;
    onViewPlace?: (placeId: string) => void;
};

const ShoppingCard: React.FC<ShoppingCardProps> = ({
    item,
    tripData,
    creatorLabel,
    isSelfItem = true,
    hideStoreBadge = false,
    resolveRecipient,
    onToggleComplete,
    onUpdateBoughtQty,
    onShowToClerk,
    onOpenPriceCompare,
    onEdit,
    onDelete,
    onExportToBudget,
    onViewPlace,
}) => {
    const [imgFailed, setImgFailed] = useState(false);
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const [menuPos, setMenuPos] = useState<{ top: number; left: number }>({
        top: 0,
        left: 0,
    });
    const menuBtnRef = useRef<HTMLButtonElement>(null);
    const menuRef = useRef<HTMLDivElement>(null);

    // Close portal menu on outside click or scroll
    useEffect(() => {
        if (!isMenuOpen) return;
        const handleClose = (e: Event) => {
            if (
                menuRef.current?.contains(e.target as Node) ||
                menuBtnRef.current?.contains(e.target as Node)
            ) {
                return;
            }
            setIsMenuOpen(false);
        };
        document.addEventListener("mousedown", handleClose);
        window.addEventListener("scroll", handleClose, true);
        return () => {
            document.removeEventListener("mousedown", handleClose);
            window.removeEventListener("scroll", handleClose, true);
        };
    }, [isMenuOpen]);

    const handleOpenMenu = (e: React.MouseEvent) => {
        e.stopPropagation();
        if (isMenuOpen) {
            setIsMenuOpen(false);
            return;
        }
        const rect = menuBtnRef.current?.getBoundingClientRect();
        if (rect) {
            const menuWidth = 172;
            const left = Math.min(
                window.innerWidth - menuWidth - 12,
                Math.max(12, rect.right - menuWidth)
            );
            const top = Math.min(window.innerHeight - 180, rect.bottom + 6);
            setMenuPos({ top, left });
        }
        setIsMenuOpen(true);
    };

    // Currency calculations
    const itemCurrency =
        item.currency || tripData?.settings_config?.localCurrency || "JPY";
    const localSymbol = getCurrencySymbol(itemCurrency);
    const homeCurrency = tripData?.settings_config?.homeCurrency || "TWD";
    const homeSymbol = getCurrencySymbol(homeCurrency);
    const exchangeRate = tripData?.settings_config?.exchangeRate || 0;
    const tripLocalCurrency = tripData?.settings_config?.localCurrency || "JPY";

    const convertRecordPrice = (price: number, recordCurrency?: string | null) => {
        const fromCur = recordCurrency || itemCurrency;
        if (!price || fromCur === itemCurrency || !exchangeRate || exchangeRate <= 0) {
            return price;
        }
        if (fromCur === tripLocalCurrency && itemCurrency === homeCurrency) {
            return Math.round(price * exchangeRate);
        }
        if (fromCur === homeCurrency && itemCurrency === tripLocalCurrency) {
            return Math.round(price / exchangeRate);
        }
        return price;
    };

    // Quantity & Price
    const targetQty = item.target_quantity || 1;
    const records = item.records || [];
    const boughtQty = records.reduce((s, r) => s + (r.quantity || 0), 0);
    const lowestPrice =
        records.length > 0
            ? Math.min(...records.map((r) => convertRecordPrice(r.price, r.currency)))
            : null;

    const displayBought =
        boughtQty > 0 ? boughtQty : item.is_completed ? targetQty : 0;
    const isFullyBought =
        Boolean(item.is_completed) || (targetQty > 0 && displayBought >= targetQty);

    const hasImage = Boolean(item.image_url && !imgFailed);
    const showQtyStepper = targetQty > 1 || displayBought > 1;

    const rawRecipients = item.recipients?.length ? item.recipients : [];
    const resolvedRecipients = rawRecipients.map((r) =>
        resolveRecipient ? resolveRecipient(r) : r
    );
    const allocations = item.recipient_allocations || {};
    // Only show recipient pills when there are multiple recipients, non-self recipient, or allocation > 1
    const meaningfulRecipients = resolvedRecipients.filter((rec, idx) => {
        const raw = rawRecipients[idx];
        const qty = allocations[rec] || allocations[raw] || 1;
        if (resolvedRecipients.length === 1 && (raw === "自己" || rec === "我") && qty <= 1) {
            return false;
        }
        return true;
    });

    const handleSpeakName = (e: React.MouseEvent) => {
        e.stopPropagation();
        if ("speechSynthesis" in window) {
            window.speechSynthesis.cancel();
            const langKey = detectAutoLanguage(item, tripData);
            const speechLang =
                langKey === "ja"
                    ? "ja-JP"
                    : langKey === "ko"
                    ? "ko-KR"
                    : langKey === "th"
                    ? "th-TH"
                    : langKey === "vi"
                    ? "vi-VN"
                    : langKey === "fr"
                    ? "fr-FR"
                    : "en-US";
            const utterance = new SpeechSynthesisUtterance(
                item.local_name || item.name
            );
            utterance.lang = speechLang;
            utterance.rate = 0.88;
            window.speechSynthesis.speak(utterance);
        }
    };

    const hasSubRow =
        Boolean(item.local_name) ||
        (!hideStoreBadge && Boolean(item.store)) ||
        meaningfulRecipients.length > 0 ||
        (!isSelfItem && Boolean(creatorLabel));

    return (
        <GlassCard
            variant={isFullyBought ? "subtle" : "elevated"}
            rounded="2xl"
            padding="none"
            className={`group transition-all duration-200 ${
                isFullyBought
                    ? "opacity-70 border-emerald-500/25"
                    : "hover:border-primary/40 hover:shadow-md"
            }`}
        >
            <div className="p-3 sm:p-3.5 flex items-center gap-3 min-w-0">
                {/* 1. Checkbox */}
                <button
                    type="button"
                    onClick={(e) => {
                        e.stopPropagation();
                        if (!isFullyBought) hapticFeedback.success();
                        else hapticFeedback.light();
                        onToggleComplete(item, !isFullyBought);
                    }}
                    className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 transition-all cursor-pointer active:scale-90 ${
                        isFullyBought
                            ? "bg-emerald-500 text-white shadow-xs"
                            : "border-2 border-slate-300 dark:border-neutral-600 hover:border-primary bg-white/70 dark:bg-neutral-900/70"
                    }`}
                    title={isFullyBought ? "設為未買" : "標記已買"}
                >
                    {isFullyBought && <Check size={14} className="stroke-[3]" />}
                </button>

                {/* 2. Optional Thumbnail (only when image exists) */}
                {hasImage && (
                    <div
                        onClick={(e) => {
                            e.stopPropagation();
                            onShowToClerk(item);
                        }}
                        className="w-12 h-12 rounded-xl overflow-hidden shrink-0 border border-black/10 dark:border-white/10 bg-muted cursor-pointer"
                        title="點擊放大給店員看"
                    >
                        <img
                            src={item.image_url!}
                            alt={item.name}
                            className={`w-full h-full object-cover ${
                                isFullyBought ? "grayscale" : ""
                            }`}
                            onError={() => setImgFailed(true)}
                        />
                    </div>
                )}

                {/* 3. Main Info (Click to Edit) */}
                <div
                    onClick={() => onEdit(item)}
                    className="flex-1 min-w-0 cursor-pointer space-y-0.5"
                >
                    <div className="flex items-center gap-1.5 min-w-0">
                        {!hasImage && (
                            <span className="text-sm shrink-0">
                                {getCategoryEmoji(item.category)}
                            </span>
                        )}
                        <h4
                            className={`text-sm font-bold text-foreground truncate ${
                                isFullyBought ? "line-through text-muted-foreground" : ""
                            }`}
                            title={item.name}
                        >
                            {item.name}
                        </h4>
                        {item.target_specs && (
                            <span className="hidden sm:inline-flex items-center gap-0.5 text-[10px] font-medium text-muted-foreground bg-muted/70 px-1.5 py-0.5 rounded-md truncate max-w-[120px] shrink-0">
                                <Tag size={9} className="text-amber-500 shrink-0" />
                                <span className="truncate">{item.target_specs}</span>
                            </span>
                        )}
                    </div>

                    {hasSubRow && (
                        <div className="flex items-center gap-1.5 flex-wrap text-[11px]">
                            {item.local_name && (
                                <span className="inline-flex items-center gap-0.5 text-rose-600 dark:text-rose-400 font-bold truncate max-w-[180px]">
                                    <span
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            onShowToClerk(item);
                                        }}
                                        className="truncate hover:underline"
                                    >
                                        {item.local_name}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={handleSpeakName}
                                        className="p-0.5 rounded hover:bg-rose-500/10 cursor-pointer shrink-0"
                                        title="播放發音"
                                    >
                                        <Volume2 size={11} />
                                    </button>
                                </span>
                            )}

                            {!hideStoreBadge && item.store && (
                                <button
                                    type="button"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        if (item.place_id && onViewPlace) {
                                            onViewPlace(item.place_id);
                                        }
                                    }}
                                    className={`inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded-md border truncate max-w-[120px] ${
                                        item.place_id
                                            ? "bg-primary/10 text-primary border-primary/25 cursor-pointer"
                                            : "bg-muted/60 text-muted-foreground border-border/60"
                                    }`}
                                >
                                    <Store size={10} className="shrink-0" />
                                    <span className="truncate">{item.store}</span>
                                </button>
                            )}

                            {meaningfulRecipients.map((rec) => {
                                const style = getRecipientColorStyle(rec);
                                const q = allocations[rec] || allocations["自己"];
                                return (
                                    <span
                                        key={rec}
                                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full border ${style.bg} shrink-0`}
                                    >
                                        {rec}
                                        {q && q > 1 ? ` ×${q}` : ""}
                                    </span>
                                );
                            })}

                            {!isSelfItem && creatorLabel && (
                                <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-md bg-muted/60 text-muted-foreground">
                                    {creatorLabel}
                                </span>
                            )}
                        </div>
                    )}
                </div>

                {/* 4. Right Controls: Price + Conditional Stepper + Clerk + More */}
                <div className="flex items-center gap-1.5 shrink-0">
                    {/* Price */}
                    {lowestPrice !== null && lowestPrice > 0 && (
                        <div className="text-right pr-1 hidden xs:block sm:block">
                            <div className="text-xs font-mono font-black text-emerald-600 dark:text-emerald-400">
                                {localSymbol}{lowestPrice.toLocaleString()}
                            </div>
                            {exchangeRate > 0 &&
                                itemCurrency.toUpperCase() !== homeCurrency.toUpperCase() && (
                                    <div className="text-[9px] font-mono text-muted-foreground leading-none">
                                        ≈{homeSymbol}
                                        {Math.round(lowestPrice * exchangeRate).toLocaleString()}
                                    </div>
                                )}
                        </div>
                    )}

                    {/* Stepper ONLY when targetQty > 1 */}
                    {showQtyStepper && onUpdateBoughtQty && (
                        <div
                            onClick={(e) => e.stopPropagation()}
                            className="flex items-center rounded-lg bg-emerald-500/10 border border-emerald-500/25 p-0.5 text-emerald-800 dark:text-emerald-300"
                        >
                            <button
                                type="button"
                                disabled={displayBought <= 0}
                                onClick={() => {
                                    hapticFeedback.selection();
                                    onUpdateBoughtQty(item, Math.max(0, displayBought - 1));
                                }}
                                className="w-5 h-5 rounded flex items-center justify-center hover:bg-emerald-500/20 disabled:opacity-30 cursor-pointer"
                            >
                                <Minus size={11} />
                            </button>
                            <span className="px-1.5 text-[11px] font-mono font-bold">
                                {displayBought}/{targetQty}
                            </span>
                            <button
                                type="button"
                                onClick={() => {
                                    hapticFeedback.selection();
                                    onUpdateBoughtQty(item, displayBought + 1);
                                }}
                                className="w-5 h-5 rounded flex items-center justify-center hover:bg-emerald-500/20 cursor-pointer"
                            >
                                <Plus size={11} />
                            </button>
                        </div>
                    )}

                    {/* Clerk Show Button */}
                    <button
                        type="button"
                        onClick={(e) => {
                            e.stopPropagation();
                            hapticFeedback.medium();
                            onShowToClerk(item);
                        }}
                        className={`p-1.5 rounded-xl transition-colors cursor-pointer ${
                            item.local_name || item.image_url
                                ? "bg-rose-500/10 text-rose-600 dark:text-rose-400 hover:bg-rose-500/20"
                                : "text-muted-foreground hover:text-foreground hover:bg-muted"
                        }`}
                        title="向店員展示大圖與外文名稱"
                    >
                        <Sparkles size={14} />
                    </button>

                    {/* More Menu Button */}
                    <button
                        ref={menuBtnRef}
                        type="button"
                        onClick={handleOpenMenu}
                        className="p-1.5 rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
                        title="更多操作"
                    >
                        <MoreHorizontal size={15} />
                    </button>
                </div>
            </div>

            {/* Portal Dropdown Menu (avoids SwipeableRow overflow-hidden clipping) */}
            {isMenuOpen &&
                createPortal(
                    <div
                        ref={menuRef}
                        style={{ top: menuPos.top, left: menuPos.left }}
                        className="fixed z-[100] w-[172px] rounded-2xl bg-card/98 dark:bg-neutral-900/98 backdrop-blur-xl border border-border shadow-2xl p-1.5 space-y-0.5 text-xs animate-in fade-in zoom-in-95 duration-150"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <button
                            type="button"
                            onClick={() => {
                                setIsMenuOpen(false);
                                onEdit(item);
                            }}
                            className="w-full px-2.5 py-2 rounded-xl hover:bg-muted flex items-center gap-2 text-foreground font-semibold cursor-pointer text-left"
                        >
                            <Edit3 size={13} className="text-muted-foreground" />
                            <span>編輯商品詳情</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                setIsMenuOpen(false);
                                onOpenPriceCompare(item);
                            }}
                            className="w-full px-2.5 py-2 rounded-xl hover:bg-muted flex items-center gap-2 text-foreground font-semibold cursor-pointer text-left"
                        >
                            <Calculator size={13} className="text-blue-500" />
                            <span>門市比價 ({records.length})</span>
                        </button>
                        {onExportToBudget && (
                            <button
                                type="button"
                                onClick={() => {
                                    setIsMenuOpen(false);
                                    onExportToBudget(item);
                                }}
                                className="w-full px-2.5 py-2 rounded-xl hover:bg-muted flex items-center gap-2 text-emerald-600 dark:text-emerald-400 font-semibold cursor-pointer text-left"
                            >
                                <Wallet size={13} />
                                <span>轉入記帳本</span>
                            </button>
                        )}
                        <div className="my-1 border-t border-border/60" />
                        <button
                            type="button"
                            onClick={() => {
                                setIsMenuOpen(false);
                                hapticFeedback.warning();
                                onDelete(item);
                            }}
                            className="w-full px-2.5 py-2 rounded-xl hover:bg-rose-500/10 flex items-center gap-2 text-rose-600 dark:text-rose-400 font-semibold cursor-pointer text-left"
                        >
                            <Trash2 size={13} />
                            <span>刪除商品</span>
                        </button>
                    </div>,
                    document.body
                )}
        </GlassCard>
    );
};

export default ShoppingCard;
