import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes, useLocation } from "react-router-dom";
import { mockApi, renderWithProviders, respond } from "../../test/render";
import { GlobalSearch } from "./GlobalSearch";
import type { SearchResults } from "./types";

const none: SearchResults = { organizations: [], contacts: [], deals: [] };

const everything: SearchResults = {
  organizations: [
    { id: 1, name: "Acme Corp", industry: "Software" },
    { id: 2, name: "Acme Foods", industry: null },
  ],
  contacts: [{ id: 7, name: "Ada Acme", organization_name: "Acme Corp", job_title: "Engineer" }],
  deals: [{ id: 9, name: "Acme renewal", organization_name: "Acme Corp", stage: "proposal" }],
};

function Where() {
  return <p data-testid="where">{useLocation().pathname}</p>;
}

function renderSearch() {
  return renderWithProviders(
    <>
      <GlobalSearch />
      <p>Outside</p>
      <Routes>
        <Route path="*" element={<Where />} />
      </Routes>
    </>,
  );
}

/** Answers every search from `answers`, by text, and writes down what was asked. */
function fakeSearch(answers: Record<string, SearchResults>) {
  const asked: string[] = [];
  mockApi({
    "GET /search": ({ url }) => {
      const q = url.searchParams.get("q") ?? "";
      asked.push(q);
      return answers[q] ?? none;
    },
  });
  return asked;
}

const box = () => screen.getByRole("combobox", { name: "Search" });
/** The row whose name is exactly `name`. A name can also appear in another row's detail line. */
const optionNamed = (name: string) =>
  screen.getAllByRole("option").find((option) => within(option).queryByText(name)?.className === "search-name")!;
const pause = (ms = 200) => act(() => vi.advanceTimersByTimeAsync(ms));

let user: ReturnType<typeof userEvent.setup>;

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function searchFor(text: string) {
  await user.type(box(), text);
  await pause();
}

test("asks nothing while the box is empty or holds only spaces", async () => {
  const asked = fakeSearch({});
  renderSearch();
  await pause(500);
  await user.type(box(), "   ");
  await pause(500);
  expect(asked).toEqual([]);
  expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
});

test("sends one request, 200ms after typing stops", async () => {
  const asked = fakeSearch({ acme: everything });
  renderSearch();
  await user.type(box(), "acme");
  await pause(150);
  expect(asked).toEqual([]);
  await pause(50);
  expect(await screen.findByRole("listbox")).toBeInTheDocument();
  expect(asked).toEqual(["acme"]);
});

test("a slower answer to an earlier text can't replace the newer one", async () => {
  const pending: Record<string, (results: SearchResults) => void> = {};
  vi.stubGlobal(
    "fetch",
    vi.fn(
      (input: RequestInfo | URL) =>
        new Promise<Response>((resolve) => {
          const q = new URL(String(input), "http://localhost").searchParams.get("q") ?? "";
          pending[q] = (results) => resolve(new Response(JSON.stringify(results)));
        }),
    ),
  );
  renderSearch();
  await searchFor("ac");
  await searchFor("me");
  expect(Object.keys(pending)).toEqual(["ac", "acme"]);

  const newer = { ...none, organizations: [{ id: 2, name: "Newer answer", industry: null }] };
  const older = { ...none, organizations: [{ id: 1, name: "Older answer", industry: null }] };
  await act(async () => pending.acme(newer));
  await act(async () => pending.ac(older));

  expect(await screen.findByText("Newer answer")).toBeInTheDocument();
  expect(screen.queryByText("Older answer")).not.toBeInTheDocument();
});

