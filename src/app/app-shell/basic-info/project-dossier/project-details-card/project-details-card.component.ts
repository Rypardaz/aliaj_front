import { Component, input } from '@angular/core'

export type ProjectDetails = {
  projectCode: string
  saleDepartmentName: string
  taskMasterName: string
  applicationTypeName: string
  projectTypeName: string
  description: string
}

@Component({
  selector: 'app-project-details-card',
  templateUrl: './project-details-card.component.html',
  host: { class: 'card dossier-card' }
})
export class ProjectDetailsCardComponent {
  private static nextId = 0

  readonly details = input.required<ProjectDetails>()

  protected readonly fieldIdPrefix = `project-details-${ProjectDetailsCardComponent.nextId++}`
  protected readonly fields = [
    { name: 'projectCode', label: 'شماره پروژه (کد پروژه)' },
    { name: 'saleDepartmentName', label: 'واحد فروش' },
    { name: 'taskMasterName', label: 'کارفرما' },
    { name: 'applicationTypeName', label: 'نوع اپلیکیشن' },
    { name: 'projectTypeName', label: 'نوع پروژه' }
  ] as const
}
