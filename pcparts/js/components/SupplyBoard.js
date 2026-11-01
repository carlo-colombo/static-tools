/* Supply display: 4 face-up components paired with the 4 food decks. */
import CardFace from './CardFace.js';
import { foodChoicesLabel, foodColor, foodOptions } from '../food.js';

export default {
    name: 'SupplyBoard',
    components: { CardFace },
    props: {
        reserve: { type: Array, required: true },
        decks: { type: Array, required: true },
        totalFood: { type: Number, default: 0 }
    },
    methods: {
        deckLabel(deck) {
            if (!deck.top) return `Deck ${deck.index + 1} empty`;
            return `Deck ${deck.index + 1} · ${deck.count} · top ${foodChoicesLabel(deck.top)}`;
        },
        deckColor(deck) {
            return deck.top ? foodColor(foodOptions(deck.top)[0]) : '#94a3b8';
        }
    },
    template: `
        <div class="section-panel">
            <div class="section-title">
                <span>🛒 Supply Display ({{ totalFood }} Food Cards in 4 Decks)</span>
            </div>
            <div class="cards-row">
                <div v-for="deck in decks" :key="deck.index"
                    style="min-width: 150px; display: flex; flex-direction: column; gap: 6px">
                    <CardFace v-if="reserve[deck.index]" :card="reserve[deck.index]" class="reserve-supply-card" show-food />
                    <div v-else class="flock-slot">Component slot {{ deck.index + 1 }} empty</div>
                    <div class="food-pill" :style="{ color: deckColor(deck) }">{{ deckLabel(deck) }}</div>
                </div>
            </div>
        </div>
    `
};
