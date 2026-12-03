import { Injectable } from "@angular/core"
import { HttpService } from "../../framework-services/http.service"
import { ServiceBase } from "../../framework-services/service.base"
import type { ContractInfoCommand } from "./contract-info-ops/contract-info-command"
import type { CostBeforeImplementationSummaryCommand } from "./cost-before-implementation-ops/cost-before-implementation-summary-command"
import type { CostSummaryCommand } from "./cost-calculation-ops/cost-summary-command"
import type { InvoiceDeductionsCommand } from "./invoice-ops/invoice-deductions-command"
import type { ShippingEstimateCommand } from "./shipment-estimate-ops/shipment-estimate-command"
import type { ActualCostSummaryCommand } from "./actual-cost-ops/actual-cost-summary-command"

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

  editCost(command: CostSummaryCommand) {
    const path = `${this.baseUrl}/EditCost`
    return this.httpService.post(path, command)
  }

  editInvoice(command: InvoiceDeductionsCommand) {
    const path = `${this.baseUrl}/EditInvoice`
    return this.httpService.post(path, command)
  }

  editShippingEstimate(command: ShippingEstimateCommand) {
    const path = `${this.baseUrl}/EditShippingEstimate`
    return this.httpService.post(path, command)
  }

  editCostBeforeImplementation(command: CostBeforeImplementationSummaryCommand) {
    const path = `${this.baseUrl}/EditCostBeforeImplementation`
    return this.httpService.post(path, command)
  }

  editActualCost(command: ActualCostSummaryCommand) {
    const path = `${this.baseUrl}/EditActualCost`
    return this.httpService.post(path, command)
  }
}