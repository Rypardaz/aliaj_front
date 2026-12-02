import { AsyncPipe, DecimalPipe, NgTemplateOutlet } from '@angular/common'
import { Component, computed, DestroyRef, inject, signal } from '@angular/core'
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop'
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms'
import { NgxMaskDirective } from 'ngx-mask'
import { LabelIconButtonComponent } from 'src/app/app-shell/framework-components/custom-buttons/label-icon-button.component'
import { DateMaskDirective } from 'src/app/app-shell/framework-components/directives/date-mask.directive'
import { AppSharedDataComponent } from '../../../framework-components/app-shared-data/app-shared-data.component'
import { SwalService } from '../../../framework-services/swal.service'
import { ProjectDetails, ProjectDetailsCardComponent } from '../project-details-card/project-details-card.component'
import { ProjectDossierService } from '../project-dossier.service'
import type { DepositCommand, DepositRow, EditDepositCommand } from './deposit-model'
import { DepositService, sortByDate } from './deposit.service'

@Component({
  selector: 'app-deposit-ops',
  templateUrl: './deposit-ops.component.html',
  imports: [
    AsyncPipe, DecimalPipe, NgTemplateOutlet, NgxMaskDirective, DateMaskDirective, ProjectDetailsCardComponent,
    ReactiveFormsModule, LabelIconButtonComponent
  ],
  providers: [SwalService],
  styles: [`
    .deposit-date { min-width: 9rem; }
    .deposit-number { min-width: 10rem; }
  `]
})
export class DepositOpsComponent extends AppSharedDataComponent {
  private readonly fb = inject(FormBuilder)
  private readonly destroyRef = inject(DestroyRef)
  private readonly projectDossierService = inject(ProjectDossierService)
  private readonly depositService = inject(DepositService)
  private readonly swalService = inject(SwalService)

  // A new object per load, so in-flight requests can detect that the project was reloaded.
  private project: { guid: string } | null = null

  protected readonly projectDetails = signal<ProjectDetails | null>(null)
  protected readonly rows = signal<DepositRow[]>([])
  // `row` is undefined while adding a new deposit.
  protected readonly editing = signal<{ row?: DepositRow } | null>(null)

  protected readonly total = computed(() => this.rows().reduce((sum, row) => sum + row.deposit, 0))
  // Rows are sorted by date, so the last one is the latest receipt.
  protected readonly lastDate = computed(() => this.rows().at(-1)?.date ?? null)
  // The contract's down payment is the ceiling for all deposits together; null while the contract has no amount.
  protected readonly cap = computed(() => this.projectDetails()?.downPaymentAmount ?? null)
  protected readonly remaining = computed(() => {
    const cap = this.cap()
    return cap == null ? null : cap - this.total()
  })

  protected readonly form = this.fb.group({
    date: this.fb.control<string | null>(null, [Validators.required, Validators.pattern(/^\d{4}\/\d{2}\/\d{2}$/)]),
    deposit: this.fb.control<number | null>(null, [
      Validators.required, Validators.min(1), Validators.pattern(/^\d+$/), Validators.max(Number.MAX_SAFE_INTEGER)
    ])
  })

  private readonly formValue = toSignal(this.form.valueChanges, { initialValue: this.form.value })

  // Total after saving the row being edited: other rows plus the amount in the editor.
  protected readonly exceedsCap = computed(() => {
    const cap = this.cap()
    const editing = this.editing()
    const deposit = Number(this.formValue().deposit)
    if (cap == null || !editing || !Number.isFinite(deposit)) return false
    const others = this.rows().reduce((sum, row) => row.guid === editing.row?.guid ? sum : sum + row.deposit, 0)
    return others + deposit > cap
  })

  override async ngOnInit(): Promise<void> {
    this.breadcrumbService.reset()
    this.breadcrumbService.setTitle('پیش‌دریافت')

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
      this.execute(this.depositService.getForProject(guid))
    ])
    if (this.project !== project) return

    this.projectDetails.set(details ?? null)
    this.rows.set(rows ?? [])
  }

  protected editRow(row?: DepositRow): void {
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

    if (this.exceedsCap()) {
      this.notificationService.error('جمع دریافتی‌ها نباید از سقف پیش‌دریافت قرارداد بیشتر شود.')
      return
    }

    const { date, deposit } = this.form.getRawValue()
    const { row } = editing
    const command: DepositCommand = { projectDossierGuid: project.guid, date, deposit }

    const guid = row
      ? await this.executeWithLoading(this.depositService.edit({ ...command, guid: row.guid } satisfies EditDepositCommand))
        .then(result => result === undefined ? undefined : row.guid)
      : await this.executeWithLoading(this.depositService.create<string>(command))
    if (!guid || this.project !== project) return

    const saved: DepositRow = { ...command, guid }
    this.rows.update(rows => sortByDate(row ? rows.map(item => item.guid === guid ? saved : item) : [...rows, saved]))
    this.cancelEdit()
    this.notificationService.succeded()
  }

  protected async deleteRow(row: DepositRow): Promise<void> {
    const project = this.project
    const confirmation = await this.swalService.fireSwal('', 'آیا از حذف این دریافتی اطمینان دارید؟')
    if (!confirmation.value || this.project !== project) return

    const result = await this.executeWithLoading(this.depositService.delete(row.guid))
    if (result === undefined || this.project !== project) return

    this.rows.update(rows => rows.filter(item => item.guid !== row.guid))
    this.notificationService.succeded()
  }

  protected navigateToList(): void {
    void this.router.navigateByUrl('/basic-info/pmis/deposit')
  }
}
