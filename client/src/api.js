const apiBaseUrl = (import.meta.env.VITE_API_URL || "").replace(/\/+$/, "");

export async function api(path, options = {}) {
  const response = await fetch(`${apiBaseUrl}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers
    }
  });

  if (response.status === 204) return null;
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.message || `Request failed (${response.status}).`);
    error.status = response.status;
    throw error;
  }
  return data;
}

export function newResume() {
  return {
    profile: { name: "", title: "", email: "", phone: "", location: "", website: "", summary: "" },
    jobDescription: "",
    experience: [{ role: "", company: "", dates: "", location: "", description: "" }],
    education: [{ degree: "", school: "", dates: "", location: "" }],
    skills: [],
    template: "modern"
  };
}
