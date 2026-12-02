import { AsyncPipe, DecimalPipe, NgTemplateOutlet } from '@angular/common'
import { Component, computed, DestroyRef, inject, signal } from '@angular/core'
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop'
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms'
import { NgxMaskDirective } from 'ngx-mask'
import { LabelIconButtonComponent } from 'src/app/app-shell/framework-components/custom-buttons/label-icon-button.component'
import { DateMaskDirective } from 'src/app/app-shell/framework-components/directives/date-mask.directive'
import { AppSharedDataComponent } from '../../../framework-components/app-shared-data/app-shared-data.component'
import { SwalService } from '../../../framework-services/swal.service'
import { DepositService } from '../deposit-ops/deposit.service'
import type { ProductRow } from '../product-ops/product-model'
import { ProductService } from '../product-ops/product.service'
import { ProjectDetails, ProjectDetailsCardComponent } from '../project-details-card/project-details-card.component'
import { ProjectDossierService } from '../project-dossier.service'
import type { InvoiceDeductionsCommand } from './invoice-deductions-command'
import type { EditInvoiceCommand, InvoiceCommand, InvoiceRow } from './invoice-model'
import { InvoiceService, sortByDate } from './invoice.service'

// Value added tax applied on top of a product's amount.
const VAT_RATE = 0.1

// One row of «اقلام و سهم کسورات»: a project product combined with its invoices and its share of the deductions.
type ProductSummary = {
  product: ProductRow
  invoicedQty: number
  remainingQty: number
  downPaymentShare: number
  insuranceShare: number | null
  performanceShare: number | null
  remainingReceivable: number
  invoicedAmount: number
}

const moneyValidators = [Validators.min(0), Validators.pattern(/^\d+$/), Validators.max(Number.MAX_SAFE_INTEGER)]

@Component({
  selector: 'app-invoice-ops',
  templateUrl: './invoice-ops.component.html',
  imports: [
    AsyncPipe, DecimalPipe, NgTemplateOutlet, NgxMaskDirective, DateMaskDirective, ProjectDetailsCardComponent,
    ReactiveFormsModule, LabelIconButtonComponent
  ],
  providers: [SwalService],
  styles: [`
    .invoice-product { min-width: 14rem; }
    .invoice-date { min-width: 9rem; }
    .invoice-text { min-width: 8rem; }
    .invoice-number { min-width: 9rem; }
  `]
})
export class InvoiceOpsComponent extends AppSharedDataComponent {
  private readonly fb = inject(FormBuilder)
  private readonly destroyRef = inject(DestroyRef)
  private readonly projectDossierService = inject(ProjectDossierService)
  private readonly productService = inject(ProductService)
  private readonly depositService = inject(DepositService)
  private readonly invoiceService = inject(InvoiceService)
  private readonly swalService = inject(SwalService)

  // A new object per load, so in-flight requests can detect that the project was reloaded.
  private project: { guid: string } | null = null

  protected readonly projectDetails = signal<ProjectDetails | null>(null)
  protected readonly products = signal<ProductRow[]>([])
  protected readonly receivedDownPayment = signal(0)
  protected readonly rows = signal<InvoiceRow[]>([])
  // `row` is undefined while adding a new invoice.
  protected readonly editing = signal<{ row?: InvoiceRow } | null>(null)

  protected readonly productsByGuid = computed(() => new Map(this.products().map(product => [product.guid, product])))

  // Project-wide deductions, entered by the finance unit; each product gets a share in proportion to its amount.
  protected readonly deductionsForm = this.fb.group({
    insuranceDeposit: this.fb.control<number | null>(null, moneyValidators),
    performanceDeposit: this.fb.control<number | null>(null, moneyValidators)
  })
  private readonly deductions = toSignal(this.deductionsForm.valueChanges, { initialValue: this.deductionsForm.value })

  protected readonly form = this.fb.group({
    projectDossierProductGuid: this.fb.control<string | null>(null, Validators.required),
    date: this.fb.control<string | null>(null, [Validators.required, Validators.pattern(/^\d{4}\/\d{2}\/\d{2}$/)]),
    no: this.fb.control<string | null>(null, [Validators.required, Validators.maxLength(50)]),
    qty: this.fb.control<number | null>(null, [Validators.required, Validators.min(0)]),
    amount: this.fb.control<number | null>(null, [Validators.required, ...moneyValidators])
  })
  private readonly formValue = toSignal(this.form.valueChanges, { initialValue: this.form.value })

  protected readonly summaries = computed<ProductSummary[]>(() => {
    const products = this.products()
    const invoices = this.rows()
    const downPayment = this.receivedDownPayment()
    const { insuranceDeposit, performanceDeposit } = this.deductions()
    const insurance = this.toNumber(insuranceDeposit)
    const performance = this.toNumber(performanceDeposit)
    const totalAmount = products.reduce((sum, product) => sum + product.amount, 0)

    return products.map(product => {
      const share = (value: number) => totalAmount > 0 ? value * product.amount / totalAmount : 0
      const own = invoices.filter(invoice => invoice.projectDossierProductGuid === product.guid)
      const invoicedQty = own.reduce((sum, invoice) => sum + invoice.qty, 0)
      const invoicedAmount = own.reduce((sum, invoice) => sum + invoice.amount, 0)
      const downPaymentShare = Math.round(share(downPayment))
      const insuranceShare = insurance == null ? null : Math.round(share(insurance))
      const performanceShare = performance == null ? null : Math.round(share(performance))
      return {
        product,
        invoicedQty,
        remainingQty: product.qty - invoicedQty,
        downPaymentShare,
        insuranceShare,
        performanceShare,
        remainingReceivable: Math.round(product.amount * (1 + VAT_RATE))
          - downPaymentShare - (insuranceShare ?? 0) - (performanceShare ?? 0),
        invoicedAmount
      }
    })
  })

