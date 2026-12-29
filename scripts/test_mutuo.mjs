import assert from 'node:assert/strict';
import { simulate, simulateFinancing, breakEvenFinancingRate } from '../mutuo/calc.mjs';

const base = {
    amountK: 200,
    rate: 3,
    years: 25,
    bank: 500,
    perito: 300,
    mutuo: 1500,
    purpose: 'acquisto',
    contractYear: 2025,
    income: 30000,
    children: 0,
    otherDeductible: 0,
    propertyCost: 0
};

const zero = simulate({ ...base, amountK: 120, rate: 0, years: 10, bank: 0, perito: 0, mutuo: 0 });
assert.equal(zero.payment, 1000);
assert.equal(zero.totalInterest, 0);
assert.equal(zero.totalPaid, 120000);
assert.equal(zero.totalDeduction, 0);
assert.equal(zero.netCost, 120000);

const m = simulate(base);
assert.ok(m.payment > 900 && m.payment < 1000, `payment ${m.payment}`);
assert.equal(m.totalPaid, Math.round((m.principal + m.totalInterest) * 100) / 100);
assert.equal(m.totalCost, Math.round((m.totalPaid + m.initialCosts) * 100) / 100);
assert.equal(m.annual.length, 25);
assert.ok(Math.abs(m.maxAnnualDeduction - 760) < 0.001);
assert.ok(m.totalDeduction > 13000 && m.totalDeduction < 15000, `deduction ${m.totalDeduction}`);
assert.ok(m.netCost < m.totalCost && m.netCost > m.totalCost - 15000);

// Riordino: reddito > 100k, nessun figlio => tetto 4.000 € di spese; con 2.000 € di altri oneri restano 2.000 €.
const high = simulate({ ...base, income: 120000, children: 0, otherDeductible: 2000 });
assert.equal(high.riordino.cap, 4000);
assert.equal(high.annual[0].eligible, 2000);
assert.equal(high.annual[0].deduction, 380);

// Stesso reddito ma mutuo stipulato entro il 2024: il riordino non si applica.
const old = simulate({ ...base, contractYear: 2024, income: 120000, otherDeductible: 2000 });
assert.equal(old.riordino, null);
assert.equal(old.annual[0].eligible, 4000);
assert.equal(old.annual[0].deduction, 760);

// Figli: 90k con 1 figlio => 14.000 * 0,7 = 9.800; con 8.000 di altri oneri restano 1.800.
const withChild = simulate({ ...base, income: 90000, children: 1, otherDeductible: 8000 });
assert.equal(withChild.riordino.cap, 9800);
assert.equal(withChild.annual[0].eligible, 1800);

// Costruzione/ristrutturazione: tetto 2.582,28 €.
const build = simulate({ ...base, purpose: 'costruzione' });
assert.equal(build.annual[0].eligible, 2582.28);
assert.equal(build.maxAnnualDeduction, 490.63);

// Mutuo oltre il costo dell'immobile: quota proporzionale al costo.
const over = simulate({ ...base, propertyCost: 100000, rate: 6 });
const raw = over.annual[0].interest + over.annual[0].accessory;
const expected = Math.round(Math.min(4000, raw * 0.5) * 100) / 100;
assert.equal(over.annual[0].eligible, expected);

// Finanziamento: stessi interessi del mutuo a parità di tasso, zero costi e zero detrazioni.
const fin = simulateFinancing({ amountK: 200, rate: 3, years: 25 });
assert.equal(fin.payment, m.payment);
assert.equal(fin.totalInterest, m.totalInterest);
assert.equal(fin.initialCosts, 0);
assert.equal(fin.totalDeduction, 0);
assert.equal(fin.extraCost, fin.totalInterest);
assert.equal(fin.totalPaid, Math.round((fin.principal + fin.totalInterest) * 100) / 100);
const finHigher = simulateFinancing({ amountK: 200, rate: 4, years: 25 });
assert.ok(finHigher.totalInterest > fin.totalInterest);
const finCosts = simulateFinancing({ amountK: 200, rate: 3, years: 25, openingCosts: 500 });
assert.equal(finCosts.extraCost, Math.round((fin.totalInterest + 500) * 100) / 100);
assert.equal(finCosts.openingCosts, 500);
const be = breakEvenFinancingRate({ amountK: 200, years: 25, targetExtraCost: finHigher.extraCost });
assert.ok(Math.abs(be - 4) < 0.011, `break-even rate ${be}`);
const beWithCosts = breakEvenFinancingRate({ amountK: 200, years: 25, targetExtraCost: finHigher.extraCost, openingCosts: 500 });
assert.ok(beWithCosts < be);
assert.equal(breakEvenFinancingRate({ amountK: 200, years: 25, targetExtraCost: 1000, openingCosts: 2000 }), null);
assert.equal(m.extraCost, Math.round((m.totalInterest + m.initialCosts - m.totalDeduction) * 100) / 100);

console.log('mutuo calc: all tests passed');
