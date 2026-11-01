/*
 * PC Parts rules engine.
 * Pure state transitions: no DOM, no storage, no timer. It runs inside
 * js/worker/game-worker.js (and inline as a fallback), and every command
 * returns { state, pending } where `pending` describes the next UI step
 * (brown power choices, game over) or null.
 */
import { PC_GENERATED_CARDS, PC_GENERATED_GOALS } from '../cards-data.js';
import { PC_FOOD, PC_FOOD_MAP } from '../food.js';

export const PC_DECK = PC_GENERATED_CARDS.map(source => ({
    ...source,
    foodSide: source.foodSide.map(food => PC_FOOD_MAP[food] || food),
    foodCost: source.foodCost.map(food => PC_FOOD_MAP[food] || food)
}));

export const PC_GOALS = PC_GENERATED_GOALS.map(goal => ({
    ...goal,
    test: card => card.goalTags.includes(goal.id)
}));

// The physical Automa card faces are represented as configurable digital cards.
const PC_AUTOMA_BASE = [
    { id: 1, gainFood: [0], tuckBird: [0], cost: 3, selection: 'goals', eggs: 1, arrow: 'left' },
    { id: 2, gainFood: [2], tuckBird: [2], cost: 4, selection: 'goals', eggs: 1, arrow: 'left' },
    { id: 3, gainFood: [1], tuckBird: [], cost: 3, selection: 'position', position: 1, eggs: 1, arrow: 'right' },
    { id: 4, gainFood: [3], tuckBird: [3], cost: 4, selection: 'goals', eggs: 2, arrow: 'right' },
    { id: 5, gainFood: [0, 2], tuckBird: [], cost: 5, selection: 'position', position: 2, eggs: 1, arrow: 'left' },
    { id: 6, gainFood: [1], tuckBird: [1], cost: 4, selection: 'goals', eggs: 2, arrow: 'right' },
    { id: 7, gainFood: [2, 3], tuckBird: [], cost: 5, selection: 'position', position: 3, eggs: 1, arrow: 'right' },
    { id: 8, gainFood: [3], tuckBird: [0, 3], cost: 6, selection: 'goals', eggs: 2, arrow: 'left' }
];
const PC_AUTOMA_HARD = [
    { ...PC_AUTOMA_BASE[0], id: '1 HARD', cost: 2, eggs: 2, gainFood: [0, 1] },
    { ...PC_AUTOMA_BASE[1], id: '2 HARD', cost: 3, eggs: 2, gainFood: [1, 2] },
    { ...PC_AUTOMA_BASE[2], id: '3 HARD', cost: 2, eggs: 2, gainFood: [0, 2], selection: 'goals' }
];

const DIFFICULTY_NAMES = {
    easy: 'Easy (cards 1–6)',
    normal: 'Standard',
    hard1: 'Hard (1 hard)',
    hard2: 'Hard (1–2 hard)',
    hard3: 'Hard (1–3 hard)'
};

let S = null;
let pending = null;
let pendingTurnMessage = '';
let pendingPowerSlots = [];

/* ---------- helpers ---------- */

function shuffle(items) {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}

function clone(value) {
    return JSON.parse(JSON.stringify(value));
}

function foodOptions(card) {
    return Array.isArray(card.foodSide) ? card.foodSide : [card.foodSide];
}

function foodLabel(type) {
    return type === 'any' ? 'Any food' : PC_FOOD[type]?.name || type;
}

function foodIcon(type) {
    return type === 'any' ? '✳️' : PC_FOOD[type]?.icon || '';
}

function foodChoicesLabel(card) {
    return foodOptions(card).map(type => `${foodIcon(type)} ${foodLabel(type)}`).join(' / ');
}

function goalSelected(id) {
    return PC_GOALS.find(goal => goal.id === id) || PC_GOALS[0];
}

function difficultyName() {
    return DIFFICULTY_NAMES[S?.automaDifficulty] || 'Standard';
}

function autoDeck(difficulty) {
    let cards = PC_AUTOMA_BASE.map(clone);
    if (difficulty === 'easy') cards = cards.filter(card => Number(card.id) <= 6);
    if (difficulty === 'hard1') cards = cards.map(card => card.id === 1 ? clone(PC_AUTOMA_HARD[0]) : card);
    if (difficulty === 'hard2') cards = cards.map(card => card.id === 1 ? clone(PC_AUTOMA_HARD[0]) : card.id === 2 ? clone(PC_AUTOMA_HARD[1]) : card);
    if (difficulty === 'hard3') cards = cards.map(card => typeof card.id === 'number' && card.id <= 3 ? clone(PC_AUTOMA_HARD[card.id - 1]) : card);
    return cards;
}

