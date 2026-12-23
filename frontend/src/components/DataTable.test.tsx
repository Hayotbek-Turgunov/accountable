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

const names = () => screen.getAllByRole("row").slice(1).map((row) => within(row).getAllByRole("cell")[0].textContent);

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
