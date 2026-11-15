import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  ViewChild,
  computed,
  effect,
  inject,
  input,
  signal
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  accessibilityOutline,
  documentTextOutline,
  informationCircleOutline,
  openOutline,
  sparklesOutline
} from 'ionicons/icons';
import { UserModel } from '../../models/userModel';
import { StudentDisabilityAiSummaryService } from '../../services/student-disability-ai-summary.service';

export interface DisabilityFlagItem {
  code: 'DVA' | 'DSA' | 'BES' | 'ADHD' | 'SSHL';
  label: string;
  description: string;
  cssClass: string;
  active: boolean;
}

/**
 * Mostra il nome dello studente nell'intestazione della pagina di valutazione
 * e apre un piccolo popup (top-layer popover) al passaggio del mouse (o focus)
 * con il riepilogo delle informazioni sulla disabilità/BES, note, PDP e sintesi IA.
 */
@Component({
  selector: 'app-student-disability-popup',
  templateUrl: './student-disability-popup.component.html',
  styleUrls: ['./student-disability-popup.component.scss'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, IonIcon]
})
export class StudentDisabilityPopupComponent implements OnDestroy {
  private static nextInstanceId = 0;
  private readonly instanceId = ++StudentDisabilityPopupComponent.nextInstanceId;
  private readonly aiSummaryService = inject(StudentDisabilityAiSummaryService);

  readonly popoverId = `student-disability-hint-${this.instanceId}`;
  readonly anchorName = `--student-disability-anchor-${this.instanceId}`;

  student = input<UserModel | null | undefined>(null);

  @ViewChild('triggerBtn') triggerBtn?: ElementRef<HTMLButtonElement>;
  @ViewChild('popoverEl') popoverEl?: ElementRef<HTMLElement>;

  isOpen = signal(false);
  popupTop = signal('56px');
  popupLeft = signal('50%');

  aiSummary = signal<string>('');
  isSummarizing = signal<boolean>(false);

  private currentSummaryCacheKey = '';
  private closeTimer: ReturnType<typeof setTimeout> | null = null;

  fullName = computed(() => {
    const s = this.student();
    if (!s) return '';
    return `${s.lastName || ''} ${s.firstName || ''}`.trim();
  });

  flags = computed<DisabilityFlagItem[]>(() => {
    const s = this.student();
    return [
      {
        code: 'DVA',
        label: 'DVA',
        description: 'Diversamente Abile',
        cssClass: 'badge-dva',
        active: !!s?.DVA
      },
      {
        code: 'DSA',
        label: 'DSA',
        description: 'Disturbi Specifici dell\'Apprendimento',
        cssClass: 'badge-dsa',
        active: !!s?.DSA
      },
      {
        code: 'BES',
        label: 'BES',
        description: 'Bisogni Educativi Speciali',
        cssClass: 'badge-bes',
        active: !!s?.BES
      },
      {
        code: 'ADHD',
        label: 'ADHD',
        description: 'Deficit Attenzione / Iperattività',
        cssClass: 'badge-adhd',
        active: !!s?.ADHD
      },
      {
        code: 'SSHL',
        label: 'SSHL',
        description: 'Studente Sportivo di Alto Livello',
        cssClass: 'badge-sshl',
        active: !!s?.SSHL
      }
    ];
  });

  activeFlags = computed(() => this.flags().filter(f => f.active));

  noteDisabilita = computed(() => (this.student()?.noteDisabilita || '').trim());

  pdpDocuments = computed(() =>
    (this.student()?.pdpUrl || []).filter(doc => !!(doc?.descrizione || doc?.path))
  );

  hasAnyDisabilityInfo = computed(() =>
    this.activeFlags().length > 0 ||
    this.noteDisabilita().length > 0 ||
    this.pdpDocuments().length > 0
  );

  constructor() {
    addIcons({
      accessibilityOutline,
      documentTextOutline,
      informationCircleOutline,
      openOutline,
      sparklesOutline
    });

    effect(() => {
      const s = this.student();
      const cacheKey = this.aiSummaryService.buildCacheKey(s);
      if (cacheKey !== this.currentSummaryCacheKey) {
        this.currentSummaryCacheKey = cacheKey;
        const cached = this.aiSummaryService.getCachedSummary(s);
        this.aiSummary.set(cached || '');
        this.isSummarizing.set(false);
      }
    });
  }

  openPopup(): void {
    this.cancelScheduledClose();
    this.updateFallbackPosition();
    this.isOpen.set(true);
    this.triggerAiSummaryIfNeeded();

    const el = this.popoverEl?.nativeElement as (HTMLElement & { showPopover?: () => void }) | undefined;
    if (el && typeof el.showPopover === 'function') {
      try {
        if (!el.matches(':popover-open')) {
          el.showPopover();
        }
      } catch {
        // Fallback in caso il popover sia già aperto o non supportato dall'ambiente di test
      }
    }
  }

  scheduleClosePopup(): void {
    this.cancelScheduledClose();
    this.closeTimer = setTimeout(() => {
      this.closePopup();
    }, 150);
  }

  cancelScheduledClose(): void {
    if (this.closeTimer) {
      clearTimeout(this.closeTimer);
      this.closeTimer = null;
    }
  }

  closePopup(): void {
    this.cancelScheduledClose();
    this.isOpen.set(false);

    const el = this.popoverEl?.nativeElement as (HTMLElement & { hidePopover?: () => void }) | undefined;
    if (el && typeof el.hidePopover === 'function') {
      try {
        if (el.matches(':popover-open')) {
          el.hidePopover();
        }
      } catch {
        // Ignore if already closed
      }
    }
  }

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    if (this.isOpen()) {
      this.closePopup();
    }
  }

  private triggerAiSummaryIfNeeded(): void {
    const s = this.student();
    if (!s || !this.hasAnyDisabilityInfo()) {
      return;
    }

    const cacheKey = this.aiSummaryService.buildCacheKey(s);
    this.currentSummaryCacheKey = cacheKey;

    const cached = this.aiSummaryService.getCachedSummary(s);
    if (cached) {
      this.aiSummary.set(cached);
      this.isSummarizing.set(false);
      return;
    }

    if (this.isSummarizing() || this.aiSummary()) {
      return;
    }

    this.isSummarizing.set(true);
    void this.aiSummaryService.summarizeStudentDisability(s).then(summary => {
      if (this.currentSummaryCacheKey === cacheKey) {
        this.aiSummary.set(summary);
        this.isSummarizing.set(false);
      }
    });
  }

  private updateFallbackPosition(): void {
    const trigger = this.triggerBtn?.nativeElement;
    if (!trigger || typeof trigger.getBoundingClientRect !== 'function') return;

    const rect = trigger.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return;

    const topPx = Math.round(rect.bottom + 8);
    const viewportWidth = typeof window !== 'undefined' ? window.innerWidth : 1024;
    const clampedCenter = Math.min(Math.max(Math.round(rect.left + rect.width / 2), 180), viewportWidth - 180);

    this.popupTop.set(`${topPx}px`);
    this.popupLeft.set(`${clampedCenter}px`);
  }

  ngOnDestroy(): void {
    this.cancelScheduledClose();
  }
}