function prepareAutomaDeck() {
    const pool = [...S.automaPool];
    S.automaUsed = [];
    S.automaAside = null;
    const shuffled = shuffle(pool);
    if (S.automaDifficulty !== 'easy') S.automaAside = shuffled.pop() || null;
    S.automaDeck = shuffled;
}

function makeDecks(shuffled) {
    const foodDecks = [[], [], [], []];
    let i = 0;
    while (shuffled.length) foodDecks[i++ % 4].push(shuffled.pop());
    const birds = foodDecks.map(deck => deck.length ? deck.pop() : null);
    return { foodDecks, birds };
}

/* ---------- view model ---------- */

function drawBoard() {
    return {
        reserve: S.reserve.map((card, index) => ({ index, card })),
        decks: S.foodDecks.map((deck, index) => ({
            index,
            count: deck.length,
            top: deck[deck.length - 1] || null,
            preview: deck.slice(-2).reverse(),
            canRefill: pcCanRefillFoodDeck(index)
        }))
    };
}

function snapshot() {
    if (!S) return null;
    return {
        ...S,
        goalList: S.goals.map(id => ({ id, name: goalSelected(id).name })),
        difficultyName: difficultyName(),
        foodCount: S.playerFood.length,
        handCount: S.playerHand.length,
        totalFood: S.foodDecks.reduce((n, deck) => n + deck.length, 0),
        automaScore: pcAutomaScore().total,
        automaScrewsOnCards: S.automaFlock.reduce((n, slot) => n + slot.screws, 0),
        canAct: pcRequirePlayer(),
        playOptions: pcRequirePlayer()
            ? S.playerHand.map((card, index) => ({ index, card, cost: pcEffectiveCost(card), canPlay: pcCanPlay(card) }))
            : [],
        screwTargets: S ? pcEggTargets() : [],
        drawBoard: S ? drawBoard() : null
    };
}

function settle(nextPending = null) {
    if (nextPending !== null) pending = nextPending;
    return { state: snapshot(), pending };
}

function gameOverPayload() {
    if (!S) return null;
    const player = pcPlayerScore();
    const automa = pcAutomaScore();
    const playerReserve = S.playerHand.length + S.playerFood.length;
    const automaReserve = S.automaFood.length;
    const outcome = player.total > automa.total || (player.total === automa.total && playerReserve > automaReserve)
        ? 'Win'
        : player.total < automa.total || automaReserve > playerReserve ? 'Loss' : 'Tie';
    return { kind: 'gameOver', outcome, player, automa, playerReserve, automaReserve };
}

/* ---------- setup ---------- */

export function initGame(difficulty = 'normal', selectedGoals = null) {
    const shuffled = shuffle(PC_DECK.map(clone));
    const opening = shuffled.splice(0, 6);
    const initialComponents = opening.slice(0, 2);
    const initialFood = opening.slice(2).map(card => ({ ...card }));
    const supply = makeDecks(shuffled);
    const availableDifficulty = ['easy', 'normal', 'hard1', 'hard2', 'hard3'].includes(difficulty) ? difficulty : 'normal';
    const goalIds = selectedGoals && selectedGoals.length === 2 && selectedGoals[0] !== selectedGoals[1]
        ? selectedGoals
        : shuffle(PC_GOALS.map(goal => goal.id)).slice(0, 2);

    S = {
        version: 4,
        turn: 1,
        playerTurns: 0,
        automaTurns: 0,
        activePlayer: Math.random() < 0.5 ? 'player' : 'automa',
        playerFlock: [],
        playerChassisScrews: 1,
        playerHand: initialComponents,
        playerFood: initialFood,
        automaFlock: [],
        automaChassisScrews: 1,
        automaFood: [],
        automaTuckedCount: 0,
        reserve: supply.birds,
        foodDecks: supply.foodDecks,
        discardPile: [],
        automaDifficulty: availableDifficulty,
        automaPool: autoDeck(availableDifficulty),
        automaDeck: [],
        automaUsed: [],
        automaAside: null,
        goals: goalIds,
        copiedGreenTypes: [],
        gameOver: false,
        endTriggered: false,
        message: 'Game started. Build your rig.'
    };
    prepareAutomaDeck();
    if (S.activePlayer === 'player') pcPreparePlayerTurn();
    pending = null;
    pendingTurnMessage = '';
    pendingPowerSlots = [];
    return settle();
}

export function restore(saved) {
    if (!saved || saved.version !== 4 || !Array.isArray(saved.foodDecks) || saved.foodDecks.length !== 4) {
        return { state: null, pending: null };
    }
    S = saved;
    pending = null;
    pendingTurnMessage = '';
    pendingPowerSlots = [];
    return settle(S.gameOver ? gameOverPayload() : null);
}

