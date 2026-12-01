import { Component } from '@angular/core'
import { AppSharedDataComponent } from '../../../framework-components/app-shared-data/app-shared-data.component'
import { ProjectDetailsCardComponent } from '../project-details-card/project-details-card.component';

@Component({
  selector: 'app-product-ops',
  templateUrl: './product-ops.component.html',
  imports: [ProjectDetailsCardComponent]
})
export class CostCalculationOpsComponent extends AppSharedDataComponent {

}
