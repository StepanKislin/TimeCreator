import { EventEmitter } from './EventEmitter.js';
import { UIManager } from '../ui/UIManager.js';
import { TimerEngine } from '../time/TimerEngine.js';
import { Persistence } from '../time/Persistence.js';
import { TimeFormatter } from '../time/TimeFormatter.js';
import { SettingsManager } from './SettingsManager.js';

export class App extends EventEmitter {
    #ui;
    #timers = [];
    #nextId = 1;
    #saveRaf = null;
    #settings;

    constructor() {
        super();
        this.#ui = new UIManager('#timers-grid');
        this.#settings = new SettingsManager();
    }

    init() {
        this.#loadSavedTimers();
        this.#bindCreatorForm();
        this.#bindToolbar();
        this.#bindSettingsModal();
        this.emit('ready');
        console.log('⏱ Time Creator initialized');
    }

    #bindCreatorForm() {
        const form = document.querySelector('#creator-form');
        if (!form) return;

        const modeSelect = form.querySelector('select[name="mode"]');
        const durationInput = form.querySelector('input[name="duration"]');
        const dateInput = form.querySelector('input[name="targetDate"]');
        const timeTypeRadios = Array.from(form.querySelectorAll('input[name="timeType"]'));

        const syncTimeTypeUI = () => {
            const mode = modeSelect?.value;
            const timeType = timeTypeRadios.find(r => r.checked)?.value || 'duration';
            const countdown = mode === 'countdown';
            const useDate = countdown && timeType === 'date';
            durationInput?.classList.toggle('hidden', useDate);
            dateInput?.classList.toggle('hidden', !useDate);
            if (durationInput) durationInput.required = !useDate;
            if (dateInput) dateInput.required = useDate;
            if (!countdown) {
                // stopwatch ignores date picker
                durationInput?.classList.remove('hidden');
                dateInput?.classList.add('hidden');
                if (durationInput) durationInput.required = true;
                if (dateInput) dateInput.required = false;
                const durChip = timeTypeRadios.find(r => r.value === 'duration');
                if (durChip) durChip.checked = true;
            }
        };

        modeSelect?.addEventListener('change', syncTimeTypeUI);
        timeTypeRadios.forEach(r => r.addEventListener('change', syncTimeTypeUI));
        syncTimeTypeUI();

