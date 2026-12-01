import { Injectable } from '@angular/core'
import { filter, from, map, mergeMap, Observable, switchMap, toArray } from 'rxjs'
import { HttpService } from 'src/app/app-shell/framework-services/http.service'
import { ServiceBase } from 'src/app/app-shell/framework-services/service.base'
import { normalizeMaterialGuid } from './project-dossier-cost-model'
import type { ProjectDossierCostItemType, ProjectDossierCostRow } from './project-dossier-cost-model'

type ProjectDossierCostListItem = Pick<ProjectDossierCostRow, 'guid' | 'itemType'>

const supportedItemTypes: readonly ProjectDossierCostItemType[] = [1, 2, 3]

@Injectable({ providedIn: 'root' })
export class ProjectDossierCostService extends ServiceBase {
  constructor(httpService: HttpService) {
    super('ProjectDossierCost', httpService)
  }

  getForProject(projectDossierGuid: string): Observable<ProjectDossierCostRow[]> {
    const normalizedGuid = projectDossierGuid.toLowerCase()
    // The list endpoint omits the dossier GUID, so verify ownership using each row's details.
    return this.getList<ProjectDossierCostListItem[]>().pipe(
      switchMap(items => from(items).pipe(
        filter(item => supportedItemTypes.includes(item.itemType)),
        mergeMap((item, index) => this.getForEdit<ProjectDossierCostRow | null>(item.guid).pipe(
          filter(details => details?.projectDossierGuid?.toLowerCase() === normalizedGuid &&
            supportedItemTypes.includes(details.itemType)),
          map(details => ({
            row: {
              ...details,
              guid: item.guid,
              materialGuid: normalizeMaterialGuid(details.materialGuid)
            },
            index
          }))
        ), 6),
        toArray(),
        map(items => items
          .sort((a, b) => a.row.itemNo - b.row.itemNo || a.index - b.index)
          .map(item => item.row))
      ))
    )
  }
}
