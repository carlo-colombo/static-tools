/* Final scoring breakdown. */
import BaseModal from './BaseModal.js';

export default {
    name: 'GameOverModal',
    components: { BaseModal },
    props: {
        pending: { type: Object, required: true }
    },
    emits: ['new-game'],
    computed: {
        title() {
            return this.pending.outcome === 'Win' ? 'VICTORY!' : this.pending.outcome === 'Loss' ? 'DEFEAT' : 'TIE GAME';
        },
        message() {
            return this.pending.outcome === 'Win'
                ? 'Your rig outscored the Automa.'
                : this.pending.outcome === 'Loss'
                    ? 'The Automa outscored your rig.'
                    : 'You and the Automa share the victory.';
        },
        color() {
            return this.pending.outcome === 'Win' ? 'var(--accent-green)' : this.pending.outcome === 'Loss' ? 'var(--accent-rose)' : 'var(--accent-amber)';
        }
    },
    template: `
        <BaseModal :title="title" :title-color="color" :closable="false">
            <p style="font-size: .95rem; line-height: 1.4; color: var(--text-sub)">{{ message }}</p>
            <div style="background: rgba(15, 23, 42, .8); border-radius: 10px; padding: 12px; margin: 15px 0; text-align: left">
                <div style="font-weight: bold; color: var(--accent-blue); margin-bottom: 8px">Scoring Breakdown:</div>
                <div style="font-size: .85rem; line-height: 1.6; color: #e2e8f0">
                    <div><b>Your component VP:</b> {{ pending.player.birdVP }}</div>
                    <div><b>Your screws:</b> {{ pending.player.screwVP }}</div>
                    <div><b>Your tucked cards:</b> {{ pending.player.tuckedVP }}</div>
                    <div><b>Your goal VP:</b> {{ pending.player.goalVP }}</div>
                    <div><b>Your total:</b> {{ pending.player.total }} <span style="color: var(--text-sub)">(reserve {{ pending.playerReserve }})</span></div>
                    <hr />
                    <div><b>Automa components (3 each):</b> {{ pending.automa.birds }}</div>
                    <div><b>Automa chassis screws (3 each):</b> {{ pending.automa.nest }}</div>
                    <div><b>Automa component screws:</b> {{ pending.automa.birdEggs }}</div>
                    <div><b>Automa tucked cards:</b> {{ pending.automa.tucked }}</div>
                    <div><b>Automa goal VP:</b> {{ pending.automa.goals }}</div>
                    <div><b>Automa total:</b> {{ pending.automa.total }} <span style="color: var(--text-sub)">(reserve {{ pending.automaReserve }})</span></div>
                </div>
            </div>
            <template #actions>
                <button class="btn-primary" @click="$emit('new-game')">New Game</button>
            </template>
        </BaseModal>
    `
};
