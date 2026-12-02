export type InvoiceCommand = {
    projectDossierGuid: string
    projectDossierProductGuid: string
    date: string
    no: string
    qty: number
    amount: number
}

export type EditInvoiceCommand = InvoiceCommand & {
    guid: string
}

export type InvoiceRow = EditInvoiceCommand
