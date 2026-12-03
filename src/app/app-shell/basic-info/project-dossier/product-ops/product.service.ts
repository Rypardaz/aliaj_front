import { Injectable } from '@angular/core'
import { map, Observable } from 'rxjs'
import { HttpService } from 'src/app/app-shell/framework-services/http.service'
import { ServiceBase } from 'src/app/app-shell/framework-services/service.base'
import type { ShipmentEstimateCommand } from '../shipment-estimate-ops/shipment-estimate-command'
import type { ProductRow } from './product-model'

@Injectable({ providedIn: 'root' })
export class ProductService extends ServiceBase {
  constructor(httpService: HttpService) {
    super('ProjectDossierProduct', httpService)
  }

  getForProject(projectDossierGuid: string): Observable<ProductRow[]> {
    return this.getListWithParams({ projectDossierGuid }).pipe(
      map((items: ProductRow[] | null) => (items ?? [])
        .map(item => ({ ...item, projectDossierGuid }))
        .sort((a, b) => a.itemNo - b.itemNo))
    )
  }

  setShipmentEstimate(command: ShipmentEstimateCommand) {
    const path = `${this.baseUrl}/SetSendPrediction`
    return this.httpService.post(path, command)
  }
}
