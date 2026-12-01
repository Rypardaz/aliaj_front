import { Injectable } from '@angular/core'
import { filter, from, map, mergeMap, Observable, switchMap, toArray } from 'rxjs'
import { HttpService } from 'src/app/app-shell/framework-services/http.service'
import { ServiceBase } from 'src/app/app-shell/framework-services/service.base'
import type { EditProjectDossierCost, ProjectDossierCostItemType, ProjectDossierCostRow } from './project-dossier-cost-model'

type ProjectDossierCostListItem = Omit<ProjectDossierCostRow, 'projectDossierId'>

const supportedItemTypes: readonly ProjectDossierCostItemType[] = [1, 2, 3]

@Injectable({ providedIn: 'root' })
export class ProjectDossierCostService extends ServiceBase {
  constructor(httpService: HttpService) {
    super('ProjectDossierCost', httpService)
  }

  getForProject(projectDossierId: number): Observable<ProjectDossierCostRow[]> {
    // The list endpoint omits the dossier ID, so verify ownership using each row's details.
    return this.getList<ProjectDossierCostListItem[]>().pipe(
      switchMap(items => from(items).pipe(
        filter(item => supportedItemTypes.includes(item.itemType)),
        mergeMap((item, index) => this.getForEdit<EditProjectDossierCost | null>(item.guid).pipe(
          filter(details => details?.projectDossierId === projectDossierId && supportedItemTypes.includes(details.itemType)),
          map(details => {
            const materialUnchanged = details.materialId === item.materialId
            const row: ProjectDossierCostRow = {
              ...details,
              guid: item.guid,
              materialCode: materialUnchanged ? item.materialCode : '',
              materialName: materialUnchanged ? item.materialName : ''
            }
            return { row, index }
          })
        ), 6),
        toArray(),
        map(items => items
          .sort((a, b) => a.row.itemNo - b.row.itemNo || a.index - b.index)
          .map(item => item.row))
      ))
    )
  }
}
