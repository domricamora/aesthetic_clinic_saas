/**
 * Liquid light for office and opt-in marketing glass.
 *
 * One pair of document listeners for the whole office: the pointer's position
 * inside a button, tab, menu item or card goes into --lx / --ly, so a pool of
 * light follows it, and a press restarts data-splash, so a splash spreads from
 * exactly where it landed. Nothing here touches layout or React state.
 */
const TARGETS = [
    '.press',
    '[data-slot="button"]',
    '[data-sidebar="menu-button"]',
    '[data-sidebar="menu-sub-button"]',
    '[role="tab"]',
    '[role="menuitem"]',
    '[role="option"]',
    '[data-slot="card"]',
].join(',');

const inOffice = () => document.documentElement.dataset.surface === 'office';

function place(el: HTMLElement, x: number, y: number): void {
    const box = el.getBoundingClientRect();
    el.style.setProperty('--lx', `${Math.round(x - box.left)}px`);
    el.style.setProperty('--ly', `${Math.round(y - box.top)}px`);
}

function targetOf(event: Event): HTMLElement | null {
    const from = event.target;

    return from instanceof Element
        ? (from.closest(
              inOffice() ? TARGETS : '.site [data-liquid]',
          ) as HTMLElement | null)
        : null;
}

export function initLiquid(): void {
    if (typeof document === 'undefined') {
        return;
    }

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    let last: PointerEvent | null = null;

    document.addEventListener(
        'pointermove',
        (event) => {
            if (
                event.pointerType !== 'mouse' ||
                (!inOffice() && reduced.matches)
            ) {
                return;
            }

            last = event;

            if (frame) {
                return;
            }

            // At most one write per frame, however fast the mouse moves.
            frame = requestAnimationFrame(() => {
                frame = 0;
                const target = last && targetOf(last);

                if (last && target) {
                    place(target, last.clientX, last.clientY);
                }
            });
        },
        { passive: true },
    );

    document.addEventListener(
        'pointerdown',
        (event) => {
            const target = inOffice() ? targetOf(event) : null;

            if (
                !target ||
                target.matches(':disabled, [aria-disabled="true"]')
            ) {
                return;
            }

            place(target, event.clientX, event.clientY);
            // Removing and re-adding restarts the splash on a quick second click.
            target.removeAttribute('data-splash');
            void target.offsetWidth;
            target.setAttribute('data-splash', '');
        },
        { passive: true },
    );

    document.addEventListener('animationend', (event) => {
        if (
            event.animationName === 'liquid-splash' &&
            event.target instanceof HTMLElement
        ) {
            event.target.removeAttribute('data-splash');
        }
    });
}
