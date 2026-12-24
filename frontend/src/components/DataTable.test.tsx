import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import { DataTable, type Column } from "./DataTable";

type Row = { id: number; name: string; value: number | null };
const rows: Row[] = [
  { id: 1, name: "banana", value: 20 },
  { id: 2, name: "Apple", value: null },
  { id: 3, name: "cherry", value: 5 },
];
const columns: Column<Row>[] = [
  { id: "name", header: "Name", value: (r) => r.name },
  { id: "value", header: "Value", value: (r) => r.value, numeric: true },
];

const names = () =>
  screen
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).getAllByRole("cell")[0].textContent);

test("sorts by a heading and reverses it, with an arrow showing the direction", async () => {
  render(<DataTable rows={rows} columns={columns} defaultSort={{ id: "name" }} label="Fruit" />);
  expect(names()).toEqual(["Apple", "banana", "cherry"]);
  expect(screen.getByRole("columnheader", { name: /Name/ })).toHaveAttribute("aria-sort", "ascending");

  await userEvent.click(screen.getByRole("button", { name: /Name/ }));
  expect(names()).toEqual(["cherry", "banana", "Apple"]);
  expect(screen.getByRole("columnheader", { name: /Name/ })).toHaveAttribute("aria-sort", "descending");

  await userEvent.click(screen.getByRole("button", { name: /Value/ }));
  expect(names()).toEqual(["cherry", "banana", "Apple"]); // 5, 20, then the empty value last
  await userEvent.click(screen.getByRole("button", { name: /Value/ }));
  expect(names()).toEqual(["banana", "cherry", "Apple"]); // empty stays last
});

test("the row actions don't trigger a row click", async () => {
  const onRowClick = vi.fn();
  const onEdit = vi.fn();
  const onDelete = vi.fn();
  render(
    <DataTable
      rows={rows}
      columns={columns}
      defaultSort={{ id: "name" }}
      label="Fruit"
      onRowClick={onRowClick}
      onEdit={onEdit}
      onDelete={onDelete}
      rowName={(r) => r.name}
    />,
  );
  await userEvent.click(screen.getByRole("button", { name: "Edit banana" }));
  await userEvent.click(screen.getByRole("button", { name: "Delete cherry" }));
  expect(onEdit).toHaveBeenCalledWith(rows[0]);
  expect(onDelete).toHaveBeenCalledWith(rows[2]);
  expect(onRowClick).not.toHaveBeenCalled();

  await userEvent.click(screen.getByText("Apple"));
  expect(onRowClick).toHaveBeenCalledWith(rows[1]);
});

test("shows the empty message, a custom one when given", () => {
  const { rerender } = render(<DataTable rows={[]} columns={columns} defaultSort={{ id: "name" }} label="Fruit" />);
  expect(screen.getByText("Nothing here yet.")).toBeInTheDocument();
  rerender(
    <DataTable rows={[]} columns={columns} defaultSort={{ id: "name" }} label="Fruit" empty="No fruit in stock." />,
  );
  expect(screen.getByText("No fruit in stock.")).toBeInTheDocument();
});

test("no actions column without edit or delete handlers", () => {
  render(<DataTable rows={rows} columns={columns} defaultSort={{ id: "name" }} label="Fruit" />);
  expect(screen.queryByText("Actions")).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /^Edit/ })).not.toBeInTheDocument();
});

test("only the handlers given get a button", () => {
  render(<DataTable rows={rows} columns={columns} defaultSort={{ id: "name" }} label="Fruit" onDelete={() => {}} />);
  expect(screen.getByText("Actions")).toBeInTheDocument();
  expect(screen.getAllByRole("button", { name: /^Delete/ })).toHaveLength(3);
  expect(screen.queryByRole("button", { name: /^Edit/ })).not.toBeInTheDocument();
});

test("a custom cell, numeric and strong columns, and a descending default sort", () => {
  const custom: Column<Row>[] = [
    { id: "name", header: "Name", value: (r) => r.name, strong: true, cell: (r) => <em>{r.name.toUpperCase()}</em> },
    { id: "value", header: "Value", value: (r) => r.value, numeric: true },
  ];
  render(<DataTable rows={rows} columns={custom} defaultSort={{ id: "value", desc: true }} label="Fruit" />);
  expect(screen.getByText("BANANA")).toBeInTheDocument();
  expect(screen.getByRole("columnheader", { name: /Value/ })).toHaveClass("num");
  expect(screen.getByRole("columnheader", { name: /Value/ })).toHaveAttribute("aria-sort", "descending");
  expect(screen.getByRole("cell", { name: "BANANA" })).toHaveClass("strong");
  expect(screen.getByRole("cell", { name: "20" })).toHaveClass("num");
});

test("numbers sort as numbers and text sorts with numbers inside it in order", async () => {
  type Item = { id: number; label: string; n: number };
  const items: Item[] = [
    { id: 1, label: "item 10", n: 100 },
    { id: 2, label: "item 2", n: 9 },
  ];
  const cols: Column<Item>[] = [
    { id: "label", header: "Label", value: (r) => r.label },
    { id: "n", header: "N", value: (r) => r.n },
  ];
  render(<DataTable rows={items} columns={cols} defaultSort={{ id: "n" }} label="Items" />);
  const first = () => screen.getAllByRole("row")[1].textContent;
  expect(first()).toContain("item 2");
  await userEvent.click(screen.getByRole("button", { name: "Label" }));
  expect(first()).toContain("item 2");
});
