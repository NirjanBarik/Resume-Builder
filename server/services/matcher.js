const ignoredWords = new Set(
  "a an and are as at be been by can candidate candidates company create created data deliver develop different drive each experience for from have help highly ideal in including into is it its job join knowledge looking make manage more must need new of on or our position preferred requirement requirements responsibilities responsibility role seeking skills strong team that the their this to using we what will with work you your".split(" ")
);

const shortTechnicalTerms = new Set(["ai", "go", "qa", "ui", "ux", "c#", "f#"]);

function getTerms(text) {
  const frequencies = new Map();
  const words = text.toLowerCase().match(/[a-z][a-z+#.-]{1,}/g) || [];

  for (const word of words) {
    const normalized = word.replace(/^[.-]+|[.-]+$/g, "");
    if ((normalized.length > 2 || shortTechnicalTerms.has(normalized)) && !ignoredWords.has(normalized)) {
      frequencies.set(normalized, (frequencies.get(normalized) || 0) + 1);
    }
  }

  return [...frequencies.entries()]
    .sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]))
    .slice(0, 15)
    .map(([word]) => word);
}

export function matchResume(jobDescription, resume) {
  const jobText = typeof jobDescription === "string" ? jobDescription.slice(0, 20000) : "";
  const experience = Array.isArray(resume?.experience) ? resume.experience : [];
  const education = Array.isArray(resume?.education) ? resume.education : [];
  const skills = Array.isArray(resume?.skills) ? resume.skills : [];
  const profile = resume?.profile && typeof resume.profile === "object" ? resume.profile : {};
  const profileText = [
    profile.name, profile.title, profile.summary, skills.join(" "),
    ...experience.flatMap((item) => [item.role, item.company, item.description]),
    ...education.flatMap((item) => [item.degree, item.school])
  ].filter((value) => typeof value === "string").join(" ").toLowerCase();

  const keywords = getTerms(jobText).map((word) => ({
    word,
    matched: new RegExp(`(^|[^a-z0-9])${word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^a-z0-9]|$)`, "i").test(profileText)
  }));
  const matchedCount = keywords.filter((keyword) => keyword.matched).length;

  return {
    score: keywords.length ? Math.round((matchedCount / keywords.length) * 100) : 0,
    matchedCount,
    totalCount: keywords.length,
    keywords,
    suggestions: keywords.filter((keyword) => !keyword.matched).slice(0, 5).map((keyword) => keyword.word)
  };
}
