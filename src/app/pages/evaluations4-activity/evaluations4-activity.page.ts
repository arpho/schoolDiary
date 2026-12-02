import { Component, OnInit, inject, signal, computed, OnDestroy, ChangeDetectionStrategy } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { 
  IonContent, 
  IonHeader, 
  IonTitle, 
  IonToolbar, 
  IonList, 
  IonItem, 
  IonLabel, 
  IonNote, 
  IonIcon, 
  IonButton, 
  ActionSheetController, 
  AlertController, 
  ToastController, 
  IonButtons, 
  IonBackButton,
  IonSegment,
  IonSegmentButton,
  IonCard,
  IonCardHeader,
  IonCardTitle,
  IonCardContent,
  IonProgressBar,
  IonSearchbar
} from '@ionic/angular/standalone';
import { Router } from '@angular/router';
import { ActivityModel } from '../activities/models/activityModel';
import { ActivitiesService } from '../activities/services/activities.service';
import { EvaluationService } from '../evaluations/services/evaluation/evaluation.service';
import { UsersService } from '../../shared/services/users.service';
import { UserModel } from '../../shared/models/userModel';
import { QueryCondition } from 'src/app/shared/models/queryCondition';
import { formatDbError } from 'src/app/shared/utils/db-error.util';
import { ReadonlyHintTooltipComponent } from 'src/app/shared/components/readonly-hint-tooltip/readonly-hint-tooltip.component';
import {
  buildReadonlyEvaluationMessage,
  canUserEditEvaluation,
  isOtherTeacherEvaluation
} from 'src/app/shared/utils/evaluation-permissions.util';
import { addIcons } from 'ionicons';
import { eye, link, create, archive, trash, print, close, listOutline, statsChartOutline, searchOutline } from 'ionicons/icons';

export interface IndicatorStat {
  descrizione: string;
  count: number;
  avgVoto: number;
  valoreMax: number;
  percentage: number;
}

export interface GradeCountItem {
  voto: number;
  count: number;
  percentage: number;
}

@Component({
  selector: 'app-evaluations4-activity',
  templateUrl: './evaluations4-activity.page.html',
  styleUrls: ['./evaluations4-activity.page.scss'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    IonContent, 
    IonHeader, 
    IonTitle, 
    IonToolbar, 
    IonList, 
    IonItem, 
    IonLabel, 
    IonNote, 
    IonIcon, 
    IonButton,
    IonButtons,
    IonBackButton,
    IonSegment,
    IonSegmentButton,
    IonCard,
    IonCardHeader,
    IonCardTitle,
    IonCardContent,
    IonProgressBar,
    IonSearchbar,
    CommonModule,
    FormsModule,
    ReadonlyHintTooltipComponent
  ]
})
export class Evaluations4ActivityPage implements OnInit, OnDestroy {
  private route = inject(ActivatedRoute);
  private activityService = inject(ActivitiesService);
  private evaluationService = inject(EvaluationService);
  private usersService = inject(UsersService);
  private actionSheetCtrl = inject(ActionSheetController);
  private alertCtrl = inject(AlertController);
  private toastCtrl = inject(ToastController);
  private router = inject(Router);

  activityKey: string | null = null;
  activity = signal<ActivityModel | null>(null);
  loggedUser = signal<UserModel | null>(null);
  evaluations = signal<any[]>([]);
  selectedSegment = signal<'list' | 'stats'>('list');
  searchStudentName = signal<string>('');
  gradeFilter = signal<'all' | 'high' | 'mid' | 'low'>('all');
  private unsubscribe: any;

  userCanEdit(evaluation: any): boolean {
    return canUserEditEvaluation(this.loggedUser(), evaluation);
  }

  isOtherTeacherEval(evaluation: any): boolean {
    return isOtherTeacherEvaluation(this.loggedUser(), evaluation);
  }

  getReadonlyMessage(evaluation: any, action: 'generic' | 'edit' | 'delete' = 'generic'): string {
    return buildReadonlyEvaluationMessage(evaluation?.teacherName, action);
  }

  isFiltered = computed(() => {
    return this.searchStudentName().trim().length > 0 || this.gradeFilter() !== 'all';
  });

