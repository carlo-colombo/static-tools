/* Lay up to 3 screws: at most one per card, chassis limit 3. */
import BaseModal from './BaseModal.js';

export default {
    name: 'ScrewsModal',
    components: { BaseModal },
    props: {
        state: { type: Object, required: true }
    },
    emits: ['confirm', 'close'],
    data() {
        return { counts: {} };
    },
    computed: {
        targets() {
            return this.state.screwTargets;
        },
        total() {
            return Object.values(this.counts).reduce((sum, count) => sum + count, 0);
        }
    },
    methods: {
        key(target) {
            return String(target.id);
        },
        countOf(target) {
            return this.counts[this.key(target)] || 0;
        },
        canAdd(target) {
            if (this.total >= 3 || this.countOf(target) >= 1) return false;
            return target.count + this.countOf(target) < target.limit;
        },
        adjust(target, delta) {
            const key = this.key(target);
            const current = this.counts[key] || 0;
            if (delta > 0 && !this.canAdd(target)) return;
            const next = Math.max(0, current + delta);
            this.counts = { ...this.counts, [key]: next };
        },
        confirm() {
            const distribution = this.targets
                .map(target => ({ target: target.id, count: this.countOf(target) }))
                .filter(item => item.count > 0);
            this.$emit('confirm', distribution);
        }
    },
    template: `
        <BaseModal title="LAY UP TO 3 SCREWS" @close="$emit('close')">
            <p style="font-size: .85rem; color: var(--text-sub)">
                Lay up to 3 screws, at most 1 on each card per action. Chassis limit: 3.
            </p>
            <div style="display: flex; flex-direction: column; gap: 6px; margin: 15px 0">
                <div v-for="target in targets" :key="key(target)"
                    style="display: flex; justify-content: space-between; align-items: center; background: rgba(15, 23, 42, .8); padding: 8px; border-radius: 8px">
                    <span>{{ target.name }} ({{ target.count }}/{{ target.limit }})</span>
                    <div style="display: flex; align-items: center">
                        <button class="btn-action" style="width: 42px" @click="adjust(target, -1)">−</button>
                        <span style="padding: 0 10px">{{ countOf(target) }}</span>
                        <button class="btn-action" style="width: 42px" :disabled="!canAdd(target)" @click="adjust(target, 1)">+</button>
                    </div>
                </div>
            </div>
            <template #actions>
                <button class="btn-primary" @click="confirm">Confirm Screws ({{ total }}/3)</button>
                <button class="btn-action" style="background: #475569" @click="$emit('close')">Cancel</button>
            </template>
        </BaseModal>
    `
};
