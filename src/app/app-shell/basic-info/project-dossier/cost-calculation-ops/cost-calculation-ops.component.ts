import { AsyncPipe, DecimalPipe, NgTemplateOutlet } from '@angular/common'
import { Component, computed, DestroyRef, inject, signal } from '@angular/core'
import { takeUntilDestroyed } from '@angular/core/rxjs-interop'
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms'
import { NgSelectComponent } from '@ng-select/ng-select'
import { catchError, combineLatest, distinctUntilChanged, forkJoin, map, of, startWith, switchMap } from 'rxjs'
import { AppSharedDataComponent } from '../../../framework-components/app-shared-data/app-shared-data.component'
import type { ComboBase } from '../../../framework-components/combo-base'
import { SwalService } from '../../../framework-services/swal.service'
import { MaterialService } from '../../material/material.service'
import { ProjectDetails, ProjectDetailsCardComponent } from '../project-details-card/project-details-card.component'
import { ProjectDossierService } from '../project-dossier.service'
import type {
  CreateProjectDossierCost, EditProjectDossierCost, MaterialCombo, ProjectDossierCostItemType, ProjectDossierCostRow
} from './project-dossier-cost-model'
import { ProjectDossierCostService } from './project-dossier-cost.service'

type CostColumn = {
  field: 'materialId' | 'materialCode' | 'thickness' | 'length' | 'width' | 'density' | 'size' | 'qty' | 'fee' | 'amount'
  label: string
}

type CostSection = {
  type: ProjectDossierCostItemType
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
      { field: 'materialId', label: 'شرح کالا' },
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
      { field: 'materialId', label: 'جنس ورق' },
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
      { field: 'materialId', label: 'SCH' },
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
  selector: 'app-cost-calculation-ops',
  templateUrl: './cost-calculation-ops.component.html',
  imports: [AsyncPipe, DecimalPipe, NgTemplateOutlet, NgSelectComponent, ProjectDetailsCardComponent, ReactiveFormsModule],
  providers: [SwalService],
  styles: [`
    .cost-material { min-width: 12rem; }
    .cost-number { min-width: 6rem; }
  `]
})
export class CostCalculationOpsComponent extends AppSharedDataComponent {
  private readonly fb = inject(FormBuilder)
  private readonly destroyRef = inject(DestroyRef)
  private readonly projectDossierService = inject(ProjectDossierService)
  private readonly costService = inject(ProjectDossierCostService)
  private readonly materialService = inject(MaterialService)
  private readonly swalService = inject(SwalService)

  private readonly project = signal<{ id: number; details: ProjectDetails } | null>(null)
  private readonly rows = signal<ProjectDossierCostRow[]>([])
  private readonly materials = signal<MaterialCombo[]>([])
  private readonly materialsById = computed(() => new Map(this.materials().map(material => [material.id, material])))

