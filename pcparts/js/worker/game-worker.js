/* Runs the PC Parts rules engine off the main thread. */
import * as engine from '../engine/rules.js';

const commands = {
    init: args => engine.initGame(args?.difficulty, args?.goals),
    restore: args => engine.restore(args?.state),
    play: args => engine.playCard(args?.index),
    draw: args => engine.confirmDraw(args?.selection),
    screws: args => engine.confirmScrews(args?.distribution),
    powers: args => engine.confirmPowers(args?.selections),
    automa: () => engine.automaTurn(),
    catalog: () => ({ state: null, pending: null, goals: engine.goalCatalog() })
};

self.onmessage = event => {
    const { id, cmd, args } = event.data || {};
    const run = commands[cmd];
    if (!run) {
        self.postMessage({ id, ok: false, error: `Unknown engine command: ${cmd}` });
        return;
    }
    try {
        const { state, pending, goals } = run(args);
        self.postMessage({ id, ok: true, state, pending, goals });
    } catch (error) {
        self.postMessage({ id, ok: false, error: String(error?.message || error) });
    }
};