  filteredEvaluations = computed(() => {
    let list = this.evaluations();
    const query = this.searchStudentName().trim().toLowerCase();
    const grade = this.gradeFilter();

    if (query) {
      list = list.filter(e => e.studentName && e.studentName.toLowerCase().includes(query));
    }

    if (grade === 'high') {
      list = list.filter(e => typeof e.gradeInDecimal === 'number' && e.gradeInDecimal >= 7);
    } else if (grade === 'mid') {
      list = list.filter(e => typeof e.gradeInDecimal === 'number' && e.gradeInDecimal >= 5 && e.gradeInDecimal < 7);
    } else if (grade === 'low') {
      list = list.filter(e => typeof e.gradeInDecimal === 'number' && e.gradeInDecimal < 5);
    }

    return list;
  });

  // Statistiche calcolate
  averageGrade = computed(() => {
    const list = this.evaluations();
    const valid = list.filter(e => typeof e.gradeInDecimal === 'number' && !isNaN(e.gradeInDecimal));
    if (valid.length === 0) return 0;
    const sum = valid.reduce((acc, curr) => acc + curr.gradeInDecimal, 0);
    return sum / valid.length;
  });

  maxGrade = computed(() => {
    const list = this.evaluations();
    const valid = list.filter(e => typeof e.gradeInDecimal === 'number' && !isNaN(e.gradeInDecimal));
    if (valid.length === 0) return 0;
    return Math.max(...valid.map(e => e.gradeInDecimal));
  });

  minGrade = computed(() => {
    const list = this.evaluations();
    const valid = list.filter(e => typeof e.gradeInDecimal === 'number' && !isNaN(e.gradeInDecimal));
    if (valid.length === 0) return 0;
    return Math.min(...valid.map(e => e.gradeInDecimal));
  });

  gradeCounters = computed<GradeCountItem[]>(() => {
    const list = this.evaluations();
    const valid = list.filter(e => typeof e.gradeInDecimal === 'number' && !isNaN(e.gradeInDecimal));
    const total = valid.length;
    if (total === 0) return [];

    const countMap = new Map<number, number>();
    for (const ev of valid) {
      // Arrotonda al mezzo voto o all'intero per raggruppamento pulito (es. 6, 6.5, 7)
      const grade = Math.round(ev.gradeInDecimal * 10) / 10;
      countMap.set(grade, (countMap.get(grade) || 0) + 1);
    }

    const result: GradeCountItem[] = [];
    countMap.forEach((count, voto) => {
      result.push({
        voto,
        count,
        percentage: (count / total) * 100
      });
    });

    // Ordina i voti in ordine decrescente (o crescente per facilitare la lettura)
    return result.sort((a, b) => b.voto - a.voto);
  });

  gradeDistribution = computed(() => {
    const list = this.evaluations();
    const valid = list.filter(e => typeof e.gradeInDecimal === 'number' && !isNaN(e.gradeInDecimal));
    const total = valid.length;
    if (total === 0) {
      return { high: 0, mid: 0, low: 0, highPct: 0, midPct: 0, lowPct: 0 };
    }
    const high = valid.filter(e => e.gradeInDecimal >= 7).length;
    const mid = valid.filter(e => e.gradeInDecimal >= 5 && e.gradeInDecimal < 7).length;
    const low = valid.filter(e => e.gradeInDecimal < 5).length;
    return {
      high,
      mid,
      low,
      highPct: (high / total) * 100,
      midPct: (mid / total) * 100,
      lowPct: (low / total) * 100
    };
  });

