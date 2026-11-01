/* Reactive UI store: owns the engine connection, the URL snapshot and scores. */
import { reactive } from '../vendor/vue.esm-browser.prod.js';
import { createEngine } from './engine-client.js';

const LEADERBOARD_KEY = 'wingspan-pocket-leaderboard';
const HASH_KEY = '#';

const engine = createEngine();
let automaTimer = null;

function loadLeaderboard() {
    try {
        const raw = JSON.parse(localStorage.getItem(LEADERBOARD_KEY) || '[]');
        return Array.isArray(raw) ? raw : [];
    } catch (error) {
        console.warn('Could not read leaderboard.', error);
        return [];
    }
}

function saveScore(outcome, playerScore, automaScore) {
    try {
        const scores = loadLeaderboard();
        scores.push({ playerScore, automaScore, outcome, date: new Date().toLocaleDateString() });
        scores.sort((a, b) => b.playerScore - a.playerScore);
        localStorage.setItem(LEADERBOARD_KEY, JSON.stringify(scores.slice(0, 10)));
    } catch (error) {
        console.warn('Could not save score.', error);
    }
    session.leaderboard = loadLeaderboard();
}

function encodeState(state) {
    const bytes = new TextEncoder().encode(JSON.stringify(state));
    let binary = '';
    for (const byte of bytes) binary += String.fromCharCode(byte);
    return btoa(binary);
}

function decodeState(hash) {
    const binary = atob(hash);
    const bytes = Uint8Array.from(binary, char => char.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes));
}

function saveStateToUrl(state) {
    try {
        history.replaceState(null, '', HASH_KEY + encodeState(state));
    } catch (error) {
        console.warn('Could not save the game to the URL.', error);
    }
}

function clearStateFromUrl() {
    history.replaceState(null, '', location.pathname + location.search);
}

function stateFromUrl() {
    const hash = location.hash.slice(1);
    if (!hash) return null;
    try {
        return decodeState(hash);
    } catch (error) {
        console.warn('Could not read a saved game from the URL.', error);
        return null;
    }
}

export const session = reactive({
    snapshot: null,
    pending: null,
    modal: 'setup',
    busy: false,
    error: '',
    engineKind: engine.kind,
    leaderboard: loadLeaderboard()
});

function scheduleAutoma(state, pending) {
    clearTimeout(automaTimer);
    automaTimer = null;
    if (!state || state.gameOver || pending || state.activePlayer !== 'automa') return;
    automaTimer = setTimeout(() => {
        automaTimer = null;
        run('automa');
    }, 500);
}

function applyResult({ state, pending }) {
    session.busy = false;
    if (state) {
        session.snapshot = state;
        session.pending = pending || null;
        saveStateToUrl(state);
    } else {
        session.pending = pending || null;
    }
    if (state && session.modal === 'setup' && pending?.kind !== 'gameOver') session.modal = null;
    if (pending?.kind === 'powers') session.modal = 'powers';
    if (pending?.kind === 'gameOver') {
        saveScore(pending.outcome, pending.player.total, pending.automa.total);
        session.modal = 'gameOver';
    }
    scheduleAutoma(state, pending);
}

async function run(cmd, args = {}) {
    session.busy = true;
    session.error = '';
    try {
        const result = await engine.send(cmd, args);
        applyResult(result);
        return result;
    } catch (error) {
        session.busy = false;
        session.error = String(error?.message || error);
        console.error('Engine command failed:', cmd, error);
        return null;
    }
}

export const actions = {
    async boot() {
        const saved = stateFromUrl();
        if (saved) {
            const result = await run('restore', { state: saved });
            if (result?.state) return;
        }
        session.modal = 'setup';
    },
    start(difficulty) {
        return run('init', { difficulty });
    },
    playCard(index) {
        return run('play', { index });
    },
    confirmDraw(selection) {
        return run('draw', { selection });
    },
    confirmScrews(distribution) {
        return run('screws', { distribution });
    },
    confirmPowers(selections) {
        return run('powers', { selections });
    },
    newGame() {
        clearTimeout(automaTimer);
        automaTimer = null;
        clearStateFromUrl();
        session.snapshot = null;
        session.pending = null;
        session.busy = false;
        session.error = '';
        session.modal = 'setup';
    },
    openModal(name) {
        session.modal = name;
    },
    closeModal() {
        if (session.pending?.kind === 'powers' || session.pending?.kind === 'gameOver') return;
        session.modal = null;
    }
};
