export type CostBeforeImplementationSummaryCommand = {
  guid: string
  weldingWireCostBeforeImplementation: number | null
  sheetCostBeforeImplementation: number | null
  pipeCostBeforeImplementation: number | null
  otherMaterialCostBeforeImplementation: number | null
  contractingCostBeforeImplementation: number | null
  totalProjectCostBeforeImplementation: number | null
  costBeforeImplementationToSalesRatio: number | null
  weldingWireCostBeforeImplementationToSalesRatio: number | null
  sheetCostBeforeImplementationToSalesRatio: number | null
  pipeCostBeforeImplementationToSalesRatio: number | null
}

export type CostBeforeImplementationSummaryDetails = Partial<CostBeforeImplementationSummaryCommand> & {
  contractAmount?: number | null
}
