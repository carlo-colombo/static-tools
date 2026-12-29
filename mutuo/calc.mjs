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

export function simulate(input) {
    const P = round2(input.amountK * 1000);
    const monthlyRate = input.rate / 100 / 12;
    const months = Math.round(input.years * 12);
    const initialCosts = round2(input.bank + input.perito + input.mutuo);
    const limit = ANNUAL_LIMIT[input.purpose] ?? ANNUAL_LIMIT.acquisto;

    const annuity = monthlyRate === 0
        ? P / months
        : P * monthlyRate / (1 - Math.pow(1 + monthlyRate, -months));
    const payment = round2(annuity);

    let balance = P;
    let totalInterest = 0;
    let totalPaid = 0;
    let lastPayment = payment;
    const annual = [];

    const ratio = input.propertyCost > 0 && P > input.propertyCost
        ? input.propertyCost / P
        : 1;

    const riordinoApplies = input.contractYear >= 2025 && input.income > 75000;
    const riordino = riordinoApplies ? riordinoCap(input.income, input.children) : null;
    const riordinoAvailable = riordino
        ? Math.max(0, riordino.cap - input.otherDeductible)
        : Infinity;

    for (let y = 0; y < input.years; y++) {
        let interestYear = 0;
        for (let m = 0; m < 12; m++) {
            const index = y * 12 + m + 1;
            const interest = balance * monthlyRate;
            let principal;
            let paid;
            if (index === months) {
                principal = balance;
                paid = principal + interest;
                lastPayment = paid;
            } else {
                principal = payment - interest;
                paid = payment;
            }
            balance -= principal;
            interestYear += interest;
            totalInterest += interest;
            totalPaid += paid;
        }

        const accessory = y === 0 ? initialCosts : 0;
        interestYear = round2(interestYear);
        const rawEligible = round2((interestYear + accessory) * ratio);
        let eligible = round2(Math.min(limit, rawEligible));
        if (riordinoApplies) eligible = round2(Math.min(eligible, riordinoAvailable));
        const deduction = round2(eligible * DEDUCTION_RATE);

        annual.push({
            year: y + 1,
            interest: interestYear,
            accessory,
            eligible,
            deduction
        });
    }

    const totalDeduction = round2(annual.reduce((sum, row) => sum + row.deduction, 0));
    totalInterest = round2(totalInterest);
    totalPaid = round2(totalPaid);
    const totalCost = round2(totalPaid + initialCosts);
    const netCost = round2(totalCost - totalDeduction);

    return {
        principal: P,
        payment,
        lastPayment: round2(lastPayment),
        totalInterest,
        totalPaid,
        initialCosts,
        totalCost,
        annual,
        totalDeduction,
        netCost,
        limit,
        maxAnnualDeduction: round2(limit * DEDUCTION_RATE),
        propertyRatio: ratio,
        riordino: riordino ? { ...riordino, otherDeductible: input.otherDeductible, available: round2(riordinoAvailable) } : null
    };
}
