import { isSupportedCurrency } from '@/domain';
import { ApplicationError } from './errors';

export const LIMITS = {
  groupName: 80,
  groupDescription: 280,
  memberName: 60,
  phone: 20,
} as const;

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const PHONE = /^\+?[0-9 ()-]*$/;

export interface GroupInput {
  name: string;
  description?: string | null;
  icon?: string | null;
  currencyCode?: string;
  startDate?: string | null;
  endDate?: string | null;
}

export interface NormalisedGroupInput {
  name: string;
  description: string | null;
  icon: string | null;
  currencyCode: string;
  startDate: string | null;
  endDate: string | null;
}

export interface MemberInput {
  name: string;
  phone?: string | null;
  role?: 'manager' | 'participant';
}

export interface NormalisedMemberInput {
  name: string;
  phone: string | null;
  role: 'manager' | 'participant';
}

type Errors = Record<string, string>;

function failIfAny(errors: Errors, message: string): void {
  if (Object.keys(errors).length > 0) {
    throw new ApplicationError('VALIDATION', message, errors);
  }
}

function optionalText(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? '';
  return trimmed === '' ? null : trimmed;
}

export function validIsoDate(value: string): boolean {
  if (!ISO_DATE.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

export function normaliseGroupInput(
  input: GroupInput,
  { requireCurrency }: { requireCurrency: boolean },
): NormalisedGroupInput {
  const errors: Errors = {};
  const name = input.name.trim();
  if (name === '') errors.name = 'Enter a group name';
  else if (name.length > LIMITS.groupName)
    errors.name = `Keep the name under ${LIMITS.groupName} characters`;

  const description = optionalText(input.description);
  if (description && description.length > LIMITS.groupDescription) {
    errors.description = `Keep the description under ${LIMITS.groupDescription} characters`;
  }

  const currencyCode = input.currencyCode ?? '';
  if (requireCurrency && !isSupportedCurrency(currencyCode)) {
    errors.currencyCode = 'Choose a supported currency';
  }

  const startDate = optionalText(input.startDate);
  const endDate = optionalText(input.endDate);
  if (startDate && !validIsoDate(startDate)) errors.startDate = 'Enter a valid date';
  if (endDate && !validIsoDate(endDate)) errors.endDate = 'Enter a valid date';
  if (
    startDate &&
    endDate &&
    validIsoDate(startDate) &&
    validIsoDate(endDate) &&
    endDate < startDate
  ) {
    errors.endDate = 'End date cannot be before the start date';
  }

  failIfAny(errors, 'Check the highlighted fields');
  return {
    name,
    description,
    icon: optionalText(input.icon),
    currencyCode,
    startDate,
    endDate,
  };
}

export function normaliseMemberInput(input: MemberInput): NormalisedMemberInput {
  const errors: Errors = {};
  const name = input.name.trim();
  if (name === '') errors.name = 'Enter a name';
  else if (name.length > LIMITS.memberName)
    errors.name = `Keep the name under ${LIMITS.memberName} characters`;

  const phone = optionalText(input.phone);
  if (phone && (phone.length > LIMITS.phone || !PHONE.test(phone))) {
    errors.phone = 'Enter a valid phone number';
  }

  failIfAny(errors, 'Check the highlighted fields');
  return { name, phone, role: input.role ?? 'participant' };
}
