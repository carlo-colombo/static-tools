// Simulatore mutuo a tasso fisso (ammortamento alla francese) e detrazione
// IRPEF 19% su interessi e oneri accessori, con riordino detrazioni (art. 16-ter TUIR).

export const ANNUAL_LIMIT = {
    acquisto: 4000,
    costruzione: 2582.28
};
export const DEDUCTION_RATE = 0.19;

const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

function riordinoCap(income, children) {
    const base = income <= 100000 ? 14000 : 8000;
    const coef = children === 0 ? 0.5 : children === 1 ? 0.7 : children === 2 ? 0.85 : 1;
    return { base, coef, cap: round2(base * coef) };
}

export function amortize(amountK, rate, years) {
    const principal = round2(amountK * 1000);
    const monthlyRate = rate / 100 / 12;
    const months = Math.round(years * 12);
    const annuity = monthlyRate === 0
        ? principal / months
        : principal * monthlyRate / (1 - Math.pow(1 + monthlyRate, -months));
    const payment = round2(annuity);

    let balance = principal;
    let totalInterest = 0;
    let totalPaid = 0;
    let lastPayment = payment;
    const yearlyInterest = [];

    for (let y = 0; y < years; y++) {
        let interestYear = 0;
        for (let m = 0; m < 12; m++) {
            const index = y * 12 + m + 1;
            const interest = balance * monthlyRate;
            let principalPart;
            let paid;
            if (index === months) {
                principalPart = balance;
                paid = principalPart + interest;
                lastPayment = paid;
            } else {
                principalPart = payment - interest;
                paid = payment;
            }
            balance -= principalPart;
            interestYear += interest;
            totalInterest += interest;
            totalPaid += paid;
        }
        yearlyInterest.push(round2(interestYear));
    }

    return {
        principal,
        payment,
        lastPayment: round2(lastPayment),
        totalInterest: round2(totalInterest),
        totalPaid: round2(totalPaid),
        yearlyInterest
    };
}

export function simulate(input) {
    const schedule = amortize(input.amountK, input.rate, input.years);
    const initialCosts = round2(input.bank + input.perito + input.mutuo);
    const limit = ANNUAL_LIMIT[input.purpose] ?? ANNUAL_LIMIT.acquisto;
    const ratio = input.propertyCost > 0 && schedule.principal > input.propertyCost
        ? input.propertyCost / schedule.principal
        : 1;

    const riordinoApplies = input.contractYear >= 2025 && input.income > 75000;
    const riordino = riordinoApplies ? riordinoCap(input.income, input.children) : null;
    const riordinoAvailable = riordino
        ? Math.max(0, riordino.cap - input.otherDeductible)
        : Infinity;

    const annual = schedule.yearlyInterest.map((interestYear, y) => {
        const accessory = y === 0 ? initialCosts : 0;
        const rawEligible = round2((interestYear + accessory) * ratio);
        let eligible = round2(Math.min(limit, rawEligible));
        if (riordinoApplies) eligible = round2(Math.min(eligible, riordinoAvailable));
        return {
            year: y + 1,
            interest: interestYear,
            accessory,
            eligible,
            deduction: round2(eligible * DEDUCTION_RATE)
        };
    });

    const totalDeduction = round2(annual.reduce((sum, row) => sum + row.deduction, 0));
    const totalCost = round2(schedule.totalPaid + initialCosts);
    const netCost = round2(totalCost - totalDeduction);

    return {
        principal: schedule.principal,
        payment: schedule.payment,
        lastPayment: schedule.lastPayment,
        totalInterest: schedule.totalInterest,
        totalPaid: schedule.totalPaid,
        initialCosts,
        totalCost,
        annual,
        totalDeduction,
        netCost,
        extraCost: round2(schedule.totalInterest + initialCosts - totalDeduction),
        limit,
        maxAnnualDeduction: round2(limit * DEDUCTION_RATE),
        propertyRatio: ratio,
        riordino: riordino ? { ...riordino, otherDeductible: input.otherDeductible, available: round2(riordinoAvailable) } : null
    };
}

export function simulateFinancing({ amountK, rate, years, openingCosts = 0 }) {
    const schedule = amortize(amountK, rate, years);
    const opening = round2(openingCosts || 0);
    return {
        principal: schedule.principal,
        rate,
        payment: schedule.payment,
        lastPayment: schedule.lastPayment,
        totalInterest: schedule.totalInterest,
        totalPaid: schedule.totalPaid,
        openingCosts: opening,
        initialCosts: opening,
        totalDeduction: 0,
        extraCost: round2(schedule.totalInterest + opening)
    };
}

export function breakEvenFinancingRate({ amountK, years, targetExtraCost, openingCosts = 0 }) {
    const costAt = (rate) => simulateFinancing({ amountK, rate, years, openingCosts }).extraCost;
    const minCost = costAt(0);
    if (minCost > targetExtraCost + 0.01) return null;
    if (Math.abs(minCost - targetExtraCost) <= 0.01) return 0;
    let lo = 0;
    let hi = 10;
    while (costAt(hi) < targetExtraCost && hi < 1000) hi *= 2;
    if (costAt(hi) < targetExtraCost) return null;
    for (let i = 0; i < 60; i++) {
        const mid = (lo + hi) / 2;
        if (costAt(mid) < targetExtraCost) lo = mid; else hi = mid;
    }
    return (lo + hi) / 2;
}
