import test from "node:test";
import assert from "node:assert/strict";
import { parseResumeText } from "../../client/src/resumeParser.js";

test("extracts contact details, summary, skills, and dated resume entries", () => {
  const resume = parseResumeText(`Alex Morgan
Product Designer
alex@example.com
linkedin.com/in/alexmorgan
SUMMARY
Product designer focused on accessible experiences.
EXPERIENCE
Northstar Studio
Senior Designer
2021 - Present
Led a team of designers.
Brightside Co.
Designer
2018 - 2021
Designed accessible systems.
EDUCATION
State University
B.S. Design
2017 - 2021
SKILLS
Figma, Research, Prototyping`);

  assert.equal(resume.profile.name, "Alex Morgan");
  assert.equal(resume.profile.title, "Product Designer");
  assert.equal(resume.profile.email, "alex@example.com");
  assert.equal(resume.profile.website, "linkedin.com/in/alexmorgan");
  assert.match(resume.profile.summary, /accessible experiences/);
  assert.equal(resume.experience[0].role, "Senior Designer");
  assert.equal(resume.experience[0].company, "Northstar Studio");
  assert.match(resume.experience[0].description, /Led a team/);
  assert.doesNotMatch(resume.experience[0].description, /Brightside/);
  assert.equal(resume.experience[1].role, "Designer");
  assert.equal(resume.experience[1].company, "Brightside Co.");
  assert.equal(resume.education[0].degree, "B.S. Design");
  assert.equal(resume.education[0].school, "State University");
  assert.deepEqual(resume.skills, ["Figma", "Research", "Prototyping"]);
});

test("returns empty fields for a PDF with no recognizable resume sections", () => {
  const resume = parseResumeText("");

  assert.equal(resume.profile.name, "");
  assert.deepEqual(resume.experience, []);
  assert.deepEqual(resume.education, []);
  assert.deepEqual(resume.skills, []);
});