export function goalCatalog() {
    return PC_GOALS.map(goal => ({ id: goal.id, name: goal.name }));
}

/* ---------- food, screws, affordability ---------- */

function pcActiveGreenTypes() {
    return [
        ...(S?.playerFlock || []).map(slot => slot.card.greenType).filter(Boolean),
        ...(S?.copiedGreenTypes || [])
    ];
}

function pcPreparePlayerTurn() {
    if (!S) return;
    S.copiedGreenTypes = [];
    const copyCount = S.playerFlock.filter(slot => slot.card.greenType === 'copy_green').length;
    const opponentPowers = S.automaFlock.map(slot => slot.card.greenType).filter(type => type && type !== 'copy_green');
    for (let i = 0; i < Math.min(copyCount, opponentPowers.length); i++) S.copiedGreenTypes.push(opponentPowers[i]);
}

function pcExactFoodMatch(card, type) {
    return type === 'any' || foodOptions(card).includes(type);
}

function pcCardMatchesFood(card, type) {
    if (pcExactFoodMatch(card, type)) return true;
    return pcActiveGreenTypes().some(green => green.startsWith('wild_') && foodOptions(card).includes(green.slice(5)));
}

function pcPowerFoodType(type) {
    const mapped = PC_FOOD_MAP[type] || type;
    return pcActiveGreenTypes().includes(`powers_any_${mapped}`) ? 'any' : mapped;
}

function pcEffectiveCost(card) {
    const cost = [...card.foodCost];
    for (const slot of S.playerFlock) {
        const discount = slot.card.greenType?.startsWith('discount_') ? slot.card.greenType.slice(9) : null;
        const index = discount ? cost.indexOf(discount) : -1;
        if (index >= 0) cost.splice(index, 1);
    }
    return cost;
}

function pcCanPayFood(cost) {
    const remaining = S.playerFood.map((card, i) => ({ card, i }));
    let missing = 0;
    for (const type of cost) {
        let found = remaining.findIndex(item => pcExactFoodMatch(item.card, type));
        if (found < 0) found = remaining.findIndex(item => pcCardMatchesFood(item.card, type));
        if (found >= 0) remaining.splice(found, 1); else missing++;
    }
    return remaining.length >= missing * 2;
}

function pcPayFood(cost) {
    const pool = S.playerFood.map((card, i) => ({ card, i }));
    const used = [];
    let missing = 0;
    for (const type of cost) {
        let found = pool.findIndex(item => pcExactFoodMatch(item.card, type));
        if (found < 0) found = pool.findIndex(item => pcCardMatchesFood(item.card, type));
        if (found >= 0) used.push(pool.splice(found, 1)[0]); else missing++;
    }
    for (let i = 0; i < missing * 2; i++) used.push(pool.shift());
    if (used.length < cost.length + missing) return false;
    const indices = used.map(item => item.i).sort((a, b) => b - a);
    indices.forEach(index => S.discardPile.push(S.playerFood.splice(index, 1)[0]));
    return true;
}

function pcPlayerEggTotal() {
    return S.playerChassisScrews + S.playerFlock.reduce((n, slot) => n + slot.screws, 0);
}

function pcCanPayEggs(cost) {
    return pcPlayerEggTotal() >= cost;
}

function pcPayEggs(cost) {
    let left = cost;
    const fromNest = Math.min(left, S.playerChassisScrews);
    S.playerChassisScrews -= fromNest;
    left -= fromNest;
    for (const slot of S.playerFlock) {
        const take = Math.min(left, slot.screws);
        slot.screws -= take;
        left -= take;
        if (!left) break;
    }
    return left === 0;
}

function pcEggTargets() {
    return [{ id: 'chassis', name: 'Chassis', count: S.playerChassisScrews, limit: 3 },
        ...S.playerFlock.map((slot, i) => ({ id: i, name: slot.card.name, count: slot.screws, limit: slot.card.eggLimit }))];
}

function pcCanPlay(card) {
    return S.playerFlock.length < 6 && pcCanPayFood(pcEffectiveCost(card)) && pcCanPayEggs(card.eggCost || 0);
}

function pcRequirePlayer() {
    return !!S && !S.gameOver && S.activePlayer === 'player';
}

/* ---------- player actions ---------- */

export function playCard(index) {
    if (!pcRequirePlayer()) return settle();
    const card = S.playerHand[index];
    if (!card || !pcCanPlay(card)) return settle();
    pcPayFood(pcEffectiveCost(card));
    pcPayEggs(card.eggCost || 0);
    S.playerHand.splice(index, 1);
    S.playerFlock.push({ card, screws: 0, tuckedCards: [] });
    pcFinishPlayerTurn(`Installed ${card.name}.`);
    return settle();
}

