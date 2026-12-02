import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  ViewChild,
  computed,
  input,
  signal
} from '@angular/core';
import { IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  create,
  informationCircleOutline,
  lockClosedOutline,
  save,
  trash
} from 'ionicons/icons';

/**
 * Tooltip / Toggletip accessibile basato su Popover API (`popover="hint"`),
 * CSS Anchor Positioning con progressive enhancement (`@supports`),
 * e pattern `aria-disabled="true"` per azioni non consentite.
 */
@Component({
  selector: 'app-readonly-hint-tooltip',
  templateUrl: './readonly-hint-tooltip.component.html',
  styleUrls: ['./readonly-hint-tooltip.component.scss'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IonIcon]
})
export class ReadonlyHintTooltipComponent implements OnDestroy {
  private static nextInstanceId = 0;
  private readonly instanceId = ++ReadonlyHintTooltipComponent.nextInstanceId;

  readonly popoverId = `readonly-eval-hint-${this.instanceId}`;
  readonly anchorName = `--readonly-eval-anchor-${this.instanceId}`;

  /** Modalità: toggletip informativo (es. badge lucchetto) oppure azione disabilitata (aria-disabled). */
  mode = input<'toggletip' | 'disabled-action'>('toggletip');
  /** Messaggio mostrato nel tooltip. */
  message = input.required<string>();
  /** Testo visibile del trigger. */
  label = input<string>('Solo lettura');
  /** Nome accessibile personalizzato (se omesso viene derivato dalla modalità e dal testo). */
  ariaLabel = input<string>('');
  /** Icona Ionicons mostrata sul trigger. */
  icon = input<string>('lock-closed-outline');
  /** Variante visiva del trigger. */
  variant = input<'badge' | 'edit' | 'delete' | 'save' | 'fab-save'>('badge');
  /** Se true, nasconde il testo visibile e mostra solo l'icona. */
  iconOnly = input<boolean>(false);

  @ViewChild('triggerBtn') triggerBtn?: ElementRef<HTMLButtonElement>;
  @ViewChild('popoverEl') popoverEl?: ElementRef<HTMLElement>;

  isOpen = signal(false);
  tooltipTop = signal('56px');
  tooltipLeft = signal('50%');

  private closeTimer: ReturnType<typeof setTimeout> | null = null;

  computedAriaLabel = computed(() => {
    const explicit = this.ariaLabel().trim();
    if (explicit) {
      return explicit;
    }
    if (this.mode() === 'toggletip') {
      return `Informazioni sola lettura: ${this.label()}`;
    }
    return this.label();
  });

  constructor() {
    addIcons({
      lockClosedOutline,
      informationCircleOutline,
      create,
      trash,
      save
    });
  }

  openTooltip(): void {
    this.cancelScheduledClose();
    this.updateFallbackPosition();
    this.isOpen.set(true);

    const el = this.popoverEl?.nativeElement as (HTMLElement & {
      popover?: string;
      showPopover?: () => void;
    }) | undefined;

    if (el && typeof el.showPopover === 'function') {
      try {
        // Fallback per browser che non supportano popover="hint" (es. Safari):
        // sui toggletip cliccabili "hint" degenera in "manual", quindi passiamo a "auto" prima dell'apertura.
        if (this.mode() === 'toggletip' && el.popover !== 'hint') {
          el.setAttribute('popover', 'auto');
        }
        if (!el.matches(':popover-open')) {
          el.showPopover();
        }
      } catch {
        // Ignora se il popover è già aperto o non supportato nell'ambiente di test
      }
    }
  }

  scheduleCloseTooltip(): void {
    this.cancelScheduledClose();
    this.closeTimer = setTimeout(() => {
      this.closeTooltip();
    }, 150);
  }

  cancelScheduledClose(): void {
    if (this.closeTimer) {
      clearTimeout(this.closeTimer);
      this.closeTimer = null;
    }
  }

  closeTooltip(): void {
    this.cancelScheduledClose();
    this.isOpen.set(false);

    const el = this.popoverEl?.nativeElement as (HTMLElement & {
      hidePopover?: () => void;
    }) | undefined;

    if (el && typeof el.hidePopover === 'function') {
      try {
        if (el.matches(':popover-open')) {
          el.hidePopover();
        }
      } catch {
        // Ignora se già chiuso
      }
    }
  }

  onToggletipClick(event: Event): void {
    event.stopPropagation();
    this.openTooltip();
  }

  onDisabledActionActivate(event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    this.openTooltip();
  }

  onBeforeToggle(event: Event): void {
    const toggleEvent = event as Event & { newState?: string };
    const el = this.popoverEl?.nativeElement as (HTMLElement & { popover?: string }) | undefined;
    if (
      toggleEvent.newState === 'open' &&
      this.mode() === 'toggletip' &&
      el &&
      el.getAttribute('popover') === 'hint' &&
      el.popover !== 'hint'
    ) {
      el.popover = 'auto';
    }
  }

  onPopoverToggle(event: Event): void {
    const toggleEvent = event as Event & { newState?: string };
    if (toggleEvent.newState === 'open') {
      this.updateFallbackPosition();
      this.isOpen.set(true);
    } else if (toggleEvent.newState === 'closed') {
      this.isOpen.set(false);
    }
  }

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    if (this.isOpen()) {
      this.closeTooltip();
    }
  }

  private updateFallbackPosition(): void {
    const trigger = this.triggerBtn?.nativeElement;
    if (!trigger || typeof trigger.getBoundingClientRect !== 'function') {
      return;
    }
    const rect = trigger.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) {
      return;
    }

    const viewportWidth = typeof window !== 'undefined' ? window.innerWidth : 1024;
    const viewportHeight = typeof window !== 'undefined' ? window.innerHeight : 768;
    const tooltipHalfWidth = Math.min(150, (viewportWidth - 24) / 2);

    const preferAbove = rect.top > 110;
    const topPx = preferAbove
      ? Math.max(12, Math.round(rect.top - 84))
      : Math.min(viewportHeight - 96, Math.round(rect.bottom + 8));

    const clampedCenter = Math.min(
      Math.max(Math.round(rect.left + rect.width / 2), tooltipHalfWidth + 12),
      viewportWidth - tooltipHalfWidth - 12
    );

    this.tooltipTop.set(`${topPx}px`);
    this.tooltipLeft.set(`${clampedCenter}px`);
  }

  ngOnDestroy(): void {
    this.cancelScheduledClose();
  }
}

