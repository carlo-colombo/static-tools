/* Root component: composes the panels and routes the modal state. */
import { session, actions } from '../store.js';
import StatusBar from './StatusBar.js';
import ActionBar from './ActionBar.js';
import RigGrid from './RigGrid.js';
import ReservePanel from './ReservePanel.js';
import SupplyBoard from './SupplyBoard.js';
import AutomaPanel from './AutomaPanel.js';
import Leaderboard from './Leaderboard.js';
import SetupModal from './modals/SetupModal.js';
import PlayModal from './modals/PlayModal.js';
import DrawModal from './modals/DrawModal.js';
import ScrewsModal from './modals/ScrewsModal.js';
import PowersModal from './modals/PowersModal.js';
import GameOverModal from './modals/GameOverModal.js';

export default {
    name: 'App',
    components: {
        StatusBar, ActionBar, RigGrid, ReservePanel, SupplyBoard, AutomaPanel, Leaderboard,
        SetupModal, PlayModal, DrawModal, ScrewsModal, PowersModal, GameOverModal
    },
    data() {
        return { session, actions };
    },
    computed: {
        state() {
            return session.snapshot;
        },
        modal() {
            return session.modal;
        },
        pending() {
            return session.pending;
        },
        turnHint() {
            if (!this.state) return '';
            if (this.state.gameOver) return 'Game over';
            if (this.state.activePlayer === 'automa') return 'Automa is acting…';
            return 'Your turn — pick a rig action';
        }
    },
    methods: {
        async start(difficulty) {
            await actions.start(difficulty);
        },
        openModal(name) {
            actions.openModal(name);
        },
        closeModal() {
            actions.closeModal();
        },
        async play(index) {
            await actions.playCard(index);
            this.closeAfterAction('play');
        },
        async draw(selection) {
            await actions.confirmDraw(selection);
            this.closeAfterAction('draw');
        },
        async screws(distribution) {
            await actions.confirmScrews(distribution);
            this.closeAfterAction('screws');
        },
        async powers(selections) {
            await actions.confirmPowers(selections);
        },
        closeAfterAction(name) {
            if (session.modal === name) session.modal = null;
        },
        newGame() {
            actions.newGame();
        }
    },
    template: `
        <header>
                <a href="../" class="home-link">← Hub</a>
                <div class="title-container">
                    <h1>WINGSPAN POCKET - PC PARTS</h1>
                </div>
                <div style="font-size: .8rem; color: var(--text-sub); font-weight: bold">
                    WINGSPAN POCKET SOLO
                </div>
            </header>

            <div v-if="state" id="game-container">
                <StatusBar :state="state" />
                <ActionBar :state="state" :busy="session.busy" @action="openModal" />

                <div id="log-box">
                    <span>{{ state.message }}</span>
                    <span style="font-size: .72rem; color: var(--text-sub); white-space: nowrap; margin-left: 10px">
                        {{ turnHint }}
                    </span>
                </div>

                <div v-if="session.error" style="color: var(--accent-rose); font-size: .8rem">
                    Engine error: {{ session.error }}
                </div>

                <RigGrid :slots="state.playerFlock" />
                <ReservePanel :food="state.playerFood" :hand="state.playerHand" />
                <SupplyBoard :reserve="state.reserve" :decks="state.drawBoard.decks" :total-food="state.totalFood" />
                <AutomaPanel :state="state" />
                <Leaderboard :scores="session.leaderboard" />
            </div>
            <div v-else id="game-container" style="color: var(--text-sub); padding: 40px">
                Loading engine…
            </div>

            <SetupModal v-if="modal === 'setup'" :engine-kind="session.engineKind" :busy="session.busy" @start="start" />
            <PlayModal v-if="modal === 'play' && state" :state="state" @play="play" @close="closeModal" />
            <DrawModal v-if="modal === 'draw' && state" :state="state" @confirm="draw" @close="closeModal" />
            <ScrewsModal v-if="modal === 'screws' && state" :state="state" @confirm="screws" @close="closeModal" />
            <PowersModal v-if="pending && pending.kind === 'powers'" :pending="pending" @confirm="powers" />
        <GameOverModal v-if="pending && pending.kind === 'gameOver'" :pending="pending" @new-game="newGame" />
    `
};
