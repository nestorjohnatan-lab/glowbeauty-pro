import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import type { Appointment } from '../src/types.ts';

const TEST_DB_PATH = `/tmp/glow_test_appts_${process.pid}.sqlite`;
process.env.SQLITE_DB_PATH = TEST_DB_PATH;

let queries: typeof import('../src/db/queries.ts');

describe('Appointments DB & transactional conflict checks', () => {
  before(async () => {
    for (const suffix of ['', '-wal', '-shm']) {
      if (fs.existsSync(`${TEST_DB_PATH}${suffix}`)) {
        fs.unlinkSync(`${TEST_DB_PATH}${suffix}`);
      }
    }
    queries = await import('../src/db/queries.ts');
    queries.seedDatabaseIfEmpty();
  });

  after(() => {
    for (const suffix of ['', '-wal', '-shm']) {
      if (fs.existsSync(`${TEST_DB_PATH}${suffix}`)) {
        fs.unlinkSync(`${TEST_DB_PATH}${suffix}`);
      }
    }
  });

  it('returns empty array for unbooked future date without re-seeding', async () => {
    const emptyList = await queries.getAppointmentsFromDb('2099-06-01');
    assert.deepEqual(emptyList, []);

    const secondCheck = await queries.getAppointmentsFromDb('2099-06-01');
    assert.deepEqual(secondCheck, []);
  });

  it('inserts appointment transactionally and rejects overlapping slots', () => {
    const baseApt: Appointment = {
      id: 'apt-test-1',
      clientName: 'Clienta Uno',
      clientWhatsapp: '+5511999990001',
      serviceId: 'srv-1',
      serviceName: 'Lash Lifting',
      serviceCategory: 'pestañas',
      date: '2099-06-02',
      time: '10:00',
      durationMinutes: 60,
      price: 150,
      currency: 'BRL',
      status: 'confirmed',
      createdAt: new Date().toISOString()
    };

    const first = queries.insertNewAppointmentTransactional(baseApt);
    assert.equal(first.ok, true);

    const exactOverlap = queries.insertNewAppointmentTransactional({
      ...baseApt,
      id: 'apt-test-2',
      clientName: 'Clienta Dos'
    });
    assert.equal(exactOverlap.ok, false);
    if (exactOverlap.ok === false) {
      assert.equal(exactOverlap.code, 'CONFLICT');
    }

    const partialOverlap = queries.insertNewAppointmentTransactional({
      ...baseApt,
      id: 'apt-test-3',
      time: '10:30',
      durationMinutes: 60
    });
    assert.equal(partialOverlap.ok, false);

    const contiguous = queries.insertNewAppointmentTransactional({
      ...baseApt,
      id: 'apt-test-4',
      time: '11:00',
      durationMinutes: 60
    });
    assert.equal(contiguous.ok, true);
  });
});
