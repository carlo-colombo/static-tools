/* Shared modal shell: overlay, panel, title. */
export default {
    name: 'BaseModal',
    props: {
        title: { type: String, required: true },
        titleColor: { type: String, default: '' },
        closable: { type: Boolean, default: true }
    },
    emits: ['close'],
    template: `
        <div class="modal" style="display: flex" @click.self="closable && $emit('close')">
            <div class="modal-content">
                <h2 :style="{ color: titleColor || null }">{{ title }}</h2>
                <slot />
                <div v-if="$slots.actions" style="margin-top: 14px; display: flex; flex-direction: column; gap: 8px">
                    <slot name="actions" />
                </div>
            </div>
        </div>
    `
};