export function confirmDraw(selection) {
    if (!pcRequirePlayer() || !Array.isArray(selection) || selection.length !== 2) return settle();
    const summaries = [];
    for (const sel of selection) {
        if (sel.type === 'reserve') {
            const card = S.reserve[sel.index];
            if (card) {
                S.playerHand.push(card);
                S.reserve[sel.index] = null;
                summaries.push(card.name);
            }
        } else if (sel.type === 'food') {
            const card = pcTakeFood(sel.index);
            if (card) {
                S.playerFood.push(card);
                summaries.push(`${foodChoicesLabel(card)} food`);
            }
        }
    }
    pcFinishPlayerTurn(`Drew ${summaries.join(' and ')}.`);
    return settle();
}

export function confirmScrews(distribution) {
    if (!pcRequirePlayer() || !Array.isArray(distribution)) return settle();
    let count = 0;
    for (const item of distribution) {
        if (!item || !item.count) continue;
        if (item.target === 'chassis') S.playerChassisScrews += item.count;
        else if (S.playerFlock[Number(item.target)]) S.playerFlock[Number(item.target)].screws += item.count;
        count += item.count;
    }
    pcFinishPlayerTurn(`Laid ${count} screw${count === 1 ? '' : 's'} on different cards.`);
    return settle();
}

export function confirmPowers(selections) {
    if (!S) return settle();
    pending = null;
    const choices = Array.isArray(selections) ? selections : [];
    const effects = [];
    for (const { slot, index } of pendingPowerSlots) {
        const picked = choices.find(item => Number(item.index) === index);
        if (!picked || picked.checked === false) continue;
        const effect = pcApplyPower(slot, true, Number(picked.choice) || 0);
        if (effect) effects.push(effect);
    }
    pendingPowerSlots = [];
    pcCompletePlayerTurn(effects);
    return settle();
}

/* ---------- brown powers ---------- */

function pcFinishPlayerTurn(message) {
    pending = null;
    pendingTurnMessage = message;
    pendingPowerSlots = S.playerFlock
        .map((slot, index) => ({ slot, index }))
        .filter(item => item.slot.card.powerColor === 'brown');
    if (!pendingPowerSlots.length) {
        pcCompletePlayerTurn([]);
        return;
    }
    pending = {
        kind: 'powers',
        message,
        slots: pendingPowerSlots.map(({ slot, index }) => {
            const info = pcPowerChoiceInfo(slot.card.powerRaw || '');
            const selected = info ? pcDefaultPowerChoice(info) : 0;
            const options = info
                ? info.groups.map((group, option) => ({
                    value: option,
                    label: group.map(pcPowerTokenLabel).join(' + '),
                    disabled: !pcPowerChoiceAvailable(info, option)
                }))
                : [];
            if (info?.allowBoth) options.push({ value: info.groups.length, label: 'Both actions', disabled: false });
            return {
                index,
                name: slot.card.name,
                description: slot.card.powerDesc,
                selected,
                options
            };
        })
    };
    pendingTurnMessage = message;
}

function pcCompletePlayerTurn(effects) {
    S.copiedGreenTypes = [];
    pcRefillBirds();
    S.playerTurns++;
    S.turn++;
    const suffix = effects.length ? ` Powers: ${effects.join(', ')}.` : '';
    S.message = pendingTurnMessage + suffix;
    pendingTurnMessage = '';
    pcAdvanceAfterTurn('player');
}

/* ---------- food decks ---------- */

function pcTakeFood(deckIndex) {
    if (!pcEnsureDeck(deckIndex)) return null;
    const card = S.foodDecks[deckIndex].pop() || null;
    if (!S.foodDecks[deckIndex].length) pcEnsureDeck(deckIndex);
    return card;
}

function pcCanRefillFoodDeck(deckIndex) {
    if (S.discardPile.length) return true;
    return S.foodDecks.some((deck, index) => index !== deckIndex && deck.length > 2);
}

function pcEnsureDeck(deckIndex) {
    if (S.foodDecks[deckIndex].length) return true;
    let recycled = [];
    if (S.discardPile.length) {
        const count = Math.max(1, Math.ceil(S.discardPile.length / 2));
        recycled = S.discardPile.splice(0, count);
    } else {
        const largest = S.foodDecks.reduce((best, deck, i, all) => deck.length > all[best].length ? i : best, 0);
        if (largest !== deckIndex && S.foodDecks[largest].length > 2) {
            const count = Math.max(1, Math.ceil(S.foodDecks[largest].length / 2));
            recycled = S.foodDecks[largest].splice(0, count);
        }
    }
    if (!recycled.length) {
        S.endTriggered = true;
        return false;
    }
    S.foodDecks[deckIndex] = shuffle(recycled);
    return true;
}

