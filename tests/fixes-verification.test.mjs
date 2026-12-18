import test from "node:test";
import assert from "node:assert/strict";
import { computeFloatingDropdownPosition } from "../src/utils/FloatingDropdownUtil.ts";
import {
    detectTimeZoneFromLocation,
    resolveTripTimeZones,
} from "../src/utils/DateTimeUtil.ts";
import {
    createNewBudgetDraft,
    prepareBudgetForSave,
} from "../src/utils/BudgetReceiptUtil.ts";

test("computeFloatingDropdownPosition anchors above via CSS bottom so filtered height changes never detach from trigger", () => {
    const pos = computeFloatingDropdownPosition({
        triggerRect: { top: 380, bottom: 414, left: 20, width: 180 },
        viewportWidth: 390,
        viewportHeight: 450,
        layoutViewportHeight: 844,
        preferredHeight: 300,
    });

    assert.equal(pos.openAbove, true);
    assert.equal(pos.top, undefined);
    // bottom = 844 - 380 + 4 = 468 -> bottom edge is at 844 - 468 = 376 (triggerRect.top - 4)
    assert.equal(pos.bottom, 844 - 380 + 4);
    assert.ok(pos.maxHeight <= 300 && pos.maxHeight >= 120);
});

test("computeFloatingDropdownPosition anchors below via CSS top when space below is sufficient", () => {
    const pos = computeFloatingDropdownPosition({
        triggerRect: { top: 100, bottom: 134, left: 20, width: 180 },
        viewportWidth: 390,
        viewportHeight: 844,
        preferredHeight: 300,
    });

    assert.equal(pos.openAbove, false);
    assert.equal(pos.bottom, undefined);
    assert.equal(pos.top, 134 + 4);
});

test("computeFloatingDropdownPosition clamps horizontally and respects visualViewport offset", () => {
    const pos = computeFloatingDropdownPosition({
        triggerRect: { top: 100, bottom: 130, left: 320, width: 120 },
        viewportWidth: 375,
        viewportHeight: 300,
        viewportOffsetTop: 50,
        preferredHeight: 300,
        minWidth: 260,
        margin: 8,
    });

    assert.ok(pos.left + pos.width <= 375 - 8);
    assert.ok((pos.top ?? 0) >= 58);
});

test("detectTimeZoneFromLocation avoids substring IATA false positives and detects countries/cities", () => {
    assert.equal(detectTimeZoneFromLocation("Germany Trip"), "Europe/Berlin");
    assert.equal(detectTimeZoneFromLocation("Romantic Italy"), "Europe/Rome");
    assert.equal(detectTimeZoneFromLocation("2026 義大利羅馬蜜月"), "Europe/Rome");
    assert.equal(detectTimeZoneFromLocation("FCO 達文西機場"), "Europe/Rome");
});

test("resolveTripTimeZones prioritizes explicit localTimeZone, then trip title/meta, then flights, then currency", () => {
    // 1. Shared EUR currency with Italy title -> Europe/Rome (not Europe/Paris)
    const italyTrip = resolveTripTimeZones({
        title: "2026 義大利之旅",
        subtitle: "羅馬、佛羅倫斯、威尼斯",
        settings_config: {
            homeCurrency: "TWD",
            localCurrency: "EUR",
            exchangeRate: 35,
        },
    });
    assert.equal(italyTrip.localTimeZone, "Europe/Rome");
    assert.equal(italyTrip.homeTimeZone, "Asia/Taipei");

    // 2. Explicit localTimeZone overrides title and currency
    const explicitTrip = resolveTripTimeZones({
        title: "2026 歐洲多國遊",
        settings_config: {
            homeCurrency: "TWD",
            localCurrency: "EUR",
            localTimeZone: "Europe/Vienna",
        },
    });
    assert.equal(explicitTrip.localTimeZone, "Europe/Vienna");

    // 3. Generic title falls back to outbound flight destination timezone
    const flightFallbackTrip = resolveTripTimeZones(
        {
            title: "蜜月之旅",
            settings_config: {
                homeCurrency: "TWD",
                localCurrency: "EUR",
            },
        },
        [
            {
                departure_time_zone: "Asia/Taipei",
                arrival_time_zone: null,
                arrival_loc: "FCO 羅馬",
            },
        ]
    );
    assert.equal(flightFallbackTrip.localTimeZone, "Europe/Rome");

    // 4. Final fallback to currency map when no other signal exists
    const currencyFallback = resolveTripTimeZones({
        title: "歐洲漫遊",
        settings_config: {
            homeCurrency: "TWD",
            localCurrency: "EUR",
        },
    });
    assert.equal(currencyFallback.localTimeZone, "Europe/Paris");
});

test("createNewBudgetDraft and prepareBudgetForSave issue unique UUIDs for consecutive budget inserts", () => {
    const firstDraft = createNewBudgetDraft({
        tripId: "trip-1",
        userId: "user-1",
        localCurrency: "EUR",
        defaultPaymentMethodId: "pm-1",
    });
    const secondDraft = createNewBudgetDraft({
        tripId: "trip-1",
        userId: "user-1",
        localCurrency: "EUR",
        defaultPaymentMethodId: "pm-1",
    });

    assert.notEqual(firstDraft.id, secondDraft.id);

    // Even if caller somehow submits the same draft twice in create mode, ensureFreshId generates distinct PKs
    const saved1 = prepareBudgetForSave(
        { ...firstDraft, title: "Pasta", amount: 25 },
        "simple",
        { ensureFreshId: true }
    );
    const saved2 = prepareBudgetForSave(
        { ...firstDraft, title: "Gelato", amount: 6 },
        "simple",
        { ensureFreshId: true }
    );
    assert.notEqual(saved1.id, saved2.id);

    // Edit mode preserves existing primary key
    const edited = prepareBudgetForSave(
        { ...firstDraft, title: "Edited", amount: 30 },
        "simple",
        { ensureFreshId: false }
    );
    assert.equal(edited.id, firstDraft.id);
});
