import { Component, DestroyRef, inject, signal } from '@angular/core'
import { takeUntilDestroyed } from '@angular/core/rxjs-interop'
import { AppSharedDataComponent } from '../../../framework-components/app-shared-data/app-shared-data.component'
import { ProjectDetails, ProjectDetailsCardComponent } from '../project-details-card/project-details-card.component'
import { ProjectDossierService } from '../project-dossier.service'

@Component({
  selector: 'app-product-ops',
  templateUrl: './product-ops.component.html',
  imports: [ProjectDetailsCardComponent]
})
export class ProductOpsComponent extends AppSharedDataComponent {
  private readonly destroyRef = inject(DestroyRef)
  private readonly projectDossierService = inject(ProjectDossierService)

  // A new object per load, so in-flight requests can detect that the project was reloaded.
  private project: { guid: string } | null = null

  protected readonly projectDetails = signal<ProjectDetails | null>(null)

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

    const details = await this.execute(this.projectDossierService.getForEdit<ProjectDetails>(guid)) ?? null
    if (this.project !== project) return

    this.projectDetails.set(details)
  }
}
