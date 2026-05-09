import { AnimationManager } from './AnimationManager.js';
import { TimeFormatter } from '../time/TimeFormatter.js';

export class UIManager {
    #container;
    #timers = new Map();

    constructor(containerSelector) {
        this.#container = document.querySelector(containerSelector);
    }

    createTimerCard(id, config, engine, handlers = {}) {
        const card = document.createElement('div');
        card.className = 'timer-card';
        card.dataset.id = id;
        card.innerHTML = `
      <div class="card-header">
        <h3 class="timer-label" contenteditable="true" spellcheck="false" title="Кликните, чтобы переименовать">${config.label || 'Timer'}</h3>
        <span class="timer-mode">${config.mode}</span>
      </div>
      <div class="timer-display" data-value="0">00:00:00</div>
      <div class="timer-controls">
        <button class="btn btn-start">▶</button>
        <button class="btn btn-pause">⏸</button>
        <button class="btn btn-reset">↺</button>
        <button class="btn btn-delete">🗑</button>
      </div>
    `;

        this.#container.appendChild(card);
        AnimationManager.fadeIn(card, Math.random() * 200);
        AnimationManager.apply3DTilt(card, 12);

        const display = card.querySelector('.timer-display');
        const labelEl = card.querySelector('.timer-label');
        const btns = {
            start: card.querySelector('.btn-start'),
            pause: card.querySelector('.btn-pause'),
            reset: card.querySelector('.btn-reset'),
            delete: card.querySelector('.btn-delete')
        };

        const bindEvents = () => {
            btns.start.onclick = () => { engine.start(); handlers.onAnyChange?.(); };
            btns.pause.onclick = () => { engine.pause(); handlers.onAnyChange?.(); };
            btns.reset.onclick = () => { engine.reset(); handlers.onAnyChange?.(); };
            btns.delete.onclick = () => handlers.onDelete?.();

            if (labelEl) {
                const commit = () => {
                    const next = (labelEl.textContent || '').trim();
                    config.label = next || 'Timer';
                    labelEl.textContent = config.label;
                    handlers.onAnyChange?.();
                };
                labelEl.addEventListener('blur', commit);
                labelEl.addEventListener('keydown', (e) => {
                    if (e.key === 'Enter') { e.preventDefault(); labelEl.blur(); }
                    if (e.key === 'Escape') { e.preventDefault(); labelEl.textContent = config.label || 'Timer'; labelEl.blur(); }
                });
            }
        };

        engine.on('tick', (ms) => {
            const formatted = TimeFormatter.format(ms, config.mode === 'stopwatch');
            display.textContent = formatted;
            display.dataset.value = ms;
        });

        engine.on('stateChange', ({ status }) => {
            card.classList.toggle('running', status === 'running');
            card.classList.toggle('paused', status === 'paused');
        });

        engine.on('complete', () => {
            display.classList.add('pulse');
            setTimeout(() => display.classList.remove('pulse'), 1500);
        });

        bindEvents();
        this.#timers.set(id, { card, engine, config });
        return id;
    }

    removeTimer(id) {
        const item = this.#timers.get(id);
        if (!item) return;
        item.engine.pause();
        item.card.style.transform = 'scale(0.9)';
        item.card.style.opacity = '0';
        setTimeout(() => item.card.remove(), 300);
        this.#timers.delete(id);
    }

    getTimer(id) { return this.#timers.get(id); }
}