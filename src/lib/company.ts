/**
 * Public company details shown in the site footer and legal pages.
 * Meta Business Verification checks these against the incorporation documents,
 * so they must match the Articles of Organization and IRS EIN letter exactly.
 */
export const COMPANY = {
  brand: "Fillthemat",
  // Confirm against the filed Articles of Organization before launch.
  legalName: "Fillthemat LLC",
  jurisdiction: "Wyoming, USA",
  // Company address used on the EIN letter and in Meta Business Manager; null until formed.
  address: null as string | null,
  email: "admin@fillthemat.com",
  website: "https://fillthemat.com",
  legalUpdatedAt: "December 24, 2026",
};
