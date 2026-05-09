import { Persistence } from '../time/Persistence.js';

const DEFAULTS = {
    theme: 'dark', // dark | light | auto
    palette: 'violet', // violet | ocean | sunset | mint
    layout: 'center', // center | left | wide
    notifications: false,
    sound: true,
};

export class SettingsManager {
    #settings;

    constructor() {
        this.#settings = { ...DEFAULTS, ...(Persistence.loadSettings() || {}) };
        this.apply();
    }

    get value() { return { ...this.#settings }; }

    set(partial) {
        this.#settings = { ...this.#settings, ...partial };
        Persistence.saveSettings(this.#settings);
        this.apply();
    }

    apply() {
        const root = document.documentElement;

        // theme
        const effectiveTheme = this.#settings.theme === 'auto'
            ? (window.matchMedia?.('(prefers-color-scheme: light)')?.matches ? 'light' : 'dark')
            : this.#settings.theme;
        root.dataset.theme = effectiveTheme;

        // palette
        root.dataset.palette = this.#settings.palette;

        // layout
        document.body.dataset.layout = this.#settings.layout;
    }
}

