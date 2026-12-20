export const NOTE_DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

/** The digits of a pencil-note mask, in order (digit d is bit d − 1), e.g. "137". */
export const noteDigits = (mask: number): string => NOTE_DIGITS.filter((d) => mask & (1 << (d - 1))).join('');