  indicatorStats = computed<IndicatorStat[]>(() => {
    const list = this.evaluations();
    const indicatorMap = new Map<string, { totalVoto: number; count: number; valoreMax: number }>();

    for (const ev of list) {
      const indicatori = ev?.grid?.indicatori;
      if (Array.isArray(indicatori)) {
        for (const ind of indicatori) {
          const key = ind.descrizione?.trim() || 'Indicatore senza descrizione';
          const voto = Number(ind.voto) || 0;
          const maxVal = Number(ind.valore) || 0;

          if (!indicatorMap.has(key)) {
            indicatorMap.set(key, { totalVoto: 0, count: 0, valoreMax: maxVal });
          }
          const item = indicatorMap.get(key)!;
          item.totalVoto += voto;
          item.count += 1;
          if (maxVal > item.valoreMax) {
            item.valoreMax = maxVal;
          }
        }
      }
    }

    const result: IndicatorStat[] = [];
    indicatorMap.forEach((val, descrizione) => {
      const avgVoto = val.count > 0 ? val.totalVoto / val.count : 0;
      const percentage = val.valoreMax > 0 ? (avgVoto / val.valoreMax) * 100 : 0;
      result.push({
        descrizione,
        count: val.count,
        avgVoto,
        valoreMax: val.valoreMax,
        percentage
      });
    });

    return result;
  });

  constructor() {
    addIcons({ eye, link, create, archive, trash, print, close, listOutline, statsChartOutline, searchOutline });
  }

  setGradeFilter(filter: 'all' | 'high' | 'mid' | 'low') {
    this.gradeFilter.set(filter);
  }

  resetFilters() {
    this.searchStudentName.set('');
    this.gradeFilter.set('all');
  }

  getGradeColor(gradeInDecimal: number | null | undefined): string {
    if (gradeInDecimal === null || gradeInDecimal === undefined || isNaN(gradeInDecimal)) {
      return 'medium';
    }
    if (gradeInDecimal >= 7) return 'success';
    if (gradeInDecimal >= 5) return 'warning';
    return 'danger';
  }

  getGradeLevelClass(gradeInDecimal: number | null | undefined): string {
    if (gradeInDecimal === null || gradeInDecimal === undefined || isNaN(gradeInDecimal)) {
      return 'grade-none';
    }
    if (gradeInDecimal >= 7) return 'grade-high';
    if (gradeInDecimal >= 5) return 'grade-mid';
    return 'grade-low';
  }

  getGradePerformanceLabel(gradeInDecimal: number | null | undefined): string {
    if (gradeInDecimal === null || gradeInDecimal === undefined || isNaN(gradeInDecimal)) {
      return 'Valutazione non disponibile';
    }
    if (gradeInDecimal >= 7) return 'Rendimento elevato (≥ 7)';
    if (gradeInDecimal >= 5) return 'Rendimento sufficiente / discreto (5-7)';
    return 'Rendimento insufficiente (< 5)';
  }

  onSegmentChange(event: any) {
    if (event?.detail?.value) {
      this.selectedSegment.set(event.detail.value);
    }
  }

  async ngOnInit() {
    if (typeof this.usersService.getLoggedUser === 'function') {
      const user = await this.usersService.getLoggedUser();
      this.loggedUser.set(user || null);
    }
    this.activityKey = this.route.snapshot.paramMap.get('activityKey');
    if (this.activityKey) {
      this.fetchActivity();
      this.fetchEvaluations();
    }
  }

  private fetchActivity() {
    this.activityService.fetchActivityOnCache(this.activityKey!).then((activity: ActivityModel | undefined) => {
      if (activity) {
        this.activity.set(activity);
      }
    });
  }

  private fetchEvaluations() {
    const query = [new QueryCondition('activityKey', '==', this.activityKey)];
    this.unsubscribe = this.evaluationService.getEvaluationsOnRealtime(async (evaluations) => {
      const evaluationsWithNames = await Promise.all(evaluations.map(async (e) => {
        const [student, teacher] = await Promise.all([
          this.usersService.fetchUserOnCache(e.studentKey),
          e.teacherKey ? this.usersService.fetchUserOnCache(e.teacherKey) : Promise.resolve(undefined)
        ]);
        return {
          ...e,
          studentName: student ? `${student.lastName} ${student.firstName}` : 'Studente sconosciuto',
          teacherName: teacher ? `${teacher.lastName || ''} ${teacher.firstName || ''}`.trim() : '',
          voto: e.voto,
          votoMax: e.votoMax,
          gradeInDecimal: e.gradeInDecimal
        };
      }));
      // Sort by student name
      evaluationsWithNames.sort((a, b) => a.studentName.localeCompare(b.studentName));
      this.evaluations.set(evaluationsWithNames);
    }, query);
  }

