import { AsyncPipe } from '@angular/common'
import { Component, DestroyRef, inject } from '@angular/core'
import { takeUntilDestroyed } from '@angular/core/rxjs-interop'
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms'
import { CurrencyMaskModule } from 'ng2-currency-mask'
import { ContractInfoCommand } from './contract-info-command'
import { ProjectDossierService } from '../project-dossier.service'
import { ProjectDetails, ProjectDetailsCardComponent } from '../project-details-card/project-details-card.component'
import { LabelIconButtonComponent } from '../../../framework-components/custom-buttons/label-icon-button.component'
import { CustomInputComponent } from '../../../framework-components/custom-controls/custom-input/custom-input.component'
import { AppSharedDataComponent } from 'src/app/app-shell/framework-components/app-shared-data/app-shared-data.component'

@Component({
  selector: 'app-contract-info-ops',
  templateUrl: './contract-info-ops.component.html',
  imports: [
    ReactiveFormsModule,
    CustomInputComponent,
    ProjectDetailsCardComponent,
    LabelIconButtonComponent,
    AsyncPipe,
    CurrencyMaskModule
  ]
})
export class ContractInfoOpsComponent extends AppSharedDataComponent {
  private readonly fb = inject(FormBuilder)
  private readonly destroyRef = inject(DestroyRef)
  private readonly projectDossierService = inject(ProjectDossierService)

  protected projectDetails: ProjectDetails | null = null

  protected readonly form = this.fb.nonNullable.group({
    guid: [''],
    contractDate: [''],
    contractAmount: this.fb.control<number | null>(null, [
      Validators.min(0), Validators.max(Number.MAX_SAFE_INTEGER), Validators.pattern(/^\d+$/)
    ]),
    downPaymentPercentage: this.fb.control<number | null>(null, [
      Validators.min(-2147483648), Validators.max(2147483647), Validators.pattern(/^-?\d+$/)
    ]),
    contractDeliveryDate: [''],
    employerNotificationDate: ['']
  })

  override async ngOnInit(): Promise<void> {
    this.breadcrumbService.reset()
    this.breadcrumbService.setTitle('اطلاعات قرارداد')

    this.activatedRoute.paramMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(params => {
        const guid = params.get('guid')
        if (guid) void this.getForEdit(guid)
      })
  }

  private async getForEdit(guid: string): Promise<void> {
    this.form.reset()
    this.projectDetails = null

    const result = await this.executeWithLoading(
      this.projectDossierService.getForEdit<ContractInfoCommand & ProjectDetails>(guid)
    )
    if (!result || guid !== this.activatedRoute.snapshot.paramMap.get('guid')) return

    this.projectDetails = result
    this.form.reset({
      guid,
      contractDate: result.contractDate ?? '',
      contractAmount: result.contractAmount ?? null,
      downPaymentPercentage: result.downPaymentPercentage ?? null,
      contractDeliveryDate: result.contractDeliveryDate ?? '',
      employerNotificationDate: result.employerNotificationDate ?? ''
    })
  }

  protected async submit(): Promise<void> {
    const command: ContractInfoCommand = this.form.getRawValue()
    if (!command.guid || this.loading$.value) return

    if (this.form.invalid) {
      this.form.markAllAsTouched()
      return
    }

    const result = await this.executeWithLoading(this.projectDossierService.editContractInformation(command))
    if (result === undefined) return

    this.notificationService.succeded()
    this.form.markAsPristine()
  }

  protected navigateToList(): void {
    this.router.navigateByUrl('/basic-info/pmis/contract-info')
  }
}
