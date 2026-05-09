export class Persistence {
    static STORAGE_KEY = 'time_creator_data_v1';
    static SETTINGS_KEY = 'time_creator_settings_v1';

    static save(timers) {
        try {
            localStorage.setItem(this.STORAGE_KEY, JSON.stringify(timers));
        } catch (e) { console.warn('Storage error:', e); }
    }

    static load() {
        try {
            return JSON.parse(localStorage.getItem(this.STORAGE_KEY)) || [];
        } catch { return []; }
    }

    static saveSettings(settings) {
        try {
            localStorage.setItem(this.SETTINGS_KEY, JSON.stringify(settings));
        } catch (e) { console.warn('Settings storage error:', e); }
    }

    static loadSettings() {
        try {
            return JSON.parse(localStorage.getItem(this.SETTINGS_KEY)) || null;
        } catch { return null; }
    }
}