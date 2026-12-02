import type { ProductRow } from '../product-ops/product-model'

// Per-product send prediction (پیش‌بینی ارسال). Backend: SetProjectDossierProductSendPrediction.
export type ProductSendPredictionCommand = {
    guid: string
    buyState: number | null
    buyDate: string | null
    estimatedShippingDate: string | null
    lastState: string | null
}

export type ProductSendPredictionRow = ProductRow & Partial<Omit<ProductSendPredictionCommand, 'guid'>>

// Project-level fields of the shipping estimate. Backend: EditShippingEstimate.
export type ShippingEstimateCommand = {
    guid: string
    notificationFactoryDate: string | null
    engineeringCompletionDate: string | null
    buyRequestDate: string | null
    materialPurchaseState: number | null
    projectCompletionForecast: string | null
}

export const BUY_STATES: readonly { value: number, label: string }[] = [
    { value: 1, label: 'انجام شده' },
    { value: 2, label: 'در حال انجام' },
    { value: 3, label: 'انجام نشده' }
]

export const MATERIAL_PURCHASE_STATES: readonly { value: number, label: string }[] = [
    { value: 1, label: 'انجام شده' },
    { value: 2, label: 'بخشی انجام شده' },
    { value: 3, label: 'انجام نشده' }
]
