import { Injectable } from '@angular/core'
import { map, Observable } from 'rxjs'
import { HttpService } from 'src/app/app-shell/framework-services/http.service'
import { ServiceBase } from 'src/app/app-shell/framework-services/service.base'
import { normalizeMaterialGuid } from './project-dossier-cost-model'
import type {
  ProjectDossierCostBeforeImplementationItemType, ProjectDossierCostBeforeImplementationRow
} from './project-dossier-cost-model'

type ListItem = Omit<ProjectDossierCostBeforeImplementationRow, 'projectDossierGuid' | 'confirmed'> & {
  confirmed?: boolean | null
}

const supportedItemTypes: readonly ProjectDossierCostBeforeImplementationItemType[] = [1, 2, 3]

@Injectable({ providedIn: 'root' })
export class ProjectDossierCostBeforeImplementationService extends ServiceBase {
  constructor(httpService: HttpService) {
    super('ProjectDossierCostBeforeImplementation', httpService)
  }

  getForProject(projectDossierGuid: string): Observable<ProjectDossierCostBeforeImplementationRow[]> {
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
