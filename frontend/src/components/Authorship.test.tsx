import { render, screen } from "@testing-library/react";
import { Authorship } from "./Authorship";

const ada = { id: "u-1", name: "Ada Lovelace" };
const grace = { id: "u-2", name: "Grace Hopper" };

test("a record just added shows who added it and no last-changed line", () => {
  render(
    <Authorship
      record={{
        created_at: "2026-12-23T10:00:00",
        updated_at: "2026-12-23T10:00:00",
        created_by: ada,
        updated_by: ada,
      }}
    />,
  );
  expect(screen.getByText("Added by Ada Lovelace, 23 Dec 2026")).toBeInTheDocument();
  expect(screen.queryByText(/Last changed/)).not.toBeInTheDocument();
});

test("a record changed by someone else shows both lines", () => {
  render(
    <Authorship
      record={{
        created_at: "2026-12-23T10:00:00",
        updated_at: "2026-12-24T09:30:00",
        created_by: ada,
        updated_by: grace,
      }}
    />,
  );
  expect(screen.getByText("Added by Ada Lovelace, 23 Dec 2026")).toBeInTheDocument();
  expect(screen.getByText("Last changed by Grace Hopper, 24 Dec 2026")).toBeInTheDocument();
});

test("the same person changing it later shows the last-changed line", () => {
  render(
    <Authorship
      record={{
        created_at: "2026-12-23T10:00:00",
        updated_at: "2026-12-24T09:30:00",
        created_by: ada,
        updated_by: ada,
      }}
    />,
  );
  expect(screen.getByText("Last changed by Ada Lovelace, 24 Dec 2026")).toBeInTheDocument();
});

test("a record with no author says so and has no last-changed line", () => {
  render(
    <Authorship
      record={{
        created_at: "2026-12-20T09:00:00",
        updated_at: "2026-12-20T09:00:00",
        created_by: null,
        updated_by: null,
      }}
    />,
  );
  expect(screen.getByText("Author not recorded")).toBeInTheDocument();
  expect(screen.queryByText(/Added by/)).not.toBeInTheDocument();
  expect(screen.queryByText(/Last changed/)).not.toBeInTheDocument();
});

test("a record with no author that someone has since changed", () => {
  render(
    <Authorship
      record={{
        created_at: "2026-12-20T09:00:00",
        updated_at: "2026-12-24T09:30:00",
        created_by: null,
        updated_by: grace,
      }}
    />,
  );
  expect(screen.getByText("Author not recorded")).toBeInTheDocument();
  expect(screen.getByText("Last changed by Grace Hopper, 24 Dec 2026")).toBeInTheDocument();
});
