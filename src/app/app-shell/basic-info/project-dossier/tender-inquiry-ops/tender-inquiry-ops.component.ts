import { NgSelectModule } from '@ng-select/ng-select'
import { takeUntilDestroyed } from '@angular/core/rxjs-interop'
import { TenderInquiryCommand } from './tender-inquiry-command'
import { ProjectDossierService } from '../project-dossier.service'
import { ProjectDetailsCardComponent } from '../project-details-card/project-details-card.component'
import { ListItemService } from '../../list-item/list-item.service'
import { ComboBase } from '../../../framework-components/combo-base'
import { Component, DestroyRef, inject, OnInit } from '@angular/core'
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms'
import { LabelIconButtonComponent } from '../../../framework-components/custom-buttons/label-icon-button.component'
import { CustomInputComponent } from '../../../framework-components/custom-controls/custom-input/custom-input.component'
import { AppSharedDataComponent } from 'src/app/app-shell/framework-components/app-shared-data/app-shared-data.component'
import { CommonModule } from '@angular/common'
import { CurrencyMaskModule } from "ng2-currency-mask";

type LookupName = 'inquiryResults' | 'lossReasons'

@Component({
  selector: 'app-tender-inquiry-ops',
  templateUrl: './tender-inquiry-ops.component.html',
  imports: [
    ReactiveFormsModule,
    NgSelectModule,
    CustomInputComponent,
    ProjectDetailsCardComponent,
    LabelIconButtonComponent,
    CommonModule,
    CurrencyMaskModule
  ]
})
export class TenderInquiryOpsComponent extends AppSharedDataComponent implements OnInit {
  guid: string | null = null
  inquiryResults: ComboBase[] = []
  lossReasons: ComboBase[] = []

  private readonly lookupGroupIds: Record<LookupName, string> = {
    inquiryResults: '18',
    lossReasons: '19'
  }

  private readonly fb = inject(FormBuilder)
  private readonly destroyRef = inject(DestroyRef)
  private readonly listItemService = inject(ListItemService)
  private readonly projectDossierService = inject(ProjectDossierService)

  form = this.fb.group({
    guid: [''],
    projectCode: ['', Validators.required],
    saleDepartmentName: ['', Validators.required],
    taskMasterName: ['', Validators.required],
    applicationTypeName: ['', Validators.required],
    projectTypeName: ['', Validators.required],
    description: [''],
    no: [''],
    documentReceivedDate: [''],
    submissionDeadline: [''],
    guaranteeReceivedDate: [''],
    inquirySentDate: [''],
    quotedAmount: [null as number | null, [Validators.min(0), Validators.pattern(/^\d+$/)]],
    inquiryResultGuid: [null as string | null],
    lossReasonGuid: [{ value: null as string | null, disabled: true }],
    winner: [{ value: '', disabled: true }],
    winningAmount: [{ value: null as number | null, disabled: true }, [Validators.min(0), Validators.pattern(/^\d+$/)]]
  })

  get isLoss(): boolean {
    return this.inquiryResults.find(item => item.guid === this.form.controls.inquiryResultGuid.value)?.title.trim() === 'باخت'
  }

  override async ngOnInit() {
    await super.ngOnInit()

    this.breadcrumbService.reset()
    this.breadcrumbService.setTitle('فرم استعلام / مناقصه')


    for (const name of Object.keys(this.lookupGroupIds) as LookupName[]) {
      this.listItemService.getForCombo<ComboBase[]>(this.lookupGroupIds[name])
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe(data => {
          this[name] = data
          if (name === 'inquiryResults') this.updateLossFields()
        })
    }

    this.form.controls.inquiryResultGuid.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.updateLossFields())

    this.activatedRoute.paramMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(async (params) => {
        this.guid = params.get('guid')
        if (this.guid) await this.getForEdit()
      })
  }

  private updateLossFields(): void {
    const controls = [this.form.controls.lossReasonGuid, this.form.controls.winner, this.form.controls.winningAmount]
    for (const control of controls) {
      if (this.isLoss) control.enable({ emitEvent: false })
      else control.disable({ emitEvent: false })
    }
  }

  async getForEdit() {
    const result = await this.executeWithLoading(this.projectDossierService.getForEdit<TenderInquiryCommand>(this.guid))
    this.form.patchValue(result)
    this.updateLossFields()
    this.form.markAsPristine()
  }

  async submit() {
    const command: TenderInquiryCommand = {
      ...this.form.getRawValue(),
      lossReasonGuid: this.isLoss ? this.form.controls.lossReasonGuid.value : null,
      winner: this.isLoss ? this.form.controls.winner.value : '',
      winningAmount: this.isLoss ? this.form.controls.winningAmount.value : null
    }

    await this.executeWithLoading(this.projectDossierService.editInquiryInformation(command))
    this.notificationService.succeded()

    this.form.markAsPristine()
    this.router.navigateByUrl(`/basic-info/pmis/tender-inquiry/edit/${this.guid}`)
  }

  navigateToList(): void {
    this.router.navigateByUrl('/basic-info/pmis/tender-inquiry')
  }
}
