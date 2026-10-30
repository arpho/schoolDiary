import {
  ChangeDetectionStrategy,
  Component,
  effect,
  input,
  OnInit,
  inject,
  signal,
  computed,
  model
} from '@angular/core';
import {
  IonGrid,
  IonRow,
  IonCol,
  IonCard,
  IonCardHeader,
  IonCardTitle,
  IonCardContent,
  IonLabel,
  IonItem,
  IonList,
  IonIcon,
  IonFab,
  IonFabButton,
  IonFabList,
  ModalController,
  IonDatetime,
  IonModal,
  IonButton,
  IonItemDivider,
  IonSegment,
  IonSegmentButton,
  IonSelect,
  IonSelectOption
} from '@ionic/angular/standalone';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { EvaluationService } from '../../../../pages/evaluations/services/evaluation/evaluation.service';
import { Evaluation } from 'src/app/pages/evaluations/models/evaluation';
import { ActivitiesService } from 'src/app/pages/activities/services/activities.service';
import { ActivityModel } from 'src/app/pages/activities/models/activityModel';
import { formatDbError } from 'src/app/shared/utils/db-error.util';
import { ChartModule } from 'primeng/chart';
import { Chart, registerables } from 'chart.js';
import { addIcons } from 'ionicons';
import {
  eyeOutline,
  print,
  ellipsisVertical,
  create,
  archive,
  trash,
  close,
  calendar,
  link,
  calendarOutline,
  refreshOutline,
  starOutline,
  chevronDownOutline,
  chevronUpOutline,
  funnelOutline,
  statsChartOutline,
  ribbonOutline,
  documentAttachOutline,
  checkmarkCircleOutline,
  alertCircleOutline,
  bookOutline,
  clipboardOutline,
  gridOutline,
  documentOutline,
  sparklesOutline
} from 'ionicons/icons';
import { UsersRole } from 'src/app/shared/models/usersRole';
import { UserModel } from 'src/app/shared/models/userModel';
import { UsersService } from 'src/app/shared/services/users.service';
import { SubjectService } from 'src/app/pages/subjects-list/services/subjects/subject.service';
import { SubjectModel } from 'src/app/pages/subjects-list/models/subjectModel';
import { Evaluation2PdfComponent } from 'src/app/pages/evaluations/components/evaluation2-pdf/evaluation2-pdf.component';
import { EvaluationPage } from 'src/app/pages/evaluations/evaluation/evaluation.page';
import { Router } from '@angular/router';
import { ActionSheetController, AlertController, ToastController } from '@ionic/angular/standalone';
/**
 * Componente che visualizza la lista delle valutazioni per uno studente specifico.
 * Fornisce funzionalità per modificare, archiviare, eliminare ed esportare in PDF le valutazioni.
 */
