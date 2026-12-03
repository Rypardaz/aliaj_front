import { AsyncPipe, DecimalPipe, NgTemplateOutlet } from '@angular/common'
import { Component, computed, DestroyRef, inject, signal } from '@angular/core'
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop'
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms'
import { NgSelectComponent } from '@ng-select/ng-select'
import { CurrencyMaskModule } from 'ng2-currency-mask'
import { NgxMaskDirective } from 'ngx-mask'
import { merge } from 'rxjs'
import { AppSharedDataComponent } from '../../../framework-components/app-shared-data/app-shared-data.component'
import { SwalService } from '../../../framework-services/swal.service'
import { MaterialService } from '../../material/material.service'
import { ProjectDetails, ProjectDetailsCardComponent } from '../project-details-card/project-details-card.component'
import { ProjectDossierService } from '../project-dossier.service'
import { ProjectDossierCostService } from '../cost-calculation-ops/project-dossier-cost.service'
import { normalizeMaterialGuid } from './project-dossier-cost-model'
import type {
  CreateProjectDossierCostBeforeImplementation as CreateCost,
  EditProjectDossierCostBeforeImplementation as EditCost,
  MaterialCombo,
  ProjectDossierCostBeforeImplementationItemType as CostItemType,
  ProjectDossierCostBeforeImplementationRow as CostRow
} from './project-dossier-cost-model'
import { ProjectDossierCostBeforeImplementationService } from './project-dossier-cost-before-implementation.service'
import type {
  CostBeforeImplementationSummaryCommand, CostBeforeImplementationSummaryDetails
} from './cost-before-implementation-summary-command'
import { LabelIconButtonComponent } from 'src/app/app-shell/framework-components/custom-buttons/label-icon-button.component';

type CostColumn = {
  field: 'materialGuid' | 'materialCode' | 'thickness' | 'length' | 'width' | 'density' | 'size' | 'qty' | 'fee' | 'amount'
  label: string
}

type CostSection = {
  type: CostItemType
  title: string
  addLabel: string
  columns: readonly CostColumn[]
}

const feeColumn = { field: 'fee', label: 'قیمت واحد (ریال)' } as const
const amountColumn = { field: 'amount', label: 'مبلغ (ریال)' } as const
const weightColumn = { field: 'qty', label: 'وزن (کیلوگرم)' } as const

const costSections: readonly CostSection[] = [
  {
    type: 1,
    title: 'سیم‌جوش مصرفی',
    addLabel: 'افزودن ردیف سیم‌جوش',
    columns: [
      { field: 'materialGuid', label: 'شرح کالا' },
      { field: 'materialCode', label: 'کد کالا' },
      feeColumn,
      { field: 'qty', label: 'مقدار مصرف (کیلوگرم)' },
      amountColumn
    ]
  },
  {
    type: 2,
    title: 'ورق مصرفی',
    addLabel: 'افزودن ردیف ورق',
    columns: [
      { field: 'materialGuid', label: 'جنس ورق' },
      { field: 'thickness', label: 'ضخامت (mm)' },
      { field: 'length', label: 'طول (mm)' },
      { field: 'width', label: 'عرض (mm)' },
      { field: 'density', label: 'چگالی (g/cm³)' },
      weightColumn,
      feeColumn,
      amountColumn
    ]
  },
  {
    type: 3,
    title: 'لوله',
    addLabel: 'افزودن ردیف لوله',
    columns: [
      { field: 'materialGuid', label: 'SCH' },
      { field: 'size', label: 'سایز (اینچ)' },
      { field: 'length', label: 'طول (متر)' },
      weightColumn,
      feeColumn,
      amountColumn
    ]
  }
]

const pipeWeightPerMetre: Record<'SCH40' | 'SCH80', Record<number, number>> = {
  SCH40: { 0.5: 1.68, 0.75: 2.2, 1: 3.24, 1.5: 4.86, 2: 5.66, 3: 11.29, 4: 16.05, 6: 28.19, 8: 42.55 },
  SCH80: { 0.5: 2.17, 0.75: 3, 1: 4.47, 1.5: 6.76, 2: 8.63, 3: 15.27, 4: 22.29, 6: 41.98, 8: 63.72 }
}
const pipeSizes = [0.5, 0.75, 1, 1.5, 2, 3, 4, 6, 8]