test("shows the groups in order, each row with its detail line", async () => {
  fakeSearch({ acme: everything });
  renderSearch();
  await searchFor("acme");

  const listbox = await screen.findByRole("listbox", { name: "Search results" });
  const groups = within(listbox).getAllByRole("group");
  expect(groups).toEqual([
    screen.getByRole("group", { name: "Organizations" }),
    screen.getByRole("group", { name: "Contacts" }),
    screen.getByRole("group", { name: "Deals" }),
  ]);
  expect(groups.map((group) => within(group).getAllByRole("option").length)).toEqual([2, 1, 1]);

  expect(within(groups[0]).getByText("Software")).toBeInTheDocument();
  expect(within(groups[1]).getByText("Acme Corp \u00b7 Engineer")).toBeInTheDocument();
  expect(within(groups[2]).getByText("Acme Corp \u00b7 Proposal")).toBeInTheDocument();
});

test("leaves out a group with no matches, and a detail line with nothing in it", async () => {
  fakeSearch({ acme: { ...none, deals: everything.deals, organizations: [everything.organizations[1]] } });
  renderSearch();
  await searchFor("acme");

  await screen.findByRole("listbox");
  expect(screen.getAllByRole("group")).toEqual([
    screen.getByRole("group", { name: "Organizations" }),
    screen.getByRole("group", { name: "Deals" }),
  ]);
  expect(screen.queryByText("Contacts")).not.toBeInTheDocument();
  expect(optionNamed("Acme Foods")).toHaveTextContent(/^Acme Foods$/);
});

test("says so when nothing matches", async () => {
  fakeSearch({});
  renderSearch();
  await searchFor("  xyz ");
  expect(await screen.findByText('No results for "xyz"')).toBeInTheDocument();
  expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  expect(box()).toHaveAttribute("aria-expanded", "true");
});

test("says so when the search fails", async () => {
  mockApi({ "GET /search": respond(500, { detail: "Boom" }) });
  renderSearch();
  await searchFor("acme");
  expect(await screen.findByText("Search isn't working. Try again.")).toBeInTheDocument();
});

test.each([
  ["Acme Foods", "/organizations/2"],
  ["Ada Acme", "/contacts/7"],
  ["Acme renewal", "/deals/9"],
])("clicking %s opens it, closes the dropdown and clears the box", async (name, path) => {
  fakeSearch({ acme: everything });
  renderSearch();
  await searchFor("acme");

  await screen.findByRole("listbox");
  await user.click(optionNamed(name));

  expect(screen.getByTestId("where")).toHaveTextContent(path);
  expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  expect(box()).toHaveValue("");
  expect(box()).toHaveAttribute("aria-expanded", "false");
});

test("Enter on a row that has the focus opens it", async () => {
  fakeSearch({ acme: everything });
  renderSearch();
  await searchFor("acme");
  await screen.findByRole("listbox");

  fireEvent.keyDown(optionNamed("Ada Acme"), { key: "Enter" });

  expect(screen.getByTestId("where")).toHaveTextContent("/contacts/7");
});

test("Enter opens the highlighted row", async () => {
  fakeSearch({ acme: everything });
  renderSearch();
  await searchFor("acme");
  await screen.findByRole("listbox");

  await user.keyboard("{ArrowDown}{Enter}");

  expect(screen.getByTestId("where")).toHaveTextContent("/organizations/1");
  expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  expect(box()).toHaveValue("");
});

test("Enter with nothing highlighted does nothing", async () => {
  fakeSearch({ acme: everything });
  renderSearch();
  await searchFor("acme");
  await screen.findByRole("listbox");

  await user.keyboard("{Enter}");

  expect(screen.getByTestId("where")).toHaveTextContent("/");
  expect(screen.getByTestId("where")).not.toHaveTextContent("/organizations");
  expect(screen.getByRole("listbox")).toBeInTheDocument();
  expect(box()).toHaveValue("acme");
});