@Component({
  selector: 'app-evaluation4-student',
  templateUrl: './evaluation4-student.component.html',
  styleUrls: ['./evaluation4-student.component.scss'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [
    CommonModule,
    IonGrid,
    IonRow,
    IonCol,
    IonCard,
    IonCardHeader,
    IonCardTitle,
    IonCardContent,
    IonLabel,
    IonItem,
    IonList,
    IonIcon,
    IonFab,
    IonFabButton,
    IonFabList,
    DatePipe,
    IonDatetime,
    IonModal,
    IonButton,
    FormsModule,
    IonItemDivider,
    IonSegment,
    IonSegmentButton,
    ChartModule,
    IonSelect,
    IonSelectOption
  ]
})
export class Evaluation4StudentComponent implements OnInit {
  private actionSheetCtrl = inject(ActionSheetController);
  private alertCtrl = inject(AlertController);
  private toastCtrl = inject(ToastController);
  classKey = signal<string>('');
  loggedUser = signal<UserModel | null>(null);
  $users = inject(UsersService);

  userCanEdit(evaluation: Evaluation): boolean {
    const user = this.loggedUser();
    if (!user || user.role === undefined || user.role === null) {
      return false;
    }
    if (user.role === UsersRole.ADMIN) {
      return true;
    }
    if (user.role === UsersRole.TEACHER) {
      return evaluation.teacherKey === user.key;
    }
    return false;
  }

  async openActionSheet(evaluation: Evaluation, evente: Event) {
    evente.stopPropagation();
    const canEdit = this.userCanEdit(evaluation);
    const buttons: any[] = [];

    if (canEdit) {
      buttons.push(
        {
          text: 'Modifica',
          icon: 'create',
          handler: () => {
            if (evaluation && evaluation.key) {
              this.editEvaluation(evaluation);
            }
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
      buttons
    });

    await actionSheet.present();
  }
  viewEvaluation(_t12: Evaluation) {
    throw new Error('Method not implemented.');
  }
  async evaluationPdf(valutazione: Evaluation) {
    this.router.navigate(['/pdf-evaluation', valutazione.key]);
  }
  async confirmDelete(evaluation: Evaluation) {
    const alert = await this.alertCtrl.create({
      header: 'Conferma eliminazione',
      message: `Sei sicuro di voler eliminare la valutazione "${evaluation.description}" per lo studente ${await this.fetchStudentName(evaluation.studentKey)}?`,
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

  async deleteEvaluation(evaluationKey: Evaluation) {
    try {
      // Chiama il servizio per eliminare la valutazione
      await this.$evaluation.deleteEvaluation(evaluationKey);

      // Aggiorna la lista delle valutazioni
      const updatedList = this.evaluationsList().filter(e => e.key !== evaluationKey.key);
      this.evaluationsList.set(updatedList);

      // Mostra un feedback all'utente
      this.showToast('Valutazione eliminata con successo');
    } catch (error) {
      console.error('Errore durante l\'eliminazione della valutazione:', error);
      this.showToast(formatDbError(error, 'Errore durante l\'eliminazione della valutazione'), 'danger');
    }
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
  archiveEvaluation(valutazione: Evaluation) { /* TODO */ }

  async editEvaluation(valutazione: Evaluation) {
    this.classKey.set(valutazione.classKey);
    this.router.navigate(['/edit-evaluation', valutazione.key]);
  }
  private $evaluation = inject(EvaluationService);
  private $activities = inject(ActivitiesService);
  private $subjects = inject(SubjectService);

  studentkey = input.required<string>();
  teacherkey = input.required<string>();
  evaluationsList = signal<Evaluation[]>([]);

  activitiesMap = signal<Map<string, ActivityModel>>(new Map());
  subjectsMap = signal<Map<string, SubjectModel>>(new Map());
  modalCtrl = inject(ModalController);
  private router = inject(Router);

  expandedCard = signal<string | null>(null);
  activeFilterDays = signal<number | null>(null);
  selectedSubjectKey = model<string | null>(null);

  availableSubjects = computed(() => {
    return Array.from(this.subjectsMap().values());
  });

  toggleExpand(key: string, event: Event) {
    event.stopPropagation();
    if (this.expandedCard() === key) {
      this.expandedCard.set(null);
    } else {
      this.expandedCard.set(key);
    }
  }


  // Signals per grafici e UI
  viewMode = signal<'list' | 'chart'>('list');
  chartOptions = signal<any>(null);
  chartData = signal<any>(null);

  constructor() {
    this.ngOnInit();
    Chart.register(...registerables);
    addIcons({
      eye: eyeOutline,
      print: print,
      ellipsisVertical: ellipsisVertical,
      create: create,
      archive: archive,
      trash: trash,
      close: close,
      calendar: calendar,
      link: link,
      'calendar-outline': calendarOutline,
      'refresh-outline': refreshOutline,
      'star-outline': starOutline,
      'chevron-down-outline': chevronDownOutline,
      'chevron-up-outline': chevronUpOutline,
      'funnel-outline': funnelOutline,
      'stats-chart-outline': statsChartOutline,
      'ribbon-outline': ribbonOutline,
      'document-attach-outline': documentAttachOutline,
      'checkmark-circle-outline': checkmarkCircleOutline,
      'alert-circle-outline': alertCircleOutline,
      'book-outline': bookOutline,
      'clipboard-outline': clipboardOutline,
      'grid-outline': gridOutline,
      'document-outline': documentOutline,
      'sparkles-outline': sparklesOutline
    });

    effect(() => {
      const evaluations = this.filteredEvaluations();
      this.updateChart(evaluations);
    });

    // Usa effect per reagire ai signal inputs
    try {
      effect(() => {
        const studentKey = this.studentkey();
        const teacherKey = this.teacherkey();

        console.log('[Evaluation4StudentComponent] effect triggered! studentKey:', studentKey, 'teacherKey:', teacherKey);

        // Chiama il servizio solo quando gli input sono valorizzati
        if (studentKey && teacherKey) {
          console.log('[Evaluation4StudentComponent] Both keys present. Calling getEvaluation4studentAndTeacher...');
          this.$evaluation.getEvaluation4studentAndTeacher(studentKey, teacherKey, async (evaluations: Evaluation[]) => {
            console.log('[Evaluation4StudentComponent] Evaluations received:', evaluations?.length);
            this.evaluationsList.set(evaluations);
            await this.loadActivitiesForEvaluations(evaluations);
            await this.loadSubjectsForEvaluations(evaluations);
          });
        } else {
          console.warn('[Evaluation4StudentComponent] Missing keys! studentKey:', studentKey, 'teacherKey:', teacherKey);
        }
      });
    } catch (error) {
      console.error("Errore nella registrazione dell'effect:", error);
    }
  }

  private updateChart(evaluations: Evaluation[]) {
    const documentStyle = getComputedStyle(document.documentElement);
    const textColor = documentStyle.getPropertyValue('--text-color') || '#333';
    const textColorSecondary = documentStyle.getPropertyValue('--text-color-secondary') || '#666';
    const surfaceBorder = documentStyle.getPropertyValue('--surface-border') || '#e5e7eb';

    if (!this.chartOptions()) {
      this.chartOptions.set({
        maintainAspectRatio: false,
        aspectRatio: 0.6,
        plugins: {
          legend: { labels: { color: textColor } }
        },
        scales: {
          x: { ticks: { color: textColorSecondary }, grid: { color: surfaceBorder, drawBorder: false } },
          y: { ticks: { color: textColorSecondary }, grid: { color: surfaceBorder, drawBorder: false }, min: 0, max: 10 }
        }
      });
    }

    let evals = [...evaluations].sort((a, b) => {
      const dA = this.sanitizeDate(a.data);
      const dB = this.sanitizeDate(b.data);
      if (!dA && !dB) return 0;
      if (!dA) return 1;
      if (!dB) return -1;
      return dA.getTime() - dB.getTime();
    });

    const labels: string[] = [];
    const grades: number[] = [];

    evals.forEach(e => {
      const d = this.sanitizeDate(e.data);
      if (d) {
        labels.push(`${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`);
        // Se gradeInDecimal è NaN o null, mettiamo uno 0 di default o non lo filtriamo
        grades.push(e.gradeInDecimal || 0);
      }
    });

    this.chartData.set({
      labels: labels,
      datasets: [{
        label: 'Voti (in decimi)',
        data: grades,
        fill: false,
        borderColor: '#6366f1',
        backgroundColor: '#6366f1',
        tension: 0.4
      }]
    });
  }

  dataInizioPeriodo = signal<string>(
    localStorage.getItem('evalDataInizioPeriodo') || ''
  );

  onDateChange(event: any) {
    const newDate = event.detail.value;
    this.dataInizioPeriodo.set(newDate);
    localStorage.setItem('evalDataInizioPeriodo', newDate);
    this.activeFilterDays.set(null); // Reset quick filter when manually selecting date
  }

  setQuickFilter(days: number | null) {
    this.activeFilterDays.set(days);
    if (days === null) {
      this.dataInizioPeriodo.set('');
      localStorage.removeItem('evalDataInizioPeriodo');
    } else {
      const date = new Date();
      date.setDate(date.getDate() - days);
      const isoStr = date.toISOString();
      this.dataInizioPeriodo.set(isoStr);
      localStorage.setItem('evalDataInizioPeriodo', isoStr);
    }
  }

  filteredEvaluations = computed(() => {
    const evaluations = this.evaluationsList();
    const startDateStr = this.dataInizioPeriodo();
    const selectedSubj = this.selectedSubjectKey();
    
    console.log('[Evaluation4StudentComponent] filteredEvaluations computed triggered. Total:', evaluations.length, 'startDateStr:', startDateStr);
    
    let filtered = evaluations;

    if (selectedSubj) {
      filtered = filtered.filter(e => e.subjectKey === selectedSubj);
    }

    if (!startDateStr) {
      console.log('[Evaluation4StudentComponent] No filter date. Returning all:', filtered.length, filtered);
      return filtered;
    }
    
    const startDate = new Date(startDateStr);
    startDate.setHours(0, 0, 0, 0);

    filtered = filtered.filter(e => {
      const evalDate = this.sanitizeDate(e.data);
      if (!evalDate) return false;
      
      const dateObj = new Date(evalDate);
      dateObj.setHours(0, 0, 0, 0);
      
      return dateObj >= startDate;
    });

    console.log('[Evaluation4StudentComponent] Filter applied. Returning:', filtered.length, filtered);
    return filtered;
  });

  gradeDistribution = computed(() => {
    const evals = this.filteredEvaluations().filter(e => e.gradeInDecimal > 0);
    const total = evals.length;
    if (total === 0) {
      return { high: 0, mid: 0, low: 0, highPct: 0, midPct: 0, lowPct: 0 };
    }
    const high = evals.filter(e => e.gradeInDecimal >= 7).length;
    const mid = evals.filter(e => e.gradeInDecimal >= 5 && e.gradeInDecimal < 7).length;
    const low = evals.filter(e => e.gradeInDecimal < 5).length;
    return {
      high,
      mid,
      low,
      highPct: (high / total) * 100,
      midPct: (mid / total) * 100,
      lowPct: (low / total) * 100
    };
  });

  /** Media voti in decimi (solo valutazioni con voto > 0) */
  averageGrade = computed(() => {
    const evals = this.filteredEvaluations().filter(e => e.gradeInDecimal > 0);
    if (evals.length === 0) return 0;
    const sum = evals.reduce((acc, e) => acc + e.gradeInDecimal, 0);
    return sum / evals.length;
  });

  /** Voto più alto in decimi */
  highestGrade = computed(() => {
    const evals = this.filteredEvaluations().filter(e => e.gradeInDecimal > 0);
    if (evals.length === 0) return 0;
    return Math.max(...evals.map(e => e.gradeInDecimal));
  });

  async ngOnInit() {
    const user = await this.$users.getLoggedUser();
    this.loggedUser.set(user);
  }
  sanitizeDate(dateVal: any): Date | null {
    if (!dateVal) return null;
    if (typeof dateVal.toDate === 'function') {
      return dateVal.toDate();
    }
    const parsed = new Date(dateVal);
    return isNaN(parsed.getTime()) ? null : parsed;
  }

  // Pre-carica tutte le attività per le valutazioni
  private async loadActivitiesForEvaluations(evaluations: Evaluation[]): Promise<void> {
    const activityKeys = evaluations
      .map(e => e.activityKey)
      .filter((key): key is string => !!key);

    const uniqueKeys = [...new Set(activityKeys)];
    const activitiesMap = new Map<string, ActivityModel>();

    // Carica tutte le attività in parallelo
    await Promise.all(
      uniqueKeys.map(async (key) => {
        const activity = await this.$activities.fetchActivityOnCache(key);
        if (activity) {
          activitiesMap.set(key, activity);
        }
      })
    );

    this.activitiesMap.set(activitiesMap);
  }

  // Metodo sincrono per ottenere l'attività dalla cache locale
  getActivity(activityKey: string): ActivityModel | undefined {
    if (!activityKey) return undefined;
    return this.activitiesMap().get(activityKey);
  }
  async fetchStudentName(studentKey: string) {
    const student = await this.$users.getUser(studentKey);
    return student?.lastName + ' ' + student?.firstName;
  }

  // Pre-carica tutte le materie per le valutazioni
  private async loadSubjectsForEvaluations(evaluations: Evaluation[]): Promise<void> {
    const subjectKeys = evaluations
      .map(e => e.subjectKey)
      .filter((key): key is string => !!key);

    const uniqueKeys = [...new Set(subjectKeys)];
    const subjectsMap = new Map<string, SubjectModel>();

    // Carica tutte le materie in parallelo
    await Promise.all(
      uniqueKeys.map(async (key) => {
        const subject = await this.$subjects.fetchSubject(key);
        if (subject) {
          subjectsMap.set(key, subject);
        }
      })
    );

    this.subjectsMap.set(subjectsMap);
  }

  // Metodo sincrono per ottenere la materia dalla cache locale
  getSubject(subjectKey: string): SubjectModel | undefined {
    if (!subjectKey) return undefined;
    return this.subjectsMap().get(subjectKey);
  }
}