function pcRefillBirds() {
    for (let i = 0; i < 4; i++) {
        if (!S.reserve[i] && S.foodDecks[i].length) {
            // Flipping the top card for the component display also empties a food deck;
            // use the normal draw path so its immediate recycling rule still runs.
            S.reserve[i] = pcTakeFood(i);
        }
    }
}

function pcAddEgg(slot, amount = 1) {
    const room = slot.card.eggLimit - slot.screws;
    const placed = Math.max(0, Math.min(amount, room));
    slot.screws += placed;
    return placed;
}

function pcAddEggToFirstAvailable() {
    const chassisRoom = 3 - S.playerChassisScrews;
    if (chassisRoom > 0) {
        S.playerChassisScrews++;
        return true;
    }
    const slot = S.playerFlock.find(item => item.screws < item.card.eggLimit);
    return slot ? pcAddEgg(slot, 1) > 0 : false;
}

function pcPowerAnyFood() {
    for (let i = 0; i < 4; i++) {
        if (!S.foodDecks[i].length) pcEnsureDeck(i);
        if (S.foodDecks[i].length) {
            const card = pcTakeFood(i);
            if (card) S.playerFood.push(card);
            return !!card;
        }
    }
    return false;
}

function pcPowerFood(type) {
    const wanted = pcPowerFoodType(type);
    if (wanted === 'any') return pcPowerAnyFood();
    for (let i = 0; i < 4; i++) {
        if (!S.foodDecks[i].length) pcEnsureDeck(i);
        const top = S.foodDecks[i][S.foodDecks[i].length - 1];
        if (top && foodOptions(top).includes(wanted)) {
            const card = pcTakeFood(i);
            if (card) S.playerFood.push(card);
            return !!card;
        }
    }
    return false;
}

function pcTokenFood(token) {
    return PC_FOOD_MAP[token] || token;
}

function pcCanPayPowerCost(token) {
    if (token === 'discard_egg') return pcPlayerEggTotal() > 0;
    if (token === 'discard_bird' || token === 'tuck_bird') return S.playerHand.length > 0;
    if (token === 'tuck_any_card') return S.playerFood.length > 0 || S.playerHand.length > 0;
    if (token === 'discard_any_food' || token === 'tuck_any_food') return S.playerFood.length > 0;
    if (token.startsWith('discard_') || token.startsWith('tuck_')) {
        const key = pcPowerFoodType(token.slice(token.indexOf('_') + 1));
        return key === 'any' ? S.playerFood.length > 0 : S.playerFood.some(card => foodOptions(card).includes(key));
    }
    return false;
}

function pcPayPowerCost(slot, token) {
    if (!pcCanPayPowerCost(token)) return false;
    if (token === 'discard_egg') return pcPayEggs(1);
    if (token === 'discard_bird') {
        const card = S.playerHand.pop();
        S.discardPile.push(card);
        return true;
    }
    if (token.startsWith('discard_')) {
        const key = token === 'discard_any_food' ? 'any' : pcPowerFoodType(token.slice(token.indexOf('_') + 1));
        const index = S.playerFood.findIndex(card => key === 'any' || foodOptions(card).includes(key));
        if (index < 0) return false;
        S.discardPile.push(S.playerFood.splice(index, 1)[0]);
        return true;
    }
    if (token.startsWith('tuck_')) return pcTuckFromReserve(slot, token.slice(5));
    return false;
}

function pcTuckFromReserve(slot, type = 'any_card') {
    if (type === 'bird') {
        if (S.playerHand.length) slot.tuckedCards.push(S.playerHand.pop());
        else return false;
        return true;
    }
    if (type === 'any_card') {
        if (S.playerFood.length) slot.tuckedCards.push(S.playerFood.pop());
        else if (S.playerHand.length) slot.tuckedCards.push(S.playerHand.pop());
        else return false;
        return true;
    }
    const key = type === 'any_food' ? 'any' : pcPowerFoodType(type);
    const cardIndex = S.playerFood.findIndex(card => key === 'any' || foodOptions(card).includes(key));
    if (cardIndex < 0) return false;
    slot.tuckedCards.push(S.playerFood.splice(cardIndex, 1)[0]);
    return true;
}

