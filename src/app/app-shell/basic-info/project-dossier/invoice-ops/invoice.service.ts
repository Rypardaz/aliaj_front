import { Injectable } from '@angular/core'
import { map, Observable } from 'rxjs'
import { HttpService } from 'src/app/app-shell/framework-services/http.service'
import { ServiceBase } from 'src/app/app-shell/framework-services/service.base'
import { InvoiceRow } from './invoice-model'

@Injectable({ providedIn: 'root' })
export class InvoiceService extends ServiceBase {
  constructor(httpService: HttpService) {
    super('ProjectDossierInvoice', httpService)
  }

  getForProject(projectDossierGuid: string): Observable<InvoiceRow[]> {
    return this.getListWithParams({ projectDossierGuid }).pipe(
      map((items: InvoiceRow[] | null) => sortByDate((items ?? []).map(item => ({ ...item, projectDossierGuid }))))
    )
  }
}

// `YYYY/MM/DD` strings sort chronologically as plain strings.
export const sortByDate = (rows: InvoiceRow[]): InvoiceRow[] =>
  [...rows].sort((a, b) => (a.date ?? '').localeCompare(b.date ?? ''))
