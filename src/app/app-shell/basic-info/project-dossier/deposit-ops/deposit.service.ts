import { Injectable } from '@angular/core'
import { map, Observable } from 'rxjs'
import { HttpService } from 'src/app/app-shell/framework-services/http.service'
import { ServiceBase } from 'src/app/app-shell/framework-services/service.base'
import type { DepositRow } from './deposit-model'

@Injectable({ providedIn: 'root' })
export class DepositService extends ServiceBase {
  constructor(httpService: HttpService) {
    super('ProjectDossierDeposit', httpService)
  }

  getForProject(projectDossierGuid: string): Observable<DepositRow[]> {
    return this.getListWithParams({ projectDossierGuid }).pipe(
      map((items: DepositRow[] | null) => sortByDate((items ?? []).map(item => ({ ...item, projectDossierGuid }))))
    )
  }
}

// `YYYY/MM/DD` strings sort chronologically as plain strings.
export const sortByDate = (rows: DepositRow[]): DepositRow[] =>
  [...rows].sort((a, b) => (a.date ?? '').localeCompare(b.date ?? ''))