function pcDrawComponent(raw) {
    let candidates = S.reserve.map((card, index) => ({ card, index })).filter(item => item.card);
    const costFood = raw.match(/with \[(invertebrate|seed|fish|fruit|rodent)\] in (?:its )?cost/i)?.[1];
    if (costFood) {
        const wanted = pcTokenFood(costFood);
        candidates = candidates.filter(item => item.card.foodCost.includes(wanted));
    }
    if (/egg limit 2\+/i.test(raw)) candidates = candidates.filter(item => item.card.eggLimit >= 2);
    if (/egg limit of 1|egg limit exactly 1/i.test(raw)) candidates = candidates.filter(item => item.card.eggLimit === 1);
    if (/smallest \[wingspan\]/i.test(raw)) candidates.sort((a, b) => a.card.sizeCm - b.card.sizeCm);
    else if (/largest \[wingspan\]/i.test(raw)) candidates.sort((a, b) => b.card.sizeCm - a.card.sizeCm);
    if (!candidates.length) return false;
    const { card, index } = candidates[0];
    S.playerHand.push(card);
    S.reserve[index] = null;
    return true;
}

function pcDoPowerAction(slot, token, raw) {
    if (token.startsWith('draw_') || token.startsWith('gain_')) {
        if (token === 'draw_bird') {
            // This all-player power explicitly draws blind from a food deck, so the card stays food-side up.
            if (/draw blind from 1 food deck/i.test(raw)) return pcPowerAnyFood();
            return pcDrawComponent(raw);
        }
        if (token === 'draw_any_card') {
            if (pcDrawComponent(raw)) return true;
            for (let i = 0; i < 4; i++) {
                const card = pcTakeFood(i);
                if (card) {
                    S.playerFood.push(card);
                    return true;
                }
            }
            return false;
        }
        if (token === 'draw_any_food' || token === 'gain_any_food') return pcPowerAnyFood();
        const food = token.replace(/^(draw|gain)_/, '');
        return pcPowerFood(food);
    }
    if (token.startsWith('tuck_')) return pcTuckFromReserve(slot, token.slice(5));
    if (token === 'lay_egg') {
        if (/on this bird/i.test(raw)) return pcAddEgg(slot, 1) > 0;
        if (/on another bird/i.test(raw)) {
            const other = S.playerFlock.find(item => item !== slot && item.screws < item.card.eggLimit);
            return other ? pcAddEgg(other, 1) > 0 : false;
        }
        return pcAddEggToFirstAvailable();
    }
    if (token.startsWith('hunt_')) {
        const limit = Number(token.slice(5));
        for (let i = 0; i < 4; i++) {
            const card = pcTakeFood(i);
            if (!card) continue;
            if (card.sizeCm < limit) slot.tuckedCards.push(card);
            else S.discardPile.push(card);
            return true;
        }
    }
    return false;
}

function pcCopyBrownPower(raw, sourceSlot) {
    const candidates = /on 1 of your birds/i.test(raw)
        ? S.playerFlock.filter(item => item !== sourceSlot && item.card.powerColor === 'brown')
        : S.automaFlock.filter(item => item.card.powerColor === 'brown');
    if (!candidates.length) return null;
    const target = /rightmost/i.test(raw) ? candidates[candidates.length - 1] : candidates[0];
    return pcApplyPower(target, false);
}

function pcPowerChoiceInfo(raw) {
    const arrow = raw.indexOf('[arrow]');
    const before = arrow < 0 ? '' : raw.slice(0, arrow);
    const after = arrow < 0 ? raw : raw.slice(arrow + '[arrow]'.length);
    const tokensOf = text => [...text.matchAll(/\[([a-z0-9_]+)\]/gi)]
        .map(match => match[1].toLowerCase())
        .filter(token => token !== 'arrow' && token !== 'all_players');
    const splitGroups = text => text.split(/\s+or\s+/i)
        .map(part => tokensOf(part))
        .filter(group => group.length);
    if (arrow >= 0 && /\s+or\s+/i.test(before)) {
        return { type: 'cost', groups: splitGroups(before), benefits: tokensOf(after) };
    }
    if (/\s+or\s+/i.test(after)) {
        return {
            type: 'benefit',
            groups: splitGroups(after),
            allowBoth: arrow < 0,
            costs: arrow >= 0
                ? tokensOf(before).filter(token => token.startsWith('discard_') || token.startsWith('tuck_'))
                : []
        };
    }
    return null;
}

