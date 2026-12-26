import { initials } from "./initials";

test.each([
  ["Ada Lovelace", "ada@example.com", "AL"],
  ["Ada", "ada@example.com", "A"],
  ["Ada Augusta King", "ada@example.com", "AK"],
  ["  Ada   Lovelace  ", "ada@example.com", "AL"],
  ["ada lovelace", "x@example.com", "AL"],
  ["Émile Zola", "e@example.com", "ÉZ"],
])("%j is %s", (name, email, expected) => {
  expect(initials(name, email)).toBe(expected);
});

test.each([null, undefined, "", "   "])("with no name (%j), the email's first letter in capitals", (name) => {
  expect(initials(name, "grace@example.com")).toBe("G");
});
