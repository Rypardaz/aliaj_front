import { Injectable } from "@angular/core"
import { HttpService } from "../../framework-services/http.service"
import { ServiceBase } from "../../framework-services/service.base"
import type { ContractInfoCommand } from "./contract-info-ops/contract-info-command"

@Injectable({
  providedIn: 'root'
})
export class ProjectDossierService extends ServiceBase {

  constructor(httpService: HttpService) {
    super("ProjectDossier", httpService)
  }

  editInquiryInformation(searchModel) {
    const path = `${this.baseUrl}/EditInquiryInformation`
    return this.httpService.post(path, searchModel)
  }

  editContractInformation(command: ContractInfoCommand) {
    const path = `${this.baseUrl}/EditContractInformation`
    return this.httpService.post(path, command)
  }
}