function pcPowerTokenLabel(token) {
    if (token === 'draw_bird') return 'Draw a component';
    if (token === 'draw_any_card') return 'Draw any card';
    if (token === 'draw_any_food' || token === 'gain_any_food') return 'Draw any food';
    if (token === 'tuck_bird') return 'Tuck a component';
    if (token === 'tuck_any_card') return 'Tuck any card';
    if (token === 'tuck_any_food') return 'Tuck any food';
    if (token === 'discard_bird') return 'Discard a component';
    if (token === 'discard_egg') return 'Discard a screw';
    if (token === 'discard_any_food') return 'Discard any food';
    if (token === 'lay_egg') return 'Lay a screw';
    if (token.startsWith('draw_') || token.startsWith('gain_') || token.startsWith('tuck_') || token.startsWith('discard_')) {
        const action = token.slice(0, token.indexOf('_'));
        const type = foodLabel(pcTokenFood(token.slice(token.indexOf('_') + 1)));
        return `${action[0].toUpperCase()}${action.slice(1)} ${type} food`;
    }
    if (token.startsWith('hunt_')) return `Hunt component under ${token.slice(5)} cm`;
    return token.replaceAll('_', ' ');
}

function pcPowerChoiceAvailable(info, index) {
    if (info.type !== 'cost') return true;
    return info.groups[index].every(token => (!token.startsWith('discard_') && !token.startsWith('tuck_')) || pcCanPayPowerCost(token));
}

function pcDefaultPowerChoice(info) {
    if (info.type !== 'cost') return 0;
    const available = info.groups.findIndex((_, index) => pcPowerChoiceAvailable(info, index));
    return available < 0 ? 0 : available;
}

function pcApplyPower(slot, allowCopy = true, selectedChoice = 0) {
    const card = slot.card;
    const raw = card.powerRaw || '';
    if (allowCopy && /copy .*brown/i.test(raw)) return pcCopyBrownPower(raw, slot);
    const allTokens = [...raw.matchAll(/\[([a-z0-9_]+)\]/gi)]
        .map(match => match[1].toLowerCase())
        .filter(token => token !== 'arrow' && token !== 'all_players');
    if (!allTokens.length) return null;
    const arrow = raw.indexOf('[arrow]');
    const choices = pcPowerChoiceInfo(raw);
    let costs = [];
    let benefits = allTokens;
    if (arrow >= 0) {
        const before = raw.slice(0, arrow);
        costs = [...before.matchAll(/\[([a-z0-9_]+)\]/gi)]
            .map(match => match[1].toLowerCase())
            .filter(token => token.startsWith('discard_') || token.startsWith('tuck_'));
        if (choices?.type === 'cost') costs = choices.groups[selectedChoice] || choices.groups[0] || [];
        for (const token of costs) if (!pcPayPowerCost(slot, token)) return null;
        const after = raw.slice(arrow + '[arrow]'.length);
        benefits = [...after.matchAll(/\[([a-z0-9_]+)\]/gi)]
            .map(match => match[1].toLowerCase())
            .filter(token => token !== 'arrow' && token !== 'all_players');
    }
    if (choices?.type === 'benefit') {
        benefits = choices.allowBoth && selectedChoice >= choices.groups.length
            ? choices.groups.flat()
            : choices.groups[selectedChoice] || choices.groups[0] || [];
    }
    const effects = [];
    for (const token of benefits) if (pcDoPowerAction(slot, token, raw)) effects.push(pcPowerTokenLabel(token));
    if (effects.length && raw.includes('[all_players]') && S.discardPile.length) {
        S.discardPile.pop();
        S.automaTuckedCount++;
        effects.push('Automa tucked a card');
    }
    return effects.length ? `${slot.card.name}: ${effects.join(', ')}` : null;
}

/* ---------- automa ---------- */

export function automaTurn() {
    if (!S || S.gameOver) return settle();
    if (!S.automaDeck.length) prepareAutomaDeck();
    const card = S.automaDeck.pop();
    if (!card) {
        S.endTriggered = true;
        pcAdvanceAfterTurn('automa');
        return settle();
    }
    S.automaUsed.push(card);
    const logs = [];
    for (const index of card.gainFood || []) {
        const food = pcTakeFood(index);
        if (food) {
            S.automaFood.push(food);
            logs.push(`gained ${foodChoicesLabel(food)}`);
        }
    }
    for (const index of card.tuckBird || []) {
        if (S.reserve[index]) {
            S.reserve[index] = null;
            S.automaTuckedCount++;
            logs.push('tucked a component');
        }
    }
    if (S.automaFlock.length < 6 && S.automaFood.length >= card.cost && S.reserve.some(Boolean)) {
        S.automaFood.splice(0, card.cost).forEach(food => S.discardPile.push(food));
        pcRemoveAutomaEgg();
        const index = pcSelectAutomaBird(card);
        if (index >= 0) {
            const component = S.reserve[index];
            S.reserve[index] = null;
            S.automaFlock.push({ card: component, screws: 0 });
            logs.push(`installed ${component.name}`);
        }
    }
    for (let i = 0; i < (card.eggs || 0); i++) pcLayAutomaEgg();
    pcRefillBirds();
    S.automaTurns++;
    S.turn++;
    S.message = `Automa card ${card.id}: ${logs.length ? logs.join(', ') : 'gathered resources and laid screws'}.`;
    pcAdvanceAfterTurn('automa');
    return settle();
}