        form.onsubmit = (e) => {
            e.preventDefault();
            const fd = new FormData(form);
            const mode = fd.get('mode');
            const timeType = fd.get('timeType') || 'duration';

            let durationMs = 0;
            let targetTs = null;
            if (mode === 'stopwatch') {
                durationMs = 0;
            } else if (timeType === 'date') {
                const val = String(fd.get('targetDate') || '').trim();
                const ts = Date.parse(val);
                if (Number.isFinite(ts)) {
                    targetTs = ts;
                    durationMs = Math.max(0, ts - Date.now());
                } else {
                    durationMs = 0;
                }
            } else {
                durationMs = TimeFormatter.parse(fd.get('duration'));
            }

            const config = {
                label: fd.get('label'),
                mode,
                durationMs,
                targetTs,
            };

            this.addTimer(config);
            form.reset();
            syncTimeTypeUI();
        };
    }

    #bindToolbar() {
        const btnStartAll = document.querySelector('#btn-start-all');
        const btnPauseAll = document.querySelector('#btn-pause-all');
        const btnResetAll = document.querySelector('#btn-reset-all');
        const btnClearAll = document.querySelector('#btn-clear-all');
        const btnExport = document.querySelector('#btn-export');
        const fileImport = document.querySelector('#file-import');

        btnStartAll && (btnStartAll.onclick = () => { this.startAll(); });
        btnPauseAll && (btnPauseAll.onclick = () => { this.pauseAll(); });
        btnResetAll && (btnResetAll.onclick = () => { this.resetAll(); });
        btnClearAll && (btnClearAll.onclick = () => { this.clearAll(); });

        btnExport && (btnExport.onclick = () => {
            const data = this.exportData();
            const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
            const a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = `time-creator-export-${new Date().toISOString().slice(0,10)}.json`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(a.href), 2500);
        });

        fileImport && (fileImport.onchange = async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            try {
                const text = await file.text();
                const parsed = JSON.parse(text);
                this.importData(parsed);
            } catch (err) {
                console.warn('Import failed', err);
                alert('Не удалось импортировать файл (проверь JSON).');
            } finally {
                e.target.value = '';
            }
        });
    }

    #bindSettingsModal() {
        const modal = document.querySelector('#settings-modal');
        const btnOpen = document.querySelector('#btn-settings');
        if (!modal || !btnOpen) return;

        const close = () => {
            modal.classList.add('hidden');
            modal.setAttribute('aria-hidden', 'true');
        };
        const open = () => {
            modal.classList.remove('hidden');
            modal.setAttribute('aria-hidden', 'false');
        };

        btnOpen.onclick = open;
        modal.addEventListener('click', (e) => {
            const target = e.target;
            if (target?.dataset?.close === '1') close();
        });
        window.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') close();
        });

        const theme = document.querySelector('#setting-theme');
        const palette = document.querySelector('#setting-palette');
        const layout = document.querySelector('#setting-layout');
        const notifications = document.querySelector('#setting-notifications');
        const sound = document.querySelector('#setting-sound');

        const cur = this.#settings.value;
        if (theme) theme.value = cur.theme;
        if (palette) palette.value = cur.palette;
        if (layout) layout.value = cur.layout;
        if (notifications) notifications.checked = Boolean(cur.notifications);
        if (sound) sound.checked = Boolean(cur.sound);

        theme?.addEventListener('change', () => this.#settings.set({ theme: theme.value }));
        palette?.addEventListener('change', () => this.#settings.set({ palette: palette.value }));
        layout?.addEventListener('change', () => this.#settings.set({ layout: layout.value }));
        notifications?.addEventListener('change', async () => {
            const enabled = Boolean(notifications.checked);
            if (enabled && 'Notification' in window) {
                const perm = await Notification.requestPermission().catch(() => 'denied');
                if (perm !== 'granted') {
                    notifications.checked = false;
                    this.#settings.set({ notifications: false });
                    return;
                }
            }
            this.#settings.set({ notifications: enabled });
        });
        sound?.addEventListener('change', () => this.#settings.set({ sound: Boolean(sound.checked) }));
    }

    addTimer(config) {
        const id = (typeof config.id === 'number' && Number.isFinite(config.id)) ? config.id : this.#nextId++;
        this.#nextId = Math.max(this.#nextId, id + 1);

        const engine = this.#createEngineFromConfig(config);

        const timerConfig = {
            label: config.label,
            mode: config.mode,
            durationMs: config.durationMs,
            targetTs: config.targetTs ?? null,
        };

        this.#ui.createTimerCard(id, timerConfig, engine, {
            onDelete: () => this.removeTimer(id),
            onAnyChange: () => this.#scheduleSave(),
        });

        // автосейв при тиках/смене состояния/завершении
        engine.on('tick', () => this.#scheduleSave());
        engine.on('stateChange', () => this.#scheduleSave());
        engine.on('complete', () => {
            this.#scheduleSave();
            this.#notifyComplete(timerConfig, id);
        });

        this.#timers.push({ id, config: timerConfig, engine });
        this.#scheduleSave();
        return id;
    }

    #createEngineFromConfig(config) {
        // Snapshot restore
        if (config.snapshot) {
            // Countdown "to date": when running, recompute remaining vs current time
            if (config.mode === 'countdown' && config.targetTs && config.snapshot.running) {
                const remaining = Math.max(0, Number(config.targetTs) - Date.now());
                return new TimerEngine('countdown', remaining, { elapsedMs: 0, autostart: remaining > 0 });
            }

            // For paused countdown with target date, restore remaining rather than original duration
            if (config.mode === 'countdown' && config.targetTs && !config.snapshot.running) {
                const remaining = Math.max(0, (Number(config.snapshot.durationMs) || 0) - (Number(config.snapshot.elapsedMs) || 0));
                return new TimerEngine('countdown', remaining, { elapsedMs: 0, autostart: false });
            }

            return TimerEngine.fromSnapshot(config.snapshot);
        }

        // New instance
        return new TimerEngine(config.mode, config.durationMs, { elapsedMs: config.elapsedMs ?? 0, autostart: Boolean(config.running) });
    }

    removeTimer(id) {
        const idx = this.#timers.findIndex(t => t.id === id);
        if (idx === -1) return;
        const t = this.#timers[idx];
        t.engine.pause();
        this.#timers.splice(idx, 1);
        this.#ui.removeTimer(id);
        this.#scheduleSave();
    }

    #loadSavedTimers() {
        const saved = Persistence.load();
        saved.forEach(cfg => this.addTimer(cfg));
    }

    startAll() { this.#timers.forEach(t => t.engine.start()); }
    pauseAll() { this.#timers.forEach(t => t.engine.pause()); }
    resetAll() { this.#timers.forEach(t => t.engine.reset()); }
    clearAll() {
        const ids = this.#timers.map(t => t.id);
        ids.forEach(id => this.removeTimer(id));
    }

    exportData() {
        return {
            version: 1,
            exportedAt: new Date().toISOString(),
            settings: this.#settings.value,
            timers: this.#timers.map(({ id, config, engine }) => ({
                id,
                ...config,
                snapshot: engine.snapshot(),
            })),
        };
    }

    importData(data) {
        if (!data || typeof data !== 'object') throw new Error('Invalid import');
        if (data.settings && typeof data.settings === 'object') this.#settings.set(data.settings);
        const timers = Array.isArray(data.timers) ? data.timers : [];
        timers.forEach(t => this.addTimer(t));
        this.#scheduleSave();
    }

    #scheduleSave() {
        if (this.#saveRaf) return;
        this.#saveRaf = requestAnimationFrame(() => {
            this.#saveRaf = null;
            this.#save();
        });
    }

    #save() {
        const data = this.#timers.map(({ id, config, engine }) => ({
            id,
            ...config,
            snapshot: engine.snapshot(),
        }));
        Persistence.save(data);
    }

    #notifyComplete(config, id) {
        const settings = this.#settings.value;
        const title = config?.label ? `Готово: ${config.label}` : 'Таймер завершён';
        const body = config?.mode === 'stopwatch' ? 'Секундомер остановлен.' : 'Обратный отсчёт дошёл до нуля.';

        if (settings.sound) {
            try { this.#beep(); } catch {}
        }

        if (settings.notifications && 'Notification' in window && Notification.permission === 'granted') {
            try { new Notification(title, { body, tag: `time-creator-${id}` }); } catch {}
        }
    }

    #beep() {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'sine';
        o.frequency.value = 880;
        g.gain.value = 0.04;
        o.connect(g);
        g.connect(ctx.destination);
        o.start();
        o.stop(ctx.currentTime + 0.12);
        setTimeout(() => ctx.close?.(), 250);
    }
}