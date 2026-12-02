import { AsyncPipe, DecimalPipe, NgTemplateOutlet } from '@angular/common'
import { Component, computed, DestroyRef, inject, signal } from '@angular/core'
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop'
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms'
import { NgxMaskDirective } from 'ngx-mask'
import { LabelIconButtonComponent } from 'src/app/app-shell/framework-components/custom-buttons/label-icon-button.component'
import { AppSharedDataComponent } from '../../../framework-components/app-shared-data/app-shared-data.component'
import { ProjectDetails, ProjectDetailsCardComponent } from '../project-details-card/project-details-card.component'
import { ProjectDossierService } from '../project-dossier.service'
import type { EditProductCommand, ProductCommand, ProductRow } from './product-model'
import { ProductService } from './product.service'

@Component({
  selector: 'app-product-ops',
  templateUrl: './product-ops.component.html',
  imports: [
    AsyncPipe, DecimalPipe, NgTemplateOutlet, NgxMaskDirective, ProjectDetailsCardComponent, ReactiveFormsModule,
    LabelIconButtonComponent
  ],
  styles: [`
    .product-text { min-width: 10rem; }
    .product-number { min-width: 7rem; }
  `]
})
export class ProductOpsComponent extends AppSharedDataComponent {
  private readonly fb = inject(FormBuilder)
  private readonly destroyRef = inject(DestroyRef)
  private readonly projectDossierService = inject(ProjectDossierService)
  private readonly productService = inject(ProductService)

  // A new object per load, so in-flight requests can detect that the project was reloaded.
  private project: { guid: string } | null = null

  protected readonly projectDetails = signal<ProjectDetails | null>(null)
  protected readonly rows = signal<ProductRow[]>([])
  // `row` is undefined while adding a new product.
  protected readonly editing = signal<{ row?: ProductRow } | null>(null)

  protected readonly totals = computed(() => this.rows().reduce(
    (totals, row) => ({ qty: totals.qty + row.qty, amount: totals.amount + row.amount }),
    { qty: 0, amount: 0 }
  ))

  protected readonly form = this.fb.group({
    productCode: this.fb.control<string | null>(null, [Validators.required, Validators.maxLength(50)]),
    productName: this.fb.control<string | null>(null, [Validators.required, Validators.maxLength(200)]),
    unit: this.fb.control<string | null>(null, [Validators.required, Validators.maxLength(50)]),
    qty: this.fb.control<number | null>(null, [Validators.required, Validators.min(0)]),
    fee: this.fb.control<number | null>(null, [
      Validators.required, Validators.min(0), Validators.pattern(/^\d+$/), Validators.max(Number.MAX_SAFE_INTEGER)
    ])
  })

  private readonly formValue = toSignal(this.form.valueChanges, { initialValue: this.form.value })

  protected readonly previewAmount = computed(() => {
    const { qty, fee } = this.formValue()
    return qty == null || fee == null ? null : Math.round(qty * fee)
  })

  override async ngOnInit(): Promise<void> {
    this.breadcrumbService.reset()
    this.breadcrumbService.setTitle('محصولات پروژه')

    this.activatedRoute.paramMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(params => void this.loadProject(params.get('guid')))
  }

  private async loadProject(guid: string): Promise<void> {
    const project = { guid }
    this.project = project
    this.projectDetails.set(null)
    this.rows.set([])
    this.editing.set(null)

    const [details, rows] = await Promise.all([
      this.execute(this.projectDossierService.getForEdit<ProjectDetails>(guid)),
      this.execute(this.productService.getForProject(guid))
    ])
    if (this.project !== project) return

    this.projectDetails.set(details ?? null)
    this.rows.set(rows ?? [])
  }

  protected editRow(row?: ProductRow): void {
    this.form.reset(row ?? {})
    this.editing.set({ row })
  }

  protected cancelEdit(): void {
    this.editing.set(null)
  }

  protected readonly stripLeadingZeros = (value: unknown): string =>
    String(value ?? '').replace(/^(-?)0+(?=\d)/, '$1')

  protected readonly toNumber = (value: string | number | null | undefined): number | null =>
    value == null || value === '' ? null : Number(value)

  protected async saveRow(): Promise<void> {
    const project = this.project
    const editing = this.editing()
    if (!project || !editing) return

    this.form.markAllAsTouched()
    if (this.form.invalid) {
      this.notificationService.error('لطفاً مقادیر مشخص‌شده را به درستی وارد کنید.')
      return
    }

    const amount = this.previewAmount()
    if (!Number.isSafeInteger(amount)) {
      this.notificationService.error('مبلغ ردیف معتبر نیست.')
      return
    }

    const { productCode, productName, unit, qty, fee } = this.form.getRawValue()
    const { row } = editing
    const command: ProductCommand = {
      projectDossierGuid: project.guid,
      itemNo: row?.itemNo ?? this.rows().reduce((max, product) => Math.max(max, product.itemNo), 0) + 1,
      productCode: productCode.trim(),
      productName: productName.trim(),
      unit: unit.trim(),
      fee,
      qty,
      amount
    }

    const guid = row
      ? await this.executeWithLoading(this.productService.edit({ ...command, guid: row.guid } satisfies EditProductCommand))
        .then(result => result === undefined ? undefined : row.guid)
      : await this.executeWithLoading(this.productService.create<string>(command))
    if (!guid || this.project !== project) return

    const saved: ProductRow = { ...command, guid }
    this.rows.update(rows => row ? rows.map(product => product.guid === guid ? saved : product) : [...rows, saved])
    this.cancelEdit()
    this.notificationService.succeded()
  }

  protected navigateToList(): void {
    void this.router.navigateByUrl('/basic-info/pmis/product')
  }
}
