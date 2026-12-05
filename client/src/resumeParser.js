const SECTION_NAMES = new Map([
  ["summary", "summary"], ["professional summary", "summary"], ["profile", "summary"], ["objective", "summary"],
  ["experience", "experience"], ["work experience", "experience"], ["professional experience", "experience"],
  ["employment history", "experience"], ["work history", "experience"],
  ["education", "education"], ["education and training", "education"], ["academic background", "education"],
  ["skills", "skills"], ["technical skills", "skills"], ["core skills", "skills"], ["expertise", "skills"]
]);

const DATE_RANGE = /(?:19|20)\d{2}\s*(?:-|–|—|to)\s*(?:(?:19|20)\d{2}|present|current|now)/i;
const EMAIL = /[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/;
const PHONE = /(?:\+?\d[\d\s().-]{6,}\d)/;
const URL = /(?:https?:\/\/)?(?:www\.)?(?:linkedin\.com\/[^\s,;]+|[\w-]+\.(?:com|net|org|io)(?:\/[^\s,;]*)?)/i;

function tidyLine(line) {
  return line.replace(/^[\s•●▪*-]+/, "").replace(/\s+/g, " ").trim();
}

function findSection(lines, sectionName) {
  const start = lines.findIndex((line) => SECTION_NAMES.get(tidyLine(line).toLowerCase().replace(/:$/, "")) === sectionName);
  if (start === -1) return [];
  let end = lines.length;
  for (let index = start + 1; index < lines.length; index += 1) {
    if (SECTION_NAMES.has(tidyLine(lines[index]).toLowerCase().replace(/:$/, ""))) {
      end = index;
      break;
    }
  }
  return lines.slice(start + 1, end).map(tidyLine).filter(Boolean);
}

function extractEntries(lines, type) {
  if (lines.length === 0) return [];
  const dateIndexes = lines.reduce((indexes, line, index) => {
    if (DATE_RANGE.test(line)) indexes.push(index);
    return indexes;
  }, []);

  if (dateIndexes.length === 0) {
    const description = lines.join("\n").slice(0, 2500);
    return [type === "experience"
      ? { role: "", company: "", dates: "", location: "", description }
      : { degree: "", school: "", dates: "", location: "" }];
  }

  return dateIndexes.slice(0, 20).map((dateIndex, entryIndex) => {
    const previousDateIndex = entryIndex === 0 ? -1 : dateIndexes[entryIndex - 1];
    const headingLines = lines.slice(previousDateIndex + 1, dateIndex);
    const heading = headingLines.filter((line) => !DATE_RANGE.test(line));
    const title = heading[heading.length - 1] || "";
    const organization = heading.length > 1 ? heading[heading.length - 2] : "";
    const nextDateIndex = dateIndexes[entryIndex + 1] ?? lines.length;
    const followingLines = lines.slice(dateIndex + 1, nextDateIndex);
    const descriptionLines = entryIndex < dateIndexes.length - 1
      ? followingLines.slice(0, Math.max(0, followingLines.length - 2))
      : followingLines;
    const dateLine = lines[dateIndex].slice(0, 80);

    return type === "experience"
      ? {
          role: title.slice(0, 120),
          company: organization.slice(0, 120),
          dates: dateLine,
          location: "",
          description: descriptionLines.join("\n").slice(0, 2500)
        }
      : {
          degree: title.slice(0, 160),
          school: organization.slice(0, 160),
          dates: dateLine,
          location: ""
        };
  });
}

export function parseResumeText(text) {
  const lines = text.split(/\r?\n/).map(tidyLine).filter(Boolean);
  const introLines = lines.filter((line) => !SECTION_NAMES.has(line.toLowerCase().replace(/:$/, "")));
  const contactLines = new Set(introLines.filter((line) => EMAIL.test(line) || PHONE.test(line) || URL.test(line)));
  const identityLines = introLines.filter((line) => !contactLines.has(line));
  const email = text.match(EMAIL)?.[0] || "";
  const phoneLine = lines.find((line) => PHONE.test(line) && !DATE_RANGE.test(line) && (line.match(/\d/g) || []).length >= 9);
  const phone = phoneLine?.match(PHONE)?.[0]?.trim() || "";
  const website = text.replace(EMAIL, "").match(URL)?.[0] || "";
  const summary = findSection(lines, "summary").join("\n").slice(0, 2500);
  const skills = [...new Set(findSection(lines, "skills")
    .join(",")
    .split(/[,;|•●▪\n]+/)
    .map(tidyLine)
    .filter((skill) => skill && skill.length <= 60))].slice(0, 50);

  return {
    profile: {
      name: (identityLines[0] || "").slice(0, 100),
      title: (identityLines[1] || "").slice(0, 120),
      email: email.slice(0, 254).toLowerCase(),
      phone: phone.slice(0, 40),
      location: "",
      website: website.slice(0, 400),
      summary
    },
    experience: extractEntries(findSection(lines, "experience"), "experience"),
    education: extractEntries(findSection(lines, "education"), "education"),
    skills
  };
}
