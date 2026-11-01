/* Turn / rig / screw / goal / automa status strip. */
export default {
    name: 'StatusBar',
    props: {
        state: { type: Object, required: true }
    },
    template: `
        <div class="status-bar">
            <div class="status-box">
                <div class="status-label">Turn</div>
                <div class="status-val">{{ state.turn }}</div>
            </div>
            <div class="status-box">
                <div class="status-label">Rig (Max 6)</div>
                <div class="status-val" style="color: var(--accent-green)">{{ state.playerFlock.length }} / 6</div>
            </div>
            <div class="status-box">
                <div class="status-label">Chassis Screws (1 / 3)</div>
                <div class="status-val" style="color: var(--accent-amber)">{{ state.playerChassisScrews }}</div>
            </div>
            <div class="status-box">
                <div class="status-label">Goals</div>
                <div class="status-val" style="font-size: .8rem; color: var(--accent-purple)">
                    {{ state.goalList.map(goal => goal.name).join(' + ') }}
                </div>
            </div>
            <div class="status-box">
                <div class="status-label">Automa Score</div>
                <div class="status-val" style="color: var(--accent-rose)">{{ state.automaScore }}</div>
            </div>
        </div>
    `
};
