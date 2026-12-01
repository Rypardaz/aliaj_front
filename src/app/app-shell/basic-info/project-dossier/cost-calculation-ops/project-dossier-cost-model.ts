import type { ComboBase } from '../../../framework-components/combo-base'

export type ProjectDossierCostItemType = 1 | 2 | 3

export type CreateProjectDossierCost = {
  projectDossierId: number
  itemType: ProjectDossierCostItemType
  itemNo: number
  materialId: number
  thickness: number | null
  length: number | null
  width: number | null
  density: number | null
  size: number | null
  qty: number
  fee: number
  amount: number
}

export type EditProjectDossierCost = CreateProjectDossierCost & {
  guid: string
}

export type ProjectDossierCostRow = EditProjectDossierCost & {
  materialCode: string
  materialName: string
}

export type MaterialCombo = ComboBase & {
  code: string
}
