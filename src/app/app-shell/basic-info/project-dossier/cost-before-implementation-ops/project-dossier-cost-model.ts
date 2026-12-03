import type { ComboBase } from '../../../framework-components/combo-base'

export type ProjectDossierCostBeforeImplementationItemType = 1 | 2 | 3

export type CreateProjectDossierCostBeforeImplementation = {
  projectDossierGuid: string
  itemType: ProjectDossierCostBeforeImplementationItemType
  itemNo: number
  materialGuid: string
  thickness: number | null
  length: number | null
  width: number | null
  density: number | null
  size: number | null
  qty: number
  fee: number
  amount: number
  confirmed: boolean
}

export type EditProjectDossierCostBeforeImplementation = CreateProjectDossierCostBeforeImplementation & {
  guid: string
}

export type ProjectDossierCostBeforeImplementationRow = Omit<EditProjectDossierCostBeforeImplementation, 'materialGuid'> & {
  materialGuid: string | null
  materialCode: string | null
  materialName: string | null
}

export type MaterialCombo = Pick<ComboBase, 'guid' | 'title'> & {
  code: string
}

export function normalizeMaterialGuid(guid: string | null | undefined): string | null {
  return guid && guid !== '00000000-0000-0000-0000-000000000000' ? guid.toLowerCase() : null
}
