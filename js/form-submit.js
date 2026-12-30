export { contactErrors, addRemoveButton } from './contact-rules.js';

export function createSubmissionGuard() {
  let processing = false;
  return {
    begin() {
      if (processing) return false;
      processing = true;
      return true;
    },
    finish() { processing = false; },
    isProcessing() { return processing; }
  };
}

export function formSubmitAjaxUrl(action) {
  const url = new URL(action);
  if (url.hostname === "formsubmit.co" && !url.pathname.startsWith("/ajax/")) {
    url.pathname = `/ajax${url.pathname}`;
  }
  return url.toString();
}

export function submissionRequest(action, formData, photos = []) {
  const url = formSubmitAjaxUrl(action);
  const target = new URL(url);
  const isFormSubmit = target.hostname === "formsubmit.co";
  if (isFormSubmit || !formData || typeof formData.entries !== "function") {
    return { url, body: formData, headers: { Accept: "application/json" } };
  }

  // Photos need a JSON body; text-only requests keep the simpler form encoding.
  if (photos.length > 0) {
    const fields = Object.fromEntries(Array.from(formData.entries()).filter(([, value]) => typeof value === "string"));
    return {
      url,
      body: JSON.stringify({ ...fields, photos }),
      headers: { Accept: "application/json", "Content-Type": "application/json" }
    };
  }

  return {
    url,
    body: new URLSearchParams(Array.from(formData.entries())),
    headers: {
      Accept: "application/json",
      "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8"
    }
  };
}

export function combineRepeatedFormDataValues(formData) {
  if (!formData || typeof formData.keys !== "function" || typeof formData.getAll !== "function") {
    return formData;
  }

  const fieldNames = new Set(formData.keys());

  for (const fieldName of fieldNames) {
    const values = formData.getAll(fieldName);
    if (values.length > 1 && values.every((value) => typeof value === "string")) {
      formData.set(fieldName, values.join("\n"));
    }
  }

  return formData;
}

export async function sendFormSubmit(action, formData, fetchImpl = fetch, timeoutMs = 15000, photos = []) {
  combineRepeatedFormDataValues(formData);
  const request = submissionRequest(action, formData, photos);
  const controller = new AbortController();
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error("Request confirmation timed out", { cause: "timeout" }));
      controller.abort();
    }, timeoutMs);
  });
  try {
    return await Promise.race([timeout, (async () => {
      const response = await fetchImpl(request.url, {
        method: "POST", body: request.body, signal: controller.signal,
        headers: request.headers
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`, { cause: "http" });
      let result;
      try { result = await response.json(); }
      catch { throw new Error("Unconfirmed form response", { cause: "http" }); }
      if (result.success !== true && result.success !== "true" && result.ok !== true) {
        throw new Error("Form service did not accept request", { cause: "http" });
      }
      return { status: response.status, lead: result.lead };
    })()]);
  } finally {
    clearTimeout(timer);
  }
}