@Component({
  selector: 'app-cost-before-implementation-ops',
  templateUrl: './cost-before-implementation-ops.component.html',
  imports: [
    AsyncPipe, DecimalPipe, NgTemplateOutlet, NgSelectComponent, NgxMaskDirective, ProjectDetailsCardComponent,
    ReactiveFormsModule, LabelIconButtonComponent, CurrencyMaskModule
  ],
  providers: [SwalService],
  styles: [`
    .cost-material { min-width: 12rem; }
    .cost-number { min-width: 6rem; }
    .cost-unconfirmed > td { background-color: var(--bs-warning-bg-subtle, #fff8e5); }
  `]
})
export class CostBeforeImplementationOpsComponent extends AppSharedDataComponent {
  private readonly fb = inject(FormBuilder)
  private readonly destroyRef = inject(DestroyRef)
  private readonly projectDossierService = inject(ProjectDossierService)
  private readonly costService = inject(ProjectDossierCostBeforeImplementationService)
  private readonly projectCostService = inject(ProjectDossierCostService)
  private readonly materialService = inject(MaterialService)
  private readonly swalService = inject(SwalService)

  // A new object per load, so in-flight requests can detect that the project was reloaded.
  private project: { guid: string } | null = null
  private readonly rows = signal<CostRow[]>([])
  private readonly materials = signal<MaterialCombo[]>([])
  private readonly materialsByGuid = computed(() => new Map(this.materials().map(material => [material.guid, material])))

  protected readonly projectDetails = signal<(ProjectDetails & CostBeforeImplementationSummaryDetails) | null>(null)
  protected readonly editing = signal<{ type: CostItemType; row?: CostRow } | null>(null)

  private readonly previousMaterial = computed(() => {
    const row = this.editing()?.row
    if (!row?.materialGuid || this.materialsByGuid().has(row.materialGuid)) return undefined
    return {
      guid: row.materialGuid,
      title: row.materialName || row.materialCode || row.materialGuid,
      code: row.materialCode
    }
  })
  protected readonly editorMaterials = computed(() => {
    const previous = this.previousMaterial()
    return previous ? [...this.materials(), previous] : this.materials()
  })
  protected readonly sizeChoices = computed(() => {
    const previousSize = this.editing()?.row?.size
    if (previousSize == null || pipeSizes.includes(previousSize)) return pipeSizes
    return [...pipeSizes, previousSize].sort((a, b) => a - b)
  })
  protected readonly sections = computed(() => costSections.map(section => {
    const rows = this.rows().filter(row => row.itemType === section.type)
    return {
      ...section,
      rows,
      qtyTotal: rows.reduce((total, row) => total + row.qty, 0),
      amountTotal: rows.reduce((total, row) => total + row.amount, 0)
    }
  }))
  protected readonly rowCount = computed(() => this.rows().length)
  protected readonly unconfirmedCount = computed(() => this.rows().filter(row => !row.confirmed).length)

  private readonly amountValidators = [
    Validators.min(0), Validators.max(Number.MAX_SAFE_INTEGER), Validators.pattern(/^\d+$/)
  ]

  protected readonly summaryForm = this.fb.group({
    otherMaterialCost: this.fb.control<number | null>(null, this.amountValidators),
    contractingCost: this.fb.control<number | null>(null, this.amountValidators)
  })

  private readonly summaryInputs = toSignal(this.summaryForm.valueChanges, { initialValue: this.summaryForm.value })