/* ---------- automa helpers ---------- */

function pcRemoveAutomaEgg() {
    if (S.automaChassisScrews > 0) {
        S.automaChassisScrews--;
        return;
    }
    const slot = S.automaFlock.find(item => item.screws > 0);
    if (slot) slot.screws--;
}

function pcLayAutomaEgg() {
    for (let i = S.automaFlock.length - 1; i >= 0; i--) {
        const slot = S.automaFlock[i];
        if (slot.screws < slot.card.eggLimit) {
            slot.screws++;
            return;
        }
    }
    if (S.automaChassisScrews < 3) S.automaChassisScrews++;
}

function pcPlayerGoalQualifies(slot, goal) {
    if (goal.id === 'can_tuck') return slot.tuckedCards.length > 0;
    return goal.test(slot.card);
}

function pcSatisfies(card, goal) {
    if (goal.id === 'can_tuck' && card.canTuck) return true;
    return goal.test(card);
}

function pcSelectAutomaBird(automaCard) {
    const available = S.reserve.map((card, index) => ({ card, index })).filter(item => item.card);
    if (!available.length) return -1;
    if (automaCard.selection === 'position') {
        const target = available.find(item => item.index === (automaCard.position || 1) - 1);
        return (target || available[0]).index;
    }
    const [goalA, goalB] = S.goals.map(goalSelected);
    let candidates = available.filter(item => pcSatisfies(item.card, goalA) && pcSatisfies(item.card, goalB));
    if (!candidates.length) candidates = available.filter(item => pcSatisfies(item.card, goalA) || pcSatisfies(item.card, goalB));
    if (!candidates.length) candidates = available;
    const maxLimit = Math.max(...candidates.map(item => item.card.eggLimit));
    candidates = candidates.filter(item => item.card.eggLimit === maxLimit).sort((a, b) => a.index - b.index);
    if (automaCard.arrow === 'right') candidates.reverse();
    return candidates[0].index;
}

/* ---------- turn flow & scoring ---------- */

function pcAdvanceAfterTurn(lastActor) {
    if (S.playerFlock.length >= 6 || S.automaFlock.length >= 6 || S.endTriggered) S.endTriggered = true;
    if (S.endTriggered && S.playerTurns === S.automaTurns) {
        pcFinishGame();
        return;
    }
    if (S.endTriggered) S.activePlayer = S.playerTurns < S.automaTurns ? 'player' : 'automa';
    else S.activePlayer = lastActor === 'player' ? 'automa' : 'player';
    if (S.activePlayer === 'player') pcPreparePlayerTurn();
    S.turn = Math.max(S.playerTurns, S.automaTurns) + 1;
}

function pcPlayerScore() {
    const birdVP = S.playerFlock.reduce((n, slot) => n + slot.card.vp, 0);
    const screwVP = S.playerChassisScrews + S.playerFlock.reduce((n, slot) => n + slot.screws, 0);
    const tuckedVP = S.playerFlock.reduce((n, slot) => n + slot.tuckedCards.length, 0);
    const goalVP = S.goals.reduce((sum, id) => {
        const goal = goalSelected(id);
        return sum + S.playerFlock.reduce((n, slot) => n + (pcPlayerGoalQualifies(slot, goal) ? slot.screws : 0), 0);
    }, 0);
    return { birdVP, screwVP, tuckedVP, goalVP, total: birdVP + screwVP + tuckedVP + goalVP };
}

function pcAutomaScore() {
    const birds = S.automaFlock.length * 3;
    const nest = S.automaChassisScrews * 3;
    const birdEggs = S.automaFlock.reduce((n, slot) => n + slot.screws, 0);
    const tucked = S.automaTuckedCount;
    const goals = S.goals.reduce((sum, id) => {
        const goal = goalSelected(id);
        return sum + S.automaFlock.reduce((n, slot) => n + (pcSatisfies(slot.card, goal) ? slot.screws : 0), 0);
    }, 0);
    return { birds, nest, birdEggs, tucked, goals, total: birds + nest + birdEggs + tucked + goals };
}

function pcFinishGame() {
    S.gameOver = true;
    pending = gameOverPayload();
}
