import { useSyncExternalStore } from 'react';

/**
 * Light, dark or the device setting, for the office only. The public site,
 * sign-in and kiosk always render light: the html element carries
 * data-surface="office" on office pages (set by app.blade.php on first paint
 * and by setThemeSurface on every Inertia visit), and the dark class is only
 * applied while it does.
 */
export type ResolvedAppearance = 'light' | 'dark';
export type Appearance = ResolvedAppearance | 'system';

export type UseAppearanceReturn = {
    readonly appearance: Appearance;
    readonly resolvedAppearance: ResolvedAppearance;
    readonly updateAppearance: (mode: Appearance) => void;
};

const listeners = new Set<() => void>();
let currentAppearance: Appearance = 'system';

/** Office pages: the dashboard, admin and settings (everything AppLayout wraps). */
export const isOfficePage = (component: string): boolean =>
    component === 'dashboard' ||
    component.startsWith('admin/') ||
    component.startsWith('settings/');

const mediaQuery = (): MediaQueryList | null =>
    typeof window === 'undefined'
        ? null
        : window.matchMedia('(prefers-color-scheme: dark)');

const isDarkMode = (appearance: Appearance): boolean =>
    appearance === 'dark' ||
    (appearance === 'system' && Boolean(mediaQuery()?.matches));

const onOffice = (): boolean =>
    typeof document !== 'undefined' &&
    document.documentElement.dataset.surface === 'office';

const applyTheme = (): void => {
    if (typeof document === 'undefined') {
        return;
    }

    const dark = onOffice() && isDarkMode(currentAppearance);
    document.documentElement.classList.toggle('dark', dark);
    document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
};

const setCookie = (value: string): void => {
    document.cookie = `appearance=${value};path=/;max-age=${365 * 24 * 60 * 60};SameSite=Lax`;
};

const readStored = (): Appearance => {
    try {
        const stored = localStorage.getItem('appearance');

        return stored === 'light' || stored === 'dark' || stored === 'system'
            ? stored
            : 'system';
    } catch {
        return 'system';
    }
};

const subscribe = (callback: () => void) => {
    listeners.add(callback);

    return () => listeners.delete(callback);
};

/** Called on every Inertia visit so moving between site and office swaps the theme. */
export function setThemeSurface(component: string): void {
    document.documentElement.dataset.surface = isOfficePage(component)
        ? 'office'
        : 'site';
    applyTheme();
}

export function initializeTheme(): void {
    if (typeof window === 'undefined') {
        return;
    }

    currentAppearance = readStored();
    applyTheme();
    mediaQuery()?.addEventListener('change', applyTheme);
}

export function useAppearance(): UseAppearanceReturn {
    const appearance = useSyncExternalStore(
        subscribe,
        () => currentAppearance,
        (): Appearance => 'system',
    );

    const updateAppearance = (mode: Appearance): void => {
        currentAppearance = mode;

        try {
            localStorage.setItem('appearance', mode);
        } catch {
            // Storage can be refused; the cookie still carries the choice.
        }

        setCookie(mode);
        applyTheme();
        listeners.forEach((listener) => listener());
    };

    return {
        appearance,
        resolvedAppearance: isDarkMode(appearance) ? 'dark' : 'light',
        updateAppearance,
    } as const;
}
