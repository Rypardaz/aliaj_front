import { Injectable } from '@angular/core'
import { map, Observable } from 'rxjs'
import { HttpService } from 'src/app/app-shell/framework-services/http.service'
import { ServiceBase } from 'src/app/app-shell/framework-services/service.base'
import { normalizeMaterialGuid } from './project-dossier-actual-cost-model'
import type {
  ProjectDossierActualCostItemType, ProjectDossierActualCostRow
} from './project-dossier-actual-cost-model'

type ListItem = Omit<ProjectDossierActualCostRow, 'projectDossierGuid' | 'confirmed'> & {
  confirmed?: boolean | null
}

const supportedItemTypes: readonly ProjectDossierActualCostItemType[] = [1, 2, 3]

@Injectable({ providedIn: 'root' })
export class ProjectDossierActualCostService extends ServiceBase {
  constructor(httpService: HttpService) {
    super('ProjectDossierActualCost', httpService)
  }

  getForProject(projectDossierGuid: string): Observable<ProjectDossierActualCostRow[]> {
    return this.httpService.getWithParams<ListItem[]>(
      `${this.baseUrl}/GetList`, { projectDossierGuid }, false
    ).pipe(
      map(items => (items ?? [])
        .filter(item => supportedItemTypes.includes(item.itemType))
        .map(item => ({
          ...item,
          projectDossierGuid,
          materialGuid: normalizeMaterialGuid(item.materialGuid),
          confirmed: item.confirmed === true
        }))
        .sort((a, b) => a.itemNo - b.itemNo))
    )
  }
}