test("Down and Up move through all three groups in order", async () => {
  fakeSearch({ acme: everything });
  renderSearch();
  await searchFor("acme");
  await screen.findByRole("listbox");
  const active = () => box().getAttribute("aria-activedescendant");

  expect(active()).toBeNull();
  await user.keyboard("{ArrowDown}");
  expect(active()).toBe(optionNamed("Acme Corp").id);
  await user.keyboard("{ArrowDown}");
  expect(active()).toBe(optionNamed("Acme Foods").id);
  await user.keyboard("{ArrowDown}");
  expect(active()).toBe(optionNamed("Ada Acme").id);
  await user.keyboard("{ArrowDown}");
  expect(active()).toBe(optionNamed("Acme renewal").id);
  await user.keyboard("{ArrowDown}");
  expect(active()).toBe(optionNamed("Acme Corp").id);
  await user.keyboard("{ArrowUp}");
  expect(active()).toBe(optionNamed("Acme renewal").id);
  await user.keyboard("{ArrowUp}");
  expect(active()).toBe(optionNamed("Ada Acme").id);
});

test("Up from nothing highlighted goes to the last row", async () => {
  fakeSearch({ acme: everything });
  renderSearch();
  await searchFor("acme");
  await screen.findByRole("listbox");

  await user.keyboard("{ArrowUp}");

  expect(optionNamed("Acme renewal")).toHaveAttribute("aria-selected", "true");
});

test("a new answer clears the highlight", async () => {
  fakeSearch({ acme: everything, acmes: { ...none, organizations: [everything.organizations[0]] } });
  renderSearch();
  await searchFor("acme");
  await screen.findByRole("listbox");
  await user.keyboard("{ArrowDown}");
  expect(box().getAttribute("aria-activedescendant")).not.toBeNull();

  await user.type(box(), "s");
  await pause();

  await waitFor(() => expect(screen.getAllByRole("option")).toHaveLength(1));
  expect(box().getAttribute("aria-activedescendant")).toBeNull();
});

test("Escape closes the dropdown and keeps the text, and typing opens it again", async () => {
  fakeSearch({ acme: everything, acmes: everything });
  renderSearch();
  await searchFor("acme");
  await screen.findByRole("listbox");

  await user.keyboard("{Escape}");
  expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  expect(box()).toHaveAttribute("aria-expanded", "false");
  expect(box()).toHaveValue("acme");

  await user.keyboard("s");
  expect(await screen.findByRole("listbox")).toBeInTheDocument();
});

test("Down reopens a closed dropdown", async () => {
  fakeSearch({ acme: everything });
  renderSearch();
  await searchFor("acme");
  await screen.findByRole("listbox");
  await user.keyboard("{Escape}");

  await user.keyboard("{ArrowDown}");

  expect(screen.getByRole("listbox")).toBeInTheDocument();
});

test("a click outside closes the dropdown and keeps the text", async () => {
  fakeSearch({ acme: everything });
  renderSearch();
  await searchFor("acme");
  await screen.findByRole("listbox");

  await user.click(screen.getByText("Outside"));

  expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  expect(box()).toHaveValue("acme");
});

test("emptying the box closes the dropdown", async () => {
  fakeSearch({ acme: everything });
  renderSearch();
  await searchFor("acme");
  await screen.findByRole("listbox");

  await user.clear(box());

  expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  expect(box()).toHaveAttribute("aria-expanded", "false");
});

test("is a combobox that points at its list and the active row", async () => {
  fakeSearch({ acme: everything });
  renderSearch();
  expect(box()).toHaveAttribute("aria-expanded", "false");
  expect(box()).toHaveAttribute("aria-autocomplete", "list");
  expect(box()).not.toHaveAttribute("aria-controls");
  expect(box()).toHaveAttribute("placeholder", "Search organizations, contacts and deals");

  await searchFor("acme");
  const listbox = await screen.findByRole("listbox");
  expect(box()).toHaveAttribute("aria-expanded", "true");
  expect(box()).toHaveAttribute("aria-controls", listbox.id);

  await user.keyboard("{ArrowDown}");
  const first = optionNamed("Acme Corp");
  expect(box()).toHaveAttribute("aria-activedescendant", first.id);
  expect(screen.getAllByRole("option", { selected: true })).toEqual([first]);
});
