import type { BudgetRow } from "../models/types/BudgetTypes";

export type CreateBudgetDraftParams = {
    tripId?: string;
    userId?: string;
    localCurrency?: string;
    defaultPaymentMethodId?: string;
    overrides?: Partial<BudgetRow>;
};

/**
 * Create a fresh budget draft with a newly generated UUID primary key on every call
 * so consecutive entries never reuse an already-inserted ID.
 */
export function createNewBudgetDraft({
    tripId = "",
    userId = "",
    localCurrency = "",
    defaultPaymentMethodId = "",
    overrides,
}: CreateBudgetDraftParams = {}): BudgetRow {
    const today = new Date().toISOString().slice(0, 10);
    return {
        amount: 0,
        category: "food",
        created_at: null,
        currency_code: localCurrency || "",
        expense_date: today,
        id: crypto.randomUUID(),
        payment_method_id: defaultPaymentMethodId || "",
        title: "",
        notes: "",
        trip_id: tripId || "",
        updated_at: null,
        user_id: userId || "",
        split_with: [],
        is_payer_included: true,
        settled_with: [],
        receipt_items: null,
        ...overrides,
    };
}

/** Preserve OCR metadata while making the saved participants agree with the selected split mode. */
export function prepareBudgetForSave(
    form: BudgetRow,
    splitMode?: "simple" | "itemized",
    options?: { ensureFreshId?: boolean }
): BudgetRow {
    const row: BudgetRow = {
        ...form,
        id: options?.ensureFreshId ? crypto.randomUUID() : form.id,
        amount: Number(form.amount),
    };
    if (!row.receipt_items?.length) return row;
    if (splitMode === "simple") {
        const participants = Array.from(new Set([...(row.split_with || []), ...(row.is_payer_included !== false ? [row.user_id] : [])]));
        row.receipt_items = row.receipt_items.map((item) => ({
            ...item, split_with: participants, is_payer_included: row.is_payer_included !== false,
        }));
    }
    row.split_with = Array.from(new Set(row.receipt_items.flatMap((item) => item.split_with || []))).filter((id) => id !== row.user_id);
    row.is_payer_included = row.receipt_items.some((item) => item.is_payer_included !== false || item.split_with.includes(row.user_id));
    return row;
}
