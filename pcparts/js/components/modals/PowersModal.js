/* Optional brown powers, resolved left to right after every action. */
import BaseModal from './BaseModal.js';

export default {
    name: 'PowersModal',
    components: { BaseModal },
    props: {
        pending: { type: Object, required: true }
    },
    emits: ['confirm'],
    data() {
        const checks = {};
        const choices = {};
        for (const slot of this.pending.slots) {
            checks[slot.index] = true;
            choices[slot.index] = slot.selected;
        }
        return { checks, choices };
    },
    methods: {
        confirm() {
            const selections = this.pending.slots.map(slot => ({
                index: slot.index,
                checked: this.checks[slot.index] !== false,
                choice: Number(this.choices[slot.index] || 0)
            }));
            this.$emit('confirm', selections);
        }
    },
    template: `
        <BaseModal title="ACTIVATE BROWN POWERS?" :closable="false">
            <p style="font-size: .85rem; color: var(--text-sub)">
                Choose powers left to right. Powers are optional; use the dropdown for “or” choices.
                Unconnected actions can be used singly or together.
            </p>
            <div style="display: flex; flex-direction: column; gap: 8px; margin: 15px 0; text-align: left">
                <div v-for="slot in pending.slots" :key="slot.index"
                    style="display: flex; gap: 10px; align-items: flex-start; background: rgba(15, 23, 42, .65); padding: 10px; border-radius: 8px">
                    <input type="checkbox" v-model="checks[slot.index]" :id="'pc-power-' + slot.index" />
                    <div style="flex: 1">
                        <label :for="'pc-power-' + slot.index">
                            <strong>{{ slot.name }}</strong><br />
                            {{ slot.description }}
                        </label>
                        <select v-if="slot.options.length" v-model.number="choices[slot.index]"
                            style="margin-top: 6px; width: 100%" aria-label="Choose power action">
                            <option v-for="option in slot.options" :key="option.value"
                                :value="option.value" :disabled="option.disabled">
                                {{ option.label }}
                            </option>
                        </select>
                    </div>
                </div>
            </div>
            <template #actions>
                <button class="btn-primary" @click="confirm">Resolve Selected Powers</button>
            </template>
        </BaseModal>
    `
};
