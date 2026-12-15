import assert from 'node:assert/strict'
import { test } from 'node:test'
import { carerPages } from '../src/lib/carers.ts'
import type { FactorKey } from '../src/db/types.ts'

const base = { physioTracking: false, psyScreen: false, pharmacyScreen: false, enabledFactors: ['medications'] as FactorKey[] }

test('« Montrer à… »: the doctor always, then the carers whose page is on', () => {
  assert.deepEqual(carerPages({ ...base, enabledFactors: [] }, false), ['doctor'])
  assert.deepEqual(carerPages({ ...base, physioTracking: true }, false), ['doctor', 'physio'])
  // The psychologist's and the pharmacist's pages are in early access.
  assert.deepEqual(carerPages({ ...base, psyScreen: true, pharmacyScreen: true }, false), ['doctor'])
  assert.deepEqual(carerPages({ ...base, physioTracking: true, psyScreen: true, pharmacyScreen: true }, true), ['doctor', 'physio', 'psy', 'pharmacy'])
})

test('the pharmacist only when the medications are noted', () => {
  assert.deepEqual(carerPages({ ...base, pharmacyScreen: true, enabledFactors: ['sleep'] }, true), ['doctor'])
})
