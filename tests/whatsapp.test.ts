import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  cleanPhoneNumber,
  buildWhatsAppUrl,
  interpolateTemplate
} from '../src/utils/whatsapp.ts';

describe('WhatsApp utilities', () => {
  it('cleans and normalizes phone numbers', () => {
    assert.equal(cleanPhoneNumber('(11) 98765-4321'), '5511987654321');
    assert.equal(cleanPhoneNumber('+55 11 98765-4321'), '5511987654321');
    assert.equal(cleanPhoneNumber('00525512345678'), '525512345678');
    assert.equal(cleanPhoneNumber(''), '');
  });

  it('builds encoded WhatsApp URLs', () => {
    const url = buildWhatsAppUrl('11987654321', 'Olá Camila!');
    assert.equal(url, 'https://wa.me/5511987654321?text=Ol%C3%A1%20Camila!');
  });

  it('interpolates template placeholders', () => {
    const msg = interpolateTemplate('Olá {cliente}, seu horário de {servicio} é às {hora}.', {
      cliente: 'Larissa',
      servicio: 'Volume Brasileiro',
      hora: '14:00'
    });
    assert.equal(msg, 'Olá Larissa, seu horário de Volume Brasileiro é às 14:00.');
  });
});
