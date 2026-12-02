import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReadonlyHintTooltipComponent } from './readonly-hint-tooltip.component';

describe('ReadonlyHintTooltipComponent', () => {
  let component: ReadonlyHintTooltipComponent;
  let fixture: ComponentFixture<ReadonlyHintTooltipComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ReadonlyHintTooltipComponent]
    }).compileComponents();

    fixture = TestBed.createComponent(ReadonlyHintTooltipComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput(
      'message',
      'Valutazione in sola lettura: è stata assegnata dal docente Rossi Mario.'
    );
    fixture.detectChanges();
  });

  it('should create in toggletip mode with popover="hint", role="tooltip" and synced ARIA attributes', () => {
    expect(component).toBeTruthy();
    const trigger: HTMLButtonElement = fixture.nativeElement.querySelector('button.readonly-trigger');
    const popover: HTMLElement = fixture.nativeElement.querySelector('[popover="hint"]');

    expect(trigger).toBeTruthy();
    expect(popover).toBeTruthy();
    expect(popover.getAttribute('role')).toBe('tooltip');
    expect(trigger.getAttribute('interestfor')).toBe(popover.id);
    expect(trigger.getAttribute('popovertarget')).toBe(popover.id);
    expect(trigger.getAttribute('popovertargetaction')).toBe('show');
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(popover.textContent).toContain('Rossi Mario');
  });

  it('should generate unique popoverId and anchorName for multiple instances', () => {
    const secondFixture = TestBed.createComponent(ReadonlyHintTooltipComponent);
    secondFixture.componentRef.setInput('message', 'Secondo tooltip');
    secondFixture.detectChanges();

    expect(secondFixture.componentInstance.popoverId).not.toBe(component.popoverId);
    expect(secondFixture.componentInstance.anchorName).not.toBe(component.anchorName);
    secondFixture.destroy();
  });

  it('should open tooltip on click, stop propagation, and close on Escape (WCAG 1.4.13 dismissible)', () => {
    const trigger: HTMLButtonElement = fixture.nativeElement.querySelector('button.readonly-trigger');
    const clickEvent = new MouseEvent('click', { bubbles: true, cancelable: true });
    const stopPropagationSpy = spyOn(clickEvent, 'stopPropagation').and.callThrough();

    trigger.dispatchEvent(clickEvent);
    fixture.detectChanges();

    expect(stopPropagationSpy).toHaveBeenCalled();
    expect(component.isOpen()).toBeTrue();
    expect(trigger.getAttribute('aria-expanded')).toBe('true');

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();

    expect(component.isOpen()).toBeFalse();
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
  });

  it('should stay open when pointer moves from trigger onto the tooltip content (WCAG 1.4.13 hoverable)', () => {
    jasmine.clock().install();
    try {
      const trigger: HTMLButtonElement = fixture.nativeElement.querySelector('button.readonly-trigger');
      const popover: HTMLElement = fixture.nativeElement.querySelector('[popover="hint"]');

      trigger.dispatchEvent(new MouseEvent('mouseenter'));
      fixture.detectChanges();
      expect(component.isOpen()).toBeTrue();

      // Pointer leaves trigger and enters tooltip within the 150ms grace window
      trigger.dispatchEvent(new MouseEvent('mouseleave'));
      jasmine.clock().tick(80);
      popover.dispatchEvent(new MouseEvent('mouseenter'));
      jasmine.clock().tick(200);
      fixture.detectChanges();

      expect(component.isOpen()).toBeTrue();

      // Pointer leaves tooltip -> closes after grace delay
      popover.dispatchEvent(new MouseEvent('mouseleave'));
      jasmine.clock().tick(160);
      fixture.detectChanges();

      expect(component.isOpen()).toBeFalse();
    } finally {
      jasmine.clock().uninstall();
    }
  });

  it('should open on keyboard focus and close on blur after grace delay', () => {
    jasmine.clock().install();
    try {
      const trigger: HTMLButtonElement = fixture.nativeElement.querySelector('button.readonly-trigger');

      trigger.dispatchEvent(new FocusEvent('focus'));
      fixture.detectChanges();
      expect(component.isOpen()).toBeTrue();

      trigger.dispatchEvent(new FocusEvent('blur'));
      jasmine.clock().tick(160);
      fixture.detectChanges();
      expect(component.isOpen()).toBeFalse();
    } finally {
      jasmine.clock().uninstall();
    }
  });

  it('should sync aria-expanded from native popover toggle event', () => {
    const trigger: HTMLButtonElement = fixture.nativeElement.querySelector('button.readonly-trigger');
    const popover: HTMLElement = fixture.nativeElement.querySelector('[popover="hint"]');

    const openToggleEvent = new Event('toggle') as Event & { newState: string };
    Object.defineProperty(openToggleEvent, 'newState', { value: 'open' });
    popover.dispatchEvent(openToggleEvent);
    fixture.detectChanges();

    expect(component.isOpen()).toBeTrue();
    expect(trigger.getAttribute('aria-expanded')).toBe('true');

    const closeToggleEvent = new Event('toggle') as Event & { newState: string };
    Object.defineProperty(closeToggleEvent, 'newState', { value: 'closed' });
    popover.dispatchEvent(closeToggleEvent);
    fixture.detectChanges();

    expect(component.isOpen()).toBeFalse();
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
  });

  it('should downgrade popover="hint" to "auto" on beforetoggle when hint is unsupported on toggletips', () => {
    const popover = fixture.nativeElement.querySelector('[popover="hint"]') as HTMLElement & { popover: string };
    // Simulate a browser where popover="hint" falls back to "manual"
    Object.defineProperty(popover, 'popover', {
      value: 'manual',
      writable: true,
      configurable: true
    });

    const beforeToggleEvent = new Event('beforetoggle') as Event & { newState: string };
    Object.defineProperty(beforeToggleEvent, 'newState', { value: 'open' });
    component.onBeforeToggle(beforeToggleEvent);

    expect(popover.popover).toBe('auto');
  });

  it('should render aria-disabled="true" with aria-describedby (no aria-expanded) and block pointer/keyboard activation in disabled-action mode', () => {
    fixture.componentRef.setInput('mode', 'disabled-action');
    fixture.componentRef.setInput('label', 'Modifica');
    fixture.componentRef.setInput('variant', 'edit');
    fixture.detectChanges();

    const trigger: HTMLButtonElement = fixture.nativeElement.querySelector('button.readonly-action-disabled');
    const popover: HTMLElement = fixture.nativeElement.querySelector('[popover="hint"]');

    expect(trigger).toBeTruthy();
    expect(trigger.getAttribute('aria-disabled')).toBe('true');
    expect(trigger.disabled).toBeFalse();
    expect(trigger.getAttribute('aria-describedby')).toBe(popover.id);
    expect(trigger.hasAttribute('aria-expanded')).toBeFalse();
    expect(trigger.getAttribute('data-variant')).toBe('edit');

    // Click activation is prevented and opens tooltip
    const clickEvent = new MouseEvent('click', { bubbles: true, cancelable: true });
    trigger.dispatchEvent(clickEvent);
    fixture.detectChanges();
    expect(clickEvent.defaultPrevented).toBeTrue();
    expect(component.isOpen()).toBeTrue();

    // Reset and test keyboard Enter and Space prevention
    component.closeTooltip();
    const enterEvent = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
    trigger.dispatchEvent(enterEvent);
    fixture.detectChanges();
    expect(enterEvent.defaultPrevented).toBeTrue();
    expect(component.isOpen()).toBeTrue();

    component.closeTooltip();
    const spaceEvent = new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true });
    trigger.dispatchEvent(spaceEvent);
    fixture.detectChanges();
    expect(spaceEvent.defaultPrevented).toBeTrue();
    expect(component.isOpen()).toBeTrue();
  });

  it('should hide visible label and set aria-label when iconOnly is true', () => {
    fixture.componentRef.setInput('mode', 'disabled-action');
    fixture.componentRef.setInput('label', 'Salva valutazione');
    fixture.componentRef.setInput('iconOnly', true);
    fixture.detectChanges();

    const trigger: HTMLButtonElement = fixture.nativeElement.querySelector('button.readonly-action-disabled');
    expect(trigger.classList.contains('icon-only')).toBeTrue();
    expect(trigger.getAttribute('aria-label')).toBe('Salva valutazione');
    expect(trigger.querySelector('.trigger-label')).toBeNull();
  });
});
