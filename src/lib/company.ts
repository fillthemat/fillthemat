/**
 * Public company details shown in the site footer and legal pages.
 * Meta Business Verification checks these against the incorporation documents,
 * so they must match the Certificate of Incorporation exactly.
 */
export const COMPANY = {
  brand: "Fillthemat",
  // Confirm against the NUANS report and Certificate of Incorporation before launch.
  legalName: "Fillthemat Inc.",
  jurisdiction: "Ontario, Canada",
  // Registered office; leave null until the corporation exists.
  address: null as string | null,
  email: "admin@fillthemat.com",
  website: "https://fillthemat.com",
  legalUpdatedAt: "December 13, 2026",
};
