import { DecimalPipe } from '@angular/common'
import { Component, input } from '@angular/core'

export type ProjectDetails = {
  projectCode: string
  saleDepartmentName: string
  taskMasterName: string
  applicationTypeName: string
  projectTypeName: string
  description: string
  contractAmount?: number | null
  downPaymentAmount?: number | null
}

type DetailField = {
  name: Exclude<keyof ProjectDetails, 'projectCode' | 'description'>
  label: string
  icon: string
  money?: boolean
}

@Component({
  selector: 'app-project-details-card',
  templateUrl: './project-details-card.component.html',
  styleUrl: './project-details-card.component.css',
  imports: [DecimalPipe],
  host: {
    class: 'card dossier-card project-summary',
    role: 'region',
    '[attr.aria-labelledby]': 'idPrefix + "-title"'
  }
})
export class ProjectDetailsCardComponent {
  private static nextId = 0

  readonly details = input.required<ProjectDetails>()

  protected readonly idPrefix = `project-details-${ProjectDetailsCardComponent.nextId++}`
  protected readonly fields: readonly DetailField[] = [
    { name: 'taskMasterName', label: 'کارفرما', icon: 'fas fa-user-tie' },
    { name: 'saleDepartmentName', label: 'واحد فروش', icon: 'fas fa-store' },
    { name: 'projectTypeName', label: 'نوع پروژه', icon: 'fas fa-project-diagram' },
    { name: 'contractAmount', label: 'مبلغ قرارداد', icon: 'fas fa-th-large', money: true },
    { name: 'downPaymentAmount', label: 'مبلغ پیش پرداخت', icon: 'fas fa-th-large', money: true }
  ]
}