  protected readonly projectDetails = computed(() => this.project()?.details)
  protected readonly editing = signal<{ type: ProjectDossierCostItemType; row?: ProjectDossierCostRow } | null>(null)
  private readonly previousMaterial = computed(() => {
    const row = this.editing()?.row
    if (!row || this.materialsById().has(row.materialId)) return undefined
    return {
      id: row.materialId,
      title: row.materialName || row.materialCode || String(row.materialId),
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

  protected readonly form = this.fb.group({
    materialId: this.fb.control<number | null>(null, Validators.required),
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
    this.breadcrumbService.setTitle('محاسبه هزینه پروژه')

    this.activatedRoute.paramMap
      .pipe(
        map(params => params.get('guid')),
        distinctUntilChanged(),
        switchMap(guid => {
          this.project.set(null)
          this.rows.set([])
          this.editing.set(null)

          if (!guid) return of(null)

          return forkJoin({
            details: this.projectDossierService.getForEdit<ProjectDetails>(guid),
            projects: this.projectDossierService.getForCombo<ComboBase[]>(),
            materials: this.materialService.getForCombo<MaterialCombo[]>()
          }).pipe(
            switchMap(({ details, projects, materials }) => {
              const project = projects.find(item => item.guid.toLowerCase() === guid.toLowerCase())
              if (!details || !project || !Number.isSafeInteger(project.id) || project.id <= 0) return of(null)

              return this.costService.getForProject(project.id).pipe(
                map(rows => ({ project: { id: project.id, details }, rows, materials }))
              )
            }),
            catchError(() => of(null))
          )
        }),
        takeUntilDestroyed(this.destroyRef)
      ).subscribe(result => {
        if (!result) return

        this.project.set(result.project)
        this.rows.set(result.rows)
        this.materials.set(result.materials)
      })

    const { materialId, size, length, qty } = this.form.controls
    combineLatest([
      materialId.valueChanges.pipe(startWith(null)),
      size.valueChanges.pipe(startWith(null)),
      length.valueChanges.pipe(startWith(null))
    ]).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      if (this.editing()?.type === 3) qty.reset(null)
    })
  }

  protected editRow(type: ProjectDossierCostItemType, row?: ProjectDossierCostRow): void {
    this.form.reset(row ?? { density: type === 2 ? 7.85 : null }, { emitEvent: false })
    this.editing.set({ type, row })
  }

  protected cancelEdit(): void {
    this.editing.set(null)
  }

  protected materialName(row: ProjectDossierCostRow): string {
    return this.materialsById().get(row.materialId)?.title || row.materialName || String(row.materialId)
  }

  protected materialCode(row: ProjectDossierCostRow): string {
    return this.materialsById().get(row.materialId)?.code || row.materialCode || '—'
  }

  private get selectedMaterial() {
    const id = this.form.controls.materialId.value
    const previous = this.previousMaterial()
    return this.materialsById().get(id) ?? (previous?.id === id ? previous : undefined)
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
    const { materialId, size } = this.form.value
    return this.editing()?.type === 3 && materialId != null && size != null && this.pipeRate == null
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

  protected async saveRow(): Promise<void> {
    const project = this.project()
    const editing = this.editing()
    if (!project || !editing || this.loading$.value) return

    this.form.markAllAsTouched()
    if (this.form.invalid) return

    const { materialId, thickness, length, width, density, size, fee } = this.form.getRawValue()
    const qty = this.previewQty
    const amount = this.previewAmount
    const material = this.selectedMaterial
    if (!material || qty == null || qty < 0 || !Number.isFinite(qty) || !Number.isSafeInteger(amount)) {
      this.notificationService.error('مقدار مصرف یا مبلغ ردیف معتبر نیست.')
      return
    }

    const itemType = editing.type
    const row = editing.row
    const command: CreateProjectDossierCost = {
      projectDossierId: project.id,
      itemType,
      itemNo: row?.itemNo ?? this.rows().reduce(
        (max, cost) => cost.itemType === itemType ? Math.max(max, cost.itemNo) : max, 0
      ) + 1,
      materialId,
      thickness: itemType === 2 ? thickness : null,
      length: itemType === 1 ? null : length,
      width: itemType === 2 ? width : null,
      density: itemType === 2 ? density : null,
      size: itemType === 3 ? size : null,
      qty,
      fee,
      amount
    }

    let guid: string
    if (row) {
      const editCommand: EditProjectDossierCost = { ...command, guid: row.guid }
      const result = await this.executeWithLoading(this.costService.edit(editCommand))
      if (result === undefined) return
      guid = row.guid
    } else {
      guid = await this.executeWithLoading(this.costService.create<string>(command))
      if (!guid) return
    }
    if (this.project() !== project) return

    const saved = { ...command, guid, materialCode: material.code, materialName: material.title }
    this.rows.update(rows => row ? rows.map(cost => cost.guid === guid ? saved : cost) : [...rows, saved])
    this.cancelEdit()
    this.notificationService.succeded()
  }

  protected async deleteRow(row: ProjectDossierCostRow): Promise<void> {
    const project = this.project()
    if (!project || this.editing() || this.loading$.value) return

    const confirmation = await this.swalService.fireSwal('', 'آیا از حذف این ردیف اطمینان دارید؟')
    if (!confirmation.value || this.project() !== project || this.editing() || this.loading$.value) return

    const result = await this.executeWithLoading(this.costService.delete(row.guid))
    if (result === undefined || this.project() !== project) return

    this.rows.update(rows => rows.filter(cost => cost.guid !== row.guid))
    this.notificationService.succeded()
  }

  protected navigateToList(): void {
    void this.router.navigateByUrl('/basic-info/pmis/cost-calculation')
  }
}