  protected readonly summaryTotals = computed(() => this.summaries().reduce((totals, row) => ({
    downPaymentShare: totals.downPaymentShare + row.downPaymentShare,
    insuranceShare: totals.insuranceShare + (row.insuranceShare ?? 0),
    performanceShare: totals.performanceShare + (row.performanceShare ?? 0),
    remainingReceivable: totals.remainingReceivable + row.remainingReceivable,
    invoicedAmount: totals.invoicedAmount + row.invoicedAmount
  }), { downPaymentShare: 0, insuranceShare: 0, performanceShare: 0, remainingReceivable: 0, invoicedAmount: 0 }))

  protected readonly invoiceTotals = computed(() => this.rows().reduce(
    (totals, row) => ({ qty: totals.qty + row.qty, amount: totals.amount + row.amount }),
    { qty: 0, amount: 0 }
  ))

  // The invoice in the editor would push its product past the product's quantity.
  protected readonly exceedsQty = computed(() => {
    const editing = this.editing()
    const { projectDossierProductGuid, qty } = this.formValue()
    const product = projectDossierProductGuid ? this.productsByGuid().get(projectDossierProductGuid) : undefined
    if (!editing || !product || qty == null || !Number.isFinite(Number(qty))) return false
    const others = this.rows().reduce((sum, row) =>
      row.guid !== editing.row?.guid && row.projectDossierProductGuid === product.guid ? sum + row.qty : sum, 0)
    return others + Number(qty) > product.qty
  })

  override async ngOnInit(): Promise<void> {
    this.breadcrumbService.reset()
    this.breadcrumbService.setTitle('صورت‌وضعیت و کسورات پروژه')

    this.activatedRoute.paramMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(params => void this.loadProject(params.get('guid')))
  }

  private async loadProject(guid: string): Promise<void> {
    const project = { guid }
    this.project = project
    this.projectDetails.set(null)
    this.products.set([])
    this.receivedDownPayment.set(0)
    this.rows.set([])
    this.editing.set(null)
    this.deductionsForm.reset()

    const [details, products, deposits, rows] = await Promise.all([
      this.execute(this.projectDossierService.getForEdit<ProjectDetails & Partial<InvoiceDeductionsCommand>>(guid)),
      this.execute(this.productService.getForProject(guid)),
      this.execute(this.depositService.getForProject(guid)),
      this.execute(this.invoiceService.getForProject(guid))
    ])
    if (this.project !== project) return

    this.projectDetails.set(details ?? null)
    this.deductionsForm.reset({
      insuranceDeposit: details?.insuranceDeposit ?? null,
      performanceDeposit: details?.performanceDeposit ?? null
    })
    this.products.set(products ?? [])
    this.receivedDownPayment.set((deposits ?? []).reduce((sum, deposit) => sum + deposit.deposit, 0))
    this.rows.set(rows ?? [])
  }

  protected productLabel(guid: string): string {
    const product = this.productsByGuid().get(guid)
    return product ? `${product.productCode} — ${product.productName}` : '—'
  }

  protected editRow(row?: InvoiceRow): void {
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

    if (this.exceedsQty()) {
      this.notificationService.error('مقدار فاکتورشده نباید از مقدار کالا در قرارداد بیشتر شود.')
      return
    }

    const { projectDossierProductGuid, date, no, qty, amount } = this.form.getRawValue()
    const { row } = editing
    const command: InvoiceCommand = {
      projectDossierGuid: project.guid,
      projectDossierProductGuid,
      date,
      no: no.trim(),
      qty: Number(qty),
      amount
    }

    const guid = row
      ? await this.executeWithLoading(this.invoiceService.edit({ ...command, guid: row.guid } satisfies EditInvoiceCommand))
        .then(result => result === undefined ? undefined : row.guid)
      : await this.executeWithLoading(this.invoiceService.create<string>(command))
    if (!guid || this.project !== project) return

    const saved: InvoiceRow = { ...command, guid }
    this.rows.update(rows => sortByDate(row ? rows.map(item => item.guid === guid ? saved : item) : [...rows, saved]))
    this.cancelEdit()
    this.notificationService.succeded()
  }

  protected async deleteRow(row: InvoiceRow): Promise<void> {
    const project = this.project
    const confirmation = await this.swalService.fireSwal('', 'آیا از حذف این فاکتور اطمینان دارید؟')
    if (!confirmation.value || this.project !== project) return

    const result = await this.executeWithLoading(this.invoiceService.delete(row.guid))
    if (result === undefined || this.project !== project) return

    this.rows.update(rows => rows.filter(item => item.guid !== row.guid))
    this.notificationService.succeded()
  }

  protected async saveDeductions(): Promise<void> {
    const project = this.project
    if (!project || this.loading$.value) return

    this.deductionsForm.markAllAsTouched()
    if (this.deductionsForm.invalid) {
      this.notificationService.error('لطفاً مقادیر مشخص‌شده را به درستی وارد کنید.')
      return
    }

    const { insuranceDeposit, performanceDeposit } = this.deductionsForm.getRawValue()
    const command: InvoiceDeductionsCommand = {
      guid: project.guid,
      insuranceDeposit: this.toNumber(insuranceDeposit),
      performanceDeposit: this.toNumber(performanceDeposit)
    }

    const result = await this.executeWithLoading(this.projectDossierService.editInvoice(command))
    if (result === undefined || this.project !== project) return

    this.deductionsForm.markAsPristine()
    this.notificationService.succeded()
  }

  protected navigateToList(): void {
    void this.router.navigateByUrl('/basic-info/pmis/invoice-deductions')
  }
}
