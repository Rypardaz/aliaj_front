export type DepositCommand = {
    projectDossierGuid: string
    // Jalali date, `YYYY/MM/DD`.
    date: string
    deposit: number
}

export type EditDepositCommand = DepositCommand & {
    guid: string
}

export type DepositRow = EditDepositCommand
