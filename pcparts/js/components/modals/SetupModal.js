/* New-game setup: pick the Automa difficulty. */
import BaseModal from './BaseModal.js';

export default {
    name: 'SetupModal',
    components: { BaseModal },
    props: {
        engineKind: { type: String, default: 'worker' },
        busy: { type: Boolean, default: false }
    },
    emits: ['start'],
    data() {
        return { difficulty: 'normal' };
    },
    template: `
        <BaseModal title="PC PARTS SOLO SETUP" :closable="false">
            <p style="font-size: .85rem; color: var(--text-sub)">
                Wingspan Pocket rules: choose an Automa difficulty and two goal cards.
            </p>
            <div class="option-group">
                <label for="automa-difficulty-select">Automa Difficulty:</label>
                <select id="automa-difficulty-select" v-model="difficulty">
                    <option value="easy">Easy — Automa cards 1–6</option>
                    <option value="normal">Standard — cards 1–8</option>
                    <option value="hard1">Hard — replace card 1</option>
                    <option value="hard2">Hard — replace cards 1–2</option>
                    <option value="hard3">Hard — replace cards 1–3</option>
                </select>
            </div>
            <div class="option-group">
                <label>Solo goals:</label>
                <div style="font-size: .85rem; color: var(--text-sub)">
                    Two compatible goal cards are selected randomly each game.
                </div>
            </div>
            <p style="font-size: .7rem; color: var(--text-sub); margin-bottom: 0">
                Rules engine: {{ engineKind === 'worker' ? 'Web Worker (off the main thread)' : 'inline (worker unavailable)' }}
            </p>
            <template #actions>
                <button class="btn-primary" :disabled="busy" @click="$emit('start', difficulty)">Start Game</button>
            </template>
        </BaseModal>
    `
};
