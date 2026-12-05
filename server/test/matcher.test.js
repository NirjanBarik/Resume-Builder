import test from "node:test";
import assert from "node:assert/strict";
import { matchResume } from "../services/matcher.js";

test("matches relevant resume skills and filters common job-description filler", () => {
  const result = matchResume("We need a frontend developer with React and TypeScript skills.", {
    profile: { title: "Frontend developer" },
    experience: [],
    education: [],
    skills: ["React", "TypeScript"]
  });

  assert.equal(result.score, 100);
  assert.deepEqual(result.suggestions, []);
  assert.equal(result.keywords.some((item) => item.word === "need"), false);
});

test("matches short technical terms and punctuation-heavy languages", () => {
  const terms = ["UI", "UX", "C++", "C#", "Go", "AI", "QA"];
  const result = matchResume(terms.join(" "), {
    profile: { summary: terms.join(" ") },
    skills: [],
    experience: [],
    education: []
  });

  assert.equal(result.score, 100);
  assert.equal(result.totalCount, terms.length);
});

test("reports no match terms for an empty job description", () => {
  const result = matchResume("", { profile: {}, skills: [], experience: [], education: [] });
  assert.equal(result.score, 0);
  assert.equal(result.totalCount, 0);
});
