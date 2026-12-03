// Field names match the backend's EditCostBeforeImplementation command and ProjectDossierViewModel.
export type ActualCostSummaryCommand = {
  guid: string
  weldingWireActualCost: number | null
  sheetActualCost: number | null
  pipeActualCost: number | null
  otherMaterialActualCost: number | null
  contractingActualCost: number | null
  totalProjectActualCost: number | null
  actualCostToSalesRatio: number | null
  actualWeldingWireCostToSalesRatio: number | null
  actualSheetCostToSalesRatio: number | null
  actualPipeCostToSalesRatio: number | null
}

export type ActualCostSummaryDetails = Partial<ActualCostSummaryCommand> & {
  contractAmount?: number | null
}
