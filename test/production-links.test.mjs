import assert from 'node:assert/strict';
import test from 'node:test';
import { productionUrl, savedScenarioLinks } from '../docs/production-links.mjs';

test('the former Pages address forwards calculator routes, queries, and complete shared links', () => {
  assert.equal(productionUrl(), 'https://money2bank.vercel.app/');
  const original = 'https://rajveersidhu.github.io/Money2Bank/?calc=abc%3D%3D#tool=savings&scenario=%7B%22type%22%3A%22savings%22%7D';
  assert.equal(productionUrl(new URL(original)), original.replace('https://rajveersidhu.github.io/Money2Bank/', 'https://money2bank.vercel.app/'));
  assert.equal(new URL(productionUrl({ search: '//example.com', hash: '#tool=loan' })).origin, 'https://money2bank.vercel.app');
});

test('old browser values become explicit, compatible scenario links without unknown fields', () => {
  const fixtures = new Map([
    ['money2bank.scenario.v2.savings', JSON.stringify({ targetAmount: 24680, monthlySavings: 450, rateBasis: 'effective', notes: 'private' })],
    ['money2bank.scenario.v2.loan', '{malformed json'],
    ['money2bank.scenarios.v1', JSON.stringify({ loan: { loanAmount: 9000, loanTerm: 1, interestRate: 0 }, savings: { targetAmount: 12345 } })],
  ]);
  const links = savedScenarioLinks({ getItem: (key) => fixtures.get(key) });
  assert.deepEqual(links.map(({ type }) => type), ['loan', 'savings']);
  const unpack = ({ href }) => JSON.parse(new URLSearchParams(new URL(href).hash.slice(1)).get('scenario'));
  assert.deepEqual(unpack(links[1]), { type: 'savings', data: { targetAmount: 24680, monthlySavings: 450, rateBasis: 'effective' } });
  assert.equal(unpack(links[0]).data.loanAmount, 9000);
});

test('the recovery page tolerates blocked or empty storage', () => {
  assert.deepEqual(savedScenarioLinks({ getItem: () => null }), []);
  assert.deepEqual(savedScenarioLinks({ getItem() { throw Error('Storage blocked'); } }), []);
});
