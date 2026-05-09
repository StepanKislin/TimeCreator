import { EventEmitter } from '../core/EventEmitter.js';

export class TimerEngine extends EventEmitter {
    #mode; // 'countdown' | 'stopwatch' | 'interval'
    #startTime = 0;
    #pausedElapsed = 0;
    #duration = 0; // для countdown/interval
    #isRunning = false;
    #animationId = null;

    constructor(mode, durationMs = 0, opts = {}) {
        super();
        this.#mode = mode;
        this.#duration = durationMs;
        if (typeof opts.elapsedMs === 'number' && Number.isFinite(opts.elapsedMs) && opts.elapsedMs >= 0) {
            this.#pausedElapsed = opts.elapsedMs;
        }
        if (opts.autostart) {
            this.start();
        } else {
            // гарантируем первичный рендер, даже если таймер не запущен
            this.emit('tick', this.getDisplayMs());
        }
    }

    get isRunning() { return this.#isRunning; }
    get mode() { return this.#mode; }
    get durationMs() { return this.#duration; }

    getElapsedMs() {
        if (!this.#isRunning) return this.#pausedElapsed;
        return Math.max(0, performance.now() - this.#startTime);
    }

    getDisplayMs() {
        const elapsed = this.getElapsedMs();
        if (this.#mode === 'stopwatch') return elapsed;
        return Math.max(0, this.#duration - elapsed);
    }

    /**
     * Снимок состояния для сохранения в localStorage.
     * Не содержит приватных полей и не зависит от внутренней реализации.
     */
    snapshot() {
        return {
            mode: this.#mode,
            durationMs: this.#duration,
            elapsedMs: this.getElapsedMs(),
            running: this.#isRunning,
            savedAt: Date.now(),
        };
    }

    static fromSnapshot(snapshot) {
        const mode = snapshot?.mode ?? 'countdown';
        const durationMs = Number(snapshot?.durationMs ?? 0) || 0;
        const elapsedMs = Math.max(0, Number(snapshot?.elapsedMs ?? 0) || 0);
        const running = Boolean(snapshot?.running);
        return new TimerEngine(mode, durationMs, { elapsedMs, autostart: running });
    }

    start() {
        if (this.#isRunning) return;
        this.#isRunning = true;
        this.#startTime = performance.now() - this.#pausedElapsed;
        this.emit('stateChange', { status: 'running' });
        this.#tick();
    }

    pause() {
        if (!this.#isRunning) return;
        this.#isRunning = false;
        cancelAnimationFrame(this.#animationId);
        this.#pausedElapsed = performance.now() - this.#startTime;
        this.emit('stateChange', { status: 'paused' });
    }

    reset() {
        this.pause();
        this.#pausedElapsed = 0;
        this.emit('stateChange', { status: 'stopped' });
        this.emit('tick', 0);
    }

    #tick = () => {
        if (!this.#isRunning) return;
        const displayTime = this.getDisplayMs();
        if (this.#mode !== 'stopwatch' && displayTime <= 0) {
            this.pause();
            this.emit('tick', 0);
            this.emit('complete');
            return;
        }

        this.emit('tick', displayTime);
        this.#animationId = requestAnimationFrame(this.#tick);
    };
}