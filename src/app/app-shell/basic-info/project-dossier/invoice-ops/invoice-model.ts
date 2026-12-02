export type InvoiceCommand = {
    projectDossierGuid: string
    projectDossierProductGuid: string
    // Jalali date, `YYYY/MM/DD`.
    date: string
    no: string
    qty: number
    // Invoiced amount including VAT.
    amount: number
}

export type EditInvoiceCommand = InvoiceCommand & {
    guid: string
}

export type InvoiceRow = EditInvoiceCommand
