/* The three rig actions. Enabled only on the human player's turn. */
export default {
    name: 'ActionBar',
    props: {
        state: { type: Object, required: true },
        busy: { type: Boolean, default: false }
    },
    emits: ['action'],
    template: `
        <div class="rig-actions-bar">
            <button class="rig-btn" :disabled="!state.canAct || busy" @click="$emit('action', 'play')">
                <div class="rig-btn-title">🛠️ 1. Play Component</div>
                <div class="rig-btn-desc">Play a card to Rig (pay food &amp; screws). Activates brown powers.</div>
            </button>
            <button class="rig-btn" :disabled="!state.canAct || busy" @click="$emit('action', 'draw')">
                <div class="rig-btn-title">🎴 2. Draw 2 Cards</div>
                <div class="rig-btn-desc">Take 2 cards from Reserve, Food deck, or 1 of each. Activates brown powers.</div>
            </button>
            <button class="rig-btn" :disabled="!state.canAct || busy" @click="$emit('action', 'screws')">
                <div class="rig-btn-title">🔩 3. Lay Up to 3 Screws</div>
                <div class="rig-btn-desc">Lay up to 3, one per different card (including the Chassis). Then activate brown powers.</div>
            </button>
        </div>
    `
};
