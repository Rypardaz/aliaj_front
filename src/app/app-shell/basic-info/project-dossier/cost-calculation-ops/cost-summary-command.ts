export type CostSummaryCommand = {
  guid: string
  weldingWireCost: number | null
  sheetCost: number | null
  pipeCost: number | null
  otherMaterialCost: number | null
  contractingCost: number | null
  totalProjectCost: number | null
  costToSalesRatio: number | null
  weldingWireCostToSalesRatio: number | null
  sheetCostToSalesRatio: number | null
  pipeCostToSalesRatio: number | null
}

export type CostSummaryDetails = Partial<CostSummaryCommand> & {
  contractAmount?: number | null
}
