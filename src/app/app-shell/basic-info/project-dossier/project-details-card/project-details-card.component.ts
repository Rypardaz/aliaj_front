import { Component, input } from '@angular/core'
import { FormControl, ReactiveFormsModule } from '@angular/forms'
import { CustomInputComponent } from '../../../framework-components/custom-controls/custom-input/custom-input.component'

type ProjectDetailsControls = {
  projectCode: FormControl<string | null>
  saleDepartmentName: FormControl<string | null>
  taskMasterName: FormControl<string | null>
  applicationTypeName: FormControl<string | null>
  projectTypeName: FormControl<string | null>
  description: FormControl<string | null>
}

@Component({
  selector: 'app-project-details-card',
  imports: [ReactiveFormsModule, CustomInputComponent],
  templateUrl: './project-details-card.component.html',
  host: { class: 'card' }
})
export class ProjectDetailsCardComponent {
  private static nextId = 0

  readonly controls = input.required<ProjectDetailsControls>()

  protected readonly fieldIdPrefix = `project-details-${ProjectDetailsCardComponent.nextId++}`
}
