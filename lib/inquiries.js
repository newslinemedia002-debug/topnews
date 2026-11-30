// Advertising enquiries from /advertise. Stored in the shared inbox with the
// other reader messages and read in the administrator console.

import { createEntry, deleteEntry, getEntry, listEntries, updateEntryStatus } from "./inbox.js";
import { INQUIRY_STATUSES } from "./message-kinds.js";
import { AD_BUDGETS, AD_FORMATS } from "./shared.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function text(value, max) {
  return String(value == null ? "" : value).trim().slice(0, max);
}

export function validateInquiry(body) {
  const errors = [];
  const data = {
    company: text(body?.company, 120),
    contact_name: text(body?.contact_name, 120),
    email: text(body?.email, 160).toLowerCase(),
    phone: text(body?.phone, 40),
    website: text(body?.website, 200),
    budget: text(body?.budget, 60),
    start_date: text(body?.start_date, 20),
    end_date: text(body?.end_date, 20),
    objective: text(body?.objective, 2000),
    formats: Array.isArray(body?.formats)
      ? [
          ...new Set(
            body.formats.map((item) => text(item, 60)).filter((item) => AD_FORMATS.includes(item))
          )
        ]
      : []
  };

  if (!data.company) errors.push("Tell us the company or organisation name");
  if (!data.contact_name) errors.push("Tell us who we should speak to");
  if (!data.email) errors.push("An email address is required");
  else if (!EMAIL_PATTERN.test(data.email)) errors.push("That email address does not look right");
  if (!data.objective) errors.push("Describe what you want the campaign to do");
  if (data.budget && !AD_BUDGETS.includes(data.budget)) errors.push("Choose a budget range from the list");
  if (data.website && !/^https?:\/\//i.test(data.website)) errors.push("Website must start with http:// or https://");

  return { errors, data };
}

export async function createInquiry(data) {
  const record = await createEntry("ad", data);
  return { data: record };
}

export async function listInquiries() {
  const rows = await listEntries("ad");
  return { data: rows };
}

export async function updateInquiryStatus(id, status) {
  const entry = await getEntry(id);
  if (!entry || entry.kind !== "ad") return { error: "Enquiry not found" };
  return updateEntryStatus(id, status, INQUIRY_STATUSES);
}

export async function deleteInquiry(id) {
  const entry = await getEntry(id);
  if (!entry || entry.kind !== "ad") return { error: "Enquiry not found" };
  return deleteEntry(id);
}
