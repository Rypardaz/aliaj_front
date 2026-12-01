import { Injectable } from '@angular/core'
import { HttpService } from 'src/app/app-shell/framework-services/http.service'
import { ServiceBase } from 'src/app/app-shell/framework-services/service.base'

@Injectable({ providedIn: 'root' })
export class ProductService extends ServiceBase {
  constructor(httpService: HttpService) {
    super('ProjectDossierProduct', httpService)
  }
}
