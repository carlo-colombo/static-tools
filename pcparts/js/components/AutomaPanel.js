/* Automa opponent status panel. */
export default {
    name: 'AutomaPanel',
    props: {
        state: { type: Object, required: true }
    },
    computed: {
        components() {
            if (!this.state.automaFlock.length) return 'None yet';
            return this.state.automaFlock
                .map(slot => `${slot.card.name} (🔩 ${slot.screws}/${slot.card.eggLimit}; ${slot.card.sizeCm} cm)`)
                .join(' · ');
        },
        goalNames() {
            return this.state.goalList.map(goal => goal.name).join(' + ');
        }
    },
    template: `
        <div class="section-panel" style="border-color: rgba(244, 63, 94, .4)">
            <div class="section-title" style="color: var(--accent-rose)"><span>🤖 Automa Solo Opponent Status</span></div>
            <div style="font-size: .85rem; color: var(--text-sub); line-height: 1.5">
                <div><strong>Difficulty:</strong> {{ state.difficultyName }}</div>
                <div><strong>Rig Components:</strong> {{ state.automaFlock.length }} / 6</div>
                <div>
                    <strong>Chassis screws:</strong> {{ state.automaChassisScrews }} (3 VP each) ·
                    <strong>Component screws:</strong> {{ state.automaScrewsOnCards }} (1 VP each)
                </div>
                <div><strong>Food reserve:</strong> {{ state.automaFood.length }} · <strong>Tucked cards:</strong> {{ state.automaTuckedCount }}</div>
                <div><strong>Goals:</strong> {{ goalNames }}</div>
                <div><strong>Turn order:</strong> {{ state.activePlayer === 'player' ? 'You act now' : 'Automa acts now' }}</div>
                <div style="margin-top: 8px"><strong>Automa components:</strong> {{ components }}</div>
            </div>
        </div>
    `
};
