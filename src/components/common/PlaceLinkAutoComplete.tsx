import React, {
    useState,
    useEffect,
    useRef,
    ChangeEventHandler,
    ChangeEvent,
    useMemo,
    useId,
} from "react";
import { createPortal } from "react-dom";
import { Search, MapPin, XCircle, Loader2, Check } from "lucide-react";
import usePlaces from "../../hooks/place/UsePlaces";
import { useFloatingDropdown } from "../../hooks/UseFloatingDropdown";
import type { PlaceVM } from "../../models/types/PlaceTypes";

type PlaceLinkAutocompleteProps = {
    tripId?: string;
    name: string;
    value: string;
    onChange: ChangeEventHandler<HTMLInputElement>;
    onPlaceSelect?: (place: PlaceVM) => void;
    placeholder?: string;
};

const isStayPlace = (place: PlaceVM) => place.type === "hotel" || place.type === "stay";

const PlaceLinkAutocomplete: React.FC<PlaceLinkAutocompleteProps> = ({
    tripId,
    name,
    value,
    onChange,
    onPlaceSelect,
    placeholder = "搜尋並選擇地點（優先顯示住宿）...",
}) => {
    const [searchTerm, setSearchTerm] = useState("");
    const [isOpen, setIsOpen] = useState(false);
    const wrapperRef = useRef<HTMLDivElement>(null);
    const inputWrapperRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const menuRef = useRef<HTMLDivElement>(null);
    const menuId = useId();

    const { data: allPlaces = [], isLoading } = usePlaces(tripId);

    const sortedPlaces = useMemo(() => {
        if (!Array.isArray(allPlaces) || allPlaces.length === 0) return [];
        const stays: PlaceVM[] = [];
        const others: PlaceVM[] = [];
        for (const place of allPlaces) {
            if (isStayPlace(place)) stays.push(place);
            else others.push(place);
        }
        return [...stays, ...others];
    }, [allPlaces]);

    // 找出目前已選中的地點資訊 (用於顯示已連結資訊)
    const selectedPlace = useMemo(
        () => sortedPlaces.find((p) => p.id === value) || null,
        [sortedPlaces, value]
    );

    // 判斷目前顯示的建議列表（打開時若無搜尋字或字面等於已選名稱，直接顯示全部並優先列出住宿）
    const suggestions = useMemo(() => {
        const trimmed = searchTerm.trim();
        if (!trimmed || (selectedPlace && trimmed === selectedPlace.name)) {
            return sortedPlaces;
        }

        const lowerTerm = trimmed.toLowerCase();
        return sortedPlaces.filter((place) => {
            return (
                place.name.toLowerCase().includes(lowerTerm) ||
                place.eng_name?.toLowerCase().includes(lowerTerm) ||
                place.info?.native_name?.toLowerCase().includes(lowerTerm) ||
                place.info?.loc?.toLowerCase().includes(lowerTerm) ||
                place.id.toLowerCase().includes(lowerTerm)
            );
        });
    }, [sortedPlaces, searchTerm, selectedPlace]);

    const showMenu = isOpen && (suggestions.length > 0 || (Boolean(searchTerm.trim()) && !isLoading));

    const menuPosition = useFloatingDropdown({
        isOpen: showMenu,
        triggerRef: inputWrapperRef,
        preferredHeight: 260,
        minWidth: 260,
    });

    // 處理點擊外部關閉下拉選單
    useEffect(() => {
        if (!isOpen) return;
        const handleClickOutside = (event: PointerEvent) => {
            const target = event.target as Node;
            if (
                wrapperRef.current &&
                !wrapperRef.current.contains(target) &&
                !menuRef.current?.contains(target)
            ) {
                setIsOpen(false);
                setSearchTerm(selectedPlace?.name || "");
            }
        };
        document.addEventListener("pointerdown", handleClickOutside);
        return () => document.removeEventListener("pointerdown", handleClickOutside);
    }, [isOpen, selectedPlace]);

    // 按下 Escape 關閉
    useEffect(() => {
        if (!isOpen) return;
        const handleEscape = (event: KeyboardEvent) => {
            if (event.key !== "Escape") return;
            event.preventDefault();
            event.stopImmediatePropagation();
            setIsOpen(false);
            setSearchTerm(selectedPlace?.name || "");
            inputRef.current?.blur();
        };
        window.addEventListener("keydown", handleEscape, true);
        return () => window.removeEventListener("keydown", handleEscape, true);
    }, [isOpen, selectedPlace]);

    // 當外部傳入的 value (link_id) 改變，或地點資料載入完成時，同步輸入框顯示名稱
    useEffect(() => {
        if (value && sortedPlaces.length > 0) {
            const found = sortedPlaces.find((p) => p.id === value);
            setSearchTerm(found ? found.name : value);
        } else if (!value) {
            setSearchTerm("");
        }
    }, [value, sortedPlaces]);

    const createSyntheticEvent = (newValue: string) => {
        return {
            target: {
                name,
                value: newValue,
            },
            currentTarget: {
                name,
                value: newValue,
            },
        } as unknown as ChangeEvent<HTMLInputElement>;
    };

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setSearchTerm(e.target.value);
        setIsOpen(true);
    };

    const handleSelectPlace = (place: PlaceVM) => {
        onChange(createSyntheticEvent(place.id));
        setSearchTerm(place.name);
        setIsOpen(false);
        if (onPlaceSelect) onPlaceSelect(place);
    };

    const handleClear = () => {
        setSearchTerm("");
        onChange(createSyntheticEvent(""));
        setIsOpen(false);
    };

    return (
        <div className="relative" ref={wrapperRef}>
            <input type="hidden" name={name} value={value || ""} />
            <div ref={inputWrapperRef} className="relative flex items-center">
                <Search
                    size={14}
                    className="absolute left-2.5 text-muted-foreground/70 pointer-events-none"
                />
                <input
                    ref={inputRef}
                    id={name}
                    type="text"
                    role="combobox"
                    aria-expanded={showMenu}
                    aria-controls={showMenu ? menuId : undefined}
                    aria-autocomplete="list"
                    value={searchTerm}
                    onChange={handleInputChange}
                    onFocus={() => {
                        setIsOpen(true);
                        inputWrapperRef.current?.scrollIntoView({ block: "nearest" });
                    }}
                    placeholder={placeholder}
                    className="w-full bg-muted/40 border border-border/80 rounded-xl py-2 pl-8 pr-8 text-xs text-foreground placeholder:text-muted-foreground/50 outline-none transition-colors focus:border-primary focus:ring-1 focus:ring-primary/30"
                    autoComplete="off"
                />

                <div className="absolute right-2.5 flex items-center text-muted-foreground">
                    {isLoading ? (
                        <Loader2 size={15} className="animate-spin" />
                    ) : searchTerm || value ? (
                        <button
                            type="button"
                            onClick={handleClear}
                            className="hover:text-rose-500 transition-colors cursor-pointer"
                            title="清除連結地點"
                        >
                            <XCircle size={15} />
                        </button>
                    ) : null}
                </div>
            </div>

            {selectedPlace && (
                <div className="mt-2 text-xs bg-blue-500/10 text-blue-700 dark:text-blue-300 px-2.5 py-1.5 rounded-xl flex items-center gap-2 border border-blue-500/20">
                    <MapPin size={12} className="shrink-0" />
                    <div className="min-w-0 truncate">
                        <span className="font-bold mr-1">已連結:</span>
                        <span>{selectedPlace.name}</span>
                        {selectedPlace.info?.loc && (
                            <span className="text-[11px] opacity-75 ml-1.5">
                                · {selectedPlace.info.loc}
                            </span>
                        )}
                    </div>
                </div>
            )}

            {showMenu &&
                createPortal(
                    <div
                        ref={menuRef}
                        id={menuId}
                        role="listbox"
                        aria-label="地點清單"
                        style={{
                            position: "fixed",
                            top: menuPosition.top,
                            bottom: menuPosition.bottom,
                            left: menuPosition.left,
                            width: menuPosition.width,
                            maxHeight: menuPosition.maxHeight,
                        }}
                        className="z-[9999] bg-card text-card-foreground border border-border rounded-2xl shadow-xl overflow-y-auto no-scrollbar p-1.5 font-[Noto_Sans_TC]"
                    >
                        {suggestions.length > 0 ? (
                            <ul className="space-y-0.5">
                                {suggestions.map((place) => {
                                    const isSelected = place.id === value;
                                    const stay = isStayPlace(place);
                                    const secondary = place.info?.loc || place.eng_name || "";
                                    return (
                                        <li key={place.id}>
                                            <button
                                                type="button"
                                                role="option"
                                                aria-selected={isSelected}
                                                onClick={() => handleSelectPlace(place)}
                                                className={`w-full px-3 py-2 rounded-xl flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                                                    isSelected
                                                        ? "bg-primary/15 text-primary"
                                                        : "hover:bg-muted text-foreground"
                                                }`}
                                            >
                                                <div className="min-w-0 flex-1">
                                                    <div className="flex items-center gap-1.5">
                                                        <span className="text-xs font-bold truncate">
                                                            {place.name}
                                                        </span>
                                                        {stay && (
                                                            <span className="text-[10px] px-1.5 py-0.2 rounded-md bg-blue-500/15 text-blue-600 dark:text-blue-400 font-bold shrink-0">
                                                                住宿
                                                            </span>
                                                        )}
                                                    </div>
                                                    {secondary && (
                                                        <div className="text-[11px] text-muted-foreground truncate mt-0.5">
                                                            {secondary}
                                                        </div>
                                                    )}
                                                </div>
                                                {isSelected && (
                                                    <Check size={14} className="text-primary shrink-0" />
                                                )}
                                            </button>
                                        </li>
                                    );
                                })}
                            </ul>
                        ) : (
                            <div className="p-3 text-center text-xs text-muted-foreground">
                                找不到相關地點
                            </div>
                        )}
                    </div>,
                    document.body
                )}
        </div>
    );
};

export default PlaceLinkAutocomplete;
