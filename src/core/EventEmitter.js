export class EventEmitter {
    #listeners = new Map();

    on(event, callback) {
        if (!this.#listeners.has(event)) this.#listeners.set(event, []);
        this.#listeners.get(event).push(callback);
        return () => this.off(event, callback); // unsubscribe
    }

    off(event, callback) {
        const arr = this.#listeners.get(event);
        if (arr) this.#listeners.set(event, arr.filter(cb => cb !== callback));
    }

    emit(event, data) {
        this.#listeners.get(event)?.forEach(cb => cb(data));
    }
}