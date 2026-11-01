/* Presentational component card: used in the rig, hand, supply and modals. */
import { foodIcon, foodLabel, foodOptions, PC_FOOD } from '../food.js';

export default {
    name: 'CardFace',
    props: {
        card: { type: Object, required: true },
        showCost: { type: Boolean, default: false },
        showFood: { type: Boolean, default: false },
        tokens: { type: Boolean, default: false },
        screws: { type: Number, default: 0 },
        tucked: { type: Number, default: 0 },
        triggered: { type: Boolean, default: false },
        selectable: { type: Boolean, default: false }
    },
    computed: {
        costText() {
            return (this.card.foodCost || []).map(key => `${foodIcon(key)} ${foodLabel(key)}`).join(', ') || 'None';
        },
        foodText() {
            return foodOptions(this.card).map(key => `${foodIcon(key)} ${foodLabel(key)}`).join(' / ');
        },
        artIcon() {
            const first = foodOptions(this.card)[0];
            return PC_FOOD[first]?.icon || '🖥️';
        },
        specLine() {
            const direction = this.card.connectorDirection === 'left' ? '◀ Left' : 'Right ▶';
            return `📏 Footprint proxy: ${this.card.sizeCm} cm · Connector: ${direction}`;
        }
    },
    template: `
        <div class="flock-slot occupied" :class="{ 'selectable-card': selectable }">
            <div class="card-header-row">
                <span class="card-name">{{ card.name }}</span>
                <span class="card-vp">{{ card.vp }} VP</span>
            </div>
            <div v-if="showCost" class="card-cost-list">
                Food: {{ costText }} · Screws: {{ card.eggCost || 0 }}
            </div>
            <div class="card-art-container"><span style="font-size: 1.8rem">{{ artIcon }}</span></div>
            <div style="font-size: .67rem; color: var(--accent-amber); text-align: center">{{ specLine }}</div>
            <div class="card-effect-desc">{{ card.powerDesc || '' }}</div>
            <div v-if="tokens" class="card-tokens-row">
                <span>🔩 {{ screws }}/{{ card.eggLimit }}</span>
                <span>💾 {{ tucked }}</span>
            </div>
            <div v-if="showFood" style="font-size: .68rem; color: var(--accent-green)">Food side: {{ foodText }}</div>
        </div>
    `
};