  protected readonly summary = computed(() => {
    const [wire, sheet, pipe] = this.sections().map(section => section.amountTotal)
    const { otherMaterialCost, contractingCost } = this.summaryInputs()
    const total = wire + sheet + pipe + (otherMaterialCost ?? 0) + (contractingCost ?? 0)
    const contractAmount = this.projectDetails()?.contractAmount
    const ratio = (cost: number): number | null =>
      contractAmount ? Math.round(cost / contractAmount * 10_000) / 100 : null

    return {
      weldingWireCost: wire,
      sheetCost: sheet,
      pipeCost: pipe,
      totalProjectCost: total,
      costToSalesRatio: ratio(total),
      weldingWireCostToSalesRatio: ratio(wire),
      sheetCostToSalesRatio: ratio(sheet),
      pipeCostToSalesRatio: ratio(pipe)
    }
  })

  protected readonly summaryAmounts = [
    { field: 'weldingWireCost', label: 'هزینه سیم‌جوش' },
    { field: 'sheetCost', label: 'هزینه ورق' },
    { field: 'pipeCost', label: 'هزینه لوله' }
  ] as const

  protected readonly summaryManualFields = [
    { name: 'otherMaterialCost', label: 'هزینه سایر متریال' },
    { name: 'contractingCost', label: 'هزینه پیمانکاری' }
  ] as const

  protected readonly summaryRatios = [
    { field: 'costToSalesRatio', label: 'نسبت جمع هزینه به فروش' },
    { field: 'weldingWireCostToSalesRatio', label: 'نسبت هزینه سیم‌جوش به فروش' },
    { field: 'sheetCostToSalesRatio', label: 'نسبت هزینه ورق به فروش' },
    { field: 'pipeCostToSalesRatio', label: 'نسبت هزینه لوله به فروش' }
  ] as const

  protected readonly form = this.fb.group({
    materialGuid: this.fb.control<string | null>(null, Validators.required),
    thickness: this.fb.control<number | null>(null),
    length: this.fb.control<number | null>(null),
    width: this.fb.control<number | null>(null),
    density: this.fb.control<number | null>(null),
    size: this.fb.control<number | null>(null),
    qty: this.fb.control<number | null>(null),
    fee: this.fb.control<number | null>(null, [
      Validators.required, Validators.pattern(/^\d+$/), Validators.max(Number.MAX_SAFE_INTEGER)
    ])
  })

