import { AsyncPipe, DecimalPipe } from '@angular/common'
import { Component, computed, DestroyRef, inject, signal } from '@angular/core'
import { takeUntilDestroyed } from '@angular/core/rxjs-interop'
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms'
import { LabelIconButtonComponent } from 'src/app/app-shell/framework-components/custom-buttons/label-icon-button.component'
import { DateMaskDirective } from 'src/app/app-shell/framework-components/directives/date-mask.directive'
import { AppSharedDataComponent } from '../../../framework-components/app-shared-data/app-shared-data.component'
import { CustomInputComponent } from '../../../framework-components/custom-controls/custom-input/custom-input.component'
import { ProductService } from '../product-ops/product.service'
import { ProjectDetails, ProjectDetailsCardComponent } from '../project-details-card/project-details-card.component'
import { ProjectDossierService } from '../project-dossier.service'
import {
  BUY_STATES, MATERIAL_PURCHASE_STATES, type ProductSendPredictionCommand, type ProductSendPredictionRow,
  type ShippingEstimateCommand
} from './product-send-prediction-command'

const DATE_PATTERN = /^\d{4}\/\d{2}\/\d{2}$/

@Component({
  selector: 'app-product-send-prediction-ops',
  templateUrl: './product-send-prediction-ops.component.html',
  imports: [
    AsyncPipe, DecimalPipe, DateMaskDirective, CustomInputComponent, ProjectDetailsCardComponent,
    ReactiveFormsModule, LabelIconButtonComponent
  ],
  styles: [`
    .prediction-select { min-width: 9rem; }
    .prediction-date { min-width: 8rem; }
    .prediction-text { min-width: 12rem; }
  `]
})
export class ProductSendPredictionOpsComponent extends AppSharedDataComponent {
  private readonly fb = inject(FormBuilder)
  private readonly destroyRef = inject(DestroyRef)
  private readonly projectDossierService = inject(ProjectDossierService)
  private readonly productService = inject(ProductService)

  // A new object per load, so in-flight requests can detect that the project was reloaded.
  private project: { guid: string } | null = null

  protected readonly buyStates = BUY_STATES
  protected readonly projectDetails = signal<ProjectDetails | null>(null)
  protected readonly rows = signal<ProductSendPredictionRow[]>([])
  protected readonly editingGuid = signal<string | null>(null)

  protected readonly projectForm = this.fb.nonNullable.group({
    notificationFactoryDate: ['', Validators.pattern(DATE_PATTERN)],
    engineeringCompletionDate: ['', Validators.pattern(DATE_PATTERN)],
    buyRequestDate: ['', Validators.pattern(DATE_PATTERN)],
    projectCompletionForecast: ['', Validators.pattern(DATE_PATTERN)]
  })

  protected readonly form = this.fb.group({
    buyState: this.fb.control<number | null>(null),
    buyDate: this.fb.control<string | null>(null, Validators.pattern(DATE_PATTERN)),
    estimatedShippingDate: this.fb.control<string | null>(null, Validators.pattern(DATE_PATTERN)),
    lastState: this.fb.control<string | null>(null, Validators.maxLength(500))
  })

  // Overall material purchase state, derived from the purchase state of each product.
  protected readonly materialPurchaseState = computed<number | null>(() => {
    const states = this.rows().map(row => row.buyState ?? null)
    if (!states.some(state => state != null)) return null
    if (states.every(state => state === 1)) return 1
    if (states.every(state => state == null || state === 3)) return 3
    return 2
  })

  protected readonly materialPurchaseStateLabel = computed(() => {
    const state = this.materialPurchaseState()
    return MATERIAL_PURCHASE_STATES.find(item => item.value === state)?.label ?? 'ثبت نشده'
  })

  override async ngOnInit(): Promise<void> {
    this.breadcrumbService.reset()
    this.breadcrumbService.setTitle('پیش‌بینی ارسال — ساخت، هاردفیس و نفت‌وگاز')

    this.activatedRoute.paramMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(params => void this.loadProject(params.get('guid')))
  }

  private async loadProject(guid: string): Promise<void> {
    const project = { guid }
    this.project = project
    this.projectDetails.set(null)
    this.rows.set([])
    this.editingGuid.set(null)
    this.projectForm.reset()

    const [details, rows] = await Promise.all([
      this.execute(this.projectDossierService.getForEdit<ProjectDetails & Partial<ShippingEstimateCommand>>(guid)),
      this.execute(this.productService.getForProject(guid))
    ])
    if (this.project !== project) return

    this.projectDetails.set(details ?? null)
    this.projectForm.reset({
      notificationFactoryDate: details?.notificationFactoryDate ?? '',
      engineeringCompletionDate: details?.engineeringCompletionDate ?? '',
      buyRequestDate: details?.buyRequestDate ?? '',
      projectCompletionForecast: details?.projectCompletionForecast ?? ''
    })
    this.rows.set((rows ?? []) as ProductSendPredictionRow[])
  }

  protected buyStateLabel(value: number | null | undefined): string {
    return BUY_STATES.find(item => item.value === value)?.label ?? '—'
  }

  protected editRow(row: ProductSendPredictionRow): void {
    this.form.reset({
      buyState: row.buyState ?? null,
      buyDate: row.buyDate ?? null,
      estimatedShippingDate: row.estimatedShippingDate ?? null,
      lastState: row.lastState ?? null
    })
    this.editingGuid.set(row.guid)
  }

  protected cancelEdit(): void {
    this.editingGuid.set(null)
  }

  protected async saveRow(): Promise<void> {
    const project = this.project
    const guid = this.editingGuid()
    if (!project || !guid) return

    this.form.markAllAsTouched()
    if (this.form.invalid) {
      this.notificationService.error('لطفاً مقادیر مشخص‌شده را به درستی وارد کنید.')
      return
    }

    const { buyState, buyDate, estimatedShippingDate, lastState } = this.form.getRawValue()
    const command: ProductSendPredictionCommand = {
      guid,
      buyState: buyState ?? null,
      buyDate: buyDate || null,
      estimatedShippingDate: estimatedShippingDate || null,
      lastState: lastState?.trim() || null
    }

    const result = await this.executeWithLoading(this.productService.setSendPrediction(command))
    if (result === undefined || this.project !== project) return

    this.rows.update(rows => rows.map(row => row.guid === guid ? { ...row, ...command } : row))
    this.cancelEdit()
    this.notificationService.succeded()
  }

  protected async saveProject(): Promise<void> {
    const project = this.project
    if (!project || this.loading$.value) return

    this.projectForm.markAllAsTouched()
    if (this.projectForm.invalid) {
      this.notificationService.error('لطفاً تاریخ‌ها را به صورت ۱۴۰۵/۰۱/۰۱ وارد کنید.')
      return
    }

    const command: ShippingEstimateCommand = {
      guid: project.guid,
      ...this.projectForm.getRawValue(),
      materialPurchaseState: this.materialPurchaseState()
    }

    const result = await this.executeWithLoading(this.projectDossierService.editShippingEstimate(command))
    if (result === undefined || this.project !== project) return

    this.projectForm.markAsPristine()
    this.notificationService.succeded()
  }

  protected navigateToList(): void {
    void this.router.navigateByUrl('/basic-info/pmis/shipment-forecast')
  }
}
