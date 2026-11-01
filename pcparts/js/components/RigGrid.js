/* The six rig slots. */
import CardFace from './CardFace.js';

export default {
    name: 'RigGrid',
    components: { CardFace },
    props: {
        slots: { type: Array, required: true }
    },
    data() {
        return { size: 6 };
    },
    template: `
        <div class="section-panel">
            <div class="section-title"><span>🖥️ Your Rig (Max 6 Components)</span></div>
            <div class="flock-grid">
                <template v-for="index in size" :key="index">
                    <CardFace v-if="slots[index - 1]"
                        :card="slots[index - 1].card"
                        :screws="slots[index - 1].screws"
                        :tucked="slots[index - 1].tuckedCards.length"
                        tokens
                        selectable />
                    <div v-else class="flock-slot">Slot {{ index }}</div>
                </template>
            </div>
        </div>
    `
};
