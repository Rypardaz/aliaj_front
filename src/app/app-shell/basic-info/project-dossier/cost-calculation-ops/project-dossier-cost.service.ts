import { Injectable } from '@angular/core'
import { map, Observable } from 'rxjs'
import { HttpService } from 'src/app/app-shell/framework-services/http.service'
import { ServiceBase } from 'src/app/app-shell/framework-services/service.base'
import { normalizeMaterialGuid } from './project-dossier-cost-model'
import type { ProjectDossierCostItemType, ProjectDossierCostRow } from './project-dossier-cost-model'

type ProjectDossierCostListItem = Omit<ProjectDossierCostRow, 'projectDossierGuid'>

const supportedItemTypes: readonly ProjectDossierCostItemType[] = [1, 2, 3]

@Injectable({ providedIn: 'root' })
export class ProjectDossierCostService extends ServiceBase {
  constructor(httpService: HttpService) {
    super('ProjectDossierCost', httpService)
  }

  getForProject(projectDossierGuid: string): Observable<ProjectDossierCostRow[]> {
    return this.httpService.getWithParams<ProjectDossierCostListItem[]>(
      `${this.baseUrl}/GetList`, { projectDossierGuid }, false
    ).pipe(
      map(items => (items ?? [])
        .filter(item => supportedItemTypes.includes(item.itemType))
        .map((item, index) => ({
          row: {
            ...item,
            projectDossierGuid,
            materialGuid: normalizeMaterialGuid(item.materialGuid)
          },
          index
        }))
        .sort((a, b) => a.row.itemNo - b.row.itemNo || a.index - b.index)
        .map(item => item.row))
    )
  }
}
