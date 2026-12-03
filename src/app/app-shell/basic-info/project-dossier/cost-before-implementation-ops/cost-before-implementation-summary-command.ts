// Field names match the backend's EditCostBeforeImplementation command and ProjectDossierViewModel.
export type CostBeforeImplementationSummaryCommand = {
  guid: string
  weldingWireCostBeforImplementation: number | null
  sheetCostBeforImplementation: number | null
  pipeCostBeforImplementation: number | null
  otherMaterialCostBeforImplementation: number | null
  contractingCostBeforImplementation: number | null
  totalProjectCostBeforImplementation: number | null
  costToSalesRatioBeforImplementation: number | null
  weldingWireCostToSalesRatioBeforImplementation: number | null
  sheetCostToSalesRatioBeforImplementation: number | null
  pipeCostToSalesRatioBeforImplementation: number | null
}

export type CostBeforeImplementationSummaryDetails = Partial<CostBeforeImplementationSummaryCommand> & {
  contractAmount?: number | null
}
