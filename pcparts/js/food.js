/* Food / resource vocabulary shared by the UI and the rules engine. */
export const PC_FOOD = {
    silicon: { name: 'Silicon', icon: '💎', color: '#38bdf8' },
    power: { name: 'Power', icon: '⚡', color: '#fbbf24' },
    cooling: { name: 'Cooling', icon: '❄️', color: '#a855f7' },
    chips: { name: 'Chips', icon: '🧩', color: '#ec4899' }
};

export const PC_FOOD_MAP = {
    invertebrate: 'chips', rodent: 'chips', seed: 'silicon', fish: 'power', fruit: 'cooling', any: 'any'
};

export function foodOptions(card) {
    return Array.isArray(card?.foodSide) ? card.foodSide : [];
}

export function foodLabel(type) {
    return type === 'any' ? 'Any food' : PC_FOOD[type]?.name || type;
}

export function foodIcon(type) {
    return type === 'any' ? '✳️' : PC_FOOD[type]?.icon || '';
}

export function foodColor(type) {
    return type === 'any' ? '#94a3b8' : PC_FOOD[type]?.color || '#94a3b8';
}

export function foodChoicesLabel(card) {
    return foodOptions(card).map(type => `${foodIcon(type)} ${foodLabel(type)}`).join(' / ');
}
