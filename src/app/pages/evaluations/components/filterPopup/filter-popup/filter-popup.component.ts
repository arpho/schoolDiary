import { Component, model, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { ClasseModel } from 'src/app/pages/classes/models/classModel';
import { QueryCondition } from 'src/app/shared/models/queryCondition';
import { UserModel } from 'src/app/shared/models/userModel';
import { FormsModule } from '@angular/forms';
import {
  IonButtons,
  IonItem,
  IonLabel,
  IonInput,
  IonSelect,
  IonSelectOption,
  IonButton,
  IonList,
  IonIcon
} from '@ionic/angular/standalone';
import { ActivityModel } from 'src/app/pages/activities/models/activityModel';
import { addIcons } from 'ionicons';
import { refreshOutline } from 'ionicons/icons';

/**
 * Componente popup per il filtraggio delle valutazioni basato su Signal models.
 * Permette di filtrare per classe, studente, attività e testo libero.
 */
@Component({
  selector: 'app-filter-popup',
  templateUrl: './filter-popup.component.html',
  styleUrls: ['./filter-popup.component.scss'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    IonButtons,
    IonItem,
    IonLabel,
    IonInput,
    IonSelect,
    IonSelectOption,
    IonButton,
    IonList,
    IonIcon
  ]
})
export class FilterPopupComponent implements OnInit {
  filter = model<QueryCondition[]>([]);
  listaClassi = model<ClasseModel[]>([]);
  listaStudenti = model<UserModel[]>([]);
  listaAttivita = model<ActivityModel[]>([]);

  classKey = model<string>('');
  studentKey = model<string>('');
  activityKey = model<string>('');
  fullText = model<string>('');

  constructor() {
    addIcons({
      refresh: refreshOutline,
    });
  }

  ngOnInit() {
    this.classKey.set(this.filter().find((c: QueryCondition) => c.field === 'classKey')?.value || '');
    this.studentKey.set(this.filter().find((c: QueryCondition) => c.field === 'studentKey')?.value || '');
    this.activityKey.set(this.filter().find((c: QueryCondition) => c.field === 'activityKey')?.value || '');
    this.fullText.set(this.filter().find((c: QueryCondition) => c.field === 'fullText')?.value || '');
  }

  onFieldChange(field: 'classKey' | 'studentKey' | 'activityKey' | 'fullText', value: string) {
    if (field === 'classKey') this.classKey.set(value);
    if (field === 'studentKey') this.studentKey.set(value);
    if (field === 'activityKey') this.activityKey.set(value);
    if (field === 'fullText') this.fullText.set(value);
    this.syncFilter();
  }

  resetFilter() {
    this.classKey.set('');
    this.studentKey.set('');
    this.activityKey.set('');
    this.fullText.set('');
    this.filter.set([]);
  }

  private syncFilter() {
    this.filter.set([
      new QueryCondition('classKey', '==', this.classKey()),
      new QueryCondition('studentKey', '==', this.studentKey()),
      new QueryCondition('activityKey', '==', this.activityKey()),
      new QueryCondition('fullText', '==', this.fullText())
    ].filter((condition: QueryCondition) => condition.value !== ''));
  }
}
