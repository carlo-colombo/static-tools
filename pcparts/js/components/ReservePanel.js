/* Player reserve: food pills plus component cards in hand. */
import CardFace from './CardFace.js';
import { foodIcon, foodLabel, foodOptions, foodColor } from '../food.js';

export default {
    name: 'ReservePanel',
    components: { CardFace },
    props: {
        food: { type: Array, required: true },
        hand: { type: Array, required: true }
    },
    methods: {
        pillText(card) {
            return foodOptions(card).map(key => `${foodIcon(key)} ${foodLabel(key)}`).join(' / ');
        },
        pillColor(card) {
            return foodColor(foodOptions(card)[0]);
        }
    },
    template: `
        <div class="section-panel">
            <div class="section-title"><span>🎒 Your Reserve: Components &amp; Food</span></div>
            <div style="display: flex; flex-direction: column; gap: 10px">
                <div>
                    <div style="font-size: .8rem; color: var(--text-sub); margin-bottom: 6px; font-weight: bold">
                        FOOD CARDS / RESOURCES IN HAND ({{ food.length }}):
                    </div>
                    <div style="display: flex; gap: 8px; flex-wrap: wrap">
                        <span v-for="(card, index) in food" :key="index" class="food-pill" :style="{ color: pillColor(card) }">
                            {{ pillText(card) }}
                        </span>
                        <span v-if="!food.length" class="food-pill">No food cards</span>
                    </div>
                </div>
                <div style="margin-top: 6px">
                    <div style="font-size: .8rem; color: var(--text-sub); margin-bottom: 6px; font-weight: bold">
                        COMPONENT CARDS IN HAND ({{ hand.length }}):
                    </div>
                    <div class="cards-row">
                        <CardFace v-for="card in hand" :key="card.id" :card="card" class="reserve-supply-card" show-cost show-food />
                        <span v-if="!hand.length" style="font-size: .8rem; color: var(--text-sub)">
                            No component cards in Reserve.
                        </span>
                    </div>
                </div>
            </div>
        </div>
    `
};
