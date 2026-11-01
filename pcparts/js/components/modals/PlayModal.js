/* Play a component from hand into the rig. */
import BaseModal from './BaseModal.js';
import CardFace from '../CardFace.js';
import { foodIcon, foodLabel } from '../../food.js';

export default {
    name: 'PlayModal',
    components: { BaseModal, CardFace },
    props: {
        state: { type: Object, required: true }
    },
    emits: ['play', 'close'],
    methods: {
        costText(option) {
            return option.cost.map(key => `${foodIcon(key)} ${foodLabel(key)}`).join(', ') || 'None';
        },
        buttonLabel(option) {
            return option.canPlay ? 'Install component' : 'Cannot afford';
        }
    },
    template: `
        <BaseModal title="PLAY COMPONENT CARD" @close="$emit('close')">
            <p style="font-size: .85rem; color: var(--text-sub)">
                Install a component from your Reserve. Pay its food and screw costs; any 2 food cards can replace 1 required food.
            </p>
            <div v-if="state.playerFlock.length >= 6" style="margin: 10px 0">
                Your rig already has 6 components.
            </div>
            <div style="display: flex; flex-direction: column; gap: 10px; margin: 15px 0">
                <div v-for="option in state.playOptions" :key="option.index"
                    style="display: flex; gap: 10px; align-items: center">
                    <div style="min-width: 145px">
                        <CardFace :card="option.card" show-cost show-food />
                    </div>
                    <div style="flex: 1; text-align: left">
                        <div>Food cost: {{ costText(option) }}</div>
                        <div>Screw cost: {{ option.card.eggCost || 0 }}</div>
                        <button class="btn-action" style="margin-top: 8px"
                            :disabled="!option.canPlay"
                            @click="$emit('play', option.index)">
                            {{ buttonLabel(option) }}
                        </button>
                    </div>
                </div>
                <div v-if="!state.playerHand.length" style="color: var(--text-sub)">
                    No component cards in Reserve.
                </div>
            </div>
            <template #actions>
                <button class="btn-action" style="background: #475569" @click="$emit('close')">Cancel</button>
            </template>
        </BaseModal>
    `
};
