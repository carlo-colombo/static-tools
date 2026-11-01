/*
 * Game engine host. The rules engine normally runs in a dedicated Web Worker
 * (js/worker/game-worker.js); if workers are unavailable it falls back to
 * importing the same engine module on the main thread.
 */
// Loaded lazily: on the worker path the main thread never parses the engine.
let localRulesPromise = null;
function loadLocalRules() {
    localRulesPromise = localRulesPromise || import('./engine/rules.js');
    return localRulesPromise;
}

// Vue's reactive proxies cannot be structured-cloned, so flatten args to plain data.
function toPlain(value) {
    return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
}

function workerEngine() {
    const worker = new Worker(new URL('./worker/game-worker.js', import.meta.url), { type: 'module' });
    const requests = new Map();
    let nextId = 1;

    worker.onmessage = event => {
        const { id, ok, error, state, pending } = event.data || {};
        const request = requests.get(id);
        if (!request) return;
        requests.delete(id);
        if (ok) request.resolve({ state, pending });
        else request.reject(new Error(error || 'Engine error'));
    };

    worker.onerror = event => {
        for (const request of requests.values()) request.reject(new Error(event.message || 'Worker crashed'));
        requests.clear();
    };

    return {
        kind: 'worker',
        send(cmd, args = {}) {
            const id = nextId++;
            return new Promise((resolve, reject) => {
                requests.set(id, { resolve, reject });
                worker.postMessage({ id, cmd, args: toPlain(args) });
            });
        },
        close() { worker.terminate(); }
    };
}

function localEngine() {
    const commands = {
        init: (rules, args) => rules.initGame(args.difficulty, args.goals),
        restore: (rules, args) => rules.restore(args.state),
        play: (rules, args) => rules.playCard(args.index),
        draw: (rules, args) => rules.confirmDraw(args.selection),
        screws: (rules, args) => rules.confirmScrews(args.distribution),
        powers: (rules, args) => rules.confirmPowers(args.selections),
        automa: rules => rules.automaTurn()
    };
    return {
        kind: 'local',
        async send(cmd, args = {}) {
            const run = commands[cmd];
            if (!run) throw new Error(`Unknown engine command: ${cmd}`);
            return run(await loadLocalRules(), args);
        },
        close() { }
    };
}

export function createEngine() {
    if (typeof Worker === 'function') {
        try {
            return workerEngine();
        } catch (error) {
            console.warn('Web Worker unavailable, running the rules engine inline.', error);
        }
    }
    return localEngine();
}
