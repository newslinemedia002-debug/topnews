// Article payload validation and shared column lists.

export const ARTICLE_COLUMNS =
  "id, title, category, author, summary, content, image_url, lead, featured, created_at";
export const STAFF_ARTICLE_COLUMNS = `${ARTICLE_COLUMNS}, published, created_by`;
export const PUBLIC_ARTICLE_COLUMNS =
  "id, title, category, author, summary, content, image_url, created_at";

function isHttpUrl(value) {
  return /^https?:\/\//i.test(String(value || "").trim());
}

export function validateArticlePayload(body, { partial = false } = {}) {
  const errors = [];
  const fields = ["title", "category", "author", "summary", "content", "image_url"];

  if (!partial) {
    for (const required of ["title", "category", "summary", "content"]) {
      if (!body?.[required] || String(body[required]).trim() === "") {
        errors.push(`'${required}' is required`);
      }
    }
  }

  const data = {};
  for (const field of fields) {
    if (body?.[field] === undefined) continue;
    if (body[field] === null && field === "image_url") {
      data[field] = null;
      continue;
    }
    if (typeof body[field] === "string") {
      data[field] = body[field].trim();
    } else {
      errors.push(`'${field}' must be a string`);
    }
  }

  if (data.image_url && !isHttpUrl(data.image_url)) {
    errors.push("'image_url' must start with http:// or https://");
  }

  for (const field of ["lead", "featured", "published"]) {
    if (body?.[field] !== undefined) {
      if (typeof body[field] === "boolean") {
        data[field] = body[field];
      } else {
        errors.push(`'${field}' must be a boolean`);
      }
    }
  }

  return { errors, data };
}