  async openActionSheet(evaluation: any, event: Event) {
    event.stopPropagation();
    const canEdit = this.userCanEdit(evaluation);
    const isOtherTeacher = this.isOtherTeacherEval(evaluation);
    const buttons: any[] = [];

    if (canEdit) {
      buttons.push(
        {
          text: 'Modifica',
          icon: 'create',
          handler: () => {
            this.editEvaluation(evaluation);
            actionSheet.dismiss();
            return false;
          }
        },
        {
          text: 'Archivia',
          icon: 'archive',
          handler: () => {
            this.archiveEvaluation(evaluation);
            actionSheet.dismiss();
            return false;
          }
        },
        {
          text: 'Elimina',
          role: 'destructive',
          icon: 'trash',
          handler: () => {
            this.confirmDelete(evaluation);
            actionSheet.dismiss();
            return false;
          }
        }
      );
    }

    buttons.push(
      {
        text: 'Esporta in PDF',
        icon: 'print',
        handler: () => {
          this.evaluationPdf(evaluation);
          actionSheet.dismiss();
          return false;
        }
      },
      {
        text: 'Annulla',
        icon: 'close',
        role: 'cancel',
        handler: () => {
          actionSheet.dismiss();
          return false;
        }
      }
    );

    const actionSheet = await this.actionSheetCtrl.create({
      header: 'Azioni valutazione',
      subHeader: isOtherTeacher ? this.getReadonlyMessage(evaluation, 'generic') : undefined,
      buttons
    });

    await actionSheet.present();
  }

  editEvaluation(evaluation: any) {
    if (!this.userCanEdit(evaluation)) {
      void this.showToast(this.getReadonlyMessage(evaluation, 'edit'), 'warning');
      return;
    }
    this.router.navigate(['/edit-evaluation', evaluation.key]);
  }

  archiveEvaluation(evaluation: any) {
    if (!this.userCanEdit(evaluation)) {
      void this.showToast(this.getReadonlyMessage(evaluation, 'generic'), 'warning');
      return;
    }
    console.log("archiveEvaluation chiamato", evaluation);
    // Logica di archiviazione se necessaria
  }

  async confirmDelete(evaluation: any) {
    if (!this.userCanEdit(evaluation)) {
      await this.showToast(this.getReadonlyMessage(evaluation, 'delete'), 'warning');
      return;
    }
    const alert = await this.alertCtrl.create({
      header: 'Conferma eliminazione',
      message: `Sei sicuro di voler eliminare la valutazione per lo studente ${evaluation.studentName}?`,
      buttons: [
        {
          text: 'Annulla',
          role: 'cancel'
        },
        {
          text: 'Elimina',
          role: 'destructive',
          handler: () => {
            this.deleteEvaluation(evaluation);
          }
        }
      ]
    });

    await alert.present();
  }

  async deleteEvaluation(evaluation: any) {
    if (!this.userCanEdit(evaluation)) {
      await this.showToast(this.getReadonlyMessage(evaluation, 'delete'), 'warning');
      return;
    }
    try {
      await this.evaluationService.deleteEvaluation(evaluation);
      // Il signal si aggiornerà automaticamente se c'è un listener realtime, 
      // altrimenti dovremmo aggiornarlo manualmente.
      // Dato che fetchEvaluations usa getEvaluationsOnRealtime, si dovrebbe aggiornare.
      this.showToast('Valutazione eliminata con successo');
    } catch (error) {
      console.error('Errore durante l\'eliminazione della valutazione:', error);
      this.showToast(formatDbError(error, 'Errore durante l\'eliminazione della valutazione'), 'danger');
    }
  }

  evaluationPdf(evaluation: any) {
    this.router.navigate(['/pdf-evaluation', evaluation.key]);
  }

  private async showToast(message: string, color: string = 'success') {
    const toast = await this.toastCtrl.create({
      message: message,
      duration: color === 'danger' ? 4000 : 3000,
      color: color,
      position: 'bottom'
    });
    await toast.present();
  }

  ngOnDestroy() {
    if (this.unsubscribe) {
      this.unsubscribe();
    }
  }
}
