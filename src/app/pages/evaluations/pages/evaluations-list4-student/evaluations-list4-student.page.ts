import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';

import { FormsModule } from '@angular/forms';
import { IonContent, IonHeader, IonTitle, IonToolbar } from '@ionic/angular/standalone';

/**
 * Componente placeholder per la lista valutazioni studente (probabilmente non utilizzato o incompleto).
 */
@Component({
  selector: 'app-evaluations-list4-student',
  templateUrl: './evaluations-list4-student.page.html',
  styleUrls: ['./evaluations-list4-student.page.scss'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IonContent, IonHeader, IonTitle, IonToolbar, FormsModule]
})
export class EvaluationsList4StudentPage implements OnInit {

  constructor() { }

  ngOnInit() {
  }

}
