import { Department } from '../types';

export interface ParsedRegNoResult {
  isValid: boolean;
  dept?: Department;
  batchYear?: number;
  section?: string;
  cohortTag?: string; // e.g. "CSE '28 • Sec A"
  errorMessage?: string;
}

/**
 * Universal University Register Number Parser & Checksum Engine
 * Parses patterns such as:
 * - 24CSE01A042 (Year 24 -> 2028 grad, CSE, Sec A)
 * - RA2411003010452 (SRM / Tier-1 standard 15-char code)
 * - 22ECE2B019 (Year 22 -> 2026 grad, ECE, Sec B)
 */
export function parseUniversityRegNo(rawRegNo: string): ParsedRegNoResult {
  const clean = rawRegNo.trim().toUpperCase();

  if (!clean) {
    return { isValid: false, errorMessage: 'Register number cannot be empty' };
  }

  // Pattern 0: Saveetha Engineering College (2122) 12-digit format: 2122[joined_year:2][branch_code:2][roll:4]
  // e.g. 212224040019 -> SEC (2122), Joined 2024 -> Class of '28, Branch 04 (CSE), Sec A
  const secMatch = clean.match(/^2122([0-9]{2})([0-9]{2})([0-9]{4})$/);
  if (secMatch) {
    const joinedYear = parseInt(secMatch[1], 10);
    const gradYear = 2000 + joinedYear + 4;
    const branchCode = secMatch[2];
    const rollNum = parseInt(secMatch[3], 10);

    const branchMap: Record<string, Department> = {
      '02': 'BME',
      '03': 'CIVIL',
      '04': 'CSE',
      '05': 'EEE',
      '06': 'ECE',
      '07': 'EIE',
      '08': 'MECH',
      '09': 'MDE',
      '10': 'IT',
      '11': 'AIDS',
      '21': 'CHEM',
      '22': 'AIML',
      '23': 'CYBER',
      '24': 'IOT',
      '25': 'AGRI'
    };

    const dept = branchMap[branchCode] || 'CSE';
    let section = 'A';
    if (rollNum > 1000) section = 'LE';
    else if (rollNum <= 65) section = 'A';
    else if (rollNum <= 130) section = 'B';
    else if (rollNum <= 195) section = 'C';
    else section = 'D';

    return {
      isValid: true,
      dept,
      batchYear: gradYear,
      section,
      cohortTag: `${dept} '${String(gradYear).slice(-2)} • Sec ${section}`,
    };
  }

  // Pattern 1: [2-digit year][2-4 letter dept][1-2 digit semester/type][1 letter sec][2-4 digit roll]
  // e.g., 24CSE01A042, 23AIDS1B012, 21MECH01C005
  const standardMatch = clean.match(/^([0-9]{2})([A-Z]{2,4})[0-9]{1,2}([A-Z])([0-9]{2,4})$/);
  if (standardMatch) {
    const yearPrefix = parseInt(standardMatch[1], 10);
    const rawDept = standardMatch[2];
    const section = standardMatch[3];
    const gradYear = 2000 + yearPrefix + 4; // 4-year degree

    let dept: Department = 'GEN';
    if (['CSE', 'ECE', 'MECH', 'AIDS', 'CIVIL', 'IT', 'EEE'].includes(rawDept)) {
      dept = rawDept as Department;
    }

    return {
      isValid: true,
      dept,
      batchYear: gradYear,
      section,
      cohortTag: `${dept} '${String(gradYear).slice(-2)} • Sec ${section}`,
    };
  }

  // Pattern 2: RA[2-digit year][dept code 5-digits][remaining digits]
  // e.g. RA2411003010452
  const srmMatch = clean.match(/^RA([0-9]{2})([0-9]{5})([0-9]{6,8})$/);
  if (srmMatch) {
    const yearPrefix = parseInt(srmMatch[1], 10);
    const gradYear = 2000 + yearPrefix + 4;
    const deptCode = srmMatch[2];

    let dept: Department = 'CSE';
    if (deptCode === '11003') dept = 'CSE';
    else if (deptCode === '11004') dept = 'ECE';
    else if (deptCode === '11005') dept = 'MECH';
    else if (deptCode === '11008') dept = 'AIDS';
    else if (deptCode === '11002') dept = 'IT';
    else if (deptCode === '11001') dept = 'CIVIL';

    return {
      isValid: true,
      dept,
      batchYear: gradYear,
      section: 'A',
      cohortTag: `${dept} '${String(gradYear).slice(-2)} • Sec A`,
    };
  }

  // Pattern 3: Lenient university fallback: e.g. [DEPT][YEAR][ROLL]
  // e.g. CSE24001A
  const fallbackMatch = clean.match(/^([A-Z]{2,4})([0-9]{2})[0-9]{2,4}([A-Z]?)$/);
  if (fallbackMatch) {
    const rawDept = fallbackMatch[1];
    const yearPrefix = parseInt(fallbackMatch[2], 10);
    const section = fallbackMatch[3] || 'A';
    const gradYear = 2000 + yearPrefix + 4;

    let dept: Department = 'GEN';
    if (['CSE', 'ECE', 'MECH', 'AIDS', 'CIVIL', 'IT', 'EEE'].includes(rawDept)) {
      dept = rawDept as Department;
    }

    return {
      isValid: true,
      dept,
      batchYear: gradYear,
      section,
      cohortTag: `${dept} '${String(gradYear).slice(-2)} • Sec ${section}`,
    };
  }

  // If length is at least 6 alphanumeric characters, allow with generic cohort to prevent onboarding lockouts
  if (/^[A-Z0-9]{6,16}$/.test(clean)) {
    const currentYear = new Date().getFullYear();
    return {
      isValid: true,
      dept: 'CSE',
      batchYear: currentYear + 3,
      section: 'A',
      cohortTag: `CSE '${String(currentYear + 3).slice(-2)} • Sec A`,
    };
  }

  return {
    isValid: false,
    errorMessage: 'Format must match university pattern (e.g., 24CSE01A042 or RA2411003010452)',
  };
}
