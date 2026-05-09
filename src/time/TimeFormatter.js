export class TimeFormatter {
    static format(ms, showMs = false) {
        const totalSec = Math.floor(ms / 1000);
        const h = Math.floor(totalSec / 3600).toString().padStart(2, '0');
        const m = Math.floor((totalSec % 3600) / 60).toString().padStart(2, '0');
        const s = (totalSec % 60).toString().padStart(2, '0');
        const msPart = showMs ? Math.floor((ms % 1000) / 10).toString().padStart(2, '0') : '';
        return `${h}:${m}:${s}${msPart ? '.' + msPart : ''}`;
    }

    static parse(input) {
        // Поддержка: "1h 30m 45s", "1:30:45", "90:45", "150" (сек), "150s", "2.5m"
        if (typeof input === 'number') return Math.max(0, input * 1000);
        const str = String(input ?? '').trim();
        if (!str) return 0;

        // 1:30:45 or 90:45
        if (/^\d+:\d{1,2}(:\d{1,2})?$/.test(str)) {
            const parts = str.split(':').map(n => parseInt(n, 10));
            if (parts.some(n => Number.isNaN(n))) return 0;
            if (parts.length === 3) {
                const [h, m, s] = parts;
                return Math.max(0, (h * 3600 + m * 60 + s) * 1000);
            }
            const [m, s] = parts;
            return Math.max(0, (m * 60 + s) * 1000);
        }

        // tokens like "2h", "2.5m", "30s"
        const tokens = str.match(/(\d+(?:[.,]\d+)?)\s*([hms])/gi) || [];
        if (tokens.length) {
            let totalMs = 0;
            for (const t of tokens) {
                const match = t.match(/(\d+(?:[.,]\d+)?)\s*([hms])/i);
                if (!match) continue;
                const val = parseFloat(match[1].replace(',', '.'));
                const unit = match[2].toLowerCase();
                if (!Number.isFinite(val)) continue;
                if (unit === 'h') totalMs += val * 3600000;
                else if (unit === 'm') totalMs += val * 60000;
                else if (unit === 's') totalMs += val * 1000;
            }
            return Math.max(0, Math.floor(totalMs));
        }

        // plain number means seconds
        const secs = Number(str.replace(',', '.'));
        if (Number.isFinite(secs)) return Math.max(0, Math.floor(secs * 1000));
        return 0;
    }
}