import type { Debt } from '../types/debt';

const currencyFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

export function formatCurrency(amountCents: number): string {
  return currencyFormatter.format(amountCents / 100);
}

export function formatDate(date: string): string {
  const [year, month, day] = date.split('-');
  return `${day}/${month}/${year}`;
}

export function localDateString(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addMonthsToDate(date: string, months: number): string {
  const [year, month, day] = date.split('-').map(Number);
  const firstOfTargetMonth = new Date(year, month - 1 + months, 1);
  const targetYear = firstOfTargetMonth.getFullYear();
  const targetMonth = firstOfTargetMonth.getMonth();
  const lastDay = new Date(targetYear, targetMonth + 1, 0).getDate();
  const targetDay = Math.min(day, lastDay);

  return [
    targetYear,
    String(targetMonth + 1).padStart(2, '0'),
    String(targetDay).padStart(2, '0'),
  ].join('-');
}

export function parseDateInput(value: string): string | null {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value.trim());
  if (!match) return null;

  const [, dayText, monthText, yearText] = match;
  const day = Number(dayText);
  const month = Number(monthText);
  const year = Number(yearText);
  if (year < 1000) return null;
  const parsed = new Date(year, month - 1, day);

  if (
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== month - 1 ||
    parsed.getDate() !== day
  ) {
    return null;
  }

  return `${yearText}-${monthText}-${dayText}`;
}

export function parseAmountInput(value: string): number | null {
  const cleaned = value.replace(/R\$\s?/gi, '').replace(/\s/g, '');
  const commaIndex = cleaned.lastIndexOf(',');
  const dotIndex = cleaned.lastIndexOf('.');
  const decimalIndex = Math.max(commaIndex, dotIndex);
  const integerInput =
    decimalIndex === -1 ? cleaned : cleaned.slice(0, decimalIndex);
  const fractionInput =
    decimalIndex === -1 ? '' : cleaned.slice(decimalIndex + 1);
  const groupingParts = integerInput.split(/[.,]/);
  const validGrouping =
    /^\d+$/.test(integerInput) ||
    (/^\d{1,3}$/.test(groupingParts[0]) &&
      groupingParts.slice(1).every((part) => /^\d{3}$/.test(part)));
  const separatorCount = (cleaned.match(/[.,]/g) ?? []).length;
  const singleThousandsSeparator =
    separatorCount === 1 &&
    /^\d{1,3}$/.test(integerInput) &&
    /^\d{3}$/.test(fractionInput);
  const integerPart = singleThousandsSeparator
    ? `${integerInput}${fractionInput}`
    : integerInput.replace(/[.,]/g, '');
  const fractionPart = singleThousandsSeparator ? '' : fractionInput;

  if (
    !validGrouping ||
    !/^\d+$/.test(integerPart) ||
    !/^\d{0,2}$/.test(fractionPart)
  ) {
    return null;
  }

  const cents = Number(fractionPart.padEnd(2, '0') || '0');
  const amount = Number(integerPart) * 100 + cents;
  return Number.isSafeInteger(amount) && amount > 0 ? amount : null;
}

export function getDebtTiming(debt: Debt, today = localDateString()) {
  if (debt.status === 'cancelled') {
    return { label: 'CANCELADA', tone: 'cancelled' as const };
  }
  if (debt.status === 'paid') return { label: 'QUITADA', tone: 'paid' as const };
  if (debt.dueDate < today) return { label: 'EM ATRASO', tone: 'late' as const };
  if (debt.dueDate === today) return { label: 'VENCE HOJE', tone: 'today' as const };
  return { label: 'A VENCER', tone: 'upcoming' as const };
}

