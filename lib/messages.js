// Reader messages: news tips, correction requests, job applications and
// privacy requests. They share one inbox with the advertising enquiries and
// are read in the administrator console.

import { createEntry, deleteEntry, getEntry, listEntries, updateEntryStatus } from "./inbox.js";
import { MESSAGE_KINDS, MESSAGE_STATUSES } from "./message-kinds.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function text(value, max) {
  return String(value == null ? "" : value).trim().slice(0, max);
}

export function validateMessage(kind, body) {
  const config = MESSAGE_KINDS[kind];
  if (!config) return { errors: ["Unknown form"], data: null };

  const errors = [];
  const data = {
    name: text(body?.name, 120),
    email: text(body?.email, 160).toLowerCase(),
    phone: text(body?.phone, 40),
    subject: text(body?.subject, 160),
    role: text(body?.role, 120),
    article_url: text(body?.article_url, 400),
    portfolio: text(body?.portfolio, 400),
    message: text(body?.message, 4000)
  };

  if (!data.name) errors.push("Tell us your name");
  if (!data.email) errors.push("An email address is required");
  else if (!EMAIL_PATTERN.test(data.email)) errors.push("That email address does not look right");
  if (!data.message) errors.push(config.messageLabel ? `${config.messageLabel} is required` : "A message is required");

  if (config.needSubject && !data.subject) errors.push(`${config.subjectLabel} is required`);
  if (config.needLink) {
    if (!data.article_url) errors.push("A link to the story is required");
    else if (!/^https?:\/\//i.test(data.article_url)) errors.push("The story link must start with http:// or https://");
  }
  if (config.showRole && !config.roles.includes(data.role)) {
    errors.push("Choose the role you are applying for");
  }
  if (data.portfolio && !/^https?:\/\//i.test(data.portfolio)) {
    errors.push("Work links must start with http:// or https://");
  }

  return { errors, data: errors.length ? null : data };
}

export async function createMessage(kind, data) {
  return createEntry(kind, data);
}

export async function listMessages() {
  const rows = await listEntries();
  return rows.filter((row) => MESSAGE_KINDS[row.kind]);
}

export async function updateMessageStatus(id, status) {
  const entry = await getEntry(id);
  if (!entry || !MESSAGE_KINDS[entry.kind]) return { error: "Message not found" };
  return updateEntryStatus(id, status, MESSAGE_STATUSES);
}

export async function deleteMessage(id) {
  const entry = await getEntry(id);
  if (!entry || !MESSAGE_KINDS[entry.kind]) return { error: "Message not found" };
  return deleteEntry(id);
}
