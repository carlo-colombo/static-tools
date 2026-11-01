/* Draw exactly 2 cards: face-up components or the top of a food deck. */
import BaseModal from './BaseModal.js';
import CardFace from '../CardFace.js';
import { foodChoicesLabel, foodColor, foodOptions } from '../../food.js';

export default {
    name: 'DrawModal',
    components: { BaseModal, CardFace },
    props: {
        state: { type: Object, required: true }
    },
    emits: ['confirm', 'close'],
    data() {
        return { selection: [] };
    },
    computed: {
        board() {
            return this.state.drawBoard;
        },
        full() {
            return this.selection.length >= 2;
        },
        summary() {
            return this.selection.map(item => {
                if (item.type === 'reserve') {
                    const card = this.state.reserve[item.index];
                    return card ? `${card.name} (component)` : 'component';
                }
                const deck = this.board.decks[item.index];
                const card = deck.preview[this.selectedFromDeck(item.index) - 1] || deck.top;
                return card ? `${foodChoicesLabel(card)} (food)` : 'food';
            });
        }
    },
    methods: {
        selectedFromDeck(index) {
            return this.selection.filter(item => item.type === 'food' && item.index === index).length;
        },
        reservePicked(index) {
            return this.selection.some(item => item.type === 'reserve' && item.index === index);
        },
        previewCard(deck) {
            return deck.preview[this.selectedFromDeck(deck.index)] || null;
        },
        foodLabel(deck) {
            const card = this.previewCard(deck);
            const left = deck.count - this.selectedFromDeck(deck.index);
            if (!card) return `Deck ${deck.index + 1}: next draw reshuffles food cards`;
            return `Deck ${deck.index + 1}: ${foodChoicesLabel(card)} (${left} left)`;
        },
        foodColorOf(deck) {
            const card = this.previewCard(deck) || deck.top;
            return card ? foodColor(foodOptions(card)[0]) : 'var(--text-sub)';
        },
        canPickFood(deck) {
            if (this.full) return false;
            const selected = this.selectedFromDeck(deck.index);
            if (selected < deck.preview.length) return true;
            return deck.canRefill && selected < deck.count;
        },
        pickReserve(index) {
            if (this.full || !this.state.reserve[index] || this.reservePicked(index)) return;
            this.selection.push({ type: 'reserve', index });
        },
        onReserveKeydown(event, index) {
            if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                this.pickReserve(index);
            }
        },
        pickFood(index) {
            const deck = this.board.decks[index];
            if (!this.canPickFood(deck)) return;
            this.selection.push({ type: 'food', index });
        },
        reset() {
            this.selection = [];
        },
        confirm() {
            if (this.selection.length === 2) this.$emit('confirm', [...this.selection]);
        }
    },
    template: `
        <BaseModal title="DRAW 2 CARDS" @close="$emit('close')">
            <p style="font-size: .85rem; color: var(--text-sub)">
                Draw exactly 2 cards: face-up components, food from the top of a deck, or 1 of each.
            </p>
            <div style="text-align: left; margin: 10px 0">
                Select 2 cards ({{ selection.length }}/2)
                <button v-if="selection.length" class="btn-action"
                    style="width: auto; padding: 2px 10px; margin-left: 8px; font-size: .75rem; background: #475569"
                    @click="reset">Reset</button>
                <div v-if="selection.length" style="font-size: .8rem; color: var(--accent-blue); margin-top: 4px">
                    Selected: {{ summary.join(' | ') }}
                </div>
            </div>
            <h3>Components</h3>
            <div class="draw-card-grid">
                <template v-for="slot in board.reserve" :key="slot.index">
                    <CardFace v-if="slot.card"
                        :card="slot.card" show-cost show-food selectable
                        class="draw-card-option"
                        :class="{
                            'draw-card-selected': reservePicked(slot.index),
                            'draw-card-disabled': full && !reservePicked(slot.index)
                        }"
                        role="button"
                        :tabindex="full && !reservePicked(slot.index) ? -1 : 0"
                        :aria-pressed="reservePicked(slot.index)"
                        :aria-disabled="full && !reservePicked(slot.index)"
                        @click="pickReserve(slot.index)"
                        @keydown="onReserveKeydown($event, slot.index)" />
                    <div v-else class="flock-slot draw-card-empty">
                        Slot {{ slot.index + 1 }} empty
                    </div>
                </template>
            </div>
            <h3>Food</h3>
            <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px">
                <button v-for="deck in board.decks" :key="deck.index" class="btn-action"
                    :style="{ color: foodColorOf(deck) }"
                    :disabled="!canPickFood(deck)"
                    @click="pickFood(deck.index)">
                    {{ foodLabel(deck) }}
                    <template v-if="selectedFromDeck(deck.index)"> · selected {{ selectedFromDeck(deck.index) }}</template>
                </button>
            </div>
            <template #actions>
                <button class="btn-primary" :disabled="selection.length !== 2" @click="confirm">
                    Draw {{ selection.length }}/2
                </button>
                <button class="btn-action" style="background: #475569" @click="$emit('close')">Cancel</button>
            </template>
        </BaseModal>
    `
};
