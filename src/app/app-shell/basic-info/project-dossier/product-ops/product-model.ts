export type ProductCommand = {
    projectDossierGuid: string
    itemNo: number
    productCode: string
    productName: string
    unit: string
    fee: number
    qty: number
    amount: number
}

export type EditProductCommand = ProductCommand & {
    guid: string
}

export type ProductRow = EditProductCommand