  override async ngOnInit(): Promise<void> {
    this.breadcrumbService.reset()
    this.breadcrumbService.setTitle('محاسبه هزینه قبل از اجرا')

    this.activatedRoute.paramMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(params => void this.loadCosts(params.get('guid')))

    const materials = await this.execute(this.materialService.getForCombo<MaterialCombo[]>()) ?? []
    this.materials.set(materials.flatMap(material => {
      const guid = normalizeMaterialGuid(material.guid)
      return guid ? [{ ...material, guid }] : []
    }))

    const { materialGuid, size, length, qty } = this.form.controls
    merge(materialGuid.valueChanges, size.valueChanges, length.valueChanges)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        if (this.editing()?.type !== 3) return

        // The child control emits before the form updates its aggregate value.
        const previous = this.form.value
        if (materialGuid.value !== previous.materialGuid || size.value !== previous.size || length.value !== previous.length) {
          qty.reset(null)
        }
      })
  }

  private async loadCosts(guid: string): Promise<void> {
    const project = { guid }
    this.project = project
    this.projectDetails.set(null)
    this.rows.set([])
    this.editing.set(null)
    this.summaryForm.reset()

    const details = await this.execute(
      this.projectDossierService.getForEdit<ProjectDetails & CostBeforeImplementationSummaryDetails>(guid)
    ) ?? null
    if (this.project !== project) return

    this.projectDetails.set(details)
    this.summaryForm.reset({
      otherMaterialCost: details?.otherMaterialCostBeforImplementation ?? null,
      contractingCost: details?.contractingCostBeforImplementation ?? null
    })

    const rows = await this.execute(this.costService.getForProject(guid))
    if (this.project !== project) return

    this.rows.set(rows?.length ? rows : await this.copyProjectCosts(project))
  }

  /**
   * The first time this form is opened for a project, the rows from the project's cost calculation (F2)
   * are copied in as unconfirmed rows, so the user reviews each one against current prices.
   */
  private async copyProjectCosts(project: { guid: string }): Promise<CostRow[]> {
    const sourceRows = await this.execute(this.projectCostService.getForProject(project.guid)) ?? []
    const copied: CostRow[] = []

    for (const source of sourceRows) {
      if (this.project !== project) return []
      if (!source.materialGuid) continue

      const command: CreateCost = {
        projectDossierGuid: project.guid,
        itemType: source.itemType,
        itemNo: source.itemNo,
        materialGuid: source.materialGuid,
        thickness: source.thickness,
        length: source.length,
        width: source.width,
        density: source.density,
        size: source.size,
        qty: source.qty,
        fee: source.fee,
        amount: source.amount,
        confirmed: false
      }
      const guid = await this.executeWithLoading(this.costService.create<string>(command))
      if (!guid) break

      copied.push({ ...command, guid, materialCode: source.materialCode, materialName: source.materialName })
    }

    if (copied.length && this.project === project) {
      this.notificationService.info('ردیف‌های محاسبه هزینه پروژه بارگذاری شد؛ لطفاً هر ردیف را بررسی و تایید کنید.')
    }
    return copied
  }

  protected editRow(type: CostItemType, row?: CostRow): void {
    this.form.reset(row ?? { density: type === 2 ? 7.85 : null }, { emitEvent: false })
    this.editing.set({ type, row })
  }

  protected cancelEdit(): void {
    this.editing.set(null)
  }

  protected materialName(row: CostRow): string {
    return this.materialsByGuid().get(row.materialGuid)?.title || row.materialName || row.materialGuid || '—'
  }

  protected materialCode(row: CostRow): string {
    return this.materialsByGuid().get(row.materialGuid)?.code || row.materialCode || '—'
  }

  private get selectedMaterial() {
    const guid = this.form.controls.materialGuid.value
    const previous = this.previousMaterial()
    return this.materialsByGuid().get(guid) ?? (previous?.guid === guid ? previous : undefined)
  }

  protected get selectedMaterialCode(): string {
    return this.selectedMaterial?.code || '—'
  }

  private get pipeRate(): number | undefined {
    const material = this.selectedMaterial
    const schedule = [material?.code, material?.title]
      .map(value => value?.toUpperCase().replace(/[\s-]/g, ''))
      .find(value => value === 'SCH40' || value === 'SCH80')

    return schedule ? pipeWeightPerMetre[schedule][this.form.controls.size.value] : undefined
  }

  protected get needsPipeWeight(): boolean {
    const { materialGuid, size } = this.form.value
    return this.editing()?.type === 3 && materialGuid != null && size != null && this.pipeRate == null
  }

  protected get previewQty(): number | null {
    const { thickness, length, width, density, qty } = this.form.value
    switch (this.editing()?.type) {
      case 2:
        if ([thickness, length, width, density].some(value => value == null)) return null
        return thickness * length * width * density / 1_000_000
      case 3: {
        const rate = this.pipeRate
        return rate == null ? qty : length == null ? null : rate * length
      }
      default:
        return qty
    }
  }

  protected get previewAmount(): number | null {
    const qty = this.previewQty
    const fee = this.form.controls.fee.value
    return qty == null || fee == null ? null : Math.round(qty * fee)
  }

  protected readonly stripFeeLeadingZeros = (value: unknown): string =>
    String(value ?? '').replace(/^(-?)0+(?=\d)/, '$1')

  protected readonly toFeeNumber = (value: string | number | null | undefined): number | null =>
    value == null || value === '' ? null : Number(value)

  protected async saveRow(): Promise<void> {
    const project = this.project
    const { type: itemType, row } = this.editing()

    this.form.markAllAsTouched()
    // The pipe weight input can be removed before its control's validity is recalculated.
    for (const control of Object.values(this.form.controls)) {
      control.updateValueAndValidity({ onlySelf: true, emitEvent: false })
    }
    this.form.updateValueAndValidity({ emitEvent: false })
    if (this.form.invalid) {
      this.notificationService.error('لطفاً مقادیر مشخص‌شده را به درستی وارد کنید.')
      return
    }

    const { materialGuid, thickness, length, width, density, size, fee } = this.form.getRawValue()
    const qty = this.previewQty
    const amount = this.previewAmount
    const material = this.selectedMaterial
    if (qty < 0 || !Number.isSafeInteger(amount)) {
      this.notificationService.error('مقدار مصرف یا مبلغ ردیف معتبر نیست.')
      return
    }

    const command: CreateCost = {
      projectDossierGuid: project.guid,
      itemType,
      itemNo: row?.itemNo ?? this.rows().reduce(
        (max, cost) => cost.itemType === itemType ? Math.max(max, cost.itemNo) : max, 0
      ) + 1,
      materialGuid,
      thickness: itemType === 2 ? thickness : null,
      length: itemType === 1 ? null : length,
      width: itemType === 2 ? width : null,
      density: itemType === 2 ? density : null,
      size: itemType === 3 ? size : null,
      qty,
      fee,
      amount,
      // Saving a row the user has entered or reviewed counts as confirming it.
      confirmed: true
    }

    const guid = row
      ? await this.executeWithLoading(this.costService.edit({ ...command, guid: row.guid } satisfies EditCost))
        .then(result => result === undefined ? undefined : row.guid)
      : await this.executeWithLoading(this.costService.create<string>(command))
    if (!guid || this.project !== project) return

    const saved = { ...command, guid, materialCode: material.code, materialName: material.title }
    this.rows.update(rows => row ? rows.map(cost => cost.guid === guid ? saved : cost) : [...rows, saved])
    this.cancelEdit()
    this.notificationService.succeded()
  }

  protected async toggleConfirmed(row: CostRow): Promise<void> {
    const project = this.project
    const { materialCode, materialName, materialGuid, ...rest } = row
    if (!materialGuid) {
      this.notificationService.error('کالای این ردیف مشخص نیست؛ ابتدا ردیف را ویرایش کنید.')
      return
    }
    const command: EditCost = { ...rest, materialGuid, confirmed: !row.confirmed }

    const result = await this.executeWithLoading(this.costService.edit(command))
    if (result === undefined || this.project !== project) return

    this.rows.update(rows => rows.map(cost => cost.guid === row.guid ? { ...cost, confirmed: command.confirmed } : cost))
  }

  protected async deleteRow(row: CostRow): Promise<void> {
    const project = this.project
    const confirmation = await this.swalService.fireSwal('', 'آیا از حذف این ردیف اطمینان دارید؟')
    if (!confirmation.value || this.project !== project) return

    const result = await this.executeWithLoading(this.costService.delete(row.guid))
    if (result === undefined || this.project !== project) return

    this.rows.update(rows => rows.filter(cost => cost.guid !== row.guid))
    this.notificationService.succeded()
  }

  protected async saveSummary(): Promise<void> {
    const project = this.project
    if (this.summaryForm.invalid) {
      this.summaryForm.markAllAsTouched()
      return
    }

    const { otherMaterialCost, contractingCost } = this.summaryForm.getRawValue()
    const totals = this.summary()
    const command: CostBeforeImplementationSummaryCommand = {
      guid: project.guid,
      weldingWireCostBeforImplementation: totals.weldingWireCost,
      sheetCostBeforImplementation: totals.sheetCost,
      pipeCostBeforImplementation: totals.pipeCost,
      otherMaterialCostBeforImplementation: otherMaterialCost,
      contractingCostBeforImplementation: contractingCost,
      totalProjectCostBeforImplementation: totals.totalProjectCost,
      costToSalesRatioBeforImplementation: totals.costToSalesRatio,
      weldingWireCostToSalesRatioBeforImplementation: totals.weldingWireCostToSalesRatio,
      sheetCostToSalesRatioBeforImplementation: totals.sheetCostToSalesRatio,
      pipeCostToSalesRatioBeforImplementation: totals.pipeCostToSalesRatio
    }

    const result = await this.executeWithLoading(this.projectDossierService.editCostBeforeImplementation(command))
    if (result === undefined || this.project !== project) return

    this.notificationService.succeded()
    this.summaryForm.markAsPristine()
  }

  protected navigateToList(): void {
    void this.router.navigateByUrl('/basic-info/pmis/pre-execution-cost')
  }
}
