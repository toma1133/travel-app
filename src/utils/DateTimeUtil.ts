/** Calendar dates stay date-only; actual instants are stored as ISO UTC timestamps. */
export const getBrowserTimeZone = (): string => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

const formatters = new Map<string, Intl.DateTimeFormat>();
export function utcToLocal(value: string, timeZone = getBrowserTimeZone()) {
    let formatter = formatters.get(timeZone);
    if (!formatter) {
        formatter = new Intl.DateTimeFormat("en-CA", {
            timeZone, calendar: "gregory", numberingSystem: "latn", hourCycle: "h23",
            year: "numeric", month: "2-digit", day: "2-digit",
            hour: "2-digit", minute: "2-digit", second: "2-digit",
        });
        formatters.set(timeZone, formatter);
    }
    const parts = Object.fromEntries(formatter.formatToParts(new Date(value)).map(p => [p.type, p.value]));
    return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}`, seconds: parts.second };
}

/** Reject DST gaps and folds instead of silently saving a different instant. */
export function localToUtc(date: string, time: string, timeZone = getBrowserTimeZone(), existing?: string | null): string {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}(:\d{2})?$/.test(time)) {
        throw new Error("請輸入完整日期與時間。");
    }
    const normalizedTime = time.length === 5 ? `${time}:00` : time;
    const wall = Date.parse(`${date}T${normalizedTime}Z`);
    if (!Number.isFinite(wall) || new Date(wall).toISOString().slice(0, 19) !== `${date}T${normalizedTime}`) {
        throw new Error("日期或時間無效。");
    }
    // Preserve seconds and the chosen side of a DST fold when editing unrelated fields.
    if (existing) {
        const local = utcToLocal(existing, timeZone);
        if (local.date === date && local.time === time.slice(0, 5) && (time.length === 5 || local.seconds === time.slice(6))) return existing;
    }
    const offsets = new Set<number>();
    for (const hours of [-48, -24, 0, 24, 48]) {
        const probe = wall + hours * 3600000;
        const local = utcToLocal(new Date(probe).toISOString(), timeZone);
        offsets.add(Date.parse(`${local.date}T${local.time}:${local.seconds}Z`) - probe);
    }
    const candidates = [...offsets].map(offset => new Date(wall - offset).toISOString()).filter(value => {
        const local = utcToLocal(value, timeZone);
        return local.date === date && `${local.time}:${local.seconds}` === normalizedTime;
    });
    if (candidates.length === 0) throw new Error("此時間因夏令時間調整而不存在，請選擇其他時間。");
    if (candidates.length > 1) throw new Error("此時間因夏令時間調整而重複，請切換至 UTC 時區輸入確切時間。");
    return candidates[0];
}

export const CURRENCY_TIMEZONE_MAP: Record<string, string> = {
    // 亞洲主要 (Asia)
    TWD: "Asia/Taipei",
    JPY: "Asia/Tokyo",
    KRW: "Asia/Seoul",
    CNY: "Asia/Shanghai",
    HKD: "Asia/Hong_Kong",
    MOP: "Asia/Macau",
    THB: "Asia/Bangkok",
    SGD: "Asia/Singapore",
    MYR: "Asia/Kuala_Lumpur",
    VND: "Asia/Ho_Chi_Minh",
    PHP: "Asia/Manila",
    IDR: "Asia/Jakarta",

    // 美洲與大洋洲 (Americas & Oceania)
    USD: "America/New_York",
    CAD: "America/Toronto",
    AUD: "Australia/Sydney",
    NZD: "Pacific/Auckland",

    // 歐洲與北歐 (Europe & Nordics)
    EUR: "Europe/Paris",
    GBP: "Europe/London",
    CHF: "Europe/Zurich",
    NOK: "Europe/Oslo",
    SEK: "Europe/Stockholm",
    DKK: "Europe/Copenhagen",
    ISK: "Atlantic/Reykjavik",
    CZK: "Europe/Prague",
    HUF: "Europe/Budapest",
    PLN: "Europe/Warsaw",
    TRY: "Europe/Istanbul",

    // 中東與其他 (Middle East & Others)
    AED: "Asia/Dubai",
    SAR: "Asia/Riyadh",
    QAR: "Asia/Qatar",
    EGP: "Africa/Cairo",
};

export function currencyToTimeZone(currencyCode?: string | null): string | undefined {
    if (!currencyCode) return undefined;
    return CURRENCY_TIMEZONE_MAP[currencyCode.trim().toUpperCase()];
}

export function getTimeZones(): string[] {
    const intl = Intl as typeof Intl & { supportedValuesOf?: (key: string) => string[] };
    return [...new Set([getBrowserTimeZone(), "UTC", ...Object.values(CURRENCY_TIMEZONE_MAP), ...(intl.supportedValuesOf?.("timeZone") || [
        "Asia/Taipei", "Asia/Tokyo", "Asia/Seoul", "Asia/Shanghai", "Asia/Hong_Kong",
        "Asia/Singapore", "Asia/Bangkok", "Europe/London", "Europe/Paris", "Europe/Rome",
        "Europe/Berlin", "Europe/Madrid", "Europe/Amsterdam", "Europe/Vienna", "Europe/Lisbon",
        "Europe/Athens", "Europe/Helsinki", "Europe/Brussels", "Europe/Zurich", "Europe/Zagreb",
        "Europe/Dublin", "America/New_York", "America/Chicago", "America/Los_Angeles",
        "Pacific/Honolulu", "Australia/Sydney", "Australia/Melbourne", "Australia/Brisbane",
        "Australia/Perth", "Atlantic/Reykjavik", "Asia/Dubai",
    ])])].sort();
}

export const CURRENCY_TIMEZONE_SUGGESTIONS: Record<string, Array<{ label: string; zone: string }>> = {
    EUR: [
        { label: "義大利", zone: "Europe/Rome" },
        { label: "法國", zone: "Europe/Paris" },
        { label: "德國", zone: "Europe/Berlin" },
        { label: "西班牙", zone: "Europe/Madrid" },
        { label: "荷蘭", zone: "Europe/Amsterdam" },
        { label: "奧地利", zone: "Europe/Vienna" },
        { label: "葡萄牙", zone: "Europe/Lisbon" },
        { label: "希臘", zone: "Europe/Athens" },
        { label: "芬蘭", zone: "Europe/Helsinki" },
        { label: "比利時", zone: "Europe/Brussels" },
        { label: "克羅埃西亞", zone: "Europe/Zagreb" },
        { label: "愛爾蘭", zone: "Europe/Dublin" },
    ],
    USD: [
        { label: "美東 (紐約)", zone: "America/New_York" },
        { label: "美西 (加州)", zone: "America/Los_Angeles" },
        { label: "美中 (芝加哥)", zone: "America/Chicago" },
        { label: "夏威夷", zone: "Pacific/Honolulu" },
    ],
    CAD: [
        { label: "加東 (多倫多)", zone: "America/Toronto" },
        { label: "加西 (溫哥華)", zone: "America/Vancouver" },
    ],
    AUD: [
        { label: "雪梨", zone: "Australia/Sydney" },
        { label: "墨爾本", zone: "Australia/Melbourne" },
        { label: "布里斯本", zone: "Australia/Brisbane" },
        { label: "伯斯", zone: "Australia/Perth" },
    ],
};

export const AIRPORT_TIMEZONE_MAP: Record<string, string> = {
    // 中東轉機樞紐
    DXB: "Asia/Dubai",
    DWC: "Asia/Dubai",
    AUH: "Asia/Dubai",
    DOH: "Asia/Qatar",
    // 英國與歐洲樞紐
    LGW: "Europe/London",
    LHR: "Europe/London",
    STN: "Europe/London",
    LTN: "Europe/London",
    LCY: "Europe/London",
    MAN: "Europe/London",
    EDI: "Europe/London",
    DUB: "Europe/Dublin",
    CDG: "Europe/Paris",
    ORY: "Europe/Paris",
    NCE: "Europe/Paris",
    LYS: "Europe/Paris",
    FRA: "Europe/Berlin",
    MUC: "Europe/Berlin",
    BER: "Europe/Berlin",
    HAM: "Europe/Berlin",
    DUS: "Europe/Berlin",
    CGN: "Europe/Berlin",
    AMS: "Europe/Amsterdam",
    BRU: "Europe/Brussels",
    FCO: "Europe/Rome",
    MXP: "Europe/Rome",
    VCE: "Europe/Rome",
    NAP: "Europe/Rome",
    BLQ: "Europe/Rome",
    MAD: "Europe/Madrid",
    BCN: "Europe/Madrid",
    AGP: "Europe/Madrid",
    PMI: "Europe/Madrid",
    SVQ: "Europe/Madrid",
    LIS: "Europe/Lisbon",
    OPO: "Europe/Lisbon",
    ZRH: "Europe/Zurich",
    GVA: "Europe/Zurich",
    VIE: "Europe/Vienna",
    SZG: "Europe/Vienna",
    INN: "Europe/Vienna",
    PRG: "Europe/Prague",
    BUD: "Europe/Budapest",
    WAW: "Europe/Warsaw",
    KRK: "Europe/Warsaw",
    CPH: "Europe/Copenhagen",
    ARN: "Europe/Stockholm",
    OSL: "Europe/Oslo",
    HEL: "Europe/Helsinki",
    RVN: "Europe/Helsinki",
    KEF: "Atlantic/Reykjavik",
    IST: "Europe/Istanbul",
    SAW: "Europe/Istanbul",
    ATH: "Europe/Athens",
    JTR: "Europe/Athens",
    JMK: "Europe/Athens",
    HER: "Europe/Athens",
    ZAG: "Europe/Zagreb",
    DBV: "Europe/Zagreb",
    SPU: "Europe/Zagreb",
    // 亞洲主要機場
    TPE: "Asia/Taipei",
    TSA: "Asia/Taipei",
    KHH: "Asia/Taipei",
    RMQ: "Asia/Taipei",
    NRT: "Asia/Tokyo",
    HND: "Asia/Tokyo",
    KIX: "Asia/Tokyo",
    FUK: "Asia/Tokyo",
    CTS: "Asia/Tokyo",
    OKA: "Asia/Tokyo",
    NGO: "Asia/Tokyo",
    ICN: "Asia/Seoul",
    GMP: "Asia/Seoul",
    PUS: "Asia/Seoul",
    CJU: "Asia/Seoul",
    HKG: "Asia/Hong_Kong",
    MFM: "Asia/Macau",
    BKK: "Asia/Bangkok",
    DMK: "Asia/Bangkok",
    HKT: "Asia/Bangkok",
    CNX: "Asia/Bangkok",
    SIN: "Asia/Singapore",
    KUL: "Asia/Kuala_Lumpur",
    SGN: "Asia/Ho_Chi_Minh",
    HAN: "Asia/Ho_Chi_Minh",
    MNL: "Asia/Manila",
    CGK: "Asia/Jakarta",
    DPS: "Asia/Jakarta",
    PVG: "Asia/Shanghai",
    SHA: "Asia/Shanghai",
    PEK: "Asia/Shanghai",
    PKX: "Asia/Shanghai",
    CAN: "Asia/Shanghai",
    SZX: "Asia/Shanghai",
    // 美洲與大洋洲
    JFK: "America/New_York",
    EWR: "America/New_York",
    LGA: "America/New_York",
    BOS: "America/New_York",
    IAD: "America/New_York",
    DCA: "America/New_York",
    ORD: "America/Chicago",
    DFW: "America/Chicago",
    LAX: "America/Los_Angeles",
    SFO: "America/Los_Angeles",
    SEA: "America/Los_Angeles",
    LAS: "America/Los_Angeles",
    YVR: "America/Vancouver",
    YYZ: "America/Toronto",
    YUL: "America/Toronto",
    HNL: "Pacific/Honolulu",
    SYD: "Australia/Sydney",
    MEL: "Australia/Melbourne",
    BNE: "Australia/Brisbane",
    PER: "Australia/Perth",
    AKL: "Pacific/Auckland",
    CHC: "Pacific/Auckland",
};

export const TIMEZONE_ALIASES: Record<string, string> = {
    // 機場與城市地名中英文對照
    桃園: "Asia/Taipei",
    桃機: "Asia/Taipei",
    松山: "Asia/Taipei",
    小港: "Asia/Taipei",
    高雄: "Asia/Taipei",
    台北: "Asia/Taipei",
    臺北: "Asia/Taipei",
    台灣: "Asia/Taipei",
    臺灣: "Asia/Taipei",
    成田: "Asia/Tokyo",
    羽田: "Asia/Tokyo",
    關西: "Asia/Tokyo",
    福岡: "Asia/Tokyo",
    新千歲: "Asia/Tokyo",
    那霸: "Asia/Tokyo",
    中部: "Asia/Tokyo",
    名古屋: "Asia/Tokyo",
    大阪: "Asia/Tokyo",
    京都: "Asia/Tokyo",
    沖繩: "Asia/Tokyo",
    北海道: "Asia/Tokyo",
    九州: "Asia/Tokyo",
    四國: "Asia/Tokyo",
    神戶: "Asia/Tokyo",
    奈良: "Asia/Tokyo",
    札幌: "Asia/Tokyo",
    日本: "Asia/Tokyo",
    japan: "Asia/Tokyo",
    kyoto: "Asia/Tokyo",
    osaka: "Asia/Tokyo",
    sapporo: "Asia/Tokyo",
    okinawa: "Asia/Tokyo",
    fukuoka: "Asia/Tokyo",
    仁川: "Asia/Seoul",
    金浦: "Asia/Seoul",
    釜山: "Asia/Seoul",
    濟州: "Asia/Seoul",
    大邱: "Asia/Seoul",
    首爾: "Asia/Seoul",
    韓國: "Asia/Seoul",
    korea: "Asia/Seoul",
    busan: "Asia/Seoul",
    jeju: "Asia/Seoul",
    香港: "Asia/Hong_Kong",
    赤鱲角: "Asia/Hong_Kong",
    澳門: "Asia/Macau",
    樟宜: "Asia/Singapore",
    新加坡: "Asia/Singapore",
    素萬那普: "Asia/Bangkok",
    廊曼: "Asia/Bangkok",
    曼谷: "Asia/Bangkok",
    清邁: "Asia/Bangkok",
    普吉: "Asia/Bangkok",
    蘇美: "Asia/Bangkok",
    泰國: "Asia/Bangkok",
    thailand: "Asia/Bangkok",
    吉隆坡: "Asia/Kuala_Lumpur",
    新山: "Asia/Kuala_Lumpur",
    檳城: "Asia/Kuala_Lumpur",
    馬來西亞: "Asia/Kuala_Lumpur",
    胡志明: "Asia/Ho_Chi_Minh",
    河內: "Asia/Ho_Chi_Minh",
    峴港: "Asia/Ho_Chi_Minh",
    富國島: "Asia/Ho_Chi_Minh",
    越南: "Asia/Ho_Chi_Minh",
    vietnam: "Asia/Ho_Chi_Minh",
    馬尼拉: "Asia/Manila",
    宿霧: "Asia/Manila",
    雅加達: "Asia/Jakarta",
    峇里島: "Asia/Jakarta",
    登巴薩: "Asia/Jakarta",
    杜拜: "Asia/Dubai",
    阿聯酋: "Asia/Dubai",
    多哈: "Asia/Qatar",
    卡達: "Asia/Qatar",
    蓋威克: "Europe/London",
    希斯洛: "Europe/London",
    倫敦: "Europe/London",
    曼徹斯特: "Europe/London",
    愛丁堡: "Europe/London",
    英國: "Europe/London",
    uk: "Europe/London",
    england: "Europe/London",
    scotland: "Europe/London",
    edinburgh: "Europe/London",
    都柏林: "Europe/Dublin",
    愛爾蘭: "Europe/Dublin",
    ireland: "Europe/Dublin",
    dublin: "Europe/Dublin",
    戴高樂: "Europe/Paris",
    奧利: "Europe/Paris",
    巴黎: "Europe/Paris",
    尼斯: "Europe/Paris",
    里昂: "Europe/Paris",
    馬賽: "Europe/Paris",
    史特拉斯堡: "Europe/Paris",
    普羅旺斯: "Europe/Paris",
    法國: "Europe/Paris",
    france: "Europe/Paris",
    nice: "Europe/Paris",
    lyon: "Europe/Paris",
    marseille: "Europe/Paris",
    法蘭克福: "Europe/Berlin",
    慕尼黑: "Europe/Berlin",
    柏林: "Europe/Berlin",
    漢堡: "Europe/Berlin",
    科隆: "Europe/Berlin",
    杜塞道夫: "Europe/Berlin",
    德國: "Europe/Berlin",
    germany: "Europe/Berlin",
    munich: "Europe/Berlin",
    frankfurt: "Europe/Berlin",
    hamburg: "Europe/Berlin",
    cologne: "Europe/Berlin",
    史基浦: "Europe/Amsterdam",
    阿姆斯特丹: "Europe/Amsterdam",
    鹿特丹: "Europe/Amsterdam",
    荷蘭: "Europe/Amsterdam",
    netherlands: "Europe/Amsterdam",
    holland: "Europe/Amsterdam",
    rotterdam: "Europe/Amsterdam",
    布魯塞爾: "Europe/Brussels",
    布魯日: "Europe/Brussels",
    安特衛普: "Europe/Brussels",
    比利時: "Europe/Brussels",
    belgium: "Europe/Brussels",
    brussels: "Europe/Brussels",
    bruges: "Europe/Brussels",
    蘇黎世: "Europe/Zurich",
    日內瓦: "Europe/Zurich",
    策馬特: "Europe/Zurich",
    少女峰: "Europe/Zurich",
    因特拉肯: "Europe/Zurich",
    盧森: "Europe/Zurich",
    琉森: "Europe/Zurich",
    瑞士: "Europe/Zurich",
    switzerland: "Europe/Zurich",
    zermatt: "Europe/Zurich",
    interlaken: "Europe/Zurich",
    lucerne: "Europe/Zurich",
    羅馬: "Europe/Rome",
    米蘭: "Europe/Rome",
    威尼斯: "Europe/Rome",
    佛羅倫斯: "Europe/Rome",
    翡冷翠: "Europe/Rome",
    拿坡里: "Europe/Rome",
    那不勒斯: "Europe/Rome",
    波隆那: "Europe/Rome",
    西西里: "Europe/Rome",
    梵蒂岡: "Europe/Rome",
    義大利: "Europe/Rome",
    意大利: "Europe/Rome",
    italy: "Europe/Rome",
    venice: "Europe/Rome",
    florence: "Europe/Rome",
    milan: "Europe/Rome",
    naples: "Europe/Rome",
    馬德里: "Europe/Madrid",
    巴塞隆納: "Europe/Madrid",
    塞維亞: "Europe/Madrid",
    瓦倫西亞: "Europe/Madrid",
    格拉納達: "Europe/Madrid",
    西班牙: "Europe/Madrid",
    spain: "Europe/Madrid",
    barcelona: "Europe/Madrid",
    seville: "Europe/Madrid",
    valencia: "Europe/Madrid",
    里斯本: "Europe/Lisbon",
    波多: "Europe/Lisbon",
    波爾圖: "Europe/Lisbon",
    葡萄牙: "Europe/Lisbon",
    portugal: "Europe/Lisbon",
    lisbon: "Europe/Lisbon",
    porto: "Europe/Lisbon",
    維也納: "Europe/Vienna",
    薩爾斯堡: "Europe/Vienna",
    因斯布魯克: "Europe/Vienna",
    哈修塔特: "Europe/Vienna",
    奧地利: "Europe/Vienna",
    austria: "Europe/Vienna",
    vienna: "Europe/Vienna",
    salzburg: "Europe/Vienna",
    hallstatt: "Europe/Vienna",
    雅典: "Europe/Athens",
    聖托里尼: "Europe/Athens",
    米克諾斯: "Europe/Athens",
    克里特: "Europe/Athens",
    希臘: "Europe/Athens",
    greece: "Europe/Athens",
    athens: "Europe/Athens",
    santorini: "Europe/Athens",
    mykonos: "Europe/Athens",
    赫爾辛基: "Europe/Helsinki",
    羅瓦涅米: "Europe/Helsinki",
    拉普蘭: "Europe/Helsinki",
    芬蘭: "Europe/Helsinki",
    finland: "Europe/Helsinki",
    rovaniemi: "Europe/Helsinki",
    lapland: "Europe/Helsinki",
    札格雷布: "Europe/Zagreb",
    杜布羅夫尼克: "Europe/Zagreb",
    斯普利特: "Europe/Zagreb",
    克羅埃西亞: "Europe/Zagreb",
    croatia: "Europe/Zagreb",
    dubrovnik: "Europe/Zagreb",
    布拉格: "Europe/Prague",
    捷克: "Europe/Prague",
    czech: "Europe/Prague",
    prague: "Europe/Prague",
    布達佩斯: "Europe/Budapest",
    匈牙利: "Europe/Budapest",
    hungary: "Europe/Budapest",
    budapest: "Europe/Budapest",
    華沙: "Europe/Warsaw",
    克拉科夫: "Europe/Warsaw",
    波蘭: "Europe/Warsaw",
    poland: "Europe/Warsaw",
    krakow: "Europe/Warsaw",
    凱夫拉維克: "Atlantic/Reykjavik",
    雷克雅維克: "Atlantic/Reykjavik",
    冰島: "Atlantic/Reykjavik",
    iceland: "Atlantic/Reykjavik",
    奧斯陸: "Europe/Oslo",
    特羅姆瑟: "Europe/Oslo",
    挪威: "Europe/Oslo",
    norway: "Europe/Oslo",
    tromso: "Europe/Oslo",
    斯德哥爾摩: "Europe/Stockholm",
    瑞典: "Europe/Stockholm",
    sweden: "Europe/Stockholm",
    哥本哈根: "Europe/Copenhagen",
    丹麥: "Europe/Copenhagen",
    denmark: "Europe/Copenhagen",
    伊斯坦堡: "Europe/Istanbul",
    土耳其: "Europe/Istanbul",
    甘迺迪: "America/New_York",
    紐華克: "America/New_York",
    拉瓜地亞: "America/New_York",
    紐約: "America/New_York",
    波士頓: "America/New_York",
    華盛頓: "America/New_York",
    奧蘭多: "America/New_York",
    邁阿密: "America/New_York",
    美東: "America/New_York",
    boston: "America/New_York",
    orlando: "America/New_York",
    miami: "America/New_York",
    洛杉磯: "America/Los_Angeles",
    舊金山: "America/Los_Angeles",
    西雅圖: "America/Los_Angeles",
    拉斯維加斯: "America/Los_Angeles",
    美西: "America/Los_Angeles",
    加州: "America/Los_Angeles",
    california: "America/Los_Angeles",
    vegas: "America/Los_Angeles",
    芝加哥: "America/Chicago",
    達拉斯: "America/Chicago",
    休士頓: "America/Chicago",
    美中: "America/Chicago",
    檀香山: "Pacific/Honolulu",
    夏威夷: "Pacific/Honolulu",
    hawaii: "Pacific/Honolulu",
    溫哥華: "America/Vancouver",
    加西: "America/Vancouver",
    多倫多: "America/Toronto",
    蒙特婁: "America/Toronto",
    加東: "America/Toronto",
    雪梨: "Australia/Sydney",
    sydney: "Australia/Sydney",
    墨爾本: "Australia/Melbourne",
    melbourne: "Australia/Melbourne",
    布里斯本: "Australia/Brisbane",
    黃金海岸: "Australia/Brisbane",
    brisbane: "Australia/Brisbane",
    "gold coast": "Australia/Brisbane",
    伯斯: "Australia/Perth",
    perth: "Australia/Perth",
    奧克蘭: "Pacific/Auckland",
    基督城: "Pacific/Auckland",
    紐西蘭: "Pacific/Auckland",
};

/**
 * 依據使用者輸入的機場名稱、代號或城市關鍵字自動偵測時區
 * 例如："TPE" -> "Asia/Taipei", "DXB 杜拜" -> "Asia/Dubai", "LGW" -> "Europe/London"
 */
export function detectTimeZoneFromLocation(loc?: string | null): string | undefined {
    if (!loc || typeof loc !== "string") return undefined;
    const trimmed = loc.trim();
    if (!trimmed) return undefined;

    // 1. 優先檢查獨立單字的三字機場 IATA 代碼（避免英文單字如 "Germany" 誤中 "MAN"）
    const iataMatches = trimmed.toUpperCase().match(/\b[A-Z]{3}\b/g);
    if (iataMatches) {
        for (const code of iataMatches) {
            if (AIRPORT_TIMEZONE_MAP[code]) {
                return AIRPORT_TIMEZONE_MAP[code];
            }
        }
    }

    // 2. 檢查中文地名或機場關鍵字
    const lower = trimmed.toLowerCase();
    for (const [alias, zone] of Object.entries(TIMEZONE_ALIASES)) {
        if (lower.includes(alias.toLowerCase())) {
            return zone;
        }
    }

    // 3. 檢查 IANA 英文城市名（例如 "Tokyo", "London", "Reykjavik"）
    for (const zone of getTimeZones()) {
        const city = zone.split("/")[1]?.replace(/_/g, " ").toLowerCase();
        if (city && lower.includes(city)) {
            return zone;
        }
    }

    return undefined;
}

/**
 * 從旅程標題、副標題與描述推論目的地時區。
 */
export function inferTimeZoneFromTripMeta(meta?: {
    title?: string | null;
    subtitle?: string | null;
    description?: string | null;
    homeTimeZone?: string | null;
}): string | undefined {
    if (!meta) return undefined;
    const candidates = [meta.title, meta.subtitle, meta.description]
        .map((text) => detectTimeZoneFromLocation(text))
        .filter((zone): zone is string => Boolean(zone));

    if (candidates.length === 0) return undefined;
    return candidates.find((zone) => zone !== meta.homeTimeZone) || candidates[0];
}

/**
 * 依優先順序解析旅程當地與本國時區：
 * 1. 旅程明確設定 (`settings_config.localTimeZone`)
 * 2. 旅程標題 / 副標題 / 描述之目的地關鍵字
 * 3. 已建檔航班的目的地機場時區
 * 4. 當地幣別推估 (`currencyToTimeZone`)
 */
export function resolveTripTimeZones(
    trip?: {
        title?: string | null;
        subtitle?: string | null;
        description?: string | null;
        settings_config?: {
            localCurrency?: string | null;
            homeCurrency?: string | null;
            localTimeZone?: string | null;
            homeTimeZone?: string | null;
        } | null;
    } | null,
    flights?: Array<{
        arrival_time_zone?: string | null;
        arrival_loc?: string | null;
        departure_time_zone?: string | null;
    }> | null
): { localTimeZone?: string; homeTimeZone?: string } {
    const homeTimeZone =
        trip?.settings_config?.homeTimeZone?.trim() ||
        currencyToTimeZone(trip?.settings_config?.homeCurrency);

    const explicitLocal = trip?.settings_config?.localTimeZone?.trim();
    if (explicitLocal) {
        return { localTimeZone: explicitLocal, homeTimeZone };
    }

    const metaZone = inferTimeZoneFromTripMeta({
        title: trip?.title,
        subtitle: trip?.subtitle,
        description: trip?.description,
        homeTimeZone,
    });
    if (metaZone) {
        return { localTimeZone: metaZone, homeTimeZone };
    }

    if (Array.isArray(flights) && flights.length > 0) {
        const arrivalZones = flights
            .map((f) => f.arrival_time_zone?.trim() || detectTimeZoneFromLocation(f.arrival_loc))
            .filter((z): z is string => Boolean(z));
        const outboundZone = arrivalZones.find((z) => z !== homeTimeZone) || arrivalZones[0];
        if (outboundZone) {
            return { localTimeZone: outboundZone, homeTimeZone };
        }
    }

    return {
        localTimeZone: currencyToTimeZone(trip?.settings_config?.localCurrency),
        homeTimeZone,
    };
}